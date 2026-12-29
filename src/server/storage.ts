import "server-only";
import { randomUUID } from "node:crypto";
import { DeleteObjectsCommand, GetObjectCommand, ListObjectsV2Command, PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import sharp, { type Metadata } from "sharp";
import { fail } from "./action";

const s3 = new S3Client({
  endpoint: process.env.S3_ENDPOINT,
  region: process.env.S3_REGION ?? "eu-central-1",
  forcePathStyle: true,
  credentials: {
    accessKeyId: process.env.S3_ACCESS_KEY_ID ?? "",
    secretAccessKey: process.env.S3_SECRET_ACCESS_KEY ?? "",
  },
});
const Bucket = process.env.S3_BUCKET ?? "media";

export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;
const ACCEPTED = new Set(["jpeg", "png", "webp", "heif", "avif", "gif"]);

export type StoredImage = { key: string; width: number; height: number; blurDataUrl: string };

type Kind = "avatar" | "cover" | "post" | "story" | "event";
const LIMITS: Record<Kind, { max: number; fit: "inside" | "cover"; aspect?: number }> = {
  avatar: { max: 512, fit: "cover", aspect: 1 },
  cover: { max: 1600, fit: "inside" },
  post: { max: 2048, fit: "inside" },
  story: { max: 1920, fit: "inside" },
  event: { max: 1600, fit: "inside" },
};

/**
 * Validates an image by its content (not filename), re-encodes it to WebP,
 * strips EXIF/GPS (sharp drops metadata unless asked to keep it), and stores
 * it privately. Returns the key to save in Postgres; reads use signed URLs.
 */
export async function storeImage(file: File, kind: Kind, ownerId: string): Promise<StoredImage> {
  if (!(file instanceof File) || file.size === 0) fail("image_missing");
  if (file.size > MAX_UPLOAD_BYTES) fail("image_too_large");
  const input = Buffer.from(await file.arrayBuffer());
  let meta: Metadata;
  try {
    meta = await sharp(input, { failOn: "error" }).metadata();
  } catch {
    fail("image_invalid");
  }
  if (!meta.format || !ACCEPTED.has(meta.format)) fail("image_invalid");
  if ((meta.width ?? 0) < 32 || (meta.height ?? 0) < 32) fail("image_too_small");

  const limit = LIMITS[kind];
  let pipeline = sharp(input, { animated: false }).rotate(); // honour orientation, then drop EXIF
  pipeline =
    limit.fit === "cover"
      ? pipeline.resize(limit.max, Math.round(limit.max / (limit.aspect ?? 1)), { fit: "cover" })
      : pipeline.resize(limit.max, limit.max, { fit: "inside", withoutEnlargement: true });
  const { data, info } = await pipeline.webp({ quality: 82 }).toBuffer({ resolveWithObject: true });
  const blur = await sharp(data).resize(12, 12, { fit: "inside" }).webp({ quality: 40 }).toBuffer();

  const key = `${kind}/${ownerId}/${randomUUID()}.webp`;
  await s3.send(
    new PutObjectCommand({
      Bucket,
      Key: key,
      Body: data,
      ContentType: "image/webp",
      CacheControl: "private, max-age=31536000, immutable",
    }),
  );
  return { key, width: info.width, height: info.height, blurDataUrl: `data:image/webp;base64,${blur.toString("base64")}` };
}

/** Links are handed out again for this long, so the same photo isn't signed for every reader and browsers can reuse it. */
const REUSE_SECONDS = 300;
const MAX_LINKS = 20_000;
const links = new Map<string, { url: Promise<string>; until: number }>();

/**
 * Short-lived signed URL, good for at least `seconds` and at most five minutes
 * more. Call only after the caller's access to the row was checked.
 */
export async function signedUrl(key: string | null | undefined, seconds = 900): Promise<string | null> {
  if (!key) return null;
  const id = `${seconds}:${key}`;
  const now = Date.now();
  const known = links.get(id);
  if (known && known.until > now) return known.url;
  if (links.size >= MAX_LINKS) {
    for (const [k, l] of links) if (l.until <= now) links.delete(k);
    if (links.size >= MAX_LINKS) links.clear();
  }
  const url = getSignedUrl(s3, new GetObjectCommand({ Bucket, Key: key }), { expiresIn: seconds + REUSE_SECONDS });
  links.set(id, { url, until: now + REUSE_SECONDS * 1000 });
  url.catch(() => links.delete(id));
  return url;
}

export async function signMany<T extends string | null | undefined>(keys: T[], seconds = 900) {
  const unique = [...new Set(keys.filter(Boolean) as string[])];
  const urls = await Promise.all(unique.map((k) => signedUrl(k, seconds)));
  const map = new Map(unique.map((k, i) => [k, urls[i]]));
  return (k: string | null | undefined) => (k ? (map.get(k) ?? null) : null);
}

export async function deleteObjects(keys: string[]) {
  const list = keys.filter(Boolean);
  if (!list.length) return;
  for (let i = 0; i < list.length; i += 1000) {
    await s3.send(
      new DeleteObjectsCommand({ Bucket, Delete: { Objects: list.slice(i, i + 1000).map((Key) => ({ Key })), Quiet: true } }),
    );
  }
}

/** Every file a person ever uploaded, including ones no row points to any more. */
export async function deleteOwnedObjects(userId: string) {
  for (const kind of Object.keys(LIMITS)) {
    for (;;) {
      const page = await s3.send(new ListObjectsV2Command({ Bucket, Prefix: `${kind}/${userId}/` }));
      const keys = (page.Contents ?? []).flatMap((o) => (o.Key ? [o.Key] : []));
      if (!keys.length) break;
      const res = await s3.send(new DeleteObjectsCommand({ Bucket, Delete: { Objects: keys.map((Key) => ({ Key })), Quiet: true } }));
      if (res.Errors?.length) throw new Error(`could not delete ${res.Errors.length} files`);
    }
  }
}

/** Keys from the upload endpoint must sit under the caller's own prefix. */
export function ownsKey(key: string, kind: string, userId: string) {
  return new RegExp(`^${kind}/${userId}/[0-9a-f-]{36}\\.webp$`).test(key);
}

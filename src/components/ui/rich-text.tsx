"use client";

import { Fragment } from "react";
import { useRouter } from "next/navigation";
import { cn } from "@/lib/utils";

const URL_RE = /(https?:\/\/[^\s<>"'«»]+)/g;
/** Punctuation that ends the sentence, not the address. */
const TAIL = /[.,!?;:،؛؟)\]]+$/;

/** Member-written text with its web addresses as links. Our own open inside the app. */
export function RichText({ text, className }: { text: string; className?: string }) {
  const router = useRouter();
  if (!text.includes("://")) return text;
  return text.split(URL_RE).map((part, i) => {
    if (i % 2 === 0) return <Fragment key={i}>{part}</Fragment>;
    const tail = TAIL.exec(part)?.[0] ?? "";
    const url = part.slice(0, part.length - tail.length);
    return (
      <Fragment key={i}>
        <a
          href={url}
          target="_blank"
          rel="noopener noreferrer nofollow ugc"
          dir="ltr"
          className={cn("break-all font-medium underline underline-offset-2", className)}
          onClick={(e) => {
            e.stopPropagation();
            if (e.metaKey || e.ctrlKey || e.shiftKey) return;
            try {
              const u = new URL(url);
              if (u.origin !== location.origin) return;
              e.preventDefault();
              router.push(u.pathname + u.search + u.hash);
            } catch {}
          }}
        >
          {url}
        </a>
        {tail}
      </Fragment>
    );
  });
}

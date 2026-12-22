import "server-only";
import { and, sql, type SQL } from "drizzle-orm";

/**
 * SQL: `folded` (a fold_name(...) expression with a trigram index) contains
 * every word of `q`, in any order. Null when there is too little to search for.
 */
export function matchesAll(q: string, folded: SQL): SQL | null {
  const words = q.trim().split(/\s+/).filter(Boolean).slice(0, 8);
  if (words.join("").length < 2) return null;
  return and(...words.map((w) => sql`${folded} like '%' || fold_name(${w.replace(/[%_\\]/g, (c) => "\\" + c)}) || '%'`)) ?? null;
}

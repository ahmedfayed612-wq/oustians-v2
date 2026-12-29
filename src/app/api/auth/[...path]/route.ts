import { auth } from "@/lib/auth/server";

/**
 * Read only. Signing in, signing up and codes go through the server actions in
 * src/app/auth/actions.ts, which pause after wrong passwords. Opening the other
 * methods here would let a script guess passwords without that pause.
 */
export const { GET } = auth.handler();

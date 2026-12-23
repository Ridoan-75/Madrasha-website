import "server-only";
import { z } from "zod";
import { Prisma } from "@/generated/prisma/client";
import type { PermissionKey } from "@/lib/permissions";
import { authorize, AuthorizationError, type AuthUser } from "@/server/auth/guard";
import type { ActionResult } from "@/lib/action-result";

/** Throw inside an action handler to return a user-facing error. */
export class ActionError extends Error {
  constructor(message: string, public readonly fieldErrors?: Record<string, string>) {
    super(message);
  }
}

export function zodFieldErrors(error: z.ZodError): Record<string, string> {
  const out: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = issue.path.join(".");
    if (!out[key]) out[key] = issue.message;
  }
  return out;
}

function mapKnownError(error: unknown): ActionResult<never> | null {
  if (error instanceof ActionError) return { ok: false, error: error.message, fieldErrors: error.fieldErrors };
  if (error instanceof AuthorizationError) return { ok: false, error: error.message, code: error.reason };
  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    if (error.code === "P2002") {
      const target = (error.meta?.target as string[] | string | undefined) ?? "";
      const fields = Array.isArray(target) ? target.join(", ") : String(target);
      return { ok: false, error: `A record with the same ${fields || "unique value"} already exists.` };
    }
    if (error.code === "P2025") return { ok: false, error: "The record no longer exists. Refresh and try again." };
    if (error.code === "P2003") return { ok: false, error: "This record is referenced by other data and cannot be changed this way." };
  }
  return null;
}

type Handler<S extends z.ZodType, R> = (input: z.output<S>, ctx: { user: AuthUser }) => Promise<R>;

/**
 * Wrap an admin Server Action: authenticates, authorizes on the server,
 * validates input with Zod, and converts failures into a typed result.
 */
export function adminAction<S extends z.ZodType, R = undefined>(options: {
  permission: PermissionKey | PermissionKey[];
  schema: S;
  handler: Handler<S, R>;
}) {
  return async (raw: z.input<S>): Promise<ActionResult<R>> => {
    try {
      const user = await authorize(options.permission);
      const parsed = options.schema.safeParse(raw);
      if (!parsed.success) {
        return { ok: false, error: "Please correct the highlighted fields.", fieldErrors: zodFieldErrors(parsed.error) };
      }
      const data = await options.handler(parsed.data, { user });
      return { ok: true, data };
    } catch (error) {
      const known = mapKnownError(error);
      if (known) return known;
      // Re-throw Next.js control-flow errors (redirect / notFound).
      if (error && typeof error === "object" && "digest" in error && String((error as { digest: unknown }).digest).startsWith("NEXT_")) throw error;
      console.error("[admin-action] unexpected error", error instanceof Error ? error.message : error);
      return { ok: false, error: "Something went wrong. Please try again." };
    }
  };
}

export const idSchema = z.object({ id: z.string().min(1).max(64) });

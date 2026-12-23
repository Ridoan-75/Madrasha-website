import type { FieldErrors } from "react-hook-form";

/** Read the message for a (possibly nested, dotted) field name from RHF errors. */
export function fieldError(errors: FieldErrors, name: string): string | undefined {
  let node: unknown = errors;
  for (const part of name.split(".")) {
    if (!node || typeof node !== "object") return undefined;
    node = (node as Record<string, unknown>)[part];
  }
  if (node && typeof node === "object" && "message" in node) {
    const message = (node as { message?: unknown }).message;
    return typeof message === "string" ? message : undefined;
  }
  return undefined;
}

import { z } from "zod";

export const PASSWORD_MIN_LENGTH = 12;

/** Length-first policy (NIST SP 800-63B): long passphrases, no arbitrary composition rules beyond variety. */
export const passwordSchema = z
  .string()
  .min(PASSWORD_MIN_LENGTH, `Use at least ${PASSWORD_MIN_LENGTH} characters`)
  .max(128, "Use at most 128 characters")
  .refine((v) => new Set(v).size >= 6, "Password is too repetitive")
  .refine((v) => /[a-zA-Z]/.test(v) && /[^a-zA-Z]/.test(v), "Mix letters with numbers or symbols");

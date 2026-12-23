/**
 * Secure Super Admin provisioning (there is no public sign-up endpoint).
 *
 * Interactive (recommended):
 *   npm run admin:create -- --email principal@example.edu.bd --name "Admin Name"
 *   → prompts for the password with hidden input
 *
 * Non-interactive (CI / deployment pipeline):
 *   SUPER_ADMIN_PASSWORD='…' npm run admin:create -- --email … --name …
 *   (unset the variable afterwards; never store it in the repository)
 *
 * By default the script refuses to run if a Super Admin already exists.
 * Pass --additional to deliberately create another one.
 */
import readline from "node:readline";
import { Writable } from "node:stream";
import { z } from "zod";
import { passwordSchema } from "../src/validation/password";
import { hashPasswordCore } from "../src/server/auth/password-core";
import { createScriptClient } from "./script-db";

function arg(name: string): string | undefined {
  const index = process.argv.indexOf(`--${name}`);
  return index >= 0 ? process.argv[index + 1] : undefined;
}

async function prompt(question: string, hidden: boolean): Promise<string> {
  let muted = false;
  const output = new Writable({
    write(chunk, encoding, callback) {
      if (!muted) process.stdout.write(chunk, encoding as BufferEncoding);
      callback();
    },
  });
  const rl = readline.createInterface({ input: process.stdin, output, terminal: true });
  return new Promise((resolve) => {
    rl.question(question, (answer) => {
      rl.close();
      if (hidden) process.stdout.write("\n");
      resolve(answer);
    });
    muted = hidden;
  });
}

async function main() {
  const email = z.email().parse((arg("email") ?? "").trim().toLowerCase());
  const name = z.string().trim().min(2).max(100).parse(arg("name") ?? "");
  const additional = process.argv.includes("--additional");

  let password = process.env.SUPER_ADMIN_PASSWORD ?? "";
  if (!password) {
    if (!process.stdin.isTTY) throw new Error("No TTY available. Provide SUPER_ADMIN_PASSWORD for non-interactive use.");
    password = await prompt("Password (min 12 characters): ", true);
    const confirm = await prompt("Confirm password: ", true);
    if (password !== confirm) throw new Error("Passwords do not match.");
  }
  const check = passwordSchema.safeParse(password);
  if (!check.success) throw new Error(`Weak password: ${check.error.issues.map((i) => i.message).join("; ")}`);

  const db = createScriptClient();
  try {
    const role = await db.role.findUnique({ where: { key: "SUPER_ADMIN" } });
    if (!role) throw new Error("Roles are missing. Run `npm run db:seed` first.");

    const existingSuperAdmins = await db.userRole.count({ where: { roleId: role.id, user: { deletedAt: null } } });
    if (existingSuperAdmins > 0 && !additional) {
      throw new Error("A Super Admin already exists. Use --additional to create another, or manage accounts from the dashboard.");
    }
    if (await db.user.findUnique({ where: { email } })) throw new Error(`An account with ${email} already exists.`);

    const user = await db.user.create({
      data: {
        email,
        name,
        passwordHash: await hashPasswordCore(password),
        passwordChangedAt: new Date(),
        roles: { create: { roleId: role.id } },
      },
    });
    await db.auditLog.create({
      data: {
        action: "user.provision",
        entityType: "User",
        entityId: user.id,
        summary: `Super Admin ${email} provisioned from the command line`,
      },
    });
    console.log(`Super Admin created: ${email}`);
    console.log("Sign in at /admin/login");
  } finally {
    await db.$disconnect();
  }
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});

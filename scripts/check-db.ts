/** Quick connectivity and encoding check: npm exec tsx scripts/check-db.ts */
import { createScriptClient } from "./script-db";

async function main() {
  const db = createScriptClient();
  const [enc] = await db.$queryRaw<{ server_encoding: string }[]>`SHOW server_encoding`;
  const settings = await db.institutionSettings.findUnique({ where: { id: "default" } });
  console.log(`encoding=${enc.server_encoding} roles=${await db.role.count()} permissions=${await db.permission.count()} name=${settings?.nameBn}`);
  if (enc.server_encoding !== "UTF8") {
    console.error("Database encoding must be UTF8 to store Bangla text.");
    process.exitCode = 1;
  }
  await db.$disconnect();
}
main();

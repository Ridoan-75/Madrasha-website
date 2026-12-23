// Dev helper: sign in to the admin and screenshot pages. node scripts/check-admin.mjs <outDir> <path...>
import { chromium } from "@playwright/test";
const [out, ...paths] = process.argv.slice(2);
const base = process.env.BASE ?? "http://localhost:3100";
const widths = (process.env.WIDTHS ?? "390,1280").split(",").map(Number);
const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
const page = await ctx.newPage();
await page.goto(`${base}/admin/login`, { waitUntil: "networkidle" });
await page.fill("#email", process.env.EMAIL ?? "admin@example.com");
await page.fill("#password", process.env.PASSWORD ?? "Demo-Admin-2026!");
await Promise.all([page.waitForURL((u) => !u.pathname.endsWith("/login"), { timeout: 60000 }), page.click("button[type=submit]")]);
console.log("signed in →", new URL(page.url()).pathname);
for (const p of paths) {
  for (const width of widths) {
    await page.setViewportSize({ width, height: 900 });
    const errors = [];
    const onErr = (e) => errors.push(e.message ?? String(e));
    page.on("pageerror", onErr);
    const res = await page.goto(`${base}${p}`, { waitUntil: "networkidle", timeout: 120000 });
    await page.waitForTimeout(300);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    const name = p.replace(/[^a-z0-9]+/gi, "_");
    await page.screenshot({ path: `${out}/admin${name}_${width}.png`, fullPage: process.env.FULL !== "0" });
    console.log(`${p} @${width}: status=${res?.status()} overflow=${overflow}px errors=${errors.length ? errors.join(" | ").slice(0, 200) : "none"}`);
    page.off("pageerror", onErr);
  }
}
await browser.close();

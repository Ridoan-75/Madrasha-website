// Dev helper: confirm the attendance register only warns about leaving after real edits.
import { chromium } from "@playwright/test";
const base = process.env.BASE ?? "http://localhost:3100";
const browser = await chromium.launch();
const page = await browser.newPage();
await page.goto(`${base}/admin/login`);
await page.fill("#email", "admin@example.com");
await page.fill("#password", "Demo-Admin-2026!");
await Promise.all([page.waitForURL((u) => !u.pathname.endsWith("/login")), page.click("button[type=submit]")]);
const dialogs = [];
page.on("dialog", async (d) => { dialogs.push(d.type()); await d.dismiss(); });

await page.goto(`${base}/admin/attendance`, { waitUntil: "networkidle" });
await page.getByLabel("Class & section").selectOption({ label: "Class Five — A (0 students)" });
await page.getByRole("button", { name: "Open register" }).click();
await page.waitForLoadState("networkidle");
console.log("1) switch section without edits → dialogs:", dialogs.length, "| now showing:", (await page.getByLabel("Class & section").inputValue()).slice(0, 8));

await page.goto(`${base}/admin/attendance`, { waitUntil: "networkidle" });
await page.getByRole("radio", { name: "Absent" }).first().click();
await page.getByRole("button", { name: "Open register" }).click();
await page.waitForTimeout(1500);
console.log("2) after marking a student absent → dialogs:", dialogs.length, dialogs.join(","));
await browser.close();

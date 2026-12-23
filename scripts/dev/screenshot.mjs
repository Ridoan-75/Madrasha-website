// Dev helper: capture full-page screenshots at several viewport widths and
// report horizontal overflow. Usage: node scripts/screenshot.mjs <outDir> <url...>
import { chromium } from "@playwright/test";

const [outDir, ...urls] = process.argv.slice(2);
const widths = (process.env.WIDTHS ?? "375,1280").split(",").map(Number);
const browser = await chromium.launch();
for (const url of urls) {
  for (const width of widths) {
    const context = await browser.newContext({ viewport: { width, height: 900 }, deviceScaleFactor: 1, ...(process.env.COOKIE ? { storageState: undefined } : {}) });
    if (process.env.COOKIE) {
      const [name, value] = process.env.COOKIE.split("=");
      await context.addCookies([{ name, value, url }]);
    }
    const page = await context.newPage();
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
    await page.goto(url, { waitUntil: "networkidle", timeout: 120000 });
    // Scroll through the page so lazy images load before the full-page capture.
    await page.evaluate(async () => { for (let y = 0; y < document.body.scrollHeight; y += 500) { window.scrollTo(0, y); await new Promise((r) => setTimeout(r, 120)); } window.scrollTo(0, 0); });
    await page.waitForLoadState("networkidle");
    await page.waitForTimeout(600);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    const name = url.replace(/^https?:\/\/[^/]+/, "").replace(/[^a-z0-9]+/gi, "_") || "root";
    const file = `${outDir}/${name}_${width}.png`;
    await page.screenshot({ path: file, fullPage: process.env.FULL !== "0" });
    console.log(`${file} overflow=${overflow}px errors=${errors.length ? errors.slice(0, 3).join(" | ") : "none"}`);
    await context.close();
  }
}
await browser.close();

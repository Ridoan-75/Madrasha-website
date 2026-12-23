// Dev helper: exercise the public result search in a real browser.
import { chromium } from "@playwright/test";
const out = process.argv[2];
const base = process.env.BASE ?? "http://localhost:3100";
const browser = await chromium.launch();
for (const width of [390, 1280]) {
  const page = await browser.newPage({ viewport: { width, height: 900 } });
  await page.goto(`${base}/bn/results`, { waitUntil: "networkidle" });
  await page.fill("#r-roll", "১");          // Bengali digit input must work
  await page.fill("#r-reg", "20269001");
  await page.click("button[type=submit]");
  await page.waitForSelector("article[aria-label]", { timeout: 30000 });
  const gpa = await page.locator("article[aria-label]").first().innerText();
  console.log(width, "found:", /জিপিএ/.test(gpa), "overflow:", await page.evaluate(() => document.documentElement.scrollWidth - innerWidth));
  await page.screenshot({ path: `${out}/result_${width}.png`, fullPage: true });
  if (width === 1280) {
    const [download] = await Promise.all([page.waitForEvent("download", { timeout: 60000 }), page.getByRole("button", { name: "পিডিএফ ডাউনলোড" }).click()]);
    const file = `${out}/marksheet.pdf`;
    await download.saveAs(file);
    const fs = await import("node:fs");
    const head = fs.readFileSync(file).subarray(0, 5).toString();
    console.log("pdf:", download.suggestedFilename(), fs.statSync(file).size, "bytes", head);
  }
  // Wrong registration for the same roll must not reveal anything.
  await page.getByRole("button", { name: "নতুন অনুসন্ধান" }).click();
  await page.fill("#r-roll", "1");
  await page.fill("#r-reg", "20269002");
  await page.click("button[type=submit]");
  const alert = page.locator("form [role=alert]");
  await alert.waitFor({ timeout: 30000 });
  console.log(width, "wrong-reg message:", (await alert.innerText()).slice(0, 70), "| marksheet shown:", await page.locator("article[aria-label]").count());
  await page.close();
}
await browser.close();

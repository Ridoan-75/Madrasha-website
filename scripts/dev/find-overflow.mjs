// Dev helper: report elements wider than the viewport. node scripts/find-overflow.mjs <width> <url...>
import { chromium } from "@playwright/test";
const [width, ...urls] = process.argv.slice(2);
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: Number(width), height: 800 } });
for (const url of urls) {
  await page.goto(url, { waitUntil: "networkidle" });
  const info = await page.evaluate(() => {
    const vw = window.innerWidth;
    const offenders = [];
    for (const el of document.querySelectorAll("body *")) {
      const r = el.getBoundingClientRect();
      let clipped = false;
      for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) { const o = getComputedStyle(p).overflowX; if (o !== "visible") { clipped = p.getBoundingClientRect().right <= vw + 1; break; } }
      if (!clipped && r.right > vw + 1 && r.width > 0) offenders.push(`${el.tagName.toLowerCase()}.${String(el.className).slice(0, 70)} right=${Math.round(r.right)} w=${Math.round(r.width)}`);
    }
    return { overflow: document.documentElement.scrollWidth - vw, offenders: offenders.slice(0, 6) };
  });
  console.log(url, info.overflow, info.offenders);
}
await browser.close();

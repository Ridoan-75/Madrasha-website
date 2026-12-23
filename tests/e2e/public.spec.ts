import { expect, test } from "@playwright/test";
import { expectNoHorizontalOverflow } from "./helpers";

test.describe("public website", () => {
  test("works without signing in, in both languages", async ({ page }) => {
    for (const path of ["/bn", "/en", "/bn/notices", "/bn/about", "/bn/academics", "/bn/teachers", "/bn/gallery", "/bn/admission", "/bn/results", "/bn/contact", "/en/academics/routine", "/en/academics/calendar"]) {
      const res = await page.goto(path);
      expect(res?.status(), path).toBe(200);
      await expect(page.locator("main#main")).toBeVisible();
    }
    await page.goto("/en");
    await expect(page.locator("html")).toHaveAttribute("lang", "en");
    await expect(page.getByRole("link", { name: "Notices" }).first()).toBeVisible();
  });

  test("redirects the root to a language and switches language in place", async ({ page }) => {
    await page.goto("/");
    await expect(page).toHaveURL(/\/(bn|en)$/);
    await page.goto("/bn/notices");
    await page.getByRole("link", { name: "English" }).first().click();
    await expect(page).toHaveURL(/\/en\/notices$/);
  });

  test("shows published notices with their PDF, and hides drafts and scheduled ones", async ({ page }) => {
    await page.goto("/bn/notices/demo-notice-1");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expect(page.getByRole("link", { name: /পিডিএফ ডাউনলোড/ })).toBeVisible();
    // Request-time not-found inside a streamed page is a soft 404: not-found UI + noindex (Cache Components behaviour).
    await page.goto("/bn/notices/demo-draft-notice");
    await expect(page.getByRole("heading", { name: "পৃষ্ঠাটি পাওয়া যায়নি" })).toBeVisible();
    expect(await page.locator('meta[name="robots"][content*="noindex"]').count()).toBeGreaterThan(0);
    await expect(page.getByText("খসড়া নোটিশ")).toHaveCount(0);
    await page.goto("/en/notices");
    await expect(page.getByText("Scheduled notice")).toHaveCount(0);
  });

  test("renders a localised 404 for unknown pages", async ({ page }) => {
    expect((await page.goto("/bn/this-page-does-not-exist"))?.status()).toBe(404);
    await expect(page.getByRole("heading", { name: "পৃষ্ঠাটি পাওয়া যায়নি" })).toBeVisible();
  });

  test("result search returns only the exact roll + registration match @mobile", async ({ page }) => {
    await page.goto("/bn/results");
    await page.fill("#r-roll", "1");
    await page.fill("#r-reg", "20269001");
    await page.click("form button[type=submit]");
    const sheet = page.locator("article[aria-label]").first();
    await expect(sheet).toContainText("২০২৬৯০০১");
    await expect(page.getByRole("button", { name: "মার্কশিট প্রিন্ট" })).toBeVisible();
    await expectNoHorizontalOverflow(page);

    await page.getByRole("button", { name: "নতুন অনুসন্ধান" }).click();
    await page.fill("#r-roll", "1");
    await page.fill("#r-reg", "20269002"); // registration of another student
    await page.click("form button[type=submit]");
    await expect(page.locator("form [role=alert]")).toContainText("পাওয়া যায়নি");
    await expect(page.locator("article[aria-label]")).toHaveCount(0);
  });

  test("result details never appear in the URL", async ({ page }) => {
    await page.goto("/bn/results");
    await page.fill("#r-roll", "1");
    await page.fill("#r-reg", "20269001");
    await page.click("form button[type=submit]");
    await expect(page.locator("article[aria-label]").first()).toBeVisible();
    expect(page.url()).not.toMatch(/20269001|roll=/);
  });

  for (const width of [320, 375, 768, 1024, 1440, 1920]) {
    test(`has no horizontal overflow at ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      for (const path of ["/bn", "/en/notices", "/bn/results", "/bn/academics/routine", "/bn/admission/apply"]) {
        await page.goto(path);
        await expectNoHorizontalOverflow(page);
      }
    });
  }

  test("exposes sitemap and robots", async ({ request }) => {
    const sitemap = await request.get("/sitemap.xml");
    expect(sitemap.status()).toBe(200);
    expect(await sitemap.text()).toContain("/bn/notices/demo-notice-1");
    expect(await sitemap.text()).not.toContain("demo-draft-notice");
    const robots = await (await request.get("/robots.txt")).text();
    expect(robots).toContain("Disallow: /admin");
  });
});

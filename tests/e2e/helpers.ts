import { expect, type Page } from "@playwright/test";

export const ADMIN = { email: "admin@example.com", password: "Demo-Admin-2026!" };
export const EDITOR = { email: "editor@example.com", password: "Demo-Admin-2026!" };

export async function signIn(page: Page, who = ADMIN) {
  await page.goto("/admin/login");
  await page.fill("#email", who.email);
  await page.fill("#password", who.password);
  await page.click("button[type=submit]");
  await page.waitForURL((u) => !u.pathname.endsWith("/login"));
}

export async function expectNoHorizontalOverflow(page: Page) {
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow, "page must not scroll horizontally").toBeLessThanOrEqual(1);
}

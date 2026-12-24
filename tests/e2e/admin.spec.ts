import { expect, test } from "@playwright/test";
import { ADMIN, expectNoHorizontalOverflow, signIn } from "./helpers";

test.describe.configure({ mode: "serial" });

test.describe("admin dashboard", () => {
  test("super admin sees real statistics", async ({ page }) => {
    await signIn(page, ADMIN);
    await expect(page.getByRole("heading", { level: 1 })).toContainText("Assalamu alaikum");
    await expect(page.getByText("Active students")).toBeVisible();
  });

  test("publishing a notice makes it public; unpublishing hides it", async ({ page }) => {
    await signIn(page, ADMIN);
    const title = `E2E notice ${Date.now()}`;
    await page.goto("/admin/notices/new");
    await page.getByLabel(/Title · English/).fill(title);
    await page.getByLabel("Status").selectOption("PUBLISHED");
    await page.getByRole("button", { name: "Save changes" }).click();
    await expect(page).toHaveURL(/\/admin\/notices\/[0-9a-f-]{36}$/);
    const editUrl = page.url();
    await page.goto("/en/notices");
    await expect(page.getByText(title)).toBeVisible();

    await page.goto(editUrl, { waitUntil: "networkidle" });
    await page.getByLabel("Status").selectOption("DRAFT");
    await page.getByRole("button", { name: "Save changes" }).click();
    await expect(page.getByText("Notice saved")).toBeVisible();
    await page.goto("/en/notices");
    await expect(page.getByText(title)).toHaveCount(0);
  });

  test("results workspace shows the published class and its publication controls", async ({ page }) => {
    await signIn(page, ADMIN);
    await page.goto("/admin/results");
    await page.locator("section", { hasText: "Half-yearly Examination 2026" }).getByRole("link", { name: "Dakhil Class Nine" }).click();
    await expect(page.getByText("These results are public")).toBeVisible();
    await page.getByRole("link", { name: "Marks entry" }).click();
    await expect(page.getByRole("button", { name: "Save marks" })).toBeVisible();
  });
});

test.describe("mobile admin @mobile-only", () => {
  test("dashboard cards reflow on a narrow phone", async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 740 });
    await signIn(page, ADMIN);
    await expectNoHorizontalOverflow(page);

    const firstCard = await page.getByText("Active students").locator("xpath=../..").boundingBox();
    const secondCard = await page.getByText("Teachers", { exact: true }).locator("xpath=../..").boundingBox();
    expect(firstCard).not.toBeNull();
    expect(secondCard?.y).toBeGreaterThan(firstCard?.y ?? 0);
  });

  test("is usable on a phone: drawer navigation, tab bar, no overflow", async ({ page }) => {
    await signIn(page, ADMIN);
    await expectNoHorizontalOverflow(page);
    await expect(page.getByRole("navigation", { name: "Quick navigation" })).toBeVisible();
    await page.getByRole("button", { name: "Open navigation" }).click();
    await page.getByRole("dialog").getByRole("link", { name: "Students" }).click();
    await expect(page).toHaveURL(/\/admin\/students/);
    await expectNoHorizontalOverflow(page);
    await page.goto("/admin/notices/new");
    await expectNoHorizontalOverflow(page);
    await expect(page.getByRole("button", { name: "Save changes" })).toBeInViewport();
    await page.goto("/admin/attendance");
    await expectNoHorizontalOverflow(page);
  });
});

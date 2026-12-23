import { expect, test } from "@playwright/test";

test.describe("public forms (no account needed)", () => {
  test("submits an admission application and shows an application number @mobile", async ({ page }) => {
    await page.goto("/en/admission/apply");
    await page.getByLabel("Class applying for").selectOption({ index: 1 });
    await page.getByLabel("Applicant name (English)").fill("E2E Applicant");
    await page.getByLabel("Date of birth").fill("2014-04-12");
    await page.getByLabel("Male", { exact: true }).check();
    await page.getByLabel("Father's name").fill("E2E Father");
    await page.getByLabel("Mother's name").fill("E2E Mother");
    await page.getByLabel("Guardian's name").fill("E2E Father");
    await page.getByLabel("Relation to applicant").fill("Father");
    await page.getByLabel("Guardian's mobile number").fill("01712345678");
    await page.getByLabel("Present address").fill("Sample address, Dhaka");
    await page.getByLabel(/I confirm/).check();
    await page.getByRole("button", { name: "Submit application" }).click();
    await expect(page.getByRole("heading", { name: "Application submitted" })).toBeVisible();
    await expect(page.getByText(/ADM-\d{4}-[A-Z0-9]{6}/)).toBeVisible();
  });

  test("rejects an invalid Bangladeshi mobile number", async ({ page }) => {
    await page.goto("/en/admission/apply");
    await page.getByLabel("Class applying for").selectOption({ index: 1 });
    await page.getByLabel("Applicant name (English)").fill("E2E Invalid");
    await page.getByLabel("Date of birth").fill("2014-04-12");
    await page.getByLabel("Male", { exact: true }).check();
    for (const l of ["Father's name", "Mother's name", "Guardian's name"]) await page.getByLabel(l).fill("Someone");
    await page.getByLabel("Relation to applicant").fill("Father");
    await page.getByLabel("Guardian's mobile number").fill("12345");
    await page.getByLabel("Present address").fill("Sample address");
    await page.getByLabel(/I confirm/).check();
    await page.getByRole("button", { name: "Submit application" }).click();
    await expect(page.getByText("Please correct the highlighted fields.").first()).toBeVisible();
    await expect(page.getByRole("heading", { name: "Application submitted" })).toHaveCount(0);
  });

  test("sends a contact message", async ({ page }) => {
    await page.goto("/en/contact");
    await page.getByLabel("Your name").fill("E2E Visitor");
    await page.getByLabel("Mobile number").fill("01712345678");
    await page.locator("#c-subject").fill("Office hours");
    await page.locator("#c-message").fill("What are the office hours during Ramadan?");
    await page.getByRole("button", { name: "Send message" }).click();
    await expect(page.getByText("Your message has been sent")).toBeVisible();
  });
});

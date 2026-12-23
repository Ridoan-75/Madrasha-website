import { expect, test } from "@playwright/test";
import { EDITOR, signIn } from "./helpers";

test.describe("access control", () => {
  test("visitors cannot open the admin dashboard", async ({ page }) => {
    for (const path of ["/admin", "/admin/students", "/admin/results", "/admin/users", "/admin/settings"]) {
      await page.goto(path);
      await expect(page, path).toHaveURL(/\/admin\/login$/);
    }
  });

  test("there is no public sign-up or registration", async ({ page }) => {
    for (const path of ["/signup", "/register", "/bn/register", "/en/signup"]) {
      expect((await page.goto(path))?.status(), path).toBe(404);
    }
    await page.goto("/admin/login");
    await expect(page.getByRole("link", { name: /sign up|register|create account/i })).toHaveCount(0);
  });

  test("admin APIs reject anonymous requests", async ({ request }) => {
    expect((await request.get("/api/admin/export/students?year=x")).status()).toBe(401);
    expect((await request.get("/api/admin/export/results?ec=x")).status()).toBe(401);
    expect((await request.get("/api/admin/files/anything")).status()).toBe(401);
    const upload = await request.post("/api/admin/uploads", { multipart: { purpose: "content-image", file: { name: "x.png", mimeType: "image/png", buffer: Buffer.from("x") } } });
    expect([401, 403]).toContain(upload.status());
  });

  test("wrong credentials show a generic message", async ({ page }) => {
    await page.goto("/admin/login");
    await page.fill("#email", "nobody@example.com");
    await page.fill("#password", "not-the-password");
    await page.click("button[type=submit]");
    await expect(page.getByText("Incorrect email or password.")).toBeVisible();
  });

  test("an editor cannot open results, accounts or settings", async ({ page }) => {
    await signIn(page, EDITOR);
    for (const path of ["/admin/results", "/admin/users", "/admin/settings", "/admin/students", "/admin/audit"]) {
      await page.goto(path);
      await expect(page, path).toHaveURL(/\/admin\/access-denied$/);
    }
    await page.goto("/admin/notices");
    await expect(page.getByRole("heading", { name: "Notices", level: 1 })).toBeVisible();
    // Navigation only lists what the editor may open.
    await expect(page.getByRole("navigation", { name: "Admin navigation" }).getByRole("link", { name: "Examinations" })).toHaveCount(0);
  });

  test("security headers are sent", async ({ request }) => {
    const res = await request.get("/bn");
    const h = res.headers();
    expect(h["content-security-policy"]).toContain("frame-ancestors 'none'");
    expect(h["x-content-type-options"]).toBe("nosniff");
    expect(h["referrer-policy"]).toBe("strict-origin-when-cross-origin");
    const admin = await request.get("/admin/login");
    expect(admin.headers()["x-robots-tag"]).toContain("noindex");
  });
});

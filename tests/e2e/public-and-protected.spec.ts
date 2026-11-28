import { test, expect } from "@playwright/test";

test("landing page presents WardWatch navigation and primary report action", async ({ page }) => {
  await page.goto("/");
  await expect(page).toHaveTitle(/WardWatch/i);
  await expect(page.getByRole("heading", { name: /Report local issues/i })).toBeVisible();
  await expect(page.getByRole("link", { name: "Report an issue" }).first()).toBeVisible();
});

test("login page renders and links to recovery and registration", async ({ page }) => {
  await page.goto("/login");
  await expect(page.getByRole("heading", { name: "Sign in" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Forgot password?" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Create an account" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Sign in with Google" })).toBeVisible();
});

test("registration page renders inline form controls", async ({ page }) => {
  await page.goto("/register");
  await expect(page.getByRole("heading", { name: "Create a citizen account" })).toBeVisible();
  await expect(page.getByLabel("Full name")).toBeVisible();
  await expect(page.getByLabel("Email address")).toBeVisible();
  await expect(page.getByLabel("Password", { exact: true })).toBeVisible();
  await expect(page.getByLabel("Confirm password")).toBeVisible();
  await expect(page.getByRole("button", { name: "Sign up with Google" })).toBeVisible();
});

test("forgot-password page renders recovery form", async ({ page }) => {
  await page.goto("/forgot-password");
  await expect(page.getByRole("heading", { name: "Reset your password" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Send reset link" })).toBeVisible();
});

for (const route of [
  "/citizen/dashboard",
  "/citizen/reports",
  "/admin/dashboard",
  "/admin/reports",
  "/authority/dashboard",
  "/authority/tasks",
]) {
  test(`unauthenticated access to ${route} is blocked`, async ({ page }) => {
    await page.goto(route);
    await expect(page).not.toHaveURL(new RegExp(`${route}$`));
  });
}

test("registration form rejects an invalid email or short password", async ({ page }) => {
  await page.goto("/register");
  await page.getByLabel("Full name").fill("Test Citizen");
  await page.getByLabel("Email address").fill("not-an-email");
  await page.getByLabel("Password", { exact: true }).fill("short");
  await page.getByRole("button", { name: "Create citizen account" }).click();
  await expect(page).toHaveURL(/\/register$/);
});

test("mobile navigation stays within the viewport on the landing page", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await expect(page.getByRole("link", { name: "Report an issue" }).first()).toBeVisible();
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth);
  expect(overflow).toBe(false);
});

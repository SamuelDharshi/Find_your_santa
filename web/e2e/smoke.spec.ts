import { test, expect } from "@playwright/test";

const ROUTES = ["/", "/villages", "/create", "/practice", "/almanac"];

for (const route of ROUTES) {
  test(`renders ${route} without console errors or sideways scroll`, async ({ page }, info) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("console", (m) => { if (m.type() === "error" && !/favicon|Failed to load resource|WalletConnect|relay|403|net::/i.test(m.text())) errors.push(m.text()); });
    await page.goto(route, { waitUntil: "networkidle" });
    await expect(page.locator("body")).not.toBeEmpty();
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow, "horizontal overflow (px)").toBeLessThanOrEqual(1);
    await page.waitForTimeout(1500);
    await page.screenshot({ path: `e2e/shots/${info.project.name}${route === "/" ? "-home" : route.replace("/", "-")}.png` });
    expect(errors).toEqual([]);
  });
}

test("landing: scroll reveals contract links and footer", async ({ page }) => {
  await page.goto("/");
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  await expect(page.getByText("Live on Sepolia")).toBeVisible();
  await expect(page.locator('a[href*="sepolia.etherscan.io"]').first()).toBeVisible();
});

test("practice village starts without a wallet", async ({ page }) => {
  await page.goto("/practice");
  await expect(page.getByRole("button").first()).toBeVisible();
});

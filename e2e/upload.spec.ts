import { expect, test, type BrowserContext } from "@playwright/test";
import { calls, items, objects, PASSWORD, start, USER } from "./mock-server";

let stop: () => void;
test.beforeAll(() => {
  stop = start();
});
test.afterAll(() => stop?.());

function b64url(s: string) {
  return Buffer.from(s).toString("base64url");
}

async function signIn(context: BrowserContext, email = USER.email) {
  const exp = Math.floor(Date.now() / 1000) + 3600;
  const jwt = [
    b64url(JSON.stringify({ alg: "HS256", typ: "JWT" })),
    b64url(JSON.stringify({ sub: USER.id, email, aud: "authenticated", role: "authenticated", exp })),
    "sig",
  ].join(".");
  const session = {
    access_token: jwt,
    refresh_token: "r",
    token_type: "bearer",
    expires_in: 3600,
    expires_at: exp,
    user: { id: USER.id, email, aud: "authenticated" },
  };
  await context.addCookies([
    { name: "sb-127-auth-token", value: "base64-" + b64url(JSON.stringify(session)), url: "http://127.0.0.1:3100" },
  ]);
}

async function fixturePhoto(page: import("@playwright/test").Page) {
  // A camel "garment" on a white background.
  await page.setContent(
    `<div id="p" style="width:300px;height:400px;background:#fff;display:flex;align-items:center;justify-content:center">
       <div style="width:180px;height:260px;background:#C59C6E;border-radius:12px"></div></div>`,
  );
  return page.locator("#p").screenshot({ type: "png" });
}

test("signed-out visitors are sent to login", async ({ page }) => {
  await page.goto("/");
  await expect(page).toHaveURL(/\/login$/);
  await expect(page.getByRole("button", { name: "Sign in" })).toBeVisible();
  const api = await page.request.post("/api/tag", { data: {} });
  expect(api.status()).toBe(401);
});

test("signing in with email and password", async ({ page }) => {
  await page.goto("/login");
  await page.getByLabel("Email").fill(USER.email);
  await page.getByLabel("Password").fill("wrong");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByText("Wrong email or password.")).toBeVisible();
  await page.getByLabel("Password").fill(PASSWORD);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByRole("heading", { name: "Ivy's wardrobe" })).toBeVisible();
  await expect(page).toHaveURL(/\/$/);
});

test("upload, review Claude's tags, correct one, save, see it in the grid, filter", async ({ page, context }) => {
  const photo = await fixturePhoto(page);
  await signIn(context);

  await page.goto("/");
  await expect(page.getByText("Nothing here yet")).toBeVisible();
  await page.getByRole("link", { name: "+ Add items" }).click();

  // Background removal needs the model CDN, which this sandbox can't reach; covered on the preview.
  await page.getByLabel(/Remove backgrounds/).uncheck();
  await page.getByTestId("file-input").setInputFiles({ name: "cardigan.png", mimeType: "image/png", buffer: photo });

  await expect(page.getByRole("button", { name: "Confirm and save" })).toBeVisible({ timeout: 30_000 });
  expect(calls.tag).toBe(1);
  // Measured colours were sent alongside the image; camel should be among them.
  const sent = JSON.stringify(calls.lastTagBody);
  expect(sent).toContain("Measured colour candidates");
  expect(sent).toMatch(/#C[4-6]9[B-D]6[D-F]/);

  // Claude's tags prefilled; correct warmth from 4 to 3.
  await expect(page.locator("select").first()).toHaveValue("knitwear");
  await page.getByRole("button", { name: "3", exact: true }).nth(1).click();
  await expect(page.getByText("· edited")).toBeVisible();
  await page.getByRole("button", { name: "Confirm and save" }).click();
  await expect(page.getByText(/Saved: cardigan/)).toBeVisible();

  await page.getByRole("link", { name: "Back to wardrobe" }).click();
  await expect(page.getByTestId("item-count")).toHaveText("1 of 1 items");

  await page.getByRole("link", { name: "shoes", exact: true }).click();
  await expect(page.getByTestId("item-count")).toHaveText("0 of 1 items");
  await page.getByRole("link", { name: "All", exact: true }).click();
  await expect(page).toHaveURL(/\/$/);
  await page.getByRole("link", { name: "brown/camel" }).click();
  await expect(page).toHaveURL(/colour=brown%2Fcamel$/);
  await expect(page.getByTestId("item-count")).toHaveText("1 of 1 items");

  // Edit page shows what was corrected.
  await page.getByRole("link", { name: "cardigan" }).click();
  await expect(page.getByText("You corrected: warmth")).toBeVisible();

  // Rotate the photo: new files are written, the item points at them, old files are removed.
  const [before] = [...items.values()];
  const oldPhoto = before.photo_path as string;
  await page.getByRole("button", { name: /Rotate photo/ }).click();
  await expect(page.getByText("Rotated 90°")).toBeVisible();
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByTestId("item-count")).toBeVisible();
  const [after] = [...items.values()];
  expect(after.photo_path).toMatch(/-r[0-9a-z]+\.jpg$/);
  expect(objects.has(after.photo_path as string)).toBe(true);
  expect(objects.has(oldPhoto)).toBe(false);
});

test("a different signed-in email is refused", async ({ page, context }) => {
  await signIn(context, "someone@else.com");
  await page.goto("/");
  await expect(page).toHaveURL(/\/login$/);
});

test("if background removal fails, the original photo is used and tagging still works", async ({ page, context }) => {
  // The model CDN is unreachable here, so removal fails: exactly the fallback path.
  const photo = await fixturePhoto(page);
  await signIn(context);
  await page.goto("/items/new");
  await page.getByTestId("file-input").setInputFiles({ name: "jumper.png", mimeType: "image/png", buffer: photo });
  await expect(page.getByRole("button", { name: "Confirm and save" })).toBeVisible({ timeout: 60_000 });
  await expect(page.getByLabel(/use the original photo/)).toHaveCount(0);
  if (process.env.SHOTS) await page.screenshot({ path: process.env.SHOTS + "/review.png", fullPage: true });
  await page.getByRole("button", { name: "Confirm and save" }).click();
  await expect(page.getByText(/Saved:/)).toBeVisible();
  await page.goto("/");
  await expect(page.getByTestId("item-count")).toBeVisible();
  if (process.env.SHOTS) await page.screenshot({ path: process.env.SHOTS + "/grid.png" });
});

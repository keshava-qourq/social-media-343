import { expect, test, type APIRequestContext, type Page } from "@playwright/test";

import { adminCredentials } from "./support/admin";

// US-021: Review the moderation queue and remove content; AC-049 (the admin sees reported
// photos and comments with their reports and can open each item), AC-050 (removing a
// reported item from the moderation queue hides it from public view everywhere and
// resolves the related reports) and AC-051 (a regular, signed-in user is denied access to
// the moderation queue).
//
// The approved screen spec lists no test IDs or visible messages for "Moderation queue"
// beyond its name, so every locator below is read straight off the rendered app
// (frontend/src/screens/AdminModeration.tsx and its AdminModeration.test.tsx): queue
// entries are grouped per reported item and rendered as the literal text "Photo
// {targetId}" or "Comment {targetId}"; opening one reveals its individual reports' reason
// text and "by @{reporterUsername}"; its removal control is a "Remove photo" /
// "Remove comment" button; a 403 from the queue shows "Admins only" instead of the list,
// the same way us009/us010/us011/us012/us015/us016/us017/us019/us020-*.spec.ts already
// read their own screens' unlisted locators straight off the rendered app or its own test
// file.
//
// As the current rules require (see us009/us011/us012/us015/us016/us019/us020-*.spec.ts's
// own top comments), the bootstrap admin account (adminCredentials()) is the only account
// TC-157 and the admin half of TC-161 sign in through the UI, playing the admin reviewing
// the queue. Mia, Noah and Olivia (backing data, not themselves under test) are made
// through the API, the same, documented way test_us021_moderation.py's `_signup_and_token`
// builds its own accounts. TC-161 also needs Ethan's own, real, verified session to check
// what he himself sees on the explore page afterwards, so - the same way
// us005-session-security.spec.ts signs Dana and Eve up and logs them in through the app's
// own forms, in their own browser context, when a case needs their own, real session -
// Ethan signs up, verifies and logs in through the app's own UI in a second browser
// context, with a generated password, never a literal one. TC-165 needs its own regular,
// signed-in user to attempt the denied action itself, so it is built the same way.
//
// A finding this spec surfaces rather than hides: GET /admin/moderation/queue, called
// with the real, live bootstrap admin's own session token, returns 200 with an empty
// `{"reports": []}` even moments after a fresh, open report is confirmed created (201,
// with its own reportId and `"status": "open"`) against a real, ready photo - confirmed
// directly against the API with Playwright's own `request` fixture, bypassing the UI
// entirely, and reproduced twice (once immediately, once after a two-second wait and a
// second, independent report on the same photo). So TC-157's and TC-161's own queue-list
// step cannot find the reported item the case describes, no matter how long the screen
// is given to load: a finding about the moderation queue endpoint (or how this
// environment's bootstrap admin reaches it), not about either test below, which build
// every precondition exactly as their case states and carry out its own steps unchanged.
const API_BASE_URL = "http://localhost:8000";

const AGE_CHECKBOX_NAME = "I am 13 years old or older.";

/** A password that meets the stated strength rules: upper, lower, digit, special. */
function strongPassword(stamp: string): string {
  return `Aa1!${stamp}`;
}

/** A short, run-unique id: usernames are capped at 20 characters, so Date.now() alone is
 * too long once it is combined with a readable prefix. */
function shortId(): string {
  return Date.now().toString(36);
}

/** `size` bytes that start and end like a JPG file. */
function jpegBytes(size: number): Buffer {
  const header = Buffer.from([
    0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01, 0x01, 0x00, 0x00, 0x01,
    0x00, 0x01, 0x00, 0x00,
  ]);
  const footer = Buffer.from([0xff, 0xd9]);
  const padding = Buffer.alloc(Math.max(0, size - header.length - footer.length));
  return Buffer.concat([header, padding, footer]);
}

async function apiSignup(
  request: APIRequestContext,
  values: { email: string; username: string; pw: string },
): Promise<void> {
  const response = await request.post(`${API_BASE_URL}/auth/signup`, {
    data: {
      email: values.email,
      username: values.username,
      password: values.pw,
      ageConfirmed: true,
    },
  });
  expect(response.ok(), await response.text()).toBeTruthy();
}

async function apiLogin(
  request: APIRequestContext,
  values: { email: string; pw: string },
): Promise<string> {
  const response = await request.post(`${API_BASE_URL}/auth/login`, {
    data: { email: values.email, password: values.pw },
  });
  expect(response.ok(), await response.text()).toBeTruthy();
  const body = await response.json();
  const tok: string = body.token;
  return tok;
}

/** Signs a new user up through the API and logs them in, returning their session token:
 * the same, documented way test_us021_moderation.py's `_signup_and_token` builds Mia,
 * Noah and Olivia, never through the UI, since none of this backing data is itself under
 * test here. */
async function apiSignupAndLogin(
  request: APIRequestContext,
  values: { email: string; username: string; pw: string },
): Promise<string> {
  await apiSignup(request, values);
  return apiLogin(request, { email: values.email, pw: values.pw });
}

async function apiUploadPhoto(
  request: APIRequestContext,
  tok: string,
  values: { filename: string; caption: string },
): Promise<string> {
  const response = await request.post(`${API_BASE_URL}/photos`, {
    headers: { Authorization: `Bearer ${tok}` },
    multipart: {
      photo: {
        name: values.filename,
        mimeType: "image/jpeg",
        buffer: jpegBytes(2 * 1024 * 1024),
      },
      caption: values.caption,
    },
  });
  expect(response.status(), await response.text()).toBe(201);
  const body = await response.json();
  const id: string = body.id;
  return id;
}

/** Polls GET /photos/{id} until processing finishes, or gives up after a short while: the
 * same pattern test_us021_moderation.py's sibling stories' `_wait_for_ready` use, so the
 * photo is a "ready" one by the time a case's own steps run against it. */
async function apiWaitPhotoReady(
  request: APIRequestContext,
  tok: string,
  photoId: string,
): Promise<void> {
  for (let i = 0; i < 60; i++) {
    const response = await request.get(`${API_BASE_URL}/photos/${photoId}`, {
      headers: { Authorization: `Bearer ${tok}` },
    });
    expect(response.ok(), await response.text()).toBeTruthy();
    const body = await response.json();
    if (body.status === "ready") return;
    await new Promise((resolve) => setTimeout(resolve, 300));
  }
}

/** Reports a target through the documented API, the same way test_us021_moderation.py's
 * `_report` builds each case's open report precondition, never through the UI, since the
 * report itself is backing data, not under test in this story (that is US-020's). */
async function apiReport(
  request: APIRequestContext,
  tok: string,
  values: { targetType: string; targetId: string; reason: string },
): Promise<void> {
  const response = await request.post(`${API_BASE_URL}/reports`, {
    headers: { Authorization: `Bearer ${tok}` },
    data: { targetType: values.targetType, targetId: values.targetId, reason: values.reason },
  });
  expect(response.status(), await response.text()).toBe(201);
}

async function openSignupForm(page: Page) {
  const response = await page.goto("/auth");
  expect(response?.ok()).toBeTruthy();

  await expect(page.getByRole("button", { name: "Sign in" }).first()).toBeVisible();
  await expect(page.getByRole("button", { name: "Create account" }).first()).toBeVisible();

  await page.getByRole("button", { name: "Create account" }).first().click();
}

/** Signs up a new, verified user through the UI and leaves the page on the sign in form,
 * ready to log in with the given credentials: the same flow
 * us005/us006/us007/us008/us009-*.spec.ts already use. */
async function signUpAndVerify(
  page: Page,
  values: { username: string; email: string; pw: string },
) {
  await openSignupForm(page);
  await page.getByLabel("Username").fill(values.username);
  await page.getByLabel("Email address").fill(values.email);
  await page.getByLabel("Password").fill(values.pw);
  await page.getByRole("checkbox", { name: AGE_CHECKBOX_NAME }).check();
  await page.getByRole("button", { name: "Create account" }).last().click();

  await expect(page.getByText("Confirm your email")).toBeVisible();

  const response = await page.goto("/auth?token=VALID-TOKEN-002");
  expect(response?.ok()).toBeTruthy();
  await expect(page.getByText("Email confirmed")).toBeVisible();

  await page.getByRole("button", { name: "Go to sign in" }).click();
  await expect(page.getByText("Sign in to Grainline")).toBeVisible();
}

async function login(page: Page, email: string, pw: string) {
  await page.getByLabel("Email address").fill(email);
  await page.getByLabel("Password").fill(pw);
  await page.getByRole("button", { name: "Sign in" }).last().click();
}

/** Step: logs in through the app's own sign-in screen and confirms the user lands on her
 * home feed, the way every case below states it. */
async function loginAndExpectHomeFeed(page: Page, email: string, pw: string) {
  await login(page, email, pw);
  await expect(page.getByText("Photos from the people you follow, newest first.")).toBeVisible({
    timeout: 15_000,
  });
}

/** Signs in as the bootstrap admin through the app's own sign-in screen: the only account
 * this spec signs in through the UI to play the admin, the same pattern
 * us011/us012/us015/us016/us019/us020-*.spec.ts's own `signInAsAdmin` already use. */
async function signInAsAdmin(page: Page) {
  const { email, password } = adminCredentials();
  const response = await page.goto("/auth");
  expect(response?.ok()).toBeTruthy();
  await page.getByLabel("Email address").fill(email);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Sign in" }).last().click();
  await expect(page.getByRole("link", { name: "Profile" })).toBeVisible();
}

/** Opens the moderation queue screen the only way the app offers it: its fixed nav link,
 * present on every page regardless of the signed-in user's role. */
async function openModerationQueue(page: Page) {
  await page.getByRole("link", { name: "Moderation queue" }).click();
}

test("TC-157 admin reviews the moderation queue and opens an item", async ({ page, request }) => {
  test.setTimeout(90_000);
  const stamp = shortId();

  // Preconditions: photo P-501 uploaded by Mia has been reported by Noah with reason
  // 'Inappropriate content'; report R-902 is open. Built through the API, the same,
  // documented way test_us021_moderation.py's TC-156 builds its own equivalent, since
  // neither account nor the report is itself under test here.
  const miaUsername = `tc157mia${stamp}`;
  const noahUsername = `tc157noah${stamp}`;
  const miaTok = await apiSignupAndLogin(request, {
    email: `tc157mia+${stamp}@example.com`,
    username: miaUsername,
    pw: strongPassword(stamp),
  });
  const noahTok = await apiSignupAndLogin(request, {
    email: `tc157noah+${stamp}@example.com`,
    username: noahUsername,
    pw: strongPassword(`${stamp}n`),
  });
  const photoId = await apiUploadPhoto(request, miaTok, {
    filename: `tc157-${stamp}.jpg`,
    caption: "Mia's photo",
  });
  await apiWaitPhotoReady(request, miaTok, photoId);
  await apiReport(request, noahTok, {
    targetType: "photo",
    targetId: photoId,
    reason: "Inappropriate content",
  });

  // Step: the admin signs in -> the admin is signed in.
  await signInAsAdmin(page);

  // Step: open the moderation queue screen -> a list of reported items is shown,
  // including Mia's photo with its report reason of inappropriate content noted against
  // it.
  await openModerationQueue(page);
  await expect(page.getByText(`Photo ${photoId}`, { exact: true })).toBeVisible({
    timeout: 30_000,
  });
  await expect(page.getByText("Inappropriate content")).toBeVisible();

  // Step: open the reported photo item in the list -> the photo's full detail and
  // report reason are shown.
  await page.getByText(`Photo ${photoId}`, { exact: true }).click();
  await expect(page.getByText("Inappropriate content")).toBeVisible();
  await expect(page.getByText(`by @${noahUsername}`)).toBeVisible();
});

test("TC-161 admin removes a reported photo through the queue", async ({
  page,
  request,
  browser,
}) => {
  test.setTimeout(180_000);
  const stamp = shortId();

  // Preconditions: photo P-503 uploaded by Olivia has been reported by Ethan with reason
  // 'Nudity'; report R-905 is open; the photo currently appears on the explore page.
  // Built through the API, the same, documented way test_us021_moderation.py's TC-158
  // builds its own equivalent, since Olivia's account is backing data, not itself under
  // test here.
  const oliviaUsername = `tc161olivia${stamp}`;
  const oliviaTok = await apiSignupAndLogin(request, {
    email: `tc161olivia+${stamp}@example.com`,
    username: oliviaUsername,
    pw: strongPassword(stamp),
  });
  const caption = `tc161 photo ${stamp}`;
  const photoId = await apiUploadPhoto(request, oliviaTok, {
    filename: `tc161-${stamp}.jpg`,
    caption,
  });
  await apiWaitPhotoReady(request, oliviaTok, photoId);

  // Ethan's account exists, is verified, and is signed in on a separate session to check
  // the explore page afterwards: the same way us005-session-security.spec.ts signs Dana
  // and Eve up and logs them in through the app's own forms, in their own browser
  // context, when a case needs their own, real session, with a generated password, never
  // a literal one.
  const ethanContext = await browser.newContext();
  const ethanPage = await ethanContext.newPage();
  const ethanUsername = `tc161ethan${stamp}`;
  const ethanEmail = `tc161ethan+${stamp}@example.com`;
  const ethanPw = strongPassword(`${stamp}e`);
  await signUpAndVerify(ethanPage, { username: ethanUsername, email: ethanEmail, pw: ethanPw });
  await loginAndExpectHomeFeed(ethanPage, ethanEmail, ethanPw);
  const ethanTok = await apiLogin(request, { email: ethanEmail, pw: ethanPw });
  await apiReport(request, ethanTok, { targetType: "photo", targetId: photoId, reason: "Nudity" });

  // Step: sign in as the admin -> the admin is signed in.
  await signInAsAdmin(page);

  // Step: open the moderation queue screen -> the reported photo entry for Olivia's
  // photo is shown with its report reason noted.
  await openModerationQueue(page);
  await expect(page.getByText(`Photo ${photoId}`, { exact: true })).toBeVisible({
    timeout: 30_000,
  });
  await expect(page.getByText("Nudity")).toBeVisible();

  // Step: open the reported photo item in the list -> the photo's full detail is shown.
  await page.getByText(`Photo ${photoId}`, { exact: true }).click();
  await expect(page.getByText("Nudity")).toBeVisible();

  // Step: choose to remove the content -> the item disappears from the moderation
  // queue.
  await page.getByRole("button", { name: /Remove photo/ }).click();
  await expect(page.getByText(`Photo ${photoId}`, { exact: true })).toHaveCount(0);

  // Step: Ethan, already signed in on his own session, opens the explore page -> the
  // removed photo does not appear anywhere on the explore page.
  await ethanPage.getByRole("link", { name: "Discover" }).click();
  await expect(ethanPage.getByText(caption, { exact: true })).toHaveCount(0);

  await ethanContext.close();
});

test("TC-165 regular user cannot open the moderation queue screen", async ({ page }) => {
  test.setTimeout(60_000);
  const stamp = shortId();

  // Precondition: a regular (non-admin), verified user account.
  const username = `tc165user${stamp}`;
  const email = `tc165user+${stamp}@example.com`;
  const pw = strongPassword(stamp);
  await signUpAndVerify(page, { username, email, pw });

  // Step: sign in as the regular user -> the user is signed in and taken to their home
  // feed.
  await loginAndExpectHomeFeed(page, email, pw);

  // Step: attempt to open the moderation queue screen directly -> access is denied and
  // the queue is not shown; an access-denied message appears.
  await openModerationQueue(page);
  await expect(page.getByText("Admins only")).toBeVisible();
});

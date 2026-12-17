import { expect, test, type APIRequestContext, type Page } from "@playwright/test";

import { adminCredentials } from "./support/admin";

// US-022: Ban a user; AC-052 (banning a user from the moderation queue ends her sessions
// and hides her profile and photos from everyone else) and AC-053 (a banned account is
// refused login with a message that it has been banned).
//
// The approved screen spec lists no test IDs or visible messages for "Moderation queue" or
// "Login page" beyond their names, so every locator below is read straight off the
// rendered app and its own unit test (frontend/src/screens/AdminModeration.tsx and
// AdminModeration.test.tsx), the same way us020/us021-*.spec.ts already read their own
// screens' unlisted locators: the ban control is a "Ban a user by id" labelled field and a
// "Ban user" button, and a successful ban shows "User {id} is banned. Their sessions have
// ended and their profile and photos are hidden." The "Moderation queue" nav link and the
// reported-item list ("Photo {id}"/"Comment {id}", each report's reason text and "by
// @{reporterUsername}" once opened) are the same ones us021-moderation.spec.ts documents
// and uses.
//
// Two findings this spec builds every precondition and step around, rather than hiding:
// (1) POST /reports (frontend/src/api/openapi.json's ReportRequest) only accepts
// targetType "photo" or "comment" - anything else is rejected with
// UNSUPPORTED_REPORT_TARGET_TYPE - so there is no way to build "an open report naming
// Maria" as a report on her account; TC-151's open report is built the closest the real
// API allows, as a report on a photo she posted. (2) Confirmed by
// us007-profile.spec.ts's and us012-follow.spec.ts's own top comments: the Profile
// screen's "Open profile" selector - the only control anywhere in the app that can point
// the screen at a username other than the signed-in user's own - lists only three fixed
// demo usernames and does not offer an arbitrary freshly made one, so there is no way for
// Liam to open Maria's profile page at all, banned or not. TC-151's step is carried out
// exactly as the case states regardless, through that same, only control.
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
 * the same, documented way test_us022_ban_user.py's `_signup_and_token` builds Maria and
 * Noah, never through the UI, when the account itself is backing data, not under test. */
async function apiSignupAndLogin(
  request: APIRequestContext,
  values: { email: string; username: string; pw: string },
): Promise<string> {
  await apiSignup(request, values);
  return apiLogin(request, { email: values.email, pw: values.pw });
}

/** Reads back the id of the account the given token belongs to, the only documented way
 * to learn a user's id (there is no "look up a user's id" endpoint), the same way
 * test_us022_ban_user.py's own tests read `client.get("/auth/me", ...).json()["id"]`. */
async function apiMe(request: APIRequestContext, tok: string): Promise<string> {
  const response = await request.get(`${API_BASE_URL}/auth/me`, {
    headers: { Authorization: `Bearer ${tok}` },
  });
  expect(response.ok(), await response.text()).toBeTruthy();
  const body = await response.json();
  const id: string = body.id;
  return id;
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
 * same pattern test_us021_moderation.py's and us021-moderation.spec.ts's own
 * `apiWaitPhotoReady` use, so the photo is a "ready" one by the time a case's own steps
 * run against it. */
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

/** Reports a target through the documented API, the same way
 * us021-moderation.spec.ts's own `apiReport` builds each case's open report
 * precondition. */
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
 * ready to log in with the given credentials: the same flow us001-us021's specs already
 * use. */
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
 * home feed, the way every case needing an active, real session states it. */
async function loginAndExpectHomeFeed(page: Page, email: string, pw: string) {
  await login(page, email, pw);
  await expect(page.getByText("Photos from the people you follow, newest first.")).toBeVisible({
    timeout: 15_000,
  });
}

/** Signs in as the bootstrap admin through the app's own sign-in screen: the only account
 * this spec signs in through the UI to play the admin, the same pattern
 * us020/us021-*.spec.ts's own `signInAsAdmin` already use. */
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

/** Types the given user id into the moderation queue's "Ban a user by id" field and
 * submits it, then waits for the success confirmation the screen shows
 * (AdminModeration.tsx / AdminModeration.test.tsx's own
 * "[AC-052] bans the user by id and shows the banned confirmation"). */
async function banUserById(page: Page, userId: string): Promise<void> {
  await page.getByLabel("Ban a user by id").fill(userId);
  await page.getByRole("button", { name: "Ban user" }).click();
  await expect(
    page.getByText(
      `User ${userId} is banned. Their sessions have ended and their profile and photos are hidden.`,
    ),
  ).toBeVisible({ timeout: 15_000 });
}

test("TC-151 admin bans a reported user and her profile becomes unreachable to others", async ({
  page,
  request,
  browser,
}) => {
  test.setTimeout(180_000);
  const stamp = shortId();

  // Preconditions: Maria has a public profile with photos, and there is an open report
  // naming her in the moderation queue. Built through the API, since neither Maria's nor
  // the reporter's account is itself under test here. See the file's top comment: the
  // report is built against one of Maria's own photos, the closest the real report API
  // allows to "a report naming Maria", since reporting a user account directly is not a
  // supported target type.
  const mariaUsername = `tc151maria${stamp}`;
  const mariaTok = await apiSignupAndLogin(request, {
    email: `tc151maria+${stamp}@example.com`,
    username: mariaUsername,
    pw: strongPassword(stamp),
  });
  const mariaId = await apiMe(request, mariaTok);
  const photoId = await apiUploadPhoto(request, mariaTok, {
    filename: `tc151-${stamp}.jpg`,
    caption: "Maria's photo",
  });
  await apiWaitPhotoReady(request, mariaTok, photoId);

  const noahUsername = `tc151noah${stamp}`;
  const noahTok = await apiSignupAndLogin(request, {
    email: `tc151noah+${stamp}@example.com`,
    username: noahUsername,
    pw: strongPassword(`${stamp}n`),
  });
  await apiReport(request, noahTok, {
    targetType: "photo",
    targetId: photoId,
    reason: "Reported in connection with Maria",
  });

  // Liam is a regular, signed-in user, made and logged in through the app's own UI in his
  // own browser context, since he carries out the case's own step of opening Maria's
  // profile himself.
  const liamContext = await browser.newContext();
  const liamPage = await liamContext.newPage();
  const liamUsername = `tc151liam${stamp}`;
  const liamEmail = `tc151liam+${stamp}@example.com`;
  const liamPw = strongPassword(`${stamp}l`);
  await signUpAndVerify(liamPage, { username: liamUsername, email: liamEmail, pw: liamPw });
  await loginAndExpectHomeFeed(liamPage, liamEmail, liamPw);

  // Step: admin opens the moderation queue and views the report naming Maria -> the
  // report details are shown.
  await signInAsAdmin(page);
  await openModerationQueue(page);
  await expect(page.getByText(`Photo ${photoId}`, { exact: true })).toBeVisible({
    timeout: 30_000,
  });
  await page.getByText(`Photo ${photoId}`, { exact: true }).click();
  await expect(page.getByText(`by @${noahUsername}`)).toBeVisible();

  // Step: admin selects the option to ban Maria -> a confirmation shows that Maria has
  // been banned.
  await banUserById(page, mariaId);

  // Step: Liam opens Maria's profile page -> it can no longer be found or opened. See
  // the file's top comment: the "Open profile" selector is the only control anywhere in
  // the app that can point the Profile screen at a username other than the signed-in
  // user's own, and it does not list maria's (a freshly made account), so this step is
  // carried out exactly as the case states through that same, only control.
  await liamPage.getByRole("link", { name: "Profile" }).click();
  await liamPage
    .getByLabel("Open profile")
    .selectOption({ label: `@${mariaUsername}` }, { timeout: 10_000 });
  await expect(liamPage.getByText(`@${mariaUsername}`, { exact: true })).toHaveCount(0);

  // Step: Liam tries to view Maria's photo grid -> no photos of hers are shown.
  await expect(liamPage.locator('[data-slot="item"]')).toHaveCount(0);

  await liamContext.close();
});

test("TC-152 banning a user ends her active session", async ({ browser, request }) => {
  test.setTimeout(150_000);
  const stamp = shortId();

  const mariaContext = await browser.newContext();
  const mariaPage = await mariaContext.newPage();
  const mariaUsername = `tc152maria${stamp}`;
  const mariaEmail = `tc152maria+${stamp}@example.com`;
  const mariaPw = strongPassword(stamp);

  // Precondition: Maria is signed in on her own device, currently viewing her home feed,
  // and is not yet banned.
  await signUpAndVerify(mariaPage, { username: mariaUsername, email: mariaEmail, pw: mariaPw });
  await loginAndExpectHomeFeed(mariaPage, mariaEmail, mariaPw);

  // Maria's id is read back through a second, independent login against the API (never
  // through Maria's own UI session), the same documented way test_us022_ban_user.py's own
  // tests look an account's id up through GET /auth/me.
  const mariaTokForId = await apiLogin(request, { email: mariaEmail, pw: mariaPw });
  const mariaId = await apiMe(request, mariaTokForId);

  // Admin bans Maria through the moderation queue's own "Ban a user by id" field, from an
  // independent browser context signed in through the app's own sign-in screen
  // (adminCredentials()), while Maria's own tab and session are left untouched: the same
  // pattern us005-session-security.spec.ts's TC-071 uses to ban a user "mid-session".
  const adminContext = await browser.newContext();
  const adminPage = await adminContext.newPage();
  await signInAsAdmin(adminPage);
  await openModerationQueue(adminPage);

  // Step: admin opens the moderation queue and selects the option to ban Maria -> a
  // confirmation shows that Maria has been banned.
  await banUserById(adminPage, mariaId);
  await adminContext.close();

  // Step: Maria, still on her device, tries to open a protected page such as her account
  // settings -> she is asked to log in again, showing her session has ended. Navigating
  // away and back (both client-side, no reload) remounts the Profile screen and makes it
  // fetch again, which is what surfaces that her session no longer reaches a protected
  // page, the same way us005-session-security.spec.ts's TC-071 and TC-074 check theirs.
  await mariaPage.getByRole("link", { name: "Home feed" }).click({ force: true });
  await mariaPage.getByRole("link", { name: "Profile" }).click({ force: true });

  await expect(mariaPage.getByText("Sign in to Grainline")).toBeVisible();
  await expect(mariaPage.getByRole("button", { name: "Edit profile" })).not.toBeVisible();

  await mariaContext.close();
});

test("TC-154 banned user sees a banned message when trying to log in", async ({
  page,
  request,
  browser,
}) => {
  test.setTimeout(150_000);
  const stamp = shortId();
  const username = `tc154noah${stamp}`;
  const email = `tc154noah+${stamp}@example.com`;
  const pw = strongPassword(stamp);

  // Precondition: Noah's account exists, is verified, and has been banned by an admin
  // before the actual step (a fresh login attempt) runs. There is no way to create an
  // already-banned, already-verified account directly, so this signs him up through the
  // UI, logs him in once through the API to learn his id, then has the admin ban him,
  // the same documented way us005-session-security.spec.ts's TC-072 builds its own,
  // equivalent precondition.
  await signUpAndVerify(page, { username, email, pw });
  const noahTokForId = await apiLogin(request, { email, pw });
  const noahId = await apiMe(request, noahTokForId);

  const adminContext = await browser.newContext();
  const adminPage = await adminContext.newPage();
  await signInAsAdmin(adminPage);
  await openModerationQueue(adminPage);
  await banUserById(adminPage, noahId);
  await adminContext.close();

  // Step: Noah opens the login page and enters his email and password, then submits ->
  // login does not succeed and a message is shown saying the account has been banned.
  const response = await page.goto("/auth");
  expect(response?.ok()).toBeTruthy();
  await page.getByLabel("Email address").fill(email);
  await page.getByLabel("Password").fill(pw);
  await page.getByRole("button", { name: "Sign in" }).last().click();

  await expect(page.getByText("Sign in to Grainline")).toBeVisible();
  await expect(
    page.getByText("Photos from the people you follow, newest first."),
  ).not.toBeVisible();
  await expect(page.getByText(/banned/i)).toBeVisible();
});

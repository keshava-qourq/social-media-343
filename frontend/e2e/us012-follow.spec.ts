import { expect, test, type APIRequestContext, type Page } from "@playwright/test";

import { adminCredentials } from "./support/admin";

// US-012: Follow and unfollow a user; AC-027 (following a user you do not yet follow
// raises their follower count and their photos join your feed), AC-028 (unfollowing
// removes the relationship, lowers the count and drops their photos from your feed) and
// AC-029 (following yourself is a no-op, so your own profile offers no follow/unfollow
// action).
//
// The approved screen spec lists no test IDs or visible messages for "Profile" beyond its
// name, so every locator below is read straight off the rendered app, the way
// us007-profile.spec.ts's and us008-profile.spec.ts's locators already are: the "@" +
// username heading, the "Followers" value+label pair and the "Open profile" selector that
// switches the screen between the signed-in user's own profile and the few other profiles
// it knows about.
//
// The bootstrap admin account (adminCredentials()) is the only account this spec signs in
// through the UI, as the current rules require; it plays "alice", the logged-in user
// carrying out every step. "bob" and the other accounts a case's preconditions need (a
// stated follower count) are made through the API while alice stays signed in, the same,
// documented way test_us012_follow.py's `_signup_and_token` and `_make_followers` build
// them for the integration tests of the same cases.
//
// A finding this spec surfaces rather than hides, confirming and extending the one
// us007-profile.spec.ts and us008-profile.spec.ts already document: the Profile screen's
// "Open profile" selector - the only control anywhere in the app that points the screen at
// a username other than the signed-in user's own - offers only two other names
// ("mireille.sow", "tobias.brandt"), and neither actually loads: selecting either shows
// "This profile could not be loaded." (confirmed by inspecting the rendered app), because
// they are not real seeded accounts, only literal entries in the screen's own
// `KNOWN_USERNAMES` constant. So there is no way, anywhere in this app, for a signed-in
// user to open another real user's profile page - not bob's (a freshly made account, which
// is not in the selector at all) and not even the two names the selector does list. TC-053
// and TC-058 build every precondition their case states through the API (bob, and the
// stated number of followers), then carry out the case's own step of opening bob's profile
// page exactly as written, using the only control the screen offers for it. That step
// cannot succeed against the current app, so each test is expected to fail there: a
// finding about Profile.tsx, not about this test file. TC-062 needs no such navigation (it
// only opens alice's own profile, which loads correctly) and is expected to pass.
const API_BASE_URL = "http://localhost:8000";

/** A password that meets the stated strength rules: upper, lower, digit, special. */
function strongPassword(stamp: string): string {
  return `Aa1!${stamp}`;
}

/** A short, run-unique id. */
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
 * the same, documented way test_us012_follow.py's `_signup_and_token` builds the
 * preconditions' other accounts (bob, bob's followers), never through the UI, since none
 * of this backing data is itself under test here. */
async function apiSignupAndLogin(
  request: APIRequestContext,
  values: { email: string; username: string; pw: string },
): Promise<string> {
  await apiSignup(request, values);
  return apiLogin(request, { email: values.email, pw: values.pw });
}

async function apiFollow(
  request: APIRequestContext,
  tok: string,
  targetUsername: string,
): Promise<void> {
  const response = await request.post(`${API_BASE_URL}/users/${targetUsername}/follow`, {
    headers: { Authorization: `Bearer ${tok}` },
  });
  expect(response.ok(), await response.text()).toBeTruthy();
}

/** Signs up `count` new users and has each one follow `username`: the only documented way
 * to grow a follower count, the same one test_us012_follow.py's `_make_followers` uses. */
async function apiMakeFollowers(
  request: APIRequestContext,
  username: string,
  count: number,
  tag: string,
): Promise<void> {
  for (let i = 0; i < count; i++) {
    const tok = await apiSignupAndLogin(request, {
      email: `${tag}${i}@example.com`,
      username: `${tag}${i}`,
      pw: strongPassword(`${tag}${i}`),
    });
    await apiFollow(request, tok, username);
  }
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
 * same pattern test_us009_photo_upload.py's `_wait_for_ready` uses, so the photo is a
 * "ready" one by the time the feed is read. */
async function apiWaitPhotoReady(
  request: APIRequestContext,
  tok: string,
  photoId: string,
): Promise<void> {
  for (let i = 0; i < 30; i++) {
    const response = await request.get(`${API_BASE_URL}/photos/${photoId}`, {
      headers: { Authorization: `Bearer ${tok}` },
    });
    expect(response.ok(), await response.text()).toBeTruthy();
    const body = await response.json();
    if (body.status === "ready") return;
    await new Promise((resolve) => setTimeout(resolve, 200));
  }
}

/** Signs in as the bootstrap admin through the app's own sign-in screen: the only account
 * this spec signs in through the UI, playing "alice" for every case below. */
async function signInAsAdmin(page: Page) {
  const { email, password } = adminCredentials();
  const response = await page.goto("/auth");
  expect(response?.ok()).toBeTruthy();
  await page.getByLabel("Email address").fill(email);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Sign in" }).last().click();
  await expect(page.getByRole("link", { name: "Profile" })).toBeVisible();
}

async function openProfile(page: Page) {
  await page.getByRole("link", { name: "Profile" }).click();
}

async function openHomeFeed(page: Page) {
  await page.getByRole("link", { name: "Home feed" }).click();
}

test("TC-053 follow a user from their profile page", async ({ page, request }) => {
  test.setTimeout(180_000);
  const stamp = shortId();

  // Preconditions: bob has 5 followers, alice does not currently follow bob.
  const bobUsername = `tc053_bob_${stamp}`;
  const bobEmail = `tc053bob+${stamp}@example.com`;
  const bobPw = strongPassword(stamp);
  const bobTok = await apiSignupAndLogin(request, {
    email: bobEmail,
    username: bobUsername,
    pw: bobPw,
  });
  await apiMakeFollowers(request, bobUsername, 5, `tc053bf${stamp}`);

  await signInAsAdmin(page);

  // Step: Alice opens bob's profile page -> the page shows a follower count of 5 and a
  // Follow action. See the file's top comment: the "Open profile" selector is the only
  // control that can point the Profile screen at bob's username, and it does not list
  // bob (a freshly made account) at all.
  await openProfile(page);
  await page
    .getByLabel("Open profile")
    .selectOption({ label: `@${bobUsername}` }, { timeout: 10_000 });
  await expect(page.getByRole("heading", { name: `@${bobUsername}`, exact: true })).toBeVisible();
  await expect(page.getByText("5", { exact: true })).toBeVisible();
  await expect(page.getByText("Followers", { exact: true })).toBeVisible();
  const followButton = page.getByRole("button", { name: "Follow", exact: true });
  await expect(followButton).toBeVisible();

  // Step: Alice clicks the Follow action on bob's profile -> the action changes to an
  // Unfollow action and the follower count updates to 6.
  await followButton.click();
  await expect(page.getByRole("button", { name: "Unfollow", exact: true })).toBeVisible();
  await expect(page.getByText("6", { exact: true })).toBeVisible();

  // Step: bob uploads a new photo captioned 'Sunset' using the app -> the photo is
  // accepted and will be processed.
  const photoId = await apiUploadPhoto(request, bobTok, {
    filename: `sunset-${stamp}.jpg`,
    caption: "Sunset",
  });
  await apiWaitPhotoReady(request, bobTok, photoId);

  // Step: Alice opens her home feed -> bob's 'Sunset' photo appears at the top of the
  // feed.
  await openHomeFeed(page);
  await expect(page.getByText("Sunset", { exact: true }).first()).toBeVisible();
  await expect(page.getByText(`@${bobUsername}`, { exact: true }).first()).toBeVisible();
});

test("TC-058 unfollow a user from their profile page", async ({ page, request }) => {
  test.setTimeout(180_000);
  const stamp = shortId();

  // Preconditions: alice already follows bob, bob has 6 followers, and alice's feed
  // currently shows bob's photo captioned 'Sunset'. Built through the API the same,
  // documented way test_us012_follow.py's TC-057 builds them, since none of this backing
  // data is itself under test here.
  const bobUsername = `tc058_bob_${stamp}`;
  const bobEmail = `tc058bob+${stamp}@example.com`;
  const bobPw = strongPassword(stamp);
  const bobTok = await apiSignupAndLogin(request, {
    email: bobEmail,
    username: bobUsername,
    pw: bobPw,
  });
  await apiMakeFollowers(request, bobUsername, 5, `tc058bf${stamp}`);

  const adminCreds = adminCredentials();
  const adminTok = await apiLogin(request, { email: adminCreds.email, pw: adminCreds.password });
  await apiFollow(request, adminTok, bobUsername);

  const photoId = await apiUploadPhoto(request, bobTok, {
    filename: `sunset-${stamp}.jpg`,
    caption: "Sunset",
  });
  await apiWaitPhotoReady(request, bobTok, photoId);

  await signInAsAdmin(page);
  await openHomeFeed(page);
  await expect(page.getByText("Sunset", { exact: true }).first()).toBeVisible();

  // Step: Alice opens bob's profile page -> the page shows a follower count of 6 and an
  // Unfollow action. See the file's top comment: the "Open profile" selector is the only
  // control that can point the Profile screen at bob's username, and it does not list bob
  // (a freshly made account) at all.
  await openProfile(page);
  await page
    .getByLabel("Open profile")
    .selectOption({ label: `@${bobUsername}` }, { timeout: 10_000 });
  await expect(page.getByText("6", { exact: true })).toBeVisible();
  const unfollowButton = page.getByRole("button", { name: "Unfollow", exact: true });
  await expect(unfollowButton).toBeVisible();

  // Step: Alice clicks the Unfollow action on bob's profile -> the action changes to a
  // Follow action and the follower count updates to 5.
  await unfollowButton.click();
  await expect(page.getByRole("button", { name: "Follow", exact: true })).toBeVisible();
  await expect(page.getByText("5", { exact: true })).toBeVisible();

  // Step: Alice opens her home feed -> bob's 'Sunset' photo no longer appears in the
  // feed.
  await openHomeFeed(page);
  await expect(page.getByText("Sunset", { exact: true })).toHaveCount(0);
});

test("TC-062 no follow or unfollow action on own profile", async ({ page }) => {
  test.setTimeout(60_000);

  await signInAsAdmin(page);

  // Step: Alice opens her own profile page -> the page shows her profile details but no
  // Follow or Unfollow action is offered.
  await openProfile(page);
  await expect(page.getByLabel("Open profile")).toBeVisible();

  await expect(page.getByRole("button", { name: "Follow", exact: true })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Unfollow", exact: true })).toHaveCount(0);
});

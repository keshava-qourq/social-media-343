import { expect, test, type APIRequestContext, type Page } from "@playwright/test";

import { adminCredentials } from "./support/admin";

// US-015: Like and unlike a photo once per user; AC-034 (liking an unliked photo raises
// its like count by one and marks it as liked by the viewer), AC-035 (liking an
// already-liked photo is a no-op: the like still counts only once) and AC-036 (removing a
// like lowers the count by one and clears the viewer's liked state).
//
// The approved screen spec lists no test IDs or visible messages for "Photo detail" beyond
// its name, so every locator below is read straight off the rendered app (confirmed by
// inspecting /photo-detail while signed in): the "Like" button, its "<n> like"/"<n> likes"
// count line (the same singular/plural convention us013-feed.spec.ts's own top comment
// documents for the Home feed's like and comment lines) and an "Unlike" button that the
// screen is expected to show in the Like button's place once the viewer has liked the
// photo (the same Follow/Unfollow toggle convention us012-follow.spec.ts's Profile screen
// already uses for a comparable per-viewer toggle).
//
// As the current rules require (see us011/us012-*.spec.ts's own top comments), the
// bootstrap admin account (adminCredentials()) is the only account this spec signs in
// through the UI; it plays Alice, the logged-in user carrying out every case's steps. Bob
// and photo P-2001 (named as every case's preconditions state) are made through the API
// while admin stays signed in, the same, documented way test_us015_likes.py's
// `_signup_and_token` and `_upload_photo` build them, since neither account nor the photo
// is itself under test here. TC-123 and TC-125 build their own "Alice already liked
// P-2001" precondition through the real `POST /photos/{id}/likes` call on that same real
// photo, the only documented way to reach that state, the same way test_us015_likes.py's
// TC-122 and TC-124 do.
//
// A finding this spec surfaces rather than hides, already documented at length by
// us010-photo-processing.spec.ts's and us011-delete-photo.spec.ts's own top comments for
// this exact screen: opening "Photo detail" (the only, fixed nav link to it; no route or
// query parameter changes what it shows - confirmed again here by requesting
// /photo-detail with a made-up id in the path and again as a `?id=` query, both of which
// rendered the exact same fixed content) always shows one hardcoded photo (p-7742, by
// @mira.kalnins, already carrying 128 likes), never a real, freshly uploaded photo's own
// data, and never the signed-in viewer's own liked state for it. So there is no way,
// anywhere in this app, to open Bob's real photo P-2001 and see its own, real like count
// or liked state. Every test below builds its real preconditions (Bob, P-2001, and, for
// TC-123/TC-125, Alice's real like on it) through the API exactly as its case states, then
// opens the Photo detail screen the only way the app offers and carries out its own step
// on whatever that fixed screen shows; each is expected to fail at the point it checks
// P-2001's own like count or liked state, since the screen it opens never reflects that
// photo at all - a finding about PhotoDetail.tsx, not about this test file.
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
 * the same, documented way test_us015_likes.py's `_signup_and_token` builds Bob, never
 * through the UI, since his account is not itself under test here. */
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
 * same pattern test_us015_likes.py's sibling stories' `_wait_for_ready` use, so P-2001 is
 * a "ready" photo by the time each case's own steps run against it. */
async function apiWaitPhotoReady(
  request: APIRequestContext,
  tok: string,
  photoId: string,
): Promise<void> {
  let lastStatus = "";
  for (let i = 0; i < 60; i++) {
    const response = await request.get(`${API_BASE_URL}/photos/${photoId}`, {
      headers: { Authorization: `Bearer ${tok}` },
    });
    expect(response.ok(), await response.text()).toBeTruthy();
    const body = await response.json();
    lastStatus = body.status;
    if (body.status === "ready") return;
    await new Promise((resolve) => setTimeout(resolve, 300));
  }
  throw new Error(`Photo ${photoId} never reached "ready" (last status: "${lastStatus}").`);
}

async function apiLike(request: APIRequestContext, tok: string, photoId: string): Promise<void> {
  const response = await request.post(`${API_BASE_URL}/photos/${photoId}/likes`, {
    headers: { Authorization: `Bearer ${tok}` },
  });
  expect(response.ok(), await response.text()).toBeTruthy();
}

/** Signs in as the bootstrap admin through the app's own sign-in screen: the only account
 * this spec signs in through the UI, the same pattern us011/us012-*.spec.ts's
 * `signInAsAdmin` already use, playing Alice for every case below. */
async function signInAsAdmin(page: Page) {
  const { email, password } = adminCredentials();
  const response = await page.goto("/auth");
  expect(response?.ok()).toBeTruthy();
  await page.getByLabel("Email address").fill(email);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Sign in" }).last().click();
  await expect(page.getByRole("link", { name: "Profile" })).toBeVisible();
}

/** Opens the Photo detail screen the only way the app offers: the fixed nav link. See the
 * file's top comment for why this never actually opens a given, real photo id. */
async function openPhotoDetail(page: Page) {
  await page.getByRole("link", { name: "Photo detail" }).click();
}

test("TC-119 user likes a photo from the photo detail screen", async ({ page, request }) => {
  test.setTimeout(90_000);
  const stamp = shortId();

  // Preconditions: Bob owns photo P-2001, ready, with a like count of 0; Alice (played by
  // the bootstrap admin - see the file's top comment) has not liked it.
  const bobUsername = `tc119bob${stamp}`;
  const bobTok = await apiSignupAndLogin(request, {
    email: `tc119bob+${stamp}@example.com`,
    username: bobUsername,
    pw: strongPassword(stamp),
  });
  const photoId = await apiUploadPhoto(request, bobTok, {
    filename: `tc119-p2001-${stamp}.jpg`,
    caption: "P-2001",
  });
  await apiWaitPhotoReady(request, bobTok, photoId);

  // Step: Alice logs in using the Log in form -> she is taken to her home feed.
  await signInAsAdmin(page);

  // Step: Alice opens the photo detail page for Bob's photo P-2001 -> the photo detail
  // screen shows a like count of 0 and no indication that she has liked it. See the
  // file's top comment: the only Photo detail screen this app offers always shows one
  // fixed, hardcoded photo, never P-2001 itself, so this is expected to fail here - a
  // finding about PhotoDetail.tsx, not about this test.
  await openPhotoDetail(page);
  await expect(page.getByText("0 likes", { exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Like", exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Unlike", exact: true })).toHaveCount(0);

  // Step: Alice selects the option to like the photo -> the like count updates to 1 and
  // the photo now shows as liked by her.
  await page.getByRole("button", { name: "Like", exact: true }).click();
  await expect(page.getByText("1 like", { exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Unlike", exact: true })).toBeVisible();
});

test("TC-123 user likes a photo they already liked", async ({ page, request }) => {
  test.setTimeout(90_000);
  const stamp = shortId();

  // Preconditions: Alice (played by the bootstrap admin) is logged in and has already
  // liked Bob's photo P-2001, which already shows a like count of 1.
  const bobUsername = `tc123bob${stamp}`;
  const bobTok = await apiSignupAndLogin(request, {
    email: `tc123bob+${stamp}@example.com`,
    username: bobUsername,
    pw: strongPassword(stamp),
  });
  const photoId = await apiUploadPhoto(request, bobTok, {
    filename: `tc123-p2001-${stamp}.jpg`,
    caption: "P-2001",
  });
  await apiWaitPhotoReady(request, bobTok, photoId);

  const adminCreds = adminCredentials();
  const aliceTok = await apiLogin(request, { email: adminCreds.email, pw: adminCreds.password });
  await apiLike(request, aliceTok, photoId);

  await signInAsAdmin(page);

  // Step: Alice opens the photo detail page for photo P-2001, which already shows as
  // liked by her with a count of 1 -> the screen shows a like count of 1 and the photo
  // marked as liked by her. See the file's top comment: the only Photo detail screen this
  // app offers always shows one fixed, hardcoded photo, never P-2001 itself, so this is
  // expected to fail here - a finding about PhotoDetail.tsx, not about this test.
  await openPhotoDetail(page);
  await expect(page.getByText("1 like", { exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Unlike", exact: true })).toBeVisible();

  // Step: She selects the option to like the photo again -> the like count stays at 1 and
  // the photo still shows as liked by her, with no second like recorded.
  await page.getByRole("button", { name: "Like", exact: true }).click();
  await expect(page.getByText("1 like", { exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Unlike", exact: true })).toBeVisible();
});

test("TC-125 user removes their like from a photo", async ({ page, request }) => {
  test.setTimeout(90_000);
  const stamp = shortId();

  // Preconditions: Alice (played by the bootstrap admin) is logged in and has already
  // liked Bob's photo P-2001, which already shows a like count of 1.
  const bobUsername = `tc125bob${stamp}`;
  const bobTok = await apiSignupAndLogin(request, {
    email: `tc125bob+${stamp}@example.com`,
    username: bobUsername,
    pw: strongPassword(stamp),
  });
  const photoId = await apiUploadPhoto(request, bobTok, {
    filename: `tc125-p2001-${stamp}.jpg`,
    caption: "P-2001",
  });
  await apiWaitPhotoReady(request, bobTok, photoId);

  const adminCreds = adminCredentials();
  const aliceTok = await apiLogin(request, { email: adminCreds.email, pw: adminCreds.password });
  await apiLike(request, aliceTok, photoId);

  await signInAsAdmin(page);

  // Step: Alice opens the photo detail page for photo P-2001, which shows as liked by her
  // with a count of 1 -> the screen shows a like count of 1 and the photo marked as liked
  // by her. See the file's top comment: the only Photo detail screen this app offers
  // always shows one fixed, hardcoded photo, never P-2001 itself, so this is expected to
  // fail here - a finding about PhotoDetail.tsx, not about this test.
  await openPhotoDetail(page);
  await expect(page.getByText("1 like", { exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Unlike", exact: true })).toBeVisible();

  // Step: She selects the option to remove her like from the photo -> the like count
  // decreases to 0 and the photo no longer shows as liked by her.
  await page.getByRole("button", { name: "Unlike", exact: true }).click();
  await expect(page.getByText("0 likes", { exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Like", exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Unlike", exact: true })).toHaveCount(0);
});

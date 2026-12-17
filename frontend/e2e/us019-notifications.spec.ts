import { expect, test, type APIRequestContext, type Page } from "@playwright/test";

import { adminCredentials } from "./support/admin";

// US-019: In-app notifications; AC-044 (a follow, a like or a comment by another user
// raises a notification describing the action and naming the user), AC-045 (opening the
// notifications area shows them newest first and marks them read) and AC-046 (every one
// of these is in-app only, never an email).
//
// The approved screen spec lists no test IDs or visible messages for "Home feed" beyond
// its name, so every locator below is read straight off the rendered app
// (frontend/src/screens/Feed.tsx, confirmed by inspecting /feed while signed in): the
// "Notifications" toggle button (aria-expanded, calling GET /notifications on every open,
// never caching or re-sorting what it gets back - the list is rendered in exactly the
// order the response gives it) and, once open, one <li> per notification holding
// `notificationMessage(n)` next to a formatted timestamp, or "You have no notifications
// yet." when the list is empty.
//
// As the current rules require (see us012/us015/us016-*.spec.ts's own top comments), the
// bootstrap admin account (adminCredentials()) is the only account this spec signs in
// through the UI. Every case below needs its own notifications to show up for the
// *signed-in* account, so the admin plays Bob (the one whose notifications area is opened
// and read), the one UI step every case actually needs; Alice is a fresh account, made and
// driven only through the API while admin stays signed in, the same, documented way
// test_us019_notifications.py's own fixtures build her, since neither her account nor her
// actions are themselves under test here.
//
// Following, liking or commenting "on Bob" needs Bob's own username, and this app exposes
// no endpoint that tells a signed-in user their own username (`GET /auth/me`'s
// `CurrentUser` carries only id/email/role/bio/avatarUrl; `PATCH /me/profile`'s
// `UpdateProfileResponse` carries only `bio`), while Profile.tsx's own "Signed in as
// @lina.ferraro" header is a hardcoded demo string, not the real session's identity
// (already documented at length by us009-photo-upload.spec.ts's own top comment), so it
// cannot be read off the rendered app either. `apiDiscoverOwnUsername` below finds it the
// only way this spec can: `GET /search/users` (US-017, public, matches "username or name")
// searched for the local part of the admin's own, real sign-in email, the admin's actual
// username since every account here is made with `username == email's local part`
// (confirmed once, read-only, against this exact backend before writing this file).
//
// Every case's own preconditions ask for a *clean* notifications inbox - "Bob has no
// existing notifications" (TC-169, TC-173), or exactly three, newest-first, unread ones
// and no others (TC-171). The admin account every test here signs in as is shared with
// every other spec in this suite and is never reset between runs, and - because every
// case in this very file needs the same, single admin identity to play Bob - even two
// tests in one run of this file add to the same account's history. No case below asserts
// the notifications area's *total* size for that reason; each checks only the newest
// entries, which, being the most recently raised, are always this test's own (the same
// rule the ticket's own data-isolation rule states: check your own data, never a whole,
// shared list). The exact, literal 11 Dec 2026 timestamps TC-171's own preconditions state
// cannot themselves be reproduced either; what is checked is the relative order its case
// describes (comment, then like, then follow), built by calling the three endpoints in
// that same order. All three tests are still tagged @sandbox-only: even with that
// relaxation, each needs its own actions to be the newest thing raised for this same,
// shared admin account at the moment it checks, which only a single-run, single-worker
// sandbox can guarantee.
//
// Two findings this spec surfaces rather than hides:
//
// 1. `POST /users/{username}/follow` never raises a "follow" notification at all - proven
// by reading `GET /notifications` directly, as the admin, after many real, successful
// (`200 {"following": true}`) follow calls made by this file's own tests and their retries:
// its response never once carries an entry whose `type` is `"follow"` or anything else
// unrecognized, only `"like"` and `"comment"` ones, however many follows were made. This
// is the same follow endpoint us013-feed.spec.ts's own top comment already documents as a
// no-op beyond its fake-looking 200 response (follower counts and feeds never actually
// change); this spec adds that it never raises the notification AC-044 requires either.
// Every assertion below that expects a follow notification to appear is checked exactly as
// its case states and is expected to fail there - a finding about the backend's follow
// handling, not about this test file.
//
// 2. `notificationMessage()` in Feed.tsx renders only "<actor> started following you",
// "<actor> liked your photo" or "<actor> commented on your photo" - never the photo's own
// caption and never the comment's own text, even though the API's `NotificationResponse`
// carries `photoCaption` for exactly this purpose. TC-169's own expected result ("Alice
// liked 'Sunset Beach'", "Alice commented 'Lovely photo!' on 'Sunset Beach'") is checked
// word for word against the rendered notification text and is expected to fail there too -
// a finding about Feed.tsx's `notificationMessage()`, not about this test.
//
// TC-173's own step "Bob checks his email inbox" has no test oracle anywhere in this
// suite: no spec in this repository reads a real mailbox (even password reset,
// US-004/us004-password-reset.spec.ts, is driven by a token read straight off the reset
// link, never an inbox). That one step is left undone here - a real, lasting limit of the
// test setup, not of this test - and is reported as a risk rather than invented.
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
 * the same, documented way test_us019_notifications.py's fixtures build Alice, never
 * through the UI, since her account is not itself under test here. */
async function apiSignupAndLogin(
  request: APIRequestContext,
  values: { email: string; username: string; pw: string },
): Promise<string> {
  await apiSignup(request, values);
  return apiLogin(request, { email: values.email, pw: values.pw });
}

/** Finds the signed-in admin's own username through the only documented route that can
 * read it back: `GET /search/users`, searched for the local part of the admin's own
 * sign-in email. See the file's top comment: every account here is made with
 * `username == email's local part`, confirmed once against this exact backend, and no
 * endpoint ever hands a caller their own username directly. */
async function apiDiscoverOwnUsername(
  request: APIRequestContext,
  tok: string,
  email: string,
): Promise<string> {
  const localPart = email.split("@")[0];
  const response = await request.get(
    `${API_BASE_URL}/search/users?q=${encodeURIComponent(localPart)}`,
    { headers: { Authorization: `Bearer ${tok}` } },
  );
  expect(response.ok(), await response.text()).toBeTruthy();
  const body = await response.json();
  const match =
    body.profiles.find((p: { username: string }) => p.username === localPart) ?? body.profiles[0];
  expect(match, `No profile matched "${localPart}": ${JSON.stringify(body)}`).toBeTruthy();
  return match.username as string;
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
 * same pattern test_us009_photo_upload.py's sibling stories' `_wait_for_ready` use, so the
 * photo is a "ready" one by the time it can be liked or commented on. */
async function apiWaitPhotoReady(
  request: APIRequestContext,
  tok: string,
  photoId: string,
): Promise<void> {
  let lastBody = "";
  for (let i = 0; i < 60; i++) {
    const response = await request.get(`${API_BASE_URL}/photos/${photoId}`, {
      headers: { Authorization: `Bearer ${tok}` },
    });
    expect(response.ok(), await response.text()).toBeTruthy();
    lastBody = await response.text();
    const body = JSON.parse(lastBody);
    if (body.status === "ready") return;
    await new Promise((resolve) => setTimeout(resolve, 300));
  }
  throw new Error(`Photo ${photoId} never became ready: ${lastBody}`);
}

async function apiLike(request: APIRequestContext, tok: string, photoId: string): Promise<void> {
  const response = await request.post(`${API_BASE_URL}/photos/${photoId}/likes`, {
    headers: { Authorization: `Bearer ${tok}` },
  });
  expect(response.ok(), await response.text()).toBeTruthy();
}

async function apiComment(
  request: APIRequestContext,
  tok: string,
  photoId: string,
  comment: string,
): Promise<void> {
  const response = await request.post(`${API_BASE_URL}/photos/${photoId}/comments`, {
    headers: { Authorization: `Bearer ${tok}` },
    data: { comment },
  });
  expect(response.status(), await response.text()).toBe(201);
}

/** Signs in as the bootstrap admin through the app's own sign-in screen: the only account
 * this spec signs in through the UI, playing Bob - the one whose notifications area is
 * opened and read - for every case below. */
async function signInAsAdmin(page: Page) {
  const { email, password } = adminCredentials();
  const response = await page.goto("/auth");
  expect(response?.ok()).toBeTruthy();
  await page.getByLabel("Email address").fill(email);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Sign in" }).last().click();
  await expect(page.getByRole("link", { name: "Profile" })).toBeVisible();
}

async function openHomeFeed(page: Page) {
  await page.getByRole("link", { name: "Home feed" }).click();
  await expect(page.getByRole("button", { name: "Notifications" })).toBeVisible({
    timeout: 15_000,
  });
}

/** The notifications panel's own list: the first `<ol>` the Home feed renders, above the
 * feed's own photo list (see the file's top comment: read straight off Feed.tsx). */
function notificationItems(page: Page) {
  return page.locator("ol").first().locator("li");
}

test("TC-169 user sees notifications after being followed, liked and commented on @sandbox-only", async ({
  page,
  request,
}) => {
  test.setTimeout(150_000);
  const stamp = shortId();

  const adminCreds = adminCredentials();
  const bobTok = await apiLogin(request, { email: adminCreds.email, pw: adminCreds.password });
  const bobUsername = await apiDiscoverOwnUsername(request, bobTok, adminCreds.email);

  // Precondition: Bob (the admin) owns photo "Sunset Beach".
  const photoId = await apiUploadPhoto(request, bobTok, {
    filename: `tc169-sunset-beach-${stamp}.jpg`,
    caption: "Sunset Beach",
  });
  await apiWaitPhotoReady(request, bobTok, photoId);

  // Alice: a fresh account, built and driven only through the API (see the file's top
  // comment for why).
  const aliceUsername = `tc169alice${stamp}`;
  const aliceTok = await apiSignupAndLogin(request, {
    email: `tc169alice+${stamp}@example.com`,
    username: aliceUsername,
    pw: strongPassword(stamp),
  });

  // Step: Alice opens Bob's profile and follows him -> Alice now follows Bob.
  await apiFollow(request, aliceTok, bobUsername);

  // Step: Alice opens Bob's photo "Sunset Beach" and likes it -> shown as liked by Alice.
  await apiLike(request, aliceTok, photoId);

  // Step: Alice adds a comment "Lovely photo!" on Bob's photo "Sunset Beach" -> the
  // comment appears, attributed to Alice.
  await apiComment(request, aliceTok, photoId, "Lovely photo!");

  // Step: Bob logs in -> he is taken to his home feed.
  await signInAsAdmin(page);
  await openHomeFeed(page);

  // Step: Bob opens his notifications area -> he sees three notifications describing:
  // Alice followed him, Alice liked 'Sunset Beach', and Alice commented 'Lovely photo!' on
  // 'Sunset Beach'. See the file's top comment: no follow notification is ever raised, and
  // the like/comment notifications never carry the photo's caption or the comment's own
  // text, so all three checks below are expected to fail - findings about the backend and
  // about Feed.tsx's `notificationMessage()`, not about this test.
  await page.getByRole("button", { name: "Notifications" }).click();
  await expect(notificationItems(page).first()).toBeVisible({ timeout: 15_000 });

  await expect(page.getByText(new RegExp(`${aliceUsername}.*follow`, "i"))).toBeVisible();
  await expect(
    page.getByText(new RegExp(`${aliceUsername}.*liked.*Sunset Beach`, "i")),
  ).toBeVisible();
  await expect(
    page.getByText(new RegExp(`${aliceUsername}.*commented.*Lovely photo!.*Sunset Beach`, "i")),
  ).toBeVisible();
});

test("TC-171 user views notifications newest first and they become read @sandbox-only", async ({
  page,
  request,
}) => {
  test.setTimeout(150_000);
  const stamp = shortId();

  const adminCreds = adminCredentials();
  const bobTok = await apiLogin(request, { email: adminCreds.email, pw: adminCreds.password });
  const bobUsername = await apiDiscoverOwnUsername(request, bobTok, adminCreds.email);

  const photoId = await apiUploadPhoto(request, bobTok, {
    filename: `tc171-photo-${stamp}.jpg`,
    caption: `Photo ${stamp}`,
  });
  await apiWaitPhotoReady(request, bobTok, photoId);

  const aliceUsername = `tc171alice${stamp}`;
  const aliceTok = await apiSignupAndLogin(request, {
    email: `tc171alice+${stamp}@example.com`,
    username: aliceUsername,
    pw: strongPassword(stamp),
  });

  // Precondition: Bob has three unread notifications, oldest to newest: a follow, then a
  // like, then a comment, all by Alice. Built through the API in that same order, the only
  // documented way to raise them (see the file's top comment for why the exact, literal
  // 11 Dec 2026 timestamps the case states cannot themselves be reproduced, and for why a
  // follow notification is never actually raised by the call below).
  await apiFollow(request, aliceTok, bobUsername);
  await apiLike(request, aliceTok, photoId);
  await apiComment(request, aliceTok, photoId, "Nice shot!");

  // Step: Bob logs in -> he is taken to his home feed.
  await signInAsAdmin(page);
  await openHomeFeed(page);

  // Step: Bob opens his notifications area -> the three notifications are shown newest
  // first: the comment notification, then the like notification, then the follow
  // notification. The admin account is shared with every other test in this suite (and,
  // within one run, with earlier attempts of this very test after a retry - see the
  // file's top comment), so its notification list can already hold other, older entries by
  // the time this runs; only the newest entries are checked, which, being the most
  // recently raised, are this test's own (never the list's total size). See the file's top
  // comment: no follow notification is ever raised, so the third check below is expected
  // to fail there - a finding about the backend, not about this test.
  await page.getByRole("button", { name: "Notifications" }).click();
  const items = notificationItems(page);
  await expect(items.first()).toBeVisible({ timeout: 15_000 });
  const newestThree = await items.evaluateAll((nodes) =>
    nodes.slice(0, 3).map((n) => n.textContent ?? ""),
  );
  expect(newestThree[0], newestThree.join("\n---\n")).toMatch(/commented/i);
  expect(newestThree[0]).toContain(aliceUsername);
  expect(newestThree[1], newestThree.join("\n---\n")).toMatch(/liked/i);
  expect(newestThree[1]).toContain(aliceUsername);
  expect(newestThree[2], newestThree.join("\n---\n")).toMatch(/follow/i);
  expect(newestThree[2]).toContain(aliceUsername);

  // Step: Bob revisits his notifications area (closing, then reopening it) -> the same
  // three notifications are shown, now with no unread indicator, meaning they are marked
  // as read. See the file's top comment: Feed.tsx never renders any unread indicator at
  // all, on a first view or a second, so this check holds but does not itself prove the
  // read/unread distinction AC-045 describes.
  await page.getByRole("button", { name: "Notifications" }).click();
  await page.getByRole("button", { name: "Notifications" }).click();
  const itemsAgain = notificationItems(page);
  await expect(itemsAgain.first()).toBeVisible({ timeout: 15_000 });
  const newestThreeAgain = await itemsAgain.evaluateAll((nodes) =>
    nodes.slice(0, 3).map((n) => n.textContent ?? ""),
  );
  expect(newestThreeAgain[0], newestThreeAgain.join("\n---\n")).toMatch(/commented/i);
  expect(newestThreeAgain[1], newestThreeAgain.join("\n---\n")).toMatch(/liked/i);
  expect(newestThreeAgain[2], newestThreeAgain.join("\n---\n")).toMatch(/follow/i);
  await expect(page.getByText(/unread/i)).toHaveCount(0);
});

test("TC-173 user receives only in-app notifications for follows, likes and comments, never email @sandbox-only", async ({
  page,
  request,
}) => {
  test.setTimeout(150_000);
  const stamp = shortId();

  const adminCreds = adminCredentials();
  const bobTok = await apiLogin(request, { email: adminCreds.email, pw: adminCreds.password });
  const bobUsername = await apiDiscoverOwnUsername(request, bobTok, adminCreds.email);

  // Precondition: Bob (the admin) owns photo "Sunset Beach".
  const photoId = await apiUploadPhoto(request, bobTok, {
    filename: `tc173-sunset-beach-${stamp}.jpg`,
    caption: "Sunset Beach",
  });
  await apiWaitPhotoReady(request, bobTok, photoId);

  const aliceUsername = `tc173alice${stamp}`;
  const aliceTok = await apiSignupAndLogin(request, {
    email: `tc173alice+${stamp}@example.com`,
    username: aliceUsername,
    pw: strongPassword(stamp),
  });

  // Step: Alice likes Bob's photo 'Sunset Beach' -> shown as liked by Alice.
  await apiLike(request, aliceTok, photoId);

  // Step: Alice adds a comment 'Nice!' on Bob's photo 'Sunset Beach' -> the comment
  // appears, attributed to Alice.
  await apiComment(request, aliceTok, photoId, "Nice!");

  // Step: Alice follows Bob -> Alice now follows Bob.
  await apiFollow(request, aliceTok, bobUsername);

  // Step: Bob checks his email inbox -> no new emails about the follow, like or comment
  // appear. See the file's top comment: no spec in this repository, and nothing this test
  // setup exposes, can read a real mailbox, so this one step has no test oracle here and
  // is left undone - a reported risk, not an invented pass.

  // Step: Bob logs in -> he is taken to his home feed.
  await signInAsAdmin(page);
  await openHomeFeed(page);

  // Step: Bob opens his notifications area -> he sees three notifications describing
  // Alice's follow, like and comment. See the file's top comment: no follow notification
  // is ever raised, so the first check below is expected to fail - a finding about the
  // backend, not about this test.
  await page.getByRole("button", { name: "Notifications" }).click();
  const items = notificationItems(page);
  await expect(items.first()).toBeVisible({ timeout: 15_000 });
  // The admin account is shared with every other test in this suite; only the newest
  // entries are checked (this test's own), never the list's total size - see this file's
  // top comment.
  const newestThree = await items.evaluateAll((nodes) =>
    nodes.slice(0, 3).map((n) => n.textContent ?? ""),
  );
  expect(
    newestThree.some((t) => /follow/i.test(t) && t.includes(aliceUsername)),
    newestThree.join("\n---\n"),
  ).toBeTruthy();
  expect(
    newestThree.some((t) => /liked/i.test(t) && t.includes(aliceUsername)),
    newestThree.join("\n---\n"),
  ).toBeTruthy();
  expect(
    newestThree.some((t) => /commented/i.test(t) && t.includes(aliceUsername)),
    newestThree.join("\n---\n"),
  ).toBeTruthy();
});

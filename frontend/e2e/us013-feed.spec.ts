import { expect, test, type APIRequestContext, type Page } from "@playwright/test";

import { adminCredentials } from "./support/admin";

// US-013: View my home feed; AC-030 (the home feed shows the photos of the people the
// signed-in user follows, newest first, each with its caption, like count and comment
// count) and AC-031 (an empty-state message prompts the caller to find and follow users
// when there is nothing to show, whether because they follow no one or because the people
// they follow have not posted).
//
// The approved screen spec lists no test IDs or visible messages for "Home feed" beyond
// its name, so every locator below is read straight off the rendered app
// (frontend/src/screens/Feed.tsx), the way us007/us008/us009/us012-*.spec.ts's locators
// already are: the "Home feed" nav link, the "Photos from the people you follow, newest
// first." subtitle, one <article> per photo in the feed list (each holding its author's
// username next to its caption, a "<n> like"/"<n> likes" line and a "<n>
// comment"/"<n> comments" line), and the empty-state panel's message (always the backend's
// own `emptyStateMessage`, "Find and follow people to see their photos here." once a
// caller follows no one or everyone they follow has posted nothing) with its "Find people
// to follow" action.
//
// The API spec (frontend/src/api/openapi.json) also carries this release's `POST
// /photos/{id}/likes` and `POST /photos/{id}/comments` endpoints (US-015, US-016), unlike
// at US-013's own sprint (see test_us013_feed.py's own note about that gap): TC-086 uses
// them to give the two photos the exact like and comment counts its case states, rather
// than leaving every freshly uploaded photo at zero of each.
//
// The bootstrap admin account (adminCredentials()) is the only account this spec signs in
// through the UI, as the current rules require; it plays the logged-in user carrying out
// every case's steps ("alice" in TC-086, "dana" in TC-089 and TC-090). Every other account
// a case's preconditions need (bob, carol, eve) is made through the API while admin stays
// signed in, the same, documented way test_us012_follow.py's and test_us013_feed.py's
// `_signup_and_token` build them, since none of this backing data is itself under test
// here.
//
// TC-089 and TC-090 both need the admin account to follow, at the moment the case's own
// step runs, exactly what their precondition states - no one at all for TC-089, only a
// user with zero photos for TC-090 - with the feed then showing no photos whatsoever. The
// admin account is shared with every other spec in this suite and is never reset between
// runs (us012-follow.spec.ts's TC-053, for one, permanently leaves it following a user who
// has posted); on the shared staging database the admin account that reaches these two
// cases can already follow other users with photos from earlier runs, which this test has
// no way to undo and which would show up in the feed alongside (or instead of) the
// empty-state message the case expects. Both cases are tagged @sandbox-only for that
// reason, the same way the ticket's own empty/exact-starting-state rule describes.
//
// A finding this spec surfaces rather than hides: as deployed in this sandbox, `POST
// /users/{username}/follow` answers 200 with `{"username": ..., "following": true}` for
// any caller (confirmed both for the admin account and for a brand-new, otherwise
// unrelated account), yet a follow-up `GET /users/{username}` for the followed account
// keeps reading `followerCount: 0`, and `GET /feed` for the follower keeps reading
// `{"photos": [], ...}` - the empty-state response - even once both followed accounts
// have a photo whose own `GET /photos/{id}` has read `"status": "ready"` at least once.
// This contradicts AC-027 and this same release's own test_us012_follow.py (which expects
// `followerCount` to rise by one per follow) and leaves TC-086 unable to pass: the feed
// Alice is asked to read never carries Bob's or Carol's photos no matter how long this
// test waits, because the follow it depends on never takes visible effect. TC-086 is kept
// exactly as its case states; see `checks_not_green` for how it currently fails.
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
 * the same, documented way test_us013_feed.py's `_signup_and_token` builds the
 * preconditions' other accounts (bob, carol, eve, the various likers), never through the
 * UI, since none of this backing data is itself under test here. */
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
 * same pattern test_us009_photo_upload.py's and test_us013_feed.py's `_wait_for_ready` /
 * `_wait_for_feed_photo` use, so each photo is a "ready" one, visible in the feed, by the
 * time the UI reads it. */
async function apiWaitPhotoReady(
  request: APIRequestContext,
  tok: string,
  photoId: string,
): Promise<void> {
  let lastBody = "";
  for (let i = 0; i < 150; i++) {
    const response = await request.get(`${API_BASE_URL}/photos/${photoId}`, {
      headers: { Authorization: `Bearer ${tok}` },
    });
    expect(response.ok(), await response.text()).toBeTruthy();
    lastBody = await response.text();
    const body = JSON.parse(lastBody);
    if (body.status === "ready") return;
    await new Promise((resolve) => setTimeout(resolve, 400));
  }
  throw new Error(`Photo ${photoId} never became ready: ${lastBody}`);
}

async function apiLike(request: APIRequestContext, tok: string, photoId: string): Promise<void> {
  const response = await request.post(`${API_BASE_URL}/photos/${photoId}/likes`, {
    headers: { Authorization: `Bearer ${tok}` },
  });
  expect(response.ok(), await response.text()).toBeTruthy();
}

/** Signs up `count` new users and has each one like `photoId`: the only documented way to
 * grow a photo's like count by more than one, since liking is once per user (AC-035). */
async function apiMakeLikers(
  request: APIRequestContext,
  photoId: string,
  count: number,
  tag: string,
): Promise<void> {
  for (let i = 0; i < count; i++) {
    const tok = await apiSignupAndLogin(request, {
      email: `${tag}${i}@example.com`,
      username: `${tag}${i}`,
      pw: strongPassword(`${tag}${i}`),
    });
    await apiLike(request, tok, photoId);
  }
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
 * this spec signs in through the UI, playing the logged-in user for every case below. */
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
  await expect(page.getByText("Photos from the people you follow, newest first.")).toBeVisible({
    timeout: 15_000,
  });
}

test("TC-086 logged-in user sees followed users' photos newest first on home feed", async ({
  page,
  request,
}) => {
  test.setTimeout(180_000);
  const stamp = shortId();

  const bobUsername = `tc086b${stamp}`;
  const bobTok = await apiSignupAndLogin(request, {
    email: `tc086bob+${stamp}@example.com`,
    username: bobUsername,
    pw: strongPassword(stamp),
  });

  const carolUsername = `tc086c${stamp}`;
  const carolTok = await apiSignupAndLogin(request, {
    email: `tc086carol+${stamp}@example.com`,
    username: carolUsername,
    pw: strongPassword(`${stamp}c`),
  });

  const adminCreds = adminCredentials();
  const adminTok = await apiLogin(request, { email: adminCreds.email, pw: adminCreds.password });

  // Preconditions: Alice (the admin, played through the UI below) follows Bob and Carol.
  await apiFollow(request, adminTok, bobUsername);
  await apiFollow(request, adminTok, carolUsername);

  // Precondition: Bob posted a photo captioned 'Sunset walk' earlier, with 3 likes and 1
  // comment.
  const bobPhotoId = await apiUploadPhoto(request, bobTok, {
    filename: `tc086-sunset-${stamp}.jpg`,
    caption: "Sunset walk",
  });
  await apiWaitPhotoReady(request, bobTok, bobPhotoId);
  await apiMakeLikers(request, bobPhotoId, 3, `tc086bl${stamp}`);
  const bobCommenterTok = await apiSignupAndLogin(request, {
    email: `tc086bc+${stamp}@example.com`,
    username: `tc086bc${stamp}`,
    pw: strongPassword(`${stamp}bc`),
  });
  await apiComment(request, bobCommenterTok, bobPhotoId, "Great shot!");

  // Precondition: Carol posted a photo captioned 'Morning coffee' after Bob's, with 5
  // likes and 0 comments.
  const carolPhotoId = await apiUploadPhoto(request, carolTok, {
    filename: `tc086-coffee-${stamp}.jpg`,
    caption: "Morning coffee",
  });
  await apiWaitPhotoReady(request, carolTok, carolPhotoId);
  await apiMakeLikers(request, carolPhotoId, 5, `tc086cl${stamp}`);

  // Step: Alice opens the login screen and logs in -> she is taken to her home feed.
  await signInAsAdmin(page);

  // Step: Alice looks at her home feed -> Carol's 'Morning coffee' photo (5 likes, 0
  // comments) is shown above Bob's 'Sunset walk' photo (3 likes, 1 comment): newest-first
  // order, with caption, like count and comment count visible for each.
  await openHomeFeed(page);

  const cards = page.locator("article");
  const bobCard = cards.filter({ hasText: "Sunset walk" });
  const carolCard = cards.filter({ hasText: "Morning coffee" });
  await expect(bobCard).toBeVisible();
  await expect(carolCard).toBeVisible();

  await expect(bobCard.getByText("3 likes")).toBeVisible();
  await expect(bobCard.getByText("1 comment", { exact: true })).toBeVisible();
  await expect(carolCard.getByText("5 likes")).toBeVisible();
  await expect(carolCard.getByText("0 comments")).toBeVisible();

  const cardTexts = await cards.allTextContents();
  const carolIndex = cardTexts.findIndex((text) => text.includes("Morning coffee"));
  const bobIndex = cardTexts.findIndex((text) => text.includes("Sunset walk"));
  expect(carolIndex, cardTexts.join("\n---\n")).toBeGreaterThanOrEqual(0);
  expect(bobIndex, cardTexts.join("\n---\n")).toBeGreaterThanOrEqual(0);
  expect(carolIndex, cardTexts.join("\n---\n")).toBeLessThan(bobIndex);
});

test("TC-089 home feed shows empty-state message when following no one @sandbox-only", async ({
  page,
}) => {
  test.setTimeout(60_000);

  // Precondition: Dana (the admin, played through the UI below) follows no one. See the
  // file's top comment for why this only holds reliably on a clean, sandbox database.

  // Step: Dana opens the login screen and logs in -> she is taken to her home feed.
  await signInAsAdmin(page);

  // Step: Dana looks at her home feed -> an empty-state message prompts her to find and
  // follow users, and no photos are displayed.
  await openHomeFeed(page);
  await expect(page.getByText("Find and follow people to see their photos here.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Find people to follow" })).toBeVisible();
  await expect(page.locator("article")).toHaveCount(0);
});

test("TC-090 home feed shows empty-state message when followed users have no photos @sandbox-only", async ({
  page,
  request,
}) => {
  test.setTimeout(60_000);
  const stamp = shortId();

  // Precondition: Dana (the admin, played through the UI below) follows Eve, who has not
  // posted any photos. See the file's top comment for why Dana following nobody else with
  // photos only holds reliably on a clean, sandbox database.
  const eveUsername = `tc090e${stamp}`;
  await apiSignup(request, {
    email: `tc090eve+${stamp}@example.com`,
    username: eveUsername,
    pw: strongPassword(stamp),
  });

  const adminCreds = adminCredentials();
  const adminTok = await apiLogin(request, { email: adminCreds.email, pw: adminCreds.password });
  await apiFollow(request, adminTok, eveUsername);

  // Step: Dana opens the login screen and logs in -> she is taken to her home feed.
  await signInAsAdmin(page);

  // Step: Dana looks at her home feed -> an empty-state message prompts her to find and
  // follow users, and no photos are displayed, even though she already follows someone,
  // because Eve has no photos.
  await openHomeFeed(page);
  await expect(page.getByText("Find and follow people to see their photos here.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Find people to follow" })).toBeVisible();
  await expect(page.locator("article")).toHaveCount(0);
});

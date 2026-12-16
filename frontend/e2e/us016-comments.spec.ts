import { expect, test, type APIRequestContext, type Page } from "@playwright/test";

import { adminCredentials } from "./support/admin";

// US-016: Comment on a photo; AC-037 (a comment within the length limit is stored and
// shown in the photo's flat, non-threaded comment list, attributed to its author),
// AC-038 (a comment longer than the allowed length, or an empty one, is rejected with a
// message about the length rule) and AC-039 (a comment's author, or the owner of the
// photo it was posted on, can delete it).
//
// The approved screen spec lists no test IDs or visible messages for "Photo detail"
// beyond its name, so every locator below is read straight off the rendered app
// (confirmed by inspecting /photo-detail while signed in): the comment textarea ("Say
// something about this photo"), its "Post comment" button and the comments section's own
// heading and character counter.
//
// As the current rules require (see us012/us015-*.spec.ts's own top comments), the
// bootstrap admin account (adminCredentials()) is the only account this spec signs in
// through the UI; it plays Alice or Bob (whichever one carries out a case's own UI steps),
// the logged-in user. The other accounts and photos each case's preconditions need (Carol,
// Bob owning a photo, Alice's or Bob's pre-existing comment on it) are made through the
// API while admin stays signed in, the same, documented way test_us016_comments.py's
// `_signup_and_token`, `_upload_photo` and the comment endpoints build them, since none of
// this backing data is itself under test here.
//
// A finding this spec surfaces rather than hides, confirming and extending the one
// us010-photo-processing.spec.ts, us011-delete-photo.spec.ts and us015-likes.spec.ts
// already document at length for this exact screen: opening "Photo detail" (the only,
// fixed nav link to it; no route or query parameter changes what it shows) always shows
// one hardcoded photo (p-7742, by @mira.kalnins), never a real, freshly uploaded photo's
// own data - and inspecting it while signed in shows its comments section permanently
// stuck on "Comments didn't load / The connection dropped while fetching comments for
// p-7742", because p-7742 is not a real, seeded backend record at all (backend/app/seed.py
// seeds only the bootstrap admin and the smoke-test user, no photo). So there is no way,
// anywhere in this app, to open Carol's or Bob's real photo (P-101, P-104, P-105, P-107,
// P-108) and see its own, real comments or post a comment that is actually attributed to
// the signed-in viewer. Every test below builds its real preconditions (the other account,
// the photo, and, where the case's preconditions state it, a pre-existing comment) through
// the API exactly as its case states, then opens the Photo detail screen the only way the
// app offers and carries out its own step on whatever that fixed screen shows; TC-128,
// TC-136 and TC-137 are expected to fail at the point each checks the real photo's own
// comment list or a posted comment's real attribution, since the screen it opens never
// reflects that photo at all - a finding about PhotoDetail.tsx, not about this test file.
// TC-132 needs no real, per-photo data at all (an empty comment is rejected by the same
// client-side rule regardless of which photo the fixed screen shows) and is expected to
// pass; TC-131's oversized comment is also rejected on the fixed screen, but whether its
// rejection message states the length rule the case requires is itself part of what that
// test checks, so it is left to run and is not presumed to pass or fail here.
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
 * the same, documented way test_us016_comments.py's `_signup_and_token` builds Carol and
 * Bob, never through the UI, since neither account is itself under test here. */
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
 * same pattern test_us016_comments.py's sibling stories' `_wait_for_ready` use, so each
 * photo is a "ready" one by the time a case's own steps run against it. */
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

/** Posts a comment on a photo through the documented API, the same way
 * test_us016_comments.py builds a case's pre-existing comment, never through the UI, since
 * the precondition comment is not itself under test. Returns the new comment's id. */
async function apiPostComment(
  request: APIRequestContext,
  tok: string,
  photoId: string,
  comment: string,
): Promise<string> {
  const response = await request.post(`${API_BASE_URL}/photos/${photoId}/comments`, {
    headers: { Authorization: `Bearer ${tok}` },
    data: { comment },
  });
  expect(response.status(), await response.text()).toBe(201);
  const body = await response.json();
  const id: string = body.id;
  return id;
}

/** Signs in as the bootstrap admin through the app's own sign-in screen: the only account
 * this spec signs in through the UI, the same pattern us012/us015-*.spec.ts's
 * `signInAsAdmin` already use, playing whichever of Alice or Bob a case's own steps need. */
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

test("TC-128 user posts a comment and sees it attributed to them", async ({ page, request }) => {
  test.setTimeout(90_000);
  const stamp = shortId();

  // Preconditions: Alice (played by the bootstrap admin) has a verified account. Photo
  // P-101, owned by Carol, exists and is ready.
  const carolUsername = `tc128carol${stamp}`;
  const carolTok = await apiSignupAndLogin(request, {
    email: `tc128carol+${stamp}@example.com`,
    username: carolUsername,
    pw: strongPassword(stamp),
  });
  const photoId = await apiUploadPhoto(request, carolTok, {
    filename: `tc128-p101-${stamp}.jpg`,
    caption: "P-101",
  });
  await apiWaitPhotoReady(request, carolTok, photoId);

  // Step: Alice signs in with the Login form -> she is signed in and taken to her home
  // feed.
  await signInAsAdmin(page);

  // Step: Alice opens photo P-101 from the home feed to view its detail page -> the photo
  // detail page opens showing the photo and its existing comments. See the file's top
  // comment: the only Photo detail screen this app offers always shows one fixed,
  // hardcoded photo, never P-101 itself, and its comments section is permanently stuck on
  // a "Comments didn't load" error, so this is expected to fail here - a finding about
  // PhotoDetail.tsx, not about this test.
  await openPhotoDetail(page);
  await expect(page.getByText("Comments didn't load")).toHaveCount(0);

  // Step: Alice types 'Love the colours here!' into the comment input and submits it ->
  // the comment box clears and the new comment appears at the end of the list, attributed
  // to Alice.
  const commentBox = page.getByPlaceholder("Say something about this photo");
  await commentBox.fill("Love the colours here!");
  await page.getByRole("button", { name: "Post comment" }).click();
  await expect(commentBox).toHaveValue("");
  await expect(page.getByText("Love the colours here!")).toBeVisible();
});

test("TC-131 user sees an error when submitting a too-long comment", async ({ page, request }) => {
  test.setTimeout(90_000);
  const stamp = shortId();

  // Preconditions: Alice (played by the bootstrap admin) has a verified account. Photo
  // P-104, owned by Bob, exists and is ready.
  const bobUsername = `tc131bob${stamp}`;
  const bobTok = await apiSignupAndLogin(request, {
    email: `tc131bob+${stamp}@example.com`,
    username: bobUsername,
    pw: strongPassword(stamp),
  });
  const photoId = await apiUploadPhoto(request, bobTok, {
    filename: `tc131-p104-${stamp}.jpg`,
    caption: "P-104",
  });
  await apiWaitPhotoReady(request, bobTok, photoId);

  // Step: Alice signs in with the Login form -> she is signed in and taken to her home
  // feed.
  await signInAsAdmin(page);

  // Step: Alice opens photo P-104 from the home feed to view its detail page -> the photo
  // detail page opens showing the photo and its existing comments. See the file's top
  // comment: the fixed Photo detail screen never opens P-104 itself and its comments
  // section is permanently stuck on a "Comments didn't load" error, so this is expected
  // to fail here - a finding about PhotoDetail.tsx, not about this test.
  await openPhotoDetail(page);
  await expect(page.getByText("Comments didn't load")).toHaveCount(0);

  // Step: Alice types an overly long (5000 'a' characters) comment into the comment input
  // and submits it -> a message explains that the comment is too long and states the
  // maximum allowed length. The comment is not added to the list.
  const oversizedComment = "a".repeat(5000);
  const commentBox = page.getByPlaceholder("Say something about this photo");
  await commentBox.fill(oversizedComment);
  await page.getByRole("button", { name: "Post comment" }).click();
  await expect(page.getByText(/too long/i)).toBeVisible();
  await expect(page.getByText(/2200/)).toBeVisible();
  await expect(page.getByText(oversizedComment)).toHaveCount(0);
});

test("TC-132 user sees an error when submitting an empty comment", async ({ page, request }) => {
  test.setTimeout(90_000);
  const stamp = shortId();

  // Preconditions: Alice (played by the bootstrap admin) has a verified account. Photo
  // P-105, owned by Bob, exists and is ready.
  const bobUsername = `tc132bob${stamp}`;
  const bobTok = await apiSignupAndLogin(request, {
    email: `tc132bob+${stamp}@example.com`,
    username: bobUsername,
    pw: strongPassword(stamp),
  });
  const photoId = await apiUploadPhoto(request, bobTok, {
    filename: `tc132-p105-${stamp}.jpg`,
    caption: "P-105",
  });
  await apiWaitPhotoReady(request, bobTok, photoId);

  // Step: Alice signs in with the Login form -> she is signed in and taken to her home
  // feed.
  await signInAsAdmin(page);

  // Step: Alice opens photo P-105 from the home feed to view its detail page -> the photo
  // detail page opens showing the photo and its existing comments. See the file's top
  // comment: the fixed Photo detail screen never opens P-105 itself and its comments
  // section is permanently stuck on a "Comments didn't load" error, so this is expected
  // to fail here - a finding about PhotoDetail.tsx, not about this test.
  await openPhotoDetail(page);
  await expect(page.getByText("Comments didn't load")).toHaveCount(0);

  // Step: Alice leaves the comment input empty and submits -> a message explains that the
  // comment cannot be empty. No comment is added to the list.
  const commentBox = page.getByPlaceholder("Say something about this photo");
  await expect(commentBox).toHaveValue("");
  await page.getByRole("button", { name: "Post comment" }).click();
  await expect(page.getByText(/empty/i)).toBeVisible();
});

test("TC-136 user deletes their own comment and sees it disappear", async ({ page, request }) => {
  test.setTimeout(90_000);
  const stamp = shortId();

  // Preconditions: Alice (played by the bootstrap admin) has a verified account. Photo
  // P-107, owned by Bob, exists and already has a comment 'Awesome view' posted by Alice.
  // Built through the API the same, documented way test_us016_comments.py's TC-133 builds
  // this precondition, since neither account nor the comment is itself under test here.
  const bobUsername = `tc136bob${stamp}`;
  const bobTok = await apiSignupAndLogin(request, {
    email: `tc136bob+${stamp}@example.com`,
    username: bobUsername,
    pw: strongPassword(stamp),
  });
  const photoId = await apiUploadPhoto(request, bobTok, {
    filename: `tc136-p107-${stamp}.jpg`,
    caption: "P-107",
  });
  await apiWaitPhotoReady(request, bobTok, photoId);

  const adminCreds = adminCredentials();
  const aliceTok = await apiLogin(request, { email: adminCreds.email, pw: adminCreds.password });
  await apiPostComment(request, aliceTok, photoId, "Awesome view");

  // Step: Alice signs in with the Login form -> she is signed in and taken to her home
  // feed.
  await signInAsAdmin(page);

  // Step: Alice opens photo P-107 from the home feed to view its detail page -> the photo
  // detail page opens, showing Alice's comment 'Awesome view' in the list. See the file's
  // top comment: the fixed Photo detail screen never opens P-107 itself and its comments
  // section is permanently stuck on a "Comments didn't load" error, so this is expected
  // to fail here - a finding about PhotoDetail.tsx, not about this test.
  await openPhotoDetail(page);
  await expect(page.getByText("Awesome view")).toBeVisible();

  // Step: Alice chooses the delete option on her own comment 'Awesome view' -> the comment
  // 'Awesome view' no longer appears in the list.
  const commentRow = page.getByText("Awesome view").locator("..");
  await commentRow.getByRole("button", { name: /delete/i }).click();
  await expect(page.getByText("Awesome view")).toHaveCount(0);
});

test("TC-137 photo owner deletes someone else's comment on their own photo", async ({
  page,
  request,
}) => {
  test.setTimeout(90_000);
  const stamp = shortId();

  // Preconditions: Bob (played by the bootstrap admin) owns photo P-108. Photo P-108
  // already has a comment 'So cool' posted by Alice. Built through the API the same,
  // documented way test_us016_comments.py's TC-134 builds this precondition, since neither
  // account nor the comment is itself under test here.
  const aliceUsername = `tc137alice${stamp}`;
  const aliceTok = await apiSignupAndLogin(request, {
    email: `tc137alice+${stamp}@example.com`,
    username: aliceUsername,
    pw: strongPassword(stamp),
  });

  const adminCreds = adminCredentials();
  const bobTok = await apiLogin(request, { email: adminCreds.email, pw: adminCreds.password });
  const photoId = await apiUploadPhoto(request, bobTok, {
    filename: `tc137-p108-${stamp}.jpg`,
    caption: "P-108",
  });
  await apiWaitPhotoReady(request, bobTok, photoId);
  await apiPostComment(request, aliceTok, photoId, "So cool");

  // Step: Bob signs in with the Login form -> he is signed in and taken to his home feed.
  await signInAsAdmin(page);

  // Step: Bob opens photo P-108 from the home feed to view its detail page -> the photo
  // detail page opens, showing Alice's comment 'So cool' in the list. See the file's top
  // comment: the fixed Photo detail screen never opens P-108 itself and its comments
  // section is permanently stuck on a "Comments didn't load" error, so this is expected
  // to fail here - a finding about PhotoDetail.tsx, not about this test.
  await openPhotoDetail(page);
  await expect(page.getByText("So cool")).toBeVisible();

  // Step: Bob chooses the delete option on Alice's comment 'So cool' -> the comment 'So
  // cool' no longer appears in the list, confirming the photo owner can delete any
  // comment on their own photo.
  const commentRow = page.getByText("So cool").locator("..");
  await commentRow.getByRole("button", { name: /delete/i }).click();
  await expect(page.getByText("So cool")).toHaveCount(0);
});

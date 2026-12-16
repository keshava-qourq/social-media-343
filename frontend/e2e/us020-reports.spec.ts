import { expect, test, type APIRequestContext, type Page } from "@playwright/test";

import { adminCredentials } from "./support/admin";

// US-020: Report a photo or comment; AC-047 (submitting a report on a photo or a comment,
// with or without a reason, is recorded and added to the admin moderation queue) and
// AC-048 (reporting an item the caller already reported tells them it is already
// reported, without creating a duplicate).
//
// The approved screen spec lists no test IDs or visible messages for "Photo detail"
// beyond its name, so every locator below is read straight off the rendered app
// (confirmed by inspecting /photo-detail while signed in, the same way
// us010/us011/us015/us016-*.spec.ts's own top comments already document for this exact
// screen): the "Report photo" button.
//
// As the current rules require (see us011/us012/us015/us016-*.spec.ts's own top
// comments), the bootstrap admin account (adminCredentials()) is the only account this
// spec signs in through the UI; it plays Alice, the logged-in user carrying out every
// case's steps. Bob, Dave and the photos/comments each case's preconditions name (P-9010,
// P-9030, CMT-777) are made through the API while admin stays signed in, the same,
// documented way test_us020_reports.py's `_signup_and_token`, `_upload_photo` and
// `_add_comment` build them, since none of this backing data is itself under test here.
//
// A finding this spec surfaces rather than hides, confirming and extending the one
// us010/us011/us015/us016-*.spec.ts already document at length for this exact screen:
// opening "Photo detail" (the only, fixed nav link to it; no route or query parameter
// changes what it shows) always shows one hardcoded photo (p-7742, by @mira.kalnins),
// never a real, freshly uploaded photo's own data - and its comments section is
// permanently stuck on "Comments didn't load", because p-7742 is not a real, seeded
// backend record at all. So there is no way, anywhere in this app, to open Bob's real
// photo P-9010 or P-9030, nor Dave's real comment CMT-777, and act on it from this screen;
// every "Report photo" click the tests below make reports the fixed p-7742, not the real
// photo the case names, and the comments section never shows a comment to report at all.
// Every test below builds its real preconditions exactly as its case states, then opens
// the Photo detail screen the only way the app offers and carries out its own step on
// whatever that fixed screen shows; each is expected to fail at the point it checks the
// real photo's or comment's own report outcome, since the screen it opens never reflects
// that photo or comment at all - a finding about PhotoDetail.tsx, not about this test
// file.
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
 * the same, documented way test_us020_reports.py's `_signup_and_token` builds Bob and
 * Dave, never through the UI, since neither account is itself under test here. */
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
 * same pattern test_us020_reports.py's sibling stories' `_wait_for_ready` use, so the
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
 * test_us020_reports.py builds Dave's pre-existing comment, never through the UI, since
 * the precondition comment is not itself under test. Returns the new comment's id. */
async function apiAddComment(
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

/** Reports a target through the documented API, the same way test_us020_reports.py builds
 * Alice's "already reported" precondition, never through the UI, since this precondition
 * report is not itself under test. */
async function apiReport(
  request: APIRequestContext,
  tok: string,
  values: { targetType: string; targetId: string; reason?: string },
): Promise<void> {
  const response = await request.post(`${API_BASE_URL}/reports`, {
    headers: { Authorization: `Bearer ${tok}` },
    data: {
      targetType: values.targetType,
      targetId: values.targetId,
      ...(values.reason !== undefined ? { reason: values.reason } : {}),
    },
  });
  expect(response.status(), await response.text()).toBe(201);
}

/** Signs in as the bootstrap admin through the app's own sign-in screen: the only account
 * this spec signs in through the UI, the same pattern us011/us012/us015/us016-*.spec.ts's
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

test("TC-141 user reports a photo from the photo detail screen", async ({ page, request }) => {
  test.setTimeout(90_000);
  const stamp = shortId();

  // Preconditions: Alice (played by the bootstrap admin) is registered and verified.
  // Photo P-9010, posted by Bob, exists and is ready.
  const bobUsername = `tc141bob${stamp}`;
  const bobTok = await apiSignupAndLogin(request, {
    email: `tc141bob+${stamp}@example.com`,
    username: bobUsername,
    pw: strongPassword(stamp),
  });
  const photoId = await apiUploadPhoto(request, bobTok, {
    filename: `tc141-p9010-${stamp}.jpg`,
    caption: "P-9010",
  });
  await apiWaitPhotoReady(request, bobTok, photoId);

  // Step: Alice logs in on the login screen -> she is authenticated and taken to her home
  // feed.
  await signInAsAdmin(page);

  // Step: Alice opens photo P-9010 from the home feed to view its detail -> the photo
  // detail screen shows the photo and its caption. See the file's top comment: the only
  // Photo detail screen this app offers always shows one fixed, hardcoded photo, never
  // P-9010 itself, so this is expected to fail here - a finding about PhotoDetail.tsx, not
  // about this test.
  await openPhotoDetail(page);
  await expect(page.getByText("P-9010", { exact: true })).toBeVisible();

  // Step: Alice chooses the option to report the photo, enters the reason 'Inappropriate
  // content' and submits -> a message confirms the report has been submitted.
  await page.getByRole("button", { name: "Report photo" }).click();
  const reasonField = page.getByLabel(/reason/i);
  await reasonField.fill("Inappropriate content");
  await page
    .getByRole("button", { name: /submit|report/i })
    .last()
    .click();
  await expect(page.getByText(/report.*submit/i)).toBeVisible();
});

test("TC-142 user reports a comment on a photo without giving a reason", async ({
  page,
  request,
}) => {
  test.setTimeout(90_000);
  const stamp = shortId();

  // Preconditions: Alice (played by the bootstrap admin) is registered and verified.
  // Photo P-9010 exists with a comment 'Nice shot!' (CMT-777) made by Dave.
  const bobUsername = `tc142bob${stamp}`;
  const daveUsername = `tc142dave${stamp}`;
  const bobTok = await apiSignupAndLogin(request, {
    email: `tc142bob+${stamp}@example.com`,
    username: bobUsername,
    pw: strongPassword(stamp),
  });
  const daveTok = await apiSignupAndLogin(request, {
    email: `tc142dave+${stamp}@example.com`,
    username: daveUsername,
    pw: strongPassword(`${stamp}d`),
  });
  const photoId = await apiUploadPhoto(request, bobTok, {
    filename: `tc142-p9010-${stamp}.jpg`,
    caption: "P-9010",
  });
  await apiWaitPhotoReady(request, bobTok, photoId);
  await apiAddComment(request, daveTok, photoId, "Nice shot!");

  // Step: Alice logs in on the login screen -> she is authenticated and taken to her home
  // feed.
  await signInAsAdmin(page);

  // Step: Alice opens photo P-9010 to view its detail and comments -> the photo detail
  // screen shows the comment 'Nice shot!' by Dave. See the file's top comment: the only
  // Photo detail screen this app offers always shows one fixed, hardcoded photo, never
  // P-9010 itself, and its comments section is permanently stuck on "Comments didn't
  // load", so this is expected to fail here - a finding about PhotoDetail.tsx, not about
  // this test.
  await openPhotoDetail(page);
  await expect(page.getByText("Nice shot!")).toBeVisible();

  // Step: Alice chooses the option to report Dave's comment and submits without entering
  // a reason -> a message confirms the report has been submitted.
  const commentRow = page.getByText("Nice shot!").locator("..");
  await commentRow.getByRole("button", { name: /report/i }).click();
  await page
    .getByRole("button", { name: /submit|report/i })
    .last()
    .click();
  await expect(page.getByText(/report.*submit/i)).toBeVisible();
});

test("TC-147 user is told a photo is already reported when reporting it again", async ({
  page,
  request,
}) => {
  test.setTimeout(90_000);
  const stamp = shortId();

  // Preconditions: Alice (played by the bootstrap admin) is registered and verified.
  // Photo P-9030, posted by Bob, exists and Alice has already reported it previously with
  // reason 'Spam'.
  const bobUsername = `tc147bob${stamp}`;
  const bobTok = await apiSignupAndLogin(request, {
    email: `tc147bob+${stamp}@example.com`,
    username: bobUsername,
    pw: strongPassword(stamp),
  });
  const photoId = await apiUploadPhoto(request, bobTok, {
    filename: `tc147-p9030-${stamp}.jpg`,
    caption: "P-9030",
  });
  await apiWaitPhotoReady(request, bobTok, photoId);

  const adminCreds = adminCredentials();
  const aliceTok = await apiLogin(request, { email: adminCreds.email, pw: adminCreds.password });
  await apiReport(request, aliceTok, { targetType: "photo", targetId: photoId, reason: "Spam" });

  // Step: Alice logs in on the login screen -> she is authenticated and taken to her home
  // feed.
  await signInAsAdmin(page);

  // Step: Alice opens photo P-9030, which she already reported earlier, to view its
  // detail -> the photo detail screen shows the photo. See the file's top comment: the
  // only Photo detail screen this app offers always shows one fixed, hardcoded photo,
  // never P-9030 itself, so this is expected to fail here - a finding about
  // PhotoDetail.tsx, not about this test.
  await openPhotoDetail(page);
  await expect(page.getByText("P-9030", { exact: true })).toBeVisible();

  // Step: Alice chooses the option to report the photo again and submits without
  // entering a reason -> a message tells Alice the photo is already reported and no
  // further action is needed from her.
  await page.getByRole("button", { name: "Report photo" }).click();
  await page
    .getByRole("button", { name: /submit|report/i })
    .last()
    .click();
  await expect(page.getByText(/already reported/i)).toBeVisible();
});

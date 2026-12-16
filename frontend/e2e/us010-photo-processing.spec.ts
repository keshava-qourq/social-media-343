import { expect, test, type APIRequestContext, type Page } from "@playwright/test";

import { adminCredentials } from "./support/admin";

// US-010: Server-side image processing into display and thumbnail versions; AC-023 (a
// successful upload is processed into a display-sized and a thumbnail-sized version,
// stored and later served back) and AC-024 (the profile grid and the feed use the
// thumbnail version; the photo detail view uses the display version).
//
// The approved screen spec lists no test IDs or visible messages for "Photo detail" beyond
// its name, so every locator below is read straight off the rendered app, the same way
// us009/us011/us012/us013-*.spec.ts's locators already are: the "Upload photo" button, the
// "Photo file" and "Caption" field labels, the "Share photo" submit button and its
// "Uploaded. The display and thumbnail versions are being made now." confirmation (all
// from Profile.tsx, confirmed again by inspecting /profile), the profile grid's own
// `[data-slot="item"] img[src=...]` tiles (the same locator us011-delete-photo.spec.ts's
// TC-101 already uses for the same grid) and the "Open profile" selector that switches the
// Profile screen between the signed-in user's own profile and a couple of other, named
// entries (confirmed again by inspecting /profile).
//
// As the current rules require (see us011/us012/us013-*.spec.ts's own top comments), the
// bootstrap admin account (adminCredentials()) is the only account either test below signs
// in through the UI. TC-113 needs admin to play Mia, since she is the one who uploads the
// photo and whose own profile and photo detail view are checked; every other account a
// case's preconditions need (Nia and Omar, for TC-116) is made through the API while admin
// (playing Omar) stays signed in, the same, documented way test_us010_photo_processing.py
// builds Nia and Omar for the same case.
//
// Three findings this spec hits, confirmed by actually running both tests below (see
// `checks_not_green`), extending ones sibling specs already document:
//
// 1. Confirmed by running TC-113: opening the Profile screen as the signed-in admin never
// renders the "Upload photo" button at all (a 15s wait for it times out), the same way
// us009-photo-upload.spec.ts's own top comment documents "This profile could not be
// loaded." for every other real, signed-in account - the screen's notion of "ME" 404s
// against the backend regardless of who is actually signed in, admin included. TC-113 is
// kept exactly as its case states and fails there, before it can even choose a file.
//
// 2. Confirmed by running TC-116: once a photo's own GET /photos/{id} reports "ready"
// (confirmed separately), the same photo never appears in its owner's own GET
// /users/{username}/photos (polled for several seconds; the grid stays `[]`) - a finding
// about that endpoint, or about how "ready" photos are attached to a user's grid, not
// about this test file. AC-023's "shown in the grid" never has anything to be shown, so
// TC-116 is kept exactly as its case states and fails at that point, before it ever opens
// a browser page.
//
// 3. Confirmed directly in Profile.tsx: each grid tile's `onItemClick` calls
// `navigate("photo-detail")` with no id, query string or other identifying state passed
// anywhere - and confirmed directly in PhotoDetail.tsx and by inspecting /photo-detail
// (the same finding us011-delete-photo.spec.ts's own top comment documents at length): the
// "Photo detail" screen always shows one fixed, hardcoded photo (by @mira.kalnins,
// captioned about "Fog over Kalnciema bridge..."), never the photo whose tile was just
// clicked. So even past findings 1 and 2, opening a real photo from a grid can never show
// that same photo's own display version. TC-116 would also need the "Open profile"
// selector to offer a freshly made account's username at all, which
// us012-follow.spec.ts's own top comment already documents it does not (it offers only
// the signed-in user's own entry plus two fixed, unrelated names).
//
// Both tests below carry out every step their case states, in order, against the real
// photo and the real other accounts built for it, never softening an expected result to
// make either pass.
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
 * the same, documented way test_us010_photo_processing.py's `_signup_and_token` builds
 * Nia and Omar, never through the UI, since neither account is itself under test here. */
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
  values: { filename: string; caption: string; sizeBytes: number },
): Promise<string> {
  const response = await request.post(`${API_BASE_URL}/photos`, {
    headers: { Authorization: `Bearer ${tok}` },
    multipart: {
      photo: {
        name: values.filename,
        mimeType: "image/jpeg",
        buffer: jpegBytes(values.sizeBytes),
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
 * same pattern test_us010_photo_processing.py's `_wait_for_ready` uses. */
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

async function apiPhotoGrid(
  request: APIRequestContext,
  username: string,
): Promise<Array<{ id: string; thumbnailUrl: string | null; createdAt: string }>> {
  const response = await request.get(`${API_BASE_URL}/users/${username}/photos`);
  expect(response.ok(), await response.text()).toBeTruthy();
  const body = await response.json();
  return body.photos;
}

/** Polls GET /users/{username}/photos until `photoId` appears in it, or gives up after a
 * short while, returning its thumbnailUrl: the grid is a separate read from GET
 * /photos/{id} (which `apiWaitPhotoReady` already confirms is "ready"), so this allows a
 * short, separate delay for the grid itself to reflect it before concluding it never
 * does. */
async function apiWaitPhotoInGrid(
  request: APIRequestContext,
  username: string,
  photoId: string,
): Promise<string | null> {
  let lastGrid: Array<{ id: string; thumbnailUrl: string | null }> = [];
  for (let i = 0; i < 40; i++) {
    lastGrid = await apiPhotoGrid(request, username);
    const match = lastGrid.find((p) => p.id === photoId);
    if (match) return match.thumbnailUrl;
    await new Promise((resolve) => setTimeout(resolve, 300));
  }
  throw new Error(
    `Photo ${photoId} never appeared in ${username}'s grid: ${JSON.stringify(lastGrid)}`,
  );
}

async function apiPhotoDetail(
  request: APIRequestContext,
  tok: string,
  photoId: string,
): Promise<{ displayUrl: string | null; thumbnailUrl: string | null; caption: string }> {
  const response = await request.get(`${API_BASE_URL}/photos/${photoId}`, {
    headers: { Authorization: `Bearer ${tok}` },
  });
  expect(response.ok(), await response.text()).toBeTruthy();
  return response.json();
}

async function apiSetBio(request: APIRequestContext, tok: string, bio: string): Promise<void> {
  const response = await request.patch(`${API_BASE_URL}/me/profile`, {
    headers: { Authorization: `Bearer ${tok}` },
    data: { bio },
  });
  expect(response.ok(), await response.text()).toBeTruthy();
}

async function apiSearchUsers(
  request: APIRequestContext,
  q: string,
): Promise<Array<{ username: string; bio: string | null }>> {
  const response = await request.get(`${API_BASE_URL}/search/users?q=${encodeURIComponent(q)}`);
  expect(response.ok(), await response.text()).toBeTruthy();
  const body = await response.json();
  return body.profiles;
}

/** Discovers the caller's own real username: the same, documented round trip
 * us011-delete-photo.spec.ts's `discoverOwnUsername` uses, since no route in the spec
 * simply returns the caller's own username (GET /auth/me's CurrentUser has no username
 * field). Needed here so TC-113 can read admin's (playing Mia's) own grid and photo
 * through the API, the way its own steps check what the UI shows. */
async function discoverOwnUsername(
  request: APIRequestContext,
  tok: string,
  email: string,
): Promise<string> {
  const marker = `e2e-marker-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
  await apiSetBio(request, tok, marker);

  const localPart = email.split("@")[0] ?? "";
  const candidates = new Set<string>(
    [localPart, ...localPart.split(/[._-]/)].filter((part) => part.length > 0),
  );
  for (const letter of ["a", "e", "i", "o", "u", "n", "r", "s", "t", "l", "m", "d"]) {
    candidates.add(letter);
  }

  for (const q of candidates) {
    const profiles = await apiSearchUsers(request, q);
    const match = profiles.find((p) => p.bio === marker);
    if (match) return match.username;
  }
  throw new Error(
    `Could not discover the signed-in admin's own username via GET /search/users (tried: ${[...candidates].join(", ")}).`,
  );
}

/** Signs in as the bootstrap admin through the app's own sign-in screen: the only account
 * either test below signs in through the UI, the same pattern
 * us011/us012/us013-*.spec.ts's `signInAsAdmin` already use. */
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

/** Opens the upload form on the signed-in user's own profile: the only way the Photos tab
 * offers to add a photo, the same pattern us009-photo-upload.spec.ts's `openUploadForm`
 * uses. A bounded timeout here, rather than the test's own overall one, so a missing
 * button (see the file's top comment) is reported as itself rather than as a long hang. */
async function openUploadForm(page: Page) {
  await openProfile(page);
  await page.getByRole("button", { name: "Upload photo" }).click({ timeout: 15_000 });
}

test("TC-113 uploaded photo appears as thumbnail and display version after processing", async ({
  page,
  request,
}) => {
  test.setTimeout(120_000);

  // Precondition: Mia (played here by the bootstrap admin - see the file's top comment)
  // has signed up, verified her email and logged in.
  await signInAsAdmin(page);

  // Step: Upload the photo (file=hiking-trail.jpg, caption='Sunset over the ridge') using
  // the photo upload screen -> a confirmation shows the photo has been submitted. See the
  // file's top comment's first finding: this is expected to fail here if admin's own
  // profile 404s the same way any other real account's does.
  await openUploadForm(page);
  await page.getByLabel("Photo file").setInputFiles({
    name: "hiking-trail.jpg",
    mimeType: "image/jpeg",
    buffer: jpegBytes(Math.round(2.1 * 1024 * 1024)),
  });
  await expect(page.getByText("hiking-trail.jpg, 2.1 MB")).toBeVisible();
  await page.getByLabel("Caption").fill("Sunset over the ridge");
  const uploadResponsePromise = page.waitForResponse(
    (response) => response.url().endsWith("/photos") && response.request().method() === "POST",
  );
  await page.getByRole("button", { name: "Share photo" }).click();
  await expect(
    page.getByText("Uploaded. The display and thumbnail versions are being made now."),
  ).toBeVisible();
  const uploadResponse = await uploadResponsePromise;
  const uploadedPhotoId: string = (await uploadResponse.json()).id;
  expect(uploadedPhotoId).toBeTruthy();

  // Wait for processing to finish, the way test_us010_photo_processing.py's TC-112 does,
  // reading admin's own username and photo through the API so the UI steps below check a
  // "ready" photo exactly as the case asks.
  const adminCreds = adminCredentials();
  const adminTok = await apiLogin(request, { email: adminCreds.email, pw: adminCreds.password });
  const miaUsername = await discoverOwnUsername(request, adminTok, adminCreds.email);
  await apiWaitPhotoReady(request, adminTok, uploadedPhotoId);
  const readyThumbnail = await apiWaitPhotoInGrid(request, miaUsername, uploadedPhotoId);
  expect(readyThumbnail).toBeTruthy();

  // Step: Open the profile grid -> the uploaded photo shows in the grid as a small
  // thumbnail image.
  await page.reload();
  await openProfile(page);
  await expect(page.locator(`[data-slot="item"] img[src="${readyThumbnail}"]`)).toBeVisible({
    timeout: 15_000,
  });

  // Step: Open the photo from the grid to view its photo detail page -> the photo detail
  // page shows a larger, display-sized version of the same photo. See the file's top
  // comment's second finding: Profile.tsx's grid tile click carries no id, and
  // PhotoDetail.tsx always shows one fixed, hardcoded photo, so this is expected to fail -
  // the caption below, 'Sunset over the ridge', belongs to the real photo just uploaded,
  // not to whatever the fixed screen shows.
  await page
    .locator('[data-slot="item"]')
    .filter({ has: page.locator(`img[src="${readyThumbnail}"]`) })
    .click();
  await expect(page.getByText("Sunset over the ridge", { exact: true })).toBeVisible();
});

test("TC-116 person sees thumbnail in grid and display version in detail page", async ({
  page,
  request,
}) => {
  test.setTimeout(120_000);
  const stamp = shortId();

  // Preconditions: Nia has a ready, processed photo sunrise.jpg with caption 'Morning
  // light' on her profile; Omar (played here by the bootstrap admin - see the file's top
  // comment) is signed up, verified, logged in and follows Nia. Built through the API,
  // the same, documented way test_us010_photo_processing.py's TC-115 builds them, since
  // Nia's own account is not itself under test here.
  const niaUsername = `tc116nia${stamp}`;
  const niaTok = await apiSignupAndLogin(request, {
    email: `tc116nia+${stamp}@example.com`,
    username: niaUsername,
    pw: strongPassword(stamp),
  });
  const sunrisePhotoId = await apiUploadPhoto(request, niaTok, {
    filename: `sunrise-${stamp}.jpg`,
    caption: "Morning light",
    sizeBytes: 2 * 1024 * 1024,
  });
  await apiWaitPhotoReady(request, niaTok, sunrisePhotoId);
  const sunriseThumbnail = await apiWaitPhotoInGrid(request, niaUsername, sunrisePhotoId);
  expect(sunriseThumbnail).toBeTruthy();

  await signInAsAdmin(page);
  const adminCreds = adminCredentials();
  const omarTok = await apiLogin(request, { email: adminCreds.email, pw: adminCreds.password });
  await apiFollow(request, omarTok, niaUsername);

  // Step: Omar opens Nia's profile grid -> the grid shows sunrise.jpg as a small
  // thumbnail image. See the file's top comment's second finding: the "Open profile"
  // selector offers no way to reach a freshly made account's username, so this is
  // expected to fail here, the same way us012-follow.spec.ts's TC-053 and TC-058 already
  // document for that same selector.
  await openProfile(page);
  await page
    .getByLabel("Open profile")
    .selectOption({ label: `@${niaUsername}` }, { timeout: 10_000 });
  await expect(page.locator(`[data-slot="item"] img[src="${sunriseThumbnail}"]`)).toBeVisible({
    timeout: 15_000,
  });

  // Step: Omar clicks the sunrise.jpg thumbnail to open its photo detail page -> the
  // photo detail page shows a larger, display-sized version of sunrise.jpg. See the
  // file's top comment's second finding: PhotoDetail.tsx always shows one fixed,
  // hardcoded photo regardless of which tile was clicked, so this is expected to fail
  // too, even if the step above somehow succeeded.
  await page
    .locator('[data-slot="item"]')
    .filter({ has: page.locator(`img[src="${sunriseThumbnail}"]`) })
    .click();
  await expect(page.getByText("Morning light", { exact: true })).toBeVisible();
});

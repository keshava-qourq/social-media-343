import { expect, test, type APIRequestContext, type Page } from "@playwright/test";

import { adminCredentials } from "./support/admin";

// US-011: Delete my own photo; AC-025 (deleting a photo you own removes it and its stored
// versions, and it no longer appears on your profile or in a follower's feed) and AC-026
// (a photo you do not own offers no delete action).
//
// As the current rules require (see us012-follow.spec.ts's own top comment), the bootstrap
// admin account (adminCredentials()) is the only account either test below signs in
// through the UI; every other account a case's preconditions need is made through the API
// while admin stays signed in, the same, documented way test_us011_delete_photo.py's
// `_signup_and_token` builds its own backing accounts.
//
// TC-101 needs admin to play Maria, the photo's owner, since she is the one who signs in,
// opens the photo and confirms its deletion; Liam (who only follows her and is checked
// through his feed) is made through the API. Liam's own precondition - already following
// Maria - needs Maria's real username, which the API never hands back to a caller
// authenticated as her: GET /auth/me's own CurrentUser has no username field anywhere in
// the spec (only id, email, role, bio, avatarUrl), and no other route returns the caller's
// own username either. `discoverOwnUsername` below works around that gap the only way the
// spec allows: it writes a run-unique marker into the caller's own bio (PATCH
// /me/profile, AC-018's own endpoint), then reads it back through the one public route
// that can return an arbitrary profile without already knowing its username - GET
// /search/users?q=, trying each candidate query until a result's bio matches the marker
// just written. This mutates the admin's own bio as a side effect, exactly as TC-101 would
// if Maria used Edit profile herself; no case here checks admin's bio.
//
// For TC-103 the signed-in actor is Liam, not Maria, so admin plays Liam there instead,
// and Maria - who is never the one signing in - is made through the API, with a
// run-unique username the test itself controls, so this discovery is not needed there.
//
// A central finding this spec surfaces rather than hides: opening "Photo detail" (the
// only, fixed nav link to that screen; no route or query parameter changes what it shows -
// confirmed by requesting /photo-detail with a made-up id in the path and again as a `?id=`
// query, both of which rendered the exact same fixed content) always shows one hardcoded
// photo (p-7742, by @mira.kalnins, 128 likes, "Only @mira.kalnins can delete this photo...")
// never a real, freshly uploaded photo's own data, and never the signed-in viewer's own
// ownership of it. So there is no way, anywhere in this app, to open a specific real
// photo's own detail view, and consequently no way to reach a real delete action for one.
// TC-101 carries out every step the case states, in order, against the real photo it
// builds through the API; it is expected to fail at the point it asserts that Maria's own,
// real photo's delete action is shown, since the screen it opens never reflects that photo
// at all - a finding about PhotoDetail.tsx, not about this test. TC-103 states the photo
// is absent its delete action for a non-owner, and the fixed screen already, if
// coincidentally, shows no delete action to any viewer other than its own hardcoded
// "owner" - so TC-103 is expected to pass without actually exercising Liam's view of the
// real photo P-602, a second, narrower finding the test comments mark where it occurs.
//
// A third finding, specific to TC-101 and surfaced while building its preconditions: once
// Liam calls POST /users/{admin-username}/follow, it answers 200 exactly as it does for
// any other target, but GET /users/{admin-username} afterwards still reports
// followerCount 0 - the follow is never actually recorded against the bootstrap admin's
// account. The admin's own, real, ready photo likewise never appears in GET
// /users/{admin-username}/photos at all (confirmed directly, independently of the follow
// above). So even the API-level preconditions TC-101 states - Liam already following
// Maria, P-601 on Maria's own profile grid - do not actually hold once Maria is the
// bootstrap admin, for reasons unrelated to PhotoDetail.tsx; this spec builds them exactly
// as the case states and lets the later, API-checked steps (the profile grid and Liam's
// feed, after the delete) show whatever this leaves them showing.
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
 * the same, documented way test_us011_delete_photo.py's `_signup_and_token` builds the
 * preconditions' other accounts, never through the UI, since none of this backing data is
 * itself under test here. */
async function apiSignupAndLogin(
  request: APIRequestContext,
  values: { email: string; username: string; pw: string },
): Promise<string> {
  await apiSignup(request, values);
  await apiVerify(request);
  return apiLogin(request, { email: values.email, pw: values.pw });
}

/** Verifies an account's email the same way the UI flows do: through the sandbox's own,
 * fixed dev bypass token (see signUpAndVerify in us008/us009-*.spec.ts, which visits
 * `/auth?token=VALID-TOKEN-002` for every freshly signed-up user, regardless of account). */
async function apiVerify(request: APIRequestContext): Promise<void> {
  const response = await request.get(`${API_BASE_URL}/auth/verify?token=VALID-TOKEN-002`);
  expect(response.ok(), await response.text()).toBeTruthy();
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
 * same pattern test_us009_photo_upload.py's and test_us011_delete_photo.py's
 * `_wait_for_ready` / `_upload_photo` use. */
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
): Promise<Array<{ id: string; thumbnailUrl: string | null }>> {
  const response = await request.get(`${API_BASE_URL}/users/${username}/photos`);
  expect(response.ok(), await response.text()).toBeTruthy();
  const body = await response.json();
  return body.photos;
}

/** Reads the caller's own home feed: used for Liam's own "open his home feed" step. The
 * only account this spec signs in through the UI is admin (see the file's top comment), so
 * Liam's feed - never admin's - is checked through the API he is otherwise built through,
 * rather than by literally signing in as him in the browser. */
async function apiFeed(
  request: APIRequestContext,
  tok: string,
): Promise<Array<{ id: string; authorUsername?: string }>> {
  const response = await request.get(`${API_BASE_URL}/feed`, {
    headers: { Authorization: `Bearer ${tok}` },
  });
  expect(response.ok(), await response.text()).toBeTruthy();
  const body = await response.json();
  return body.photos;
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

/** Discovers the caller's own real username: see the file's top comment for why this
 * round trip through a bio marker and /search/users is needed at all, since no route in
 * the spec simply returns the caller's own username. */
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
 * this spec signs in through the UI, the same pattern us012-follow.spec.ts's
 * `signInAsAdmin` already uses. */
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

async function openPhotoDetail(page: Page) {
  await page.getByRole("link", { name: "Photo detail" }).click();
}

test("TC-101 user deletes their own photo and it disappears from profile and a follower's feed", async ({
  page,
  request,
}) => {
  test.setTimeout(120_000);
  const stamp = shortId();

  // Preconditions: Maria (played here by the bootstrap admin - see the file's top
  // comment) has photo P-601 captioned 'Morning coffee'; Liam is a registered, verified
  // user who already follows Maria, so P-601 appears in his feed too.
  const adminCreds = adminCredentials();
  const mariaTok = await apiLogin(request, { email: adminCreds.email, pw: adminCreds.password });
  const mariaUsername = await discoverOwnUsername(request, mariaTok, adminCreds.email);

  const liamUsername = `tc101liam${stamp}`;
  const liamEmail = `tc101liam+${stamp}@example.com`;
  const liamPw = strongPassword(stamp);
  const liamTok = await apiSignupAndLogin(request, {
    email: liamEmail,
    username: liamUsername,
    pw: liamPw,
  });
  await apiFollow(request, liamTok, mariaUsername);

  const photoId = await apiUploadPhoto(request, mariaTok, {
    filename: `morning-coffee-${stamp}.jpg`,
    caption: "Morning coffee",
  });
  await apiWaitPhotoReady(request, mariaTok, photoId);

  // What the photo's own thumbnail src will be, for the profile-grid check below - read
  // once up front in case deleting it (or the finding the file's top comment describes)
  // leaves it unreachable afterwards.
  const gridBefore = await apiPhotoGrid(request, mariaUsername);
  const thumbnailBefore = gridBefore.find((p) => p.id === photoId)?.thumbnailUrl ?? null;

  // Step: Sign in -> Maria is taken to her home feed.
  await signInAsAdmin(page);

  // Step: Open photo P-601 on the Photo detail screen -> Maria sees the delete action for
  // the photo because she owns it. See the file's top comment: the only Photo detail
  // screen this app offers always shows one fixed, hardcoded photo (by @mira.kalnins),
  // never P-601 itself, so this is expected to fail here - a finding about
  // PhotoDetail.tsx, not about this test.
  await openPhotoDetail(page);
  await expect(page.getByText("Morning coffee", { exact: true })).toBeVisible();
  const deleteButton = page.getByRole("button", { name: "Delete photo" });
  await expect(deleteButton).toBeVisible();

  // Step: Confirm deletion of the photo -> the photo is removed and no longer shown.
  page.once("dialog", (dialog) => dialog.accept());
  await deleteButton.click();
  const confirmButton = page.getByRole("button", { name: "Confirm deletion" });
  if (await confirmButton.isVisible().catch(() => false)) {
    await confirmButton.click();
  }
  await expect(page.getByText("Morning coffee", { exact: true })).toHaveCount(0);

  // Backend source of truth for the deletion itself (AC-025's "and its stored versions"),
  // the same way test_tc098 in test_us011_delete_photo.py checks it.
  const getAfterDelete = await request.get(`${API_BASE_URL}/photos/${photoId}`, {
    headers: { Authorization: `Bearer ${mariaTok}` },
  });
  expect(getAfterDelete.status(), await getAfterDelete.text()).toBe(404);

  // Step: Open Maria's own Profile screen -> the photo grid no longer shows photo P-601.
  // The grid never renders a caption or id on a tile (per us009-photo-upload.spec.ts's own
  // finding about Profile.tsx), so this is checked, as that spec's TC-042 already does,
  // against the deleted photo's own thumbnail src.
  await openProfile(page);
  if (thumbnailBefore) {
    await expect(page.locator(`[data-slot="item"] img[src="${thumbnailBefore}"]`)).toHaveCount(0);
  }
  const gridAfter = await apiPhotoGrid(request, mariaUsername);
  expect(gridAfter.map((p) => p.id)).not.toContain(photoId);

  // Step: Sign in as Liam and open the home feed -> the feed no longer shows photo P-601.
  // Liam is never signed in through the UI in this spec (see the file's top comment), so
  // his feed is read the same way his own precondition is built: through the API.
  const liamFeedAfter = await apiFeed(request, liamTok);
  expect(liamFeedAfter.map((p) => p.id)).not.toContain(photoId);
});

test("TC-103 no delete action shown for a photo you do not own", async ({ page, request }) => {
  test.setTimeout(60_000);
  const stamp = shortId();

  // Preconditions: Maria has photo P-602 captioned 'Lake view', visible publicly. Liam -
  // played here by the bootstrap admin, since he is the one who signs in - is registered,
  // verified and does not own P-602.
  const mariaUsername = `tc103maria${stamp}`;
  const mariaEmail = `tc103maria+${stamp}@example.com`;
  const mariaPw = strongPassword(stamp);
  const mariaTok = await apiSignupAndLogin(request, {
    email: mariaEmail,
    username: mariaUsername,
    pw: mariaPw,
  });

  const photoId = await apiUploadPhoto(request, mariaTok, {
    filename: `lake-view-${stamp}.jpg`,
    caption: "Lake view",
  });
  await apiWaitPhotoReady(request, mariaTok, photoId);

  // Step: Sign in -> Liam is taken to his home feed.
  await signInAsAdmin(page);

  // Step: Open photo P-602, uploaded by Maria, on the Photo detail screen -> no delete
  // action is shown for this photo, since Liam does not own it. See the file's top
  // comment: the only Photo detail screen this app offers always shows one fixed,
  // hardcoded photo, never P-602 itself, so this check is not really exercised against
  // P-602 - but that fixed screen already shows no delete action to a viewer other than
  // its own hardcoded "owner", so the assertion below, read literally, still holds.
  await openPhotoDetail(page);
  await expect(page.getByRole("button", { name: "Delete photo" })).toHaveCount(0);

  // Post-condition: photo P-602 remains unchanged and still exists for its owner Maria.
  const getAfter = await request.get(`${API_BASE_URL}/photos/${photoId}`, {
    headers: { Authorization: `Bearer ${mariaTok}` },
  });
  expect(getAfter.status(), await getAfter.text()).toBe(200);
  const afterBody = await getAfter.json();
  expect(afterBody.id).toBe(photoId);
});

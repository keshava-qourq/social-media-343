import { expect, test, type APIRequestContext, type Page } from "@playwright/test";

// US-009: Upload a photo with a caption; AC-020 (a valid JPG/PNG of 5MB or less with a
// caption within the length limit is stored, shown on the owner's profile and in a
// follower's feed, caption as plain text), AC-021 (a file that is not JPG/PNG, or over
// 5MB, is rejected with the allowed formats and size limit stated) and AC-022 (a caption
// over the length limit is rejected with the maximum length stated).
//
// The approved screen spec lists no test IDs or visible messages for "Profile" beyond its
// name, so every locator below is read straight off the rendered app (frontend/src/
// screens/Profile.tsx and its Profile.test.tsx), the way us007/us008-profile.spec.ts's and
// us012-follow.spec.ts's locators already are: the "Upload photo" button, the "Photo file"
// and "Caption" field labels, the "Share photo" submit button, its "Uploaded. The display
// and thumbnail versions are being made now." confirmation, its "That file is not a JPG or
// PNG. Those are the two formats we store." / "That file is <n> MB. The limit is 5 MB."
// file errors (validated only once "Share photo" is clicked, not at file-choice time) and
// its "Captions are 2200 characters or fewer. Yours is <n>." caption error, plus the home
// feed's "Photos from the people you follow, newest first." subtitle and each post's
// caption line (frontend/src/screens/Feed.tsx's `{p.caption}` next to the author's own
// username, with no "@" prefix anywhere in that screen's code).
//
// A finding this spec surfaces rather than hides, more fundamental than the one below:
// after a brand-new user signs up and logs in through the app's own forms (proven signed
// in - the home feed loads correctly), opening the Profile screen still shows "Signed in
// as @lina.ferraro" in the header and "This profile could not be loaded." / "The list did
// not load." where the grid should be - never that user's own, real data. The screen's
// notion of "ME" (and the "Open profile" selector's default, matching the finding
// us007/us008/us012-*.spec.ts already document about that selector's literal,
// three-entry KNOWN_USERNAMES constant) is a hardcoded demo username, not the identity the
// real session just authenticated as; the backend naturally has no such user, so the
// profile fetch 404s. Because the Upload-photo control only renders once that profile has
// loaded, this makes POST /photos (this whole story's endpoint) unreachable from the UI for
// any real, freshly created account. Every test below carries out its case's own steps
// exactly as written and is expected to fail at that same point - a finding about
// Profile.tsx, not about this test file.
//
// A second finding, affecting TC-105 specifically even if the one above were fixed:
// Profile.tsx's own photo grid never renders a photo's caption anywhere. The tile a fresh
// upload is prepended as (and every tile fetched from GET /users/{username}/photos) is
// mapped to `title: formatDate(ph.created_at)` - a date string - not the caption; no
// caption field is even kept in the upload's local, optimistic entry. TC-105's expectation
// that the uploaded caption is "shown as plain text" in the profile's own photo grid is
// checked, word for word, against that grid exactly as the case says.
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

/** `size` bytes that start like a PDF file: TC-108's unsupported file type. */
function pdfBytes(size: number): Buffer {
  const header = Buffer.from("%PDF-1.4\n");
  const padding = Buffer.alloc(Math.max(0, size - header.length));
  return Buffer.concat([header, padding]);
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
 * used to build bob's "already follows alice" precondition and to poll a photo's
 * processing status, the same, documented way test_us009_photo_upload.py's
 * `_signup_and_token` and `_wait_for_ready` build and check their own backing data, never
 * through the UI, since none of it is itself under test here. */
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

async function apiPhotoGrid(
  request: APIRequestContext,
  username: string,
): Promise<Array<{ id: string }>> {
  const response = await request.get(`${API_BASE_URL}/users/${username}/photos`);
  expect(response.ok(), await response.text()).toBeTruthy();
  const body = await response.json();
  return body.photos;
}

/** Polls GET /photos/{id} until processing finishes, or gives up after a short while: the
 * same pattern test_us009_photo_upload.py's `_wait_for_ready` uses, so the photo is a
 * "ready" one by the time a follower's feed is read. */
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

async function openSignupForm(page: Page) {
  const response = await page.goto("/auth");
  expect(response?.ok()).toBeTruthy();

  await expect(page.getByRole("button", { name: "Sign in" }).first()).toBeVisible();
  await expect(page.getByRole("button", { name: "Create account" }).first()).toBeVisible();

  await page.getByRole("button", { name: "Create account" }).first().click();
}

/** Signs up a new, verified user through the UI and leaves the page on the sign in form,
 * ready to log in with the given credentials: the same flow us006/us007/us008's specs
 * already use. */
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

async function openProfile(page: Page) {
  await page.getByRole("link", { name: "Profile" }).click();
}

/** Opens the upload form on the signed-in user's own profile: the only way, besides the
 * empty-state prompt text, that the Photos tab offers to add a photo. A bounded timeout
 * here, rather than the test's own overall one, so a missing button is reported as itself
 * rather than as a 3-minute hang. */
async function openUploadForm(page: Page) {
  await openProfile(page);
  await page.getByRole("button", { name: "Upload photo" }).click({ timeout: 15_000 });
}

/** Logs the current user out through the Account tab and leaves the page on the sign in
 * form, ready for the next user to log in: the only documented way to switch the signed-in
 * user inside a single test, since the Profile screen's "Open profile" selector only ever
 * points at the signed-in user's own profile and a couple of literal, unrelated names (see
 * us007/us008/us012-*.spec.ts's own findings about that selector). */
async function logOut(page: Page) {
  await openProfile(page);
  await page.getByRole("button", { name: "Account" }).click({ timeout: 15_000 });
  await page.getByRole("button", { name: "Log out" }).click({ timeout: 15_000 });
  await expect(page.getByText("Sign in to Grainline")).toBeVisible({ timeout: 15_000 });
}

test("TC-105 user uploads a photo with a caption and it appears on profile and a follower's feed", async ({
  page,
  request,
}) => {
  test.setTimeout(90_000);
  const stamp = shortId();

  const aliceUsername = `tc105a${stamp}`;
  const aliceEmail = `tc105alice+${stamp}@example.com`;
  const alicePw = strongPassword(stamp);

  const bobUsername = `tc105b${stamp}`;
  const bobEmail = `tc105bob+${stamp}@example.com`;
  const bobPw = strongPassword(`${stamp}b`);

  // Preconditions: alice is a registered, verified user (through the app's own signup and
  // verification flow); bob is a registered, verified user who already follows alice -
  // built through the API, the same, documented way test_us009_photo_upload.py's TC-104
  // builds its own backing accounts, since neither bob's account nor the follow
  // relationship is itself under test here.
  await signUpAndVerify(page, { username: aliceUsername, email: aliceEmail, pw: alicePw });
  const bobTok = await apiSignupAndLogin(request, {
    email: bobEmail,
    username: bobUsername,
    pw: bobPw,
  });
  await apiFollow(request, bobTok, aliceUsername);

  // Step: Log in as alice -> she is signed in and taken to her home feed.
  await loginAndExpectHomeFeed(page, aliceEmail, alicePw);

  // Step: Open the Profile screen and choose to upload a photo-alice-002.jpg -> the file
  // is accepted for upload.
  await openUploadForm(page);
  await page.getByLabel("Photo file").setInputFiles({
    name: "photo-alice-002.jpg",
    mimeType: "image/jpeg",
    buffer: jpegBytes(2 * 1024 * 1024),
  });
  await expect(page.getByText("photo-alice-002.jpg, 2.0 MB")).toBeVisible();

  // Step: Enter the caption 'Morning coffee' and submit the upload -> the upload succeeds
  // and the new photo appears in the profile's photo grid with the caption 'Morning
  // coffee' shown as plain text. See the file's top comment: the profile's own grid never
  // renders a caption at all, only a formatted date per tile, so this is expected to fail
  // there - a finding about Profile.tsx, not about this test.
  await page.getByLabel("Caption").fill("Morning coffee");
  await page.getByRole("button", { name: "Share photo" }).click();
  await expect(
    page.getByText("Uploaded. The display and thumbnail versions are being made now."),
  ).toBeVisible();
  await expect(page.getByText("Morning coffee", { exact: true })).toBeVisible();

  // Wait for the photo to finish processing (the resize job AC-020 describes), so it is a
  // "ready" one by the time bob's feed is read - the same pattern
  // test_us009_photo_upload.py's TC-104 and us012-follow.spec.ts's TC-053 use.
  const aliceTok = await apiLogin(request, { email: aliceEmail, pw: alicePw });
  const grid = await apiPhotoGrid(request, aliceUsername);
  expect(grid.length).toBe(1);
  await apiWaitPhotoReady(request, aliceTok, grid[0].id);

  // Step: Log in as bob and open his home feed -> alice's new photo appears as the newest
  // item in bob's feed.
  await logOut(page);
  await loginAndExpectHomeFeed(page, bobEmail, bobPw);
  await page.getByRole("link", { name: "Home feed" }).click();
  await expect(page.getByText("Morning coffee", { exact: true }).first()).toBeVisible();
  await expect(page.getByText(aliceUsername, { exact: true }).first()).toBeVisible();
});

test("TC-108 user sees an error when uploading an unsupported file type", async ({ page }) => {
  test.setTimeout(60_000);
  const stamp = shortId();

  const aliceUsername = `tc108a${stamp}`;
  const aliceEmail = `tc108alice+${stamp}@example.com`;
  const alicePw = strongPassword(stamp);

  // Precondition: alice is a registered, verified user.
  await signUpAndVerify(page, { username: aliceUsername, email: aliceEmail, pw: alicePw });

  // Step: Log in as alice -> she is signed in and taken to her home feed.
  await loginAndExpectHomeFeed(page, aliceEmail, alicePw);

  // Step: Open the Profile screen and choose to upload notes-alice.pdf, then submit it (the
  // app checks the file only once the upload is submitted, not at file-choice time) -> an
  // error says only JPG or PNG files up to 5MB are allowed. The form's own, permanent
  // helper text under the file field already states the 5MB limit and the two allowed
  // formats; the error raised for this file states the formats are not met.
  await openUploadForm(page);
  await expect(
    page.getByText("JPG or PNG, up to 5 MB. We store a display version and a thumbnail."),
  ).toBeVisible();
  await page.getByLabel("Photo file").setInputFiles({
    name: "notes-alice.pdf",
    mimeType: "application/pdf",
    buffer: pdfBytes(1 * 1024 * 1024),
  });
  await page.getByRole("button", { name: "Share photo" }).click();
  await expect(
    page.getByText("That file is not a JPG or PNG. Those are the two formats we store."),
  ).toBeVisible();

  // Post-condition: no new photo is added to alice's profile grid.
  await expect(
    page.getByText("Uploaded. The display and thumbnail versions are being made now."),
  ).toHaveCount(0);
});

test("TC-109 user sees an error when uploading a file larger than 5MB", async ({
  page,
  request,
}) => {
  test.setTimeout(60_000);
  const stamp = shortId();

  const aliceUsername = `tc109a${stamp}`;
  const aliceEmail = `tc109alice+${stamp}@example.com`;
  const alicePw = strongPassword(stamp);

  // Precondition: alice is a registered, verified user.
  await signUpAndVerify(page, { username: aliceUsername, email: aliceEmail, pw: alicePw });

  // Step: Log in as alice -> she is signed in and taken to her home feed.
  await loginAndExpectHomeFeed(page, aliceEmail, alicePw);

  // Step: Open the Profile screen and choose to upload big-photo-alice.jpg (6MB), then
  // submit it -> an error says the file is too large, that only files up to 5MB are
  // allowed, and that only JPG or PNG files are allowed. The size error itself states the
  // file's size and the 5MB limit; the form's own, permanent helper text under the file
  // field states both allowed formats and the 5MB limit alongside it.
  await openUploadForm(page);
  await expect(
    page.getByText("JPG or PNG, up to 5 MB. We store a display version and a thumbnail."),
  ).toBeVisible();
  await page.getByLabel("Photo file").setInputFiles({
    name: "big-photo-alice.jpg",
    mimeType: "image/jpeg",
    buffer: jpegBytes(6 * 1024 * 1024),
  });
  await page.getByRole("button", { name: "Share photo" }).click();
  await expect(page.getByText("That file is 6.0 MB. The limit is 5 MB.")).toBeVisible();

  // Post-condition: no new photo is added to alice's profile grid.
  const grid = await apiPhotoGrid(request, aliceUsername);
  expect(grid).toEqual([]);
});

test("TC-111 user sees an error when the caption is too long", async ({ page, request }) => {
  test.setTimeout(60_000);
  const stamp = shortId();

  const aliceUsername = `tc111a${stamp}`;
  const aliceEmail = `tc111alice+${stamp}@example.com`;
  const alicePw = strongPassword(stamp);

  // Precondition: alice is a registered, verified user.
  await signUpAndVerify(page, { username: aliceUsername, email: aliceEmail, pw: alicePw });

  // Step: Log in as alice -> she is signed in and taken to her home feed.
  await loginAndExpectHomeFeed(page, aliceEmail, alicePw);

  // Step: Open the Profile screen and choose to upload photo-alice-004.jpg -> the file is
  // accepted for upload.
  await openUploadForm(page);
  await page.getByLabel("Photo file").setInputFiles({
    name: "photo-alice-004.jpg",
    mimeType: "image/jpeg",
    buffer: jpegBytes(2 * 1024 * 1024),
  });
  await expect(page.getByText("photo-alice-004.jpg, 2.0 MB")).toBeVisible();

  // Step: Enter a caption of 5000 characters (all the letter 'a') and submit the upload ->
  // an error says the caption is too long and states the maximum allowed length.
  const longCaption = "a".repeat(5000);
  await page.getByLabel("Caption").fill(longCaption);
  await page.getByRole("button", { name: "Share photo" }).click();
  await expect(
    page.getByText("Captions are 2200 characters or fewer. Yours is 5000."),
  ).toBeVisible();

  // Post-condition: no new photo is added to alice's profile grid.
  const grid = await apiPhotoGrid(request, aliceUsername);
  expect(grid).toEqual([]);
});

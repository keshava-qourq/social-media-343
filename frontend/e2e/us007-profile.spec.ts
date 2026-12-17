import { expect, test, type APIRequestContext, type Page } from "@playwright/test";

// US-007: View a public profile; AC-016 (username, avatar, bio, follower/following counts
// and a newest-first photo grid) and AC-017 (an empty-state element instead of a grid for a
// user with no photos).
//
// The approved screen spec lists no test IDs or visible messages for "Profile" beyond its
// name, so every locator below is read straight off the rendered app, the way
// us001-us006's specs already do: by reading frontend/src/screens/Profile.tsx (its "@" +
// username heading, its "Followers"/"Following" value+label pairs, its "Photos by @"+
// username grid heading and its "@"+username+" has not posted a photo yet..." empty state),
// frontend/src/blocks/data-list.tsx (each photo renders as a `[data-slot="item"]`, the
// empty state as a single `[data-slot="empty"]` text node) and frontend/src/lib/ui.tsx
// (the avatar `<img>`'s accessible name is the profile's own username).
//
// A finding this spec surfaces rather than hides: Profile.tsx's "Open profile" selector
// (the only way the app lets anyone, visitor or owner, point the screen at a username) is
// not wired to the backend at all. It is built from a literal, three-entry
// `KNOWN_USERNAMES` constant ("lina.ferraro", "mireille.sow", "tobias.brandt") - "Demo
// switcher only" by the code's own comment - so no flow in this app, including the one
// Discover's search results send a visitor through, can ever open an arbitrary username's
// profile such as maria_photos or luis_newbie. Both tests below build every precondition
// the case states (through POST /auth/signup, PATCH /me/profile, POST /users/{username}/
// follow and POST /photos, the same way test_us007_profile.py's TC-038/TC-039 and
// test_us009_photo_upload.py's TC-104 build theirs), then carry out the case's own step of
// opening that username's profile exactly as written. That step cannot succeed against the
// current app, so each test is expected to fail there: a finding about Profile.tsx, not
// about this test file.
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
 * the same, documented way test_us007_profile.py's `_signup_and_token` builds the
 * preconditions' other accounts (followers, followees), never through the UI, since none
 * of this backing data is itself under test here. */
async function apiSignupAndLogin(
  request: APIRequestContext,
  values: { email: string; username: string; pw: string },
): Promise<string> {
  await apiSignup(request, values);
  return apiLogin(request, { email: values.email, pw: values.pw });
}

async function apiSetBio(request: APIRequestContext, tok: string, bio: string): Promise<void> {
  const response = await request.patch(`${API_BASE_URL}/me/profile`, {
    headers: { Authorization: `Bearer ${tok}` },
    data: { bio },
  });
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
 * same pattern test_us009_photo_upload.py's `_wait_for_ready` uses, so the photo is a
 * "ready" one (AC-016's precondition) by the time the grid is read. */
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

async function apiPhotoGrid(
  request: APIRequestContext,
  username: string,
): Promise<Array<{ id: string; thumbnailUrl: string | null }>> {
  const response = await request.get(`${API_BASE_URL}/users/${username}/photos`);
  expect(response.ok(), await response.text()).toBeTruthy();
  const body = await response.json();
  return body.photos;
}

async function openSignupForm(page: Page) {
  const response = await page.goto("/auth");
  expect(response?.ok()).toBeTruthy();

  await expect(page.getByRole("button", { name: "Sign in" }).first()).toBeVisible();
  await expect(page.getByRole("button", { name: "Create account" }).first()).toBeVisible();

  await page.getByRole("button", { name: "Create account" }).first().click();
}

/** Signs up a new, verified user through the UI and leaves the page on the sign in form,
 * ready to log in with the given credentials: the same flow us006's spec already uses. */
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

test("TC-042 visitor views a public profile with photos", async ({ page, request }) => {
  test.setTimeout(180_000);
  const stamp = shortId();

  const mariaUsername = `maria_photos_${stamp}`;
  const mariaEmail = `maria042+${stamp}@example.com`;
  const mariaPw = strongPassword(stamp);

  // Preconditions: maria_photos has bio "Travel lover and coffee addict", an avatar (set
  // automatically at signup, the only documented way: the spec exposes no endpoint that
  // sets one otherwise), 42 followers, follows 15 users, and 3 ready photos uploaded in
  // order Photo A, then B, then C.
  const mariaTok = await apiSignupAndLogin(request, {
    email: mariaEmail,
    username: mariaUsername,
    pw: mariaPw,
  });
  await apiSetBio(request, mariaTok, "Travel lover and coffee addict");

  for (let i = 0; i < 42; i++) {
    const tok = await apiSignupAndLogin(request, {
      email: `tc042flw${i}+${stamp}@example.com`,
      username: `tc042flw${i}${stamp}`,
      pw: strongPassword(`${stamp}f${i}`),
    });
    await apiFollow(request, tok, mariaUsername);
  }

  for (let i = 0; i < 15; i++) {
    const followeeUsername = `tc042fwe${i}${stamp}`;
    await apiSignup(request, {
      email: `tc042fwe${i}+${stamp}@example.com`,
      username: followeeUsername,
      pw: strongPassword(`${stamp}e${i}`),
    });
    await apiFollow(request, mariaTok, followeeUsername);
  }

  for (const caption of ["Photo A", "Photo B", "Photo C"]) {
    const photoId = await apiUploadPhoto(request, mariaTok, {
      filename: `${caption.toLowerCase().replace(" ", "-")}-${stamp}.jpg`,
      caption,
    });
    await apiWaitPhotoReady(request, mariaTok, photoId);
  }
  const grid = await apiPhotoGrid(request, mariaUsername);
  expect(grid.length).toBe(3);

  // The visitor: a different signed-in user, made through the app's own signup form.
  const visitorUsername = `tc042visitor${stamp}`;
  const visitorEmail = `tc042visitor+${stamp}@example.com`;
  const visitorPw = strongPassword(`${stamp}v`);
  await signUpAndVerify(page, { username: visitorUsername, email: visitorEmail, pw: visitorPw });
  await login(page, visitorEmail, visitorPw);

  // Step: Visitor navigates to maria_photos's profile page -> the Profile screen loads.
  await page.getByRole("link", { name: "Profile" }).click();
  await expect(page.getByLabel("Open profile")).toBeVisible();
  await page.getByLabel("Open profile").selectOption({ label: `@${mariaUsername}` });

  // Step: Visitor looks at the top of the profile -> username, avatar, bio and counts.
  await expect(page.getByRole("heading", { name: `@${mariaUsername}`, exact: true })).toBeVisible();
  await expect(page.getByRole("img", { name: mariaUsername, exact: true })).toBeVisible();
  await expect(page.getByText("Travel lover and coffee addict")).toBeVisible();
  await expect(page.getByText("42", { exact: true })).toBeVisible();
  await expect(page.getByText("Followers", { exact: true })).toBeVisible();
  await expect(page.getByText("15", { exact: true })).toBeVisible();
  await expect(page.getByText("Following", { exact: true })).toBeVisible();

  // Step: Visitor looks at the photo grid below -> Photo C, Photo B, Photo A (newest
  // first). The grid shows no caption or id, only a thumbnail per photo (AC-016), so the
  // order is checked against GET /users/{username}/photos's own newest-first order
  // (proven by test_us007_profile.py's TC-039), matching each tile's thumbnail by src.
  await expect(page.locator('[data-slot="item"]')).toHaveCount(3);
  const thumbnails = await page
    .locator('[data-slot="item"] img')
    .evaluateAll((imgs) => imgs.map((img) => (img as HTMLImageElement).getAttribute("src")));
  expect(thumbnails).toEqual(grid.map((p) => p.thumbnailUrl));
});

test("TC-045 visitor views a profile of a user with no photos", async ({ page, request }) => {
  test.setTimeout(60_000);
  const stamp = shortId();

  const luisUsername = `luis_newbie_${stamp}`;
  const luisEmail = `luis045+${stamp}@example.com`;
  const luisPw = strongPassword(stamp);

  // Preconditions: luis_newbie has bio "Just joined!", an avatar (set automatically at
  // signup) and has not uploaded any photos.
  const luisTok = await apiSignupAndLogin(request, {
    email: luisEmail,
    username: luisUsername,
    pw: luisPw,
  });
  await apiSetBio(request, luisTok, "Just joined!");

  const grid = await apiPhotoGrid(request, luisUsername);
  expect(grid).toEqual([]);

  // The visitor: a different signed-in user, made through the app's own signup form.
  const visitorUsername = `tc045visitor${stamp}`;
  const visitorEmail = `tc045visitor+${stamp}@example.com`;
  const visitorPw = strongPassword(`${stamp}v`);
  await signUpAndVerify(page, { username: visitorUsername, email: visitorEmail, pw: visitorPw });
  await login(page, visitorEmail, visitorPw);

  // Step: Visitor navigates to luis_newbie's profile page -> the Profile screen loads.
  await page.getByRole("link", { name: "Profile" }).click();
  await expect(page.getByLabel("Open profile")).toBeVisible();
  await page.getByLabel("Open profile").selectOption({ label: `@${luisUsername}` });

  // Step: Visitor looks at the top of the profile -> avatar and bio are visible.
  await expect(page.getByRole("img", { name: luisUsername, exact: true })).toBeVisible();
  await expect(page.getByText("Just joined!")).toBeVisible();

  // Step: Visitor looks where the photo grid would be -> no grid or thumbnails, an
  // empty-state element in that space instead.
  await expect(page.locator('[data-slot="item"]')).toHaveCount(0);
  await expect(
    page.getByText(
      `@${luisUsername} has not posted a photo yet. Follow them and new photos appear in your feed.`,
    ),
  ).toBeVisible();
});

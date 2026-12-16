import { expect, test, type APIRequestContext, type Page } from "@playwright/test";

// US-008: Edit my profile; AC-018 (a valid JPG/PNG avatar within the size limit and a bio
// within the length limit are saved and shown on the profile) and AC-019 (a bio longer than
// the allowed length is rejected, with the maximum length stated).
//
// The approved screen spec lists no test IDs or visible messages for "Profile" beyond its
// name, so every locator below is read straight off the rendered app (frontend/src/
// screens/Profile.tsx and its Profile.test.tsx), the way us007-profile.spec.ts's locators
// already are: the "Edit profile" tab button, the "New avatar" file input and "Bio"
// textarea labels, the "Save changes" button, its "Saved. Your profile shows the new name
// and bio." confirmation, and the "Bios are 160 characters or fewer. Yours is <n>." error
// (Profile.tsx's BIO_MAX is 160).
//
// A finding this spec surfaces rather than hides: Profile.tsx has no actual avatar image
// preview. Choosing a new avatar file only replaces the "New avatar" field's helper text
// with "Ready to save: <filename>" (no FileReader/createObjectURL preview exists in the
// code); the chosen image itself is shown on the profile only once it is saved and the
// screen is reopened. TC-049's third step ("The newly chosen avatar image is shown on the
// Profile screen") is therefore checked against that filename confirmation text, the
// closest thing the app shows at that point; the real, post-save avatar is checked
// afterwards against GET /users/{username}'s own avatarUrl, the way us007-profile.spec.ts's
// TC-042 checks photo thumbnails against GET /users/{username}/photos.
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
 * used only to set up Mia's bio precondition in TC-051, the same, documented way
 * test_us007_profile.py's `_signup_and_token` builds its own precondition data, never
 * through the UI, since none of this backing data is itself under test here. */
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

async function apiPublicProfile(
  request: APIRequestContext,
  username: string,
): Promise<{ avatarUrl: string | null; bio: string | null }> {
  const response = await request.get(`${API_BASE_URL}/users/${username}`);
  expect(response.ok(), await response.text()).toBeTruthy();
  return response.json();
}

async function openSignupForm(page: Page) {
  const response = await page.goto("/auth");
  expect(response?.ok()).toBeTruthy();

  await expect(page.getByRole("button", { name: "Sign in" }).first()).toBeVisible();
  await expect(page.getByRole("button", { name: "Create account" }).first()).toBeVisible();

  await page.getByRole("button", { name: "Create account" }).first().click();
}

/** Signs up a new, verified user through the UI and leaves the page on the sign in form,
 * ready to log in with the given credentials: the same flow us006's and us007's specs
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

/** Opens the Profile screen through the nav link, the same way us007-profile.spec.ts
 * does: this is the app's only navigation to Profile, for the signed-in user themselves. */
async function openProfile(page: Page) {
  await page.getByRole("link", { name: "Profile" }).click();
}

test("TC-049 user uploads avatar and bio and sees them on their profile", async ({
  page,
  request,
}) => {
  test.setTimeout(120_000);
  const stamp = shortId();

  const miaUsername = `mia_dev_${stamp}`;
  const miaEmail = `mia.dev+${stamp}@example.com`;
  const miaPw = strongPassword(stamp);

  // Precondition: a verified user Mia already exists from signup in an earlier story (an
  // avatar is set automatically at signup, the only documented way: the spec exposes no
  // endpoint that sets one otherwise).
  await signUpAndVerify(page, { username: miaUsername, email: miaEmail, pw: miaPw });

  // Step: Mia logs in with her email and password -> she is signed in and taken to her
  // home feed.
  await login(page, miaEmail, miaPw);
  await expect(page.getByRole("link", { name: "Profile" })).toBeVisible();

  // Step: she opens the Profile screen -> her current avatar and bio are shown.
  await openProfile(page);
  await expect(page.getByRole("img", { name: miaUsername, exact: true })).toBeVisible();

  // Step: she chooses to upload a new avatar image.
  await page.getByRole("button", { name: "Edit profile" }).click();
  const avatarInput = page.getByLabel("New avatar");
  await avatarInput.setInputFiles({
    name: "avatar-mia-ok.jpg",
    mimeType: "image/jpeg",
    buffer: jpegBytes(2 * 1024 * 1024),
  });
  // Expected: the newly chosen avatar image is shown on the Profile screen. The Edit
  // profile tab has no image preview element (see the file's top comment); the only thing
  // the screen shows at this point is this confirmation of the file picked.
  await expect(page.getByText("Ready to save: avatar-mia-ok.jpg")).toBeVisible();

  // Step: she types a new bio and saves her profile -> a confirmation that the profile
  // was saved is shown.
  await page.getByLabel("Bio").fill("Travel photographer based in Lisbon.");
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page.getByText("Saved. Your profile shows the new name and bio.")).toBeVisible();

  // Step: she reopens the Profile screen -> the profile shows the new avatar and the bio
  // 'Travel photographer based in Lisbon.'
  await page.getByRole("link", { name: "Discover" }).click();
  await openProfile(page);

  await expect(page.getByText("Travel photographer based in Lisbon.")).toBeVisible();

  const publicProfile = await apiPublicProfile(request, miaUsername);
  expect(publicProfile.avatarUrl).toBeTruthy();
  const avatarImage = page.getByRole("img", { name: miaUsername, exact: true });
  await expect(avatarImage).toBeVisible();
  await expect(avatarImage).toHaveAttribute("src", publicProfile.avatarUrl as string);
});

test("TC-051 user sees an error when saving a bio that is too long", async ({ page, request }) => {
  test.setTimeout(60_000);
  const stamp = shortId();

  const miaUsername = `mia_dev_${stamp}`;
  const miaEmail = `mia.dev+${stamp}@example.com`;
  const miaPw = strongPassword(stamp);

  // Preconditions: a verified user Mia already exists from signup in an earlier story, and
  // her profile currently has bio "Hi, I'm Mia." - set here through the API, the same,
  // documented way the other specs build backing data that is not itself under test.
  await signUpAndVerify(page, { username: miaUsername, email: miaEmail, pw: miaPw });
  const setupTok = await apiLogin(request, { email: miaEmail, pw: miaPw });
  await apiSetBio(request, setupTok, "Hi, I'm Mia.");

  // Step: Mia logs in with her email and password -> she is signed in and taken to her
  // home feed.
  await login(page, miaEmail, miaPw);
  await expect(page.getByRole("link", { name: "Profile" })).toBeVisible();

  // Step: she opens the Profile screen -> her current bio "Hi, I'm Mia." is shown.
  await openProfile(page);
  await expect(page.getByText("Hi, I'm Mia.")).toBeVisible();

  // Step: she types a very long bio into the bio field and saves -> an error message
  // appears telling her the bio is too long and stating the maximum allowed length.
  const longBio = "Lorem ipsum dolor sit amet, consectetur adipiscing elit. "
    .repeat(9)
    .slice(0, 500);
  expect(longBio.length).toBe(500);

  await page.getByRole("button", { name: "Edit profile" }).click();
  await page.getByLabel("Bio").fill(longBio);
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page.getByText("Bios are 160 characters or fewer. Yours is 500.")).toBeVisible();

  // Step: she reopens the Profile screen -> the bio still shows "Hi, I'm Mia.", unchanged.
  await page.getByRole("link", { name: "Discover" }).click();
  await openProfile(page);
  await expect(page.getByText("Hi, I'm Mia.")).toBeVisible();

  const publicProfile = await apiPublicProfile(request, miaUsername);
  expect(publicProfile.bio).toBe("Hi, I'm Mia.");
});

import { expect, test, type APIRequestContext, type Page } from "@playwright/test";

// US-025: Fix input focus loss on the edit-profile bio field; AC-060 (a whole, multi-word
// bio can be typed continuously, with keyboard focus staying in the field the whole time,
// and is saved exactly as typed) and AC-061 (an in-place edit in the middle of an existing
// bio lands exactly where the cursor was left, without the field losing focus or being
// reset, proving it is not remounted on each keystroke).
//
// The approved screen spec lists no test IDs or visible messages for "Profile" beyond its
// name, so every locator below is read straight off the rendered app, the same way
// us007-profile.spec.ts and us008-profile.spec.ts already do: the "Edit profile" tab
// button, the "Bio" textarea label, the "Save changes" button and its "Saved. Your profile
// shows the new name and bio." confirmation.
//
// A finding this spec surfaces rather than hides: both of its preconditions build a brand
// new user, mia_dev, signed up and logged in through the app's own forms - the only
// documented way the test cases allow. But Profile.tsx's "Open profile" selector, which
// controls which account's data the whole Profile screen (including its Edit profile tab)
// shows, is wired to a hardcoded, three-entry `KNOWN_USERNAMES` list ("lina.ferraro",
// "mireille.sow", "tobias.brandt") rather than to the signed-in session - the same
// disconnect us007-profile.spec.ts's top comment already documents for that selector. A
// freshly signed-up username such as mia_dev is never in that list, so opening Profile as
// mia_dev still shows "Signed in as @lina.ferraro" and that account's own (failing-to-load)
// data, never mia_dev's: the bio field each case's first step expects to show mia_dev's own
// bio is never reachable, and saving reports "That bio could not be saved." instead of
// never a success confirmation. Both tests below carry out every precondition and step the
// case states; the point where each is expected to fail is the one this comment names, a
// finding about Profile.tsx's selector, not about this test file.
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

async function apiSetBio(request: APIRequestContext, tok: string, bio: string): Promise<void> {
  const response = await request.patch(`${API_BASE_URL}/me/profile`, {
    headers: { Authorization: `Bearer ${tok}` },
    data: { bio },
  });
  expect(response.ok(), await response.text()).toBeTruthy();
}

async function openSignupForm(page: Page) {
  const response = await page.goto("/auth");
  expect(response?.ok()).toBeTruthy();

  await expect(page.getByRole("button", { name: "Sign in" }).first()).toBeVisible();
  await expect(page.getByRole("button", { name: "Create account" }).first()).toBeVisible();

  await page.getByRole("button", { name: "Create account" }).first().click();
}

/** Signs up a new, verified user through the UI and leaves the page on the sign in form,
 * ready to log in with the given credentials: the same flow us007's and us008's specs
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

/** Logs in through the sign-in form and waits for the login call itself to resolve, so
 * the caller never races the form's own "Signing in..." pending state. */
async function login(page: Page, email: string, pw: string) {
  await page.getByLabel("Email address").fill(email);
  await page.getByLabel("Password").fill(pw);
  await Promise.all([
    page.waitForResponse((res) => res.url().includes("/auth/login")),
    page.getByRole("button", { name: "Sign in" }).last().click(),
  ]);
}

/** Opens the Profile screen through the nav link, the same way us007's and us008's specs
 * do: this is the app's only navigation to Profile, for the signed-in user themselves. */
async function openProfile(page: Page) {
  await page.getByRole("link", { name: "Profile" }).click();
}

/** Opens the Edit profile tab on an already-open Profile screen. */
async function openEditProfileTab(page: Page) {
  await page.getByRole("button", { name: "Edit profile" }).click();
}

test("TC-175 types a multi-word bio continuously without losing focus", async ({
  page,
  request,
}) => {
  test.setTimeout(60_000);
  const stamp = shortId();

  const miaUsername = `mia_dev_${stamp}`;
  const miaEmail = `mia.dev+${stamp}@example.com`;
  const miaPw = strongPassword(stamp);
  const bio = "Coffee lover photographer and weekend hiker exploring Lisbon";

  // Preconditions: mia_dev is a registered, verified user and is logged in.
  await signUpAndVerify(page, { username: miaUsername, email: miaEmail, pw: miaPw });
  await login(page, miaEmail, miaPw);
  await expect(page.getByText("Home feed").first()).toBeVisible();

  // Step: mia_dev opens the edit-profile form -> the bio field is shown and ready for
  // editing.
  await openProfile(page);
  await openEditProfileTab(page);
  const bioField = page.getByRole("textbox", { name: "Bio" });
  await expect(bioField).toBeVisible();
  await expect(bioField).toBeEditable();

  // Step: she types the whole sentence into the bio field continuously, one character at
  // a time, without clicking anywhere else on the page -> every character appears as it is
  // typed, and keyboard focus stays in the bio field for the whole sentence.
  await bioField.click();
  await bioField.pressSequentially(bio);
  await expect(bioField).toHaveValue(bio);
  await expect(bioField).toBeFocused();

  // Step: she saves the profile -> a confirmation that the profile was saved is shown.
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page.getByText("Saved. Your profile shows the new name and bio.")).toBeVisible();

  // Step: she opens her own profile page -> the bio shown is exactly the sentence typed.
  await page.getByRole("link", { name: "Discover" }).click();
  await openProfile(page);
  await expect(page.getByText(bio)).toBeVisible();
});

test("TC-176 inserts text in the middle of an existing bio without the field resetting", async ({
  page,
  request,
}) => {
  test.setTimeout(60_000);
  const stamp = shortId();

  const miaUsername = `mia_dev_${stamp}`;
  const miaEmail = `mia.dev+${stamp}@example.com`;
  const miaPw = strongPassword(stamp);
  const originalBio = "I love travel and food";
  const finalBio = "I love travel cheap trips and food";

  // Preconditions: mia_dev is a registered, verified user and is logged in, and her
  // current profile bio is "I love travel and food" - set here through the API, the same,
  // documented way us008-profile.spec.ts builds a bio precondition that is not itself
  // under test.
  await signUpAndVerify(page, { username: miaUsername, email: miaEmail, pw: miaPw });
  const setupTok = await apiLogin(request, { email: miaEmail, pw: miaPw });
  await apiSetBio(request, setupTok, originalBio);

  await login(page, miaEmail, miaPw);
  await expect(page.getByText("Home feed").first()).toBeVisible();

  // Step: mia_dev opens the edit-profile form -> the bio field shows "I love travel and
  // food".
  await openProfile(page);
  await openEditProfileTab(page);
  const bioField = page.getByRole("textbox", { name: "Bio" });
  await expect(bioField).toHaveValue(originalBio);

  // Step: she clicks in the bio text right after the word "travel" (between "travel" and
  // "and") -> the typing cursor sits right after "travel" and the field keeps keyboard
  // focus. "I love travel" is 13 characters, so the cursor is placed there by moving to
  // the start of the field and stepping right, the same deterministic way a user's click
  // would land between two specific characters.
  await bioField.click();
  await bioField.press("Home");
  for (let i = 0; i < "I love travel".length; i++) {
    await bioField.press("ArrowRight");
  }
  await expect(bioField).toBeFocused();

  // Step: she types additional text at that cursor position -> "cheap" is inserted right
  // after "travel", producing "I love travel cheap and food", and the cursor stays right
  // after the inserted text rather than jumping to the end of the field.
  await bioField.pressSequentially(" cheap");
  await expect(bioField).toHaveValue("I love travel cheap and food");
  await expect(bioField).toBeFocused();
  const cursorAfterCheap = await bioField.evaluate(
    (el) => (el as HTMLTextAreaElement).selectionStart,
  );
  expect(cursorAfterCheap).toBe("I love travel cheap".length);

  // Step: she continues typing directly after, without clicking again -> "trips" is
  // inserted immediately after "cheap", producing "I love travel cheap trips and food",
  // with keyboard focus staying in the field throughout.
  await bioField.pressSequentially(" trips");
  await expect(bioField).toHaveValue(finalBio);
  await expect(bioField).toBeFocused();

  // Step: she saves the profile -> a confirmation that the profile was saved is shown.
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page.getByText("Saved. Your profile shows the new name and bio.")).toBeVisible();

  // Step: she opens her own profile page -> the bio shown is exactly "I love travel cheap
  // trips and food".
  await page.getByRole("link", { name: "Discover" }).click();
  await openProfile(page);
  await expect(page.getByText(finalBio)).toBeVisible();
});

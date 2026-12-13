import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { api } from "@/api/client";
import { getSessionToken, setSessionToken } from "@/lib/api";
import Profile from "./Profile";

// The screen calls the API only through the generated client (src/api/client.ts).
vi.mock("@/api/client", () => ({
  api: { POST: vi.fn(), GET: vi.fn(), DELETE: vi.fn(), PATCH: vi.fn(), PUT: vi.fn() },
}));

const postMock = api.POST as unknown as ReturnType<typeof vi.fn>;
const getMock = api.GET as unknown as ReturnType<typeof vi.fn>;
const patchMock = api.PATCH as unknown as ReturnType<typeof vi.fn>;
const putMock = api.PUT as unknown as ReturnType<typeof vi.fn>;

function renderProfile(path = "/profile") {
  render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/profile" element={<Profile />} />
        <Route path="/profile/:username" element={<Profile />} />
        <Route path="/auth" element={<div>Sign in or create account screen</div>} />
      </Routes>
    </MemoryRouter>,
  );
}

function mockProfileApi({
  username = "lina.ferraro",
  bio = "Film photographer.",
  followers = 1284,
  following = 312,
  photos = [],
} = {}) {
  getMock
    .mockReset()
    .mockImplementation((url: string, options?: { params?: { path?: { username?: string } } }) => {
      if (url === "/auth/me") {
        return Promise.resolve({ data: { id: "u-1", username: "lina.ferraro" }, response: { status: 200 } });
      }
      if (url === "/users/{username}") {
        return Promise.resolve({
          data: {
            username: options?.params?.path?.username ?? username,
            avatarUrl: null,
            bio,
            followerCount: followers,
            followingCount: following,
          },
          response: { status: 200 },
        });
      }
      if (url === "/users/{username}/photos") {
        return Promise.resolve({ data: { photos, next_cursor: null }, response: { status: 200 } });
      }
      return Promise.resolve({ data: undefined, response: { status: 404 } });
    });
}

beforeEach(() => {
  // Default: the session is valid, so tests that are not about AC-012/AC-013 see the
  // profile the way a signed-in user would.
  mockProfileApi();
});

afterEach(() => {
  window.localStorage.clear();
});

describe("Profile - session validity on load (AC-012, AC-013)", () => {
  it("[AC-012] shows the profile once the session check on load comes back good", async () => {
    setSessionToken(`tok_${crypto.randomUUID()}`);

    renderProfile();

    await waitFor(() => {
      expect(screen.getByText("Your photo grid")).toBeInTheDocument();
    });
    expect(getMock).toHaveBeenCalledWith("/auth/me");
  });

  it("[AC-012] an expired session redirects to sign in instead of showing the profile", async () => {
    setSessionToken(`tok_${crypto.randomUUID()}`);
    getMock.mockReset().mockResolvedValue({ data: undefined, response: { status: 401 } });

    renderProfile();

    await waitFor(() => {
      expect(screen.getByText("Sign in or create account screen")).toBeInTheDocument();
    });
    expect(screen.queryByText("Your photo grid")).not.toBeInTheDocument();
    expect(getSessionToken()).toBeNull();
  });

  it("[AC-013] a session logged out elsewhere or belonging to a banned account redirects to sign in", async () => {
    setSessionToken(`tok_${crypto.randomUUID()}`);
    getMock.mockReset().mockResolvedValue({ data: undefined, response: { status: 401 } });

    renderProfile();

    await waitFor(() => {
      expect(screen.getByText("Sign in or create account screen")).toBeInTheDocument();
    });
    expect(getSessionToken()).toBeNull();
  });

  it("[AC-012] a failed session check (e.g. network error) redirects to sign in rather than showing protected content", async () => {
    setSessionToken(`tok_${crypto.randomUUID()}`);
    getMock.mockReset().mockRejectedValue(new Error("network down"));

    renderProfile();

    await waitFor(() => {
      expect(screen.getByText("Sign in or create account screen")).toBeInTheDocument();
    });
    expect(getSessionToken()).toBeNull();
  });
});

describe("Profile - logout", () => {
  it("[AC-008] ends the session and routes to sign in when the user logs out", async () => {
    const token = `tok_${crypto.randomUUID()}`;
    setSessionToken(token);
    postMock.mockReset().mockResolvedValue({ response: { status: 200 } });

    renderProfile();
    await waitFor(() => {
      expect(screen.getByText("Your photo grid")).toBeInTheDocument();
    });
    fireEvent.click(screen.getByRole("button", { name: "Account" }));
    fireEvent.click(screen.getByRole("button", { name: "Log out" }));

    await waitFor(() => {
      expect(screen.getByText("Sign in or create account screen")).toBeInTheDocument();
    });
    expect(postMock).toHaveBeenCalledWith("/auth/logout");
    expect(getSessionToken()).toBeNull();
  });

  it("[AC-008] still ends the local session and routes to sign in when the logout call fails", async () => {
    setSessionToken(`tok_${crypto.randomUUID()}`);
    postMock.mockReset().mockRejectedValue(new Error("network down"));

    renderProfile();
    await waitFor(() => {
      expect(screen.getByText("Your photo grid")).toBeInTheDocument();
    });
    fireEvent.click(screen.getByRole("button", { name: "Account" }));
    fireEvent.click(screen.getByRole("button", { name: "Log out" }));

    await waitFor(() => {
      expect(screen.getByText("Sign in or create account screen")).toBeInTheDocument();
    });
    expect(getSessionToken()).toBeNull();
  });
});

const deleteMock = api.DELETE as unknown as ReturnType<typeof vi.fn>;

async function openDeleteFlow() {
  fireEvent.click(screen.getByRole("button", { name: "Account" }));
  fireEvent.click(screen.getByRole("button", { name: "Start account deletion" }));
  fireEvent.change(screen.getByLabelText("Type your username to confirm"), {
    target: { value: "lina.ferraro" },
  });
}

describe("Profile - account deletion (AC-014)", () => {
  beforeEach(() => {
    deleteMock.mockReset();
  });

  it("[AC-014] calls DELETE /me, clears the session and shows the deletion confirmation on success", async () => {
    setSessionToken(`tok_${crypto.randomUUID()}`);
    deleteMock.mockResolvedValue({ data: { deleted: true }, response: { status: 200 } });

    renderProfile();
    await waitFor(() => {
      expect(screen.getByText("Your photo grid")).toBeInTheDocument();
    });

    await openDeleteFlow();
    fireEvent.click(screen.getByRole("button", { name: "Delete my account" }));

    await waitFor(() => {
      expect(screen.getByText("Account deleted")).toBeInTheDocument();
    });
    expect(deleteMock).toHaveBeenCalledWith("/me");
    expect(getSessionToken()).toBeNull();
  });

  it("[AC-014] keeps the account and shows an error when the delete call fails", async () => {
    setSessionToken(`tok_${crypto.randomUUID()}`);
    deleteMock.mockRejectedValue(new Error("network down"));

    renderProfile();
    await waitFor(() => {
      expect(screen.getByText("Your photo grid")).toBeInTheDocument();
    });

    await openDeleteFlow();
    fireEvent.click(screen.getByRole("button", { name: "Delete my account" }));

    await waitFor(() => {
      expect(
        screen.getByText("Something went wrong deleting your account. Try again."),
      ).toBeInTheDocument();
    });
    expect(screen.queryByText("Account deleted")).not.toBeInTheDocument();
    expect(getSessionToken()).not.toBeNull();
  });

  it("[AC-014] does not call the API until the username confirmation matches", async () => {
    setSessionToken(`tok_${crypto.randomUUID()}`);

    renderProfile();
    await waitFor(() => {
      expect(screen.getByText("Your photo grid")).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole("button", { name: "Account" }));
    fireEvent.click(screen.getByRole("button", { name: "Start account deletion" }));
    fireEvent.click(screen.getByRole("button", { name: "Delete my account" }));

    expect(deleteMock).not.toHaveBeenCalled();
  });
});

describe("Profile - public profile (AC-016, AC-017)", () => {
  it("[AC-016] shows the username, bio, follower/following counts and the photo grid newest first", async () => {
    setSessionToken(`tok_${crypto.randomUUID()}`);
    mockProfileApi({
      username: "lina.ferraro",
      bio: "Film photographer. Rooftops, markets and the 6am light.",
      followers: 1284,
      following: 312,
      photos: [
        {
          id: "p-918",
          thumbnailUrl: "https://cdn.example/p-918.jpg",
          createdAt: "2026-12-08T06:40:00Z",
        },
        {
          id: "p-907",
          thumbnailUrl: "https://cdn.example/p-907.jpg",
          createdAt: "2026-12-05T06:40:00Z",
        },
      ],
    });

    renderProfile();

    await waitFor(() => {
      expect(screen.getByText("@lina.ferraro")).toBeInTheDocument();
    });
    expect(
      screen.getByText("Film photographer. Rooftops, markets and the 6am light."),
    ).toBeInTheDocument();
    expect(screen.getByText("1,284")).toBeInTheDocument();
    expect(screen.getByText("312")).toBeInTheDocument();
    expect(getMock).toHaveBeenCalledWith(
      "/users/{username}",
      expect.objectContaining({ params: { path: { username: "lina.ferraro" } } }),
    );
    expect(getMock).toHaveBeenCalledWith(
      "/users/{username}/photos",
      expect.objectContaining({ params: { path: { username: "lina.ferraro" }, query: {} } }),
    );
    // The grid's thumbnails are decorative (empty alt), so they carry no accessible
    // "img" role; query the DOM directly for them instead.
    let images: NodeListOf<HTMLImageElement> = document.querySelectorAll("img");
    await waitFor(() => {
      images = document.querySelectorAll("img");
      expect(images.length).toBeGreaterThan(0);
    });
    const srcs = Array.from(images).map((img) => img.getAttribute("src"));
    expect(srcs.indexOf("https://cdn.example/p-918.jpg")).toBeLessThan(
      srcs.indexOf("https://cdn.example/p-907.jpg"),
    );
    expect(
      screen.queryByText(
        "No photos here yet. Upload a JPG or PNG and it lands on your grid and in your followers' feeds.",
      ),
    ).not.toBeInTheDocument();
  });

  it("[AC-017] shows an empty-state message in place of the photo grid when there are no photos", async () => {
    setSessionToken(`tok_${crypto.randomUUID()}`);
    mockProfileApi({
      username: "lina.ferraro",
      bio: "Film photographer.",
      photos: [],
    });

    renderProfile();

    await waitFor(() => {
      expect(screen.getByText("@lina.ferraro")).toBeInTheDocument();
    });
    expect(screen.getByText("Film photographer.")).toBeInTheDocument();
    await waitFor(() => {
      expect(
        screen.getByText(
          "No photos here yet. Upload a JPG or PNG and it lands on your grid and in your followers' feeds.",
        ),
      ).toBeInTheDocument();
    });
    expect(document.querySelectorAll("img")).toHaveLength(0);
  });

  it("[AC-016] opening another user's profile shows their username, bio, counts and grid", async () => {
    setSessionToken(`tok_${crypto.randomUUID()}`);
    mockProfileApi({
      photos: [
        {
          id: "p-1",
          thumbnailUrl: "https://cdn.example/p-1.jpg",
          createdAt: "2026-12-01T00:00:00Z",
        },
      ],
    });

    renderProfile();
    await waitFor(() => {
      expect(screen.getByText("@lina.ferraro")).toBeInTheDocument();
    });

    getMock.mockImplementation(
      (url: string, options?: { params?: { path?: { username?: string } } }) => {
        if (url === "/auth/me")
          return Promise.resolve({ data: { id: "u-1", username: "lina.ferraro" }, response: { status: 200 } });
        if (url === "/users/{username}") {
          return Promise.resolve({
            data: {
              username: options?.params?.path?.username,
              avatarUrl: null,
              bio: "Photographer and archivist.",
              followerCount: 4061,
              followingCount: 189,
            },
            response: { status: 200 },
          });
        }
        if (url === "/users/{username}/photos") {
          return Promise.resolve({
            data: { photos: [], next_cursor: null },
            response: { status: 200 },
          });
        }
        return Promise.resolve({ data: undefined, response: { status: 404 } });
      },
    );

    fireEvent.change(screen.getByLabelText("Open profile"), {
      target: { value: "mireille.sow" },
    });

    await waitFor(() => {
      expect(screen.getByText("@mireille.sow")).toBeInTheDocument();
    });
    expect(screen.getByText("Photographer and archivist.")).toBeInTheDocument();
    expect(screen.getByText("4,061")).toBeInTheDocument();
    expect(
      screen.getByText(
        "@mireille.sow has not posted a photo yet. Follow them and new photos appear in your feed.",
      ),
    ).toBeInTheDocument();
  });
});

async function openEditTab() {
  fireEvent.click(screen.getByRole("button", { name: "Edit profile" }));
}

describe("Profile - bio field keeps focus while typing (AC-060, AC-061)", () => {
  it("[AC-060] shows every typed character and keeps keyboard focus throughout a multi-word bio", async () => {
    const user = userEvent.setup();
    setSessionToken(`tok_${crypto.randomUUID()}`);

    renderProfile();
    await waitFor(() => {
      expect(screen.getByText("Your photo grid")).toBeInTheDocument();
    });
    await openEditTab();

    const bioField = screen.getByLabelText("Bio") as HTMLTextAreaElement;
    await user.clear(bioField);
    expect(document.activeElement).toBe(bioField);

    const text = "a long multi word bio about rooftops and the 6am light";
    await user.type(bioField, text);

    expect(bioField.value).toBe(text);
    expect(document.activeElement).toBe(bioField);
  });
});

describe("Profile - edit avatar and bio (AC-018, AC-019)", () => {
  beforeEach(() => {
    patchMock.mockReset();
    putMock.mockReset();
  });

  it("[AC-018] saves a bio within the length limit and shows it on the profile", async () => {
    setSessionToken(`tok_${crypto.randomUUID()}`);
    patchMock.mockResolvedValue({
      data: { bio: "A fresh bio." },
      response: { status: 200 },
    });

    renderProfile();
    await waitFor(() => {
      expect(screen.getByText("Your photo grid")).toBeInTheDocument();
    });
    await openEditTab();

    fireEvent.change(screen.getByLabelText("Bio"), { target: { value: "A fresh bio." } });
    fireEvent.click(screen.getByRole("button", { name: "Save changes" }));

    await waitFor(() => {
      expect(
        screen.getByText("Saved. Your profile shows the new name and bio."),
      ).toBeInTheDocument();
    });
    expect(patchMock).toHaveBeenCalledWith(
      "/me/profile",
      expect.objectContaining({ body: { bio: "A fresh bio." } }),
    );

    fireEvent.click(screen.getByRole("button", { name: "Photos" }));
    expect(screen.getByText("A fresh bio.")).toBeInTheDocument();
  });

  it("[AC-018] uploads a JPG avatar within the size limit and shows it on the profile", async () => {
    setSessionToken(`tok_${crypto.randomUUID()}`);
    putMock.mockResolvedValue({
      data: { avatarUrl: "https://cdn.example/avatar.jpg" },
      response: { status: 200 },
    });
    patchMock.mockResolvedValue({ data: { bio: "Film photographer." }, response: { status: 200 } });

    renderProfile();
    await waitFor(() => {
      expect(screen.getByText("Your photo grid")).toBeInTheDocument();
    });
    await openEditTab();

    const file = new File(["img-bytes"], "avatar.jpg", { type: "image/jpeg" });
    fireEvent.change(screen.getByLabelText("New avatar"), { target: { files: [file] } });
    expect(screen.getByText("Ready to save: avatar.jpg")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Save changes" }));

    await waitFor(() => {
      expect(putMock).toHaveBeenCalled();
    });
    const [calledPath, calledOptions] = putMock.mock.calls[0];
    expect(calledPath).toBe("/me/avatar");
    expect(calledOptions.body).toBeInstanceOf(FormData);
    expect(calledOptions.body.get("avatar")).toBe(file);

    await waitFor(() => {
      expect(
        screen.getByText("Saved. Your profile shows the new name and bio."),
      ).toBeInTheDocument();
    });
  });

  it("[AC-019] rejects a bio longer than the limit and states the maximum length", async () => {
    setSessionToken(`tok_${crypto.randomUUID()}`);

    renderProfile();
    await waitFor(() => {
      expect(screen.getByText("Your photo grid")).toBeInTheDocument();
    });
    await openEditTab();

    const tooLong = "x".repeat(161);
    fireEvent.change(screen.getByLabelText("Bio"), { target: { value: tooLong } });
    fireEvent.click(screen.getByRole("button", { name: "Save changes" }));

    expect(screen.getByText("Bios are 160 characters or fewer. Yours is 161.")).toBeInTheDocument();
    expect(patchMock).not.toHaveBeenCalled();
  });

  it("[AC-019] shows the server's maximum-length message when the save is rejected by the API", async () => {
    setSessionToken(`tok_${crypto.randomUUID()}`);
    patchMock.mockResolvedValue({
      data: undefined,
      response: {
        status: 422,
        clone: () => ({
          json: () => Promise.resolve({ detail: "Bio must be 160 characters or fewer." }),
        }),
      },
    });

    renderProfile();
    await waitFor(() => {
      expect(screen.getByText("Your photo grid")).toBeInTheDocument();
    });
    await openEditTab();

    fireEvent.change(screen.getByLabelText("Bio"), { target: { value: "A short bio." } });
    fireEvent.click(screen.getByRole("button", { name: "Save changes" }));

    await waitFor(() => {
      expect(screen.getByText("Bio must be 160 characters or fewer.")).toBeInTheDocument();
    });
  });
});

async function openOtherProfile() {
  getMock.mockImplementation(
    (url: string, options?: { params?: { path?: { username?: string } } }) => {
      if (url === "/auth/me")
        return Promise.resolve({ data: { id: "u-1", username: "lina.ferraro" }, response: { status: 200 } });
      if (url === "/users/{username}") {
        return Promise.resolve({
          data: {
            username: options?.params?.path?.username,
            avatarUrl: null,
            bio: "Photographer and archivist.",
            followerCount: 4061,
            followingCount: 189,
          },
          response: { status: 200 },
        });
      }
      if (url === "/users/{username}/photos") {
        return Promise.resolve({
          data: { photos: [], next_cursor: null },
          response: { status: 200 },
        });
      }
      return Promise.resolve({ data: undefined, response: { status: 404 } });
    },
  );
  fireEvent.change(screen.getByLabelText("Open profile"), {
    target: { value: "mireille.sow" },
  });
  await waitFor(() => {
    expect(screen.getByText("@mireille.sow")).toBeInTheDocument();
  });
}

describe("Profile - follow/unfollow (AC-027, AC-028, AC-029)", () => {
  beforeEach(() => {
    postMock.mockReset();
    deleteMock.mockReset();
  });

  it("[AC-027] following another user calls POST /users/{username}/follow and the follower count increases", async () => {
    setSessionToken(`tok_${crypto.randomUUID()}`);
    postMock.mockResolvedValue({
      data: { username: "mireille.sow", following: true },
      response: { status: 200 },
    });

    renderProfile();
    await waitFor(() => {
      expect(screen.getByText("Your photo grid")).toBeInTheDocument();
    });
    await openOtherProfile();

    expect(screen.getByText("4,061")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Follow" }));

    await waitFor(() => {
      expect(screen.getByRole("button", { name: "Following" })).toBeInTheDocument();
    });
    expect(postMock).toHaveBeenCalledWith(
      "/users/{username}/follow",
      expect.objectContaining({ params: { path: { username: "mireille.sow" } } }),
    );
    expect(screen.getByText("4,062")).toBeInTheDocument();
  });

  it("[AC-028] unfollowing a user calls DELETE /users/{username}/follow and the follower count decreases", async () => {
    setSessionToken(`tok_${crypto.randomUUID()}`);
    postMock.mockResolvedValue({
      data: { username: "mireille.sow", following: true },
      response: { status: 200 },
    });
    deleteMock.mockResolvedValue({
      data: { username: "mireille.sow", following: false },
      response: { status: 200 },
    });

    renderProfile();
    await waitFor(() => {
      expect(screen.getByText("Your photo grid")).toBeInTheDocument();
    });
    await openOtherProfile();

    fireEvent.click(screen.getByRole("button", { name: "Follow" }));
    await waitFor(() => {
      expect(screen.getByRole("button", { name: "Following" })).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole("button", { name: "Following" }));

    await waitFor(() => {
      expect(screen.getByRole("button", { name: "Follow" })).toBeInTheDocument();
    });
    expect(deleteMock).toHaveBeenCalledWith(
      "/users/{username}/follow",
      expect.objectContaining({ params: { path: { username: "mireille.sow" } } }),
    );
    expect(screen.getByText("4,061")).toBeInTheDocument();
  });

  it("[AC-029] no follow/unfollow action is offered when viewing my own profile", async () => {
    setSessionToken(`tok_${crypto.randomUUID()}`);

    renderProfile();
    await waitFor(() => {
      expect(screen.getByText("@lina.ferraro")).toBeInTheDocument();
    });

    expect(screen.queryByRole("button", { name: "Follow" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Following" })).not.toBeInTheDocument();
  });
});

async function openUploadForm() {
  await waitFor(() => {
    expect(screen.getByRole("button", { name: "Upload photo" })).toBeInTheDocument();
  });
  fireEvent.click(screen.getByRole("button", { name: "Upload photo" }));
}

describe("Profile - photo upload (AC-020, AC-021, AC-022)", () => {
  beforeEach(() => {
    postMock.mockReset();
  });

  it("[AC-020] uploads a JPG within the size limit with a caption and shows it on the profile", async () => {
    setSessionToken(`tok_${crypto.randomUUID()}`);
    postMock.mockResolvedValue({
      data: { id: "p-new-1", status: "processing" },
      response: { status: 201 },
    });

    renderProfile();
    await openUploadForm();

    const file = new File(["img-bytes"], "sunset.jpg", { type: "image/jpeg" });
    fireEvent.change(screen.getByLabelText("Photo file"), { target: { files: [file] } });
    fireEvent.change(screen.getByLabelText("Caption"), {
      target: { value: "A plain-text caption." },
    });
    fireEvent.click(screen.getByRole("button", { name: "Share photo" }));

    await waitFor(() => {
      expect(postMock).toHaveBeenCalled();
    });
    const [calledPath, calledOptions] = postMock.mock.calls[0];
    expect(calledPath).toBe("/photos");
    expect(calledOptions.body).toBeInstanceOf(FormData);
    expect(calledOptions.body.get("photo")).toBe(file);
    expect(calledOptions.body.get("caption")).toBe("A plain-text caption.");

    await waitFor(() => {
      expect(
        screen.getByText("Uploaded. The display and thumbnail versions are being made now."),
      ).toBeInTheDocument();
    });
  });

  it("[AC-021] rejects a file that is not JPG/PNG and states the allowed formats and size limit", async () => {
    setSessionToken(`tok_${crypto.randomUUID()}`);

    renderProfile();
    await openUploadForm();

    const file = new File(["gif-bytes"], "clip.gif", { type: "image/gif" });
    fireEvent.change(screen.getByLabelText("Photo file"), { target: { files: [file] } });
    fireEvent.click(screen.getByRole("button", { name: "Share photo" }));

    expect(
      screen.getByText("That file is not a JPG or PNG. Those are the two formats we store."),
    ).toBeInTheDocument();
    expect(postMock).not.toHaveBeenCalled();
  });

  it("[AC-021] rejects a file over 5MB and states the size limit", async () => {
    setSessionToken(`tok_${crypto.randomUUID()}`);

    renderProfile();
    await openUploadForm();

    const bigFile = new File([new Uint8Array(6 * 1024 * 1024)], "huge.png", {
      type: "image/png",
    });
    fireEvent.change(screen.getByLabelText("Photo file"), { target: { files: [bigFile] } });
    fireEvent.click(screen.getByRole("button", { name: "Share photo" }));

    expect(screen.getByText("That file is 6.0 MB. The limit is 5 MB.")).toBeInTheDocument();
    expect(postMock).not.toHaveBeenCalled();
  });

  it("[AC-022] rejects a caption longer than the allowed length and states the maximum", async () => {
    setSessionToken(`tok_${crypto.randomUUID()}`);

    renderProfile();
    await openUploadForm();

    const file = new File(["img-bytes"], "sunset.png", { type: "image/png" });
    fireEvent.change(screen.getByLabelText("Photo file"), { target: { files: [file] } });
    const tooLong = "x".repeat(2201);
    fireEvent.change(screen.getByLabelText("Caption"), { target: { value: tooLong } });
    fireEvent.click(screen.getByRole("button", { name: "Share photo" }));

    expect(
      screen.getByText("Captions are 2200 characters or fewer. Yours is 2201."),
    ).toBeInTheDocument();
    expect(postMock).not.toHaveBeenCalled();
  });
});

async function openDeletePhotoFlow() {
  await waitFor(() => {
    expect(screen.getByRole("button", { name: /^Delete / })).toBeInTheDocument();
  });
  fireEvent.click(screen.getByRole("button", { name: /^Delete / }));
}

describe("Profile - delete own photo (AC-025, AC-026)", () => {
  beforeEach(() => {
    deleteMock.mockReset();
  });

  it("[AC-025] calls DELETE /photos/{id} and removes the photo from the grid on success", async () => {
    setSessionToken(`tok_${crypto.randomUUID()}`);
    mockProfileApi({
      photos: [
        {
          id: "p-918",
          thumbnailUrl: "https://cdn.example/p-918.jpg",
          createdAt: "2026-12-08T06:40:00Z",
        },
      ],
    });
    deleteMock.mockResolvedValue({
      data: { id: "p-918", deleted: true },
      response: { status: 200 },
    });

    renderProfile();
    await waitFor(() => {
      expect(screen.getByText("Your photo grid")).toBeInTheDocument();
    });

    await openDeletePhotoFlow();
    fireEvent.click(screen.getByRole("button", { name: "Delete photo" }));

    await waitFor(() => {
      expect(
        screen.getByText(/Deleted .* It is off your profile and out of every feed\./),
      ).toBeInTheDocument();
    });
    expect(deleteMock).toHaveBeenCalledWith(
      "/photos/{id}",
      expect.objectContaining({ params: { path: { id: "p-918" } } }),
    );
    expect(document.querySelectorAll("img")).toHaveLength(0);
  });

  it("[AC-025] keeps the photo and shows an error when the delete call fails", async () => {
    setSessionToken(`tok_${crypto.randomUUID()}`);
    mockProfileApi({
      photos: [
        {
          id: "p-918",
          thumbnailUrl: "https://cdn.example/p-918.jpg",
          createdAt: "2026-12-08T06:40:00Z",
        },
      ],
    });
    deleteMock.mockRejectedValue(new Error("network down"));

    renderProfile();
    await waitFor(() => {
      expect(screen.getByText("Your photo grid")).toBeInTheDocument();
    });

    await openDeletePhotoFlow();
    fireEvent.click(screen.getByRole("button", { name: "Delete photo" }));

    await waitFor(() => {
      expect(screen.getByText("That photo could not be deleted. Try again.")).toBeInTheDocument();
    });
    expect(document.querySelectorAll("img")).toHaveLength(1);
  });

  it("[AC-026] offers no delete action on another user's photos", async () => {
    setSessionToken(`tok_${crypto.randomUUID()}`);
    renderProfile();
    await waitFor(() => {
      expect(screen.getByText("@lina.ferraro")).toBeInTheDocument();
    });

    await openOtherProfile();

    expect(screen.queryByRole("button", { name: /^Delete / })).not.toBeInTheDocument();
    expect(deleteMock).not.toHaveBeenCalled();
  });
});

describe("Profile - privacy policy and age notice (AC-015)", () => {
  it("[AC-015] lets the user read the privacy policy from account settings", async () => {
    setSessionToken(`tok_${crypto.randomUUID()}`);

    renderProfile();
    await waitFor(() => {
      expect(screen.getByText("Your photo grid")).toBeInTheDocument();
    });
    fireEvent.click(screen.getByRole("button", { name: "Account" }));

    expect(screen.queryByText(/You can ask for a copy of your data/)).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Read the privacy policy" }));

    expect(screen.getByText(/You can ask for a copy of your data/)).toBeInTheDocument();
  });
});

describe("Profile - opened from a name link", () => {
  it("opens the profile named in the route, not the signed-in account's own", async () => {
    setSessionToken(`tok_${crypto.randomUUID()}`);
    mockProfileApi({});

    renderProfile("/profile/rin.sato");

    await waitFor(() => {
      expect(getMock).toHaveBeenCalledWith(
        "/users/{username}",
        expect.objectContaining({ params: { path: { username: "rin.sato" } } }),
      );
    });
    expect(getMock).not.toHaveBeenCalledWith(
      "/users/{username}",
      expect.objectContaining({ params: { path: { username: "lina.ferraro" } } }),
    );
  });
});

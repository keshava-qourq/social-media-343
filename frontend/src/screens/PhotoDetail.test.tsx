import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { api } from "@/api/client";
import PhotoDetail from "./PhotoDetail";

// The screen calls the API only through the generated client (src/api/client.ts).
vi.mock("@/api/client", () => ({
  api: { DELETE: vi.fn(), GET: vi.fn(), POST: vi.fn() },
}));

const deleteMock = api.DELETE as unknown as ReturnType<typeof vi.fn>;
const getMock = api.GET as unknown as ReturnType<typeof vi.fn>;
const postMock = api.POST as unknown as ReturnType<typeof vi.fn>;

const ME = "sana.ruiz";
const OTHER = { photoId: "p-7742", owner: "mira.kalnins" };
const OWN = { photoId: "p-7698", owner: ME };

// The caption the mock photo p-7742 (owned by mira.kalnins) is served with.
const PHOTO_CAPTION =
  "Fog over Kalnciema bridge, ten minutes before the market opened. Borrowed 35mm, one roll left.";

// Test-specific answers; installApi() serves them for the three calls the screen makes
// on load: GET /auth/me, GET /photos/{id} and GET /photos/{id}/comments.
let photoOverride = null;
let commentsById = {};

function installApi() {
  getMock.mockImplementation((url, opts) => {
    const id = opts?.params?.path?.id;
    if (url === "/auth/me") {
      return Promise.resolve({ data: { id: "u-1", username: ME }, response: { status: 200 } });
    }
    if (url === "/photos/{id}") {
      if (photoOverride) return Promise.resolve(photoOverride);
      const owner = id === OWN.photoId ? OWN.owner : OTHER.owner;
      return Promise.resolve({
        data: {
          id,
          caption: PHOTO_CAPTION,
          status: "ready",
          authorUsername: owner,
          displayUrl: null,
          thumbnailUrl: null,
          likeCount: 128,
          commentCount: 3,
          viewerHasLiked: false,
          createdAt: "2026-12-09T08:14:00Z",
        },
        response: { status: 200 },
      });
    }
    if (url === "/photos/{id}/comments") {
      const entry = commentsById[id];
      if (entry === "error") return Promise.reject(new Error("network down"));
      return Promise.resolve({ data: { comments: entry || [] }, response: { status: 200 } });
    }
    return Promise.resolve({ data: undefined, response: { status: 404 } });
  });
}

// Opens /photo-detail/:id the way the Profile grid and the Feed do, then waits for the
// photo and the signed-in username to load.
async function renderPhotoDetail(photo = OTHER) {
  render(
    <MemoryRouter initialEntries={["/photo-detail/" + photo.photoId]}>
      <Routes>
        <Route path="/photo-detail/:id" element={<PhotoDetail />} />
      </Routes>
    </MemoryRouter>,
  );
  await screen.findByLabelText("Add a comment as @" + ME);
  await screen.findByText(/· posted/);
}

beforeEach(() => {
  deleteMock.mockReset();
  getMock.mockReset();
  postMock.mockReset();
  photoOverride = null;
  commentsById = {};
  installApi();
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("PhotoDetail - delete own photo (AC-025)", () => {
  it("[AC-025] calls DELETE /photos/{id} and shows the deletion confirmation once it succeeds", async () => {
    deleteMock.mockResolvedValue({
      data: { id: "p-7698", deleted: true },
      response: { status: 200 },
    });

    await renderPhotoDetail(OWN);

    fireEvent.click(screen.getByRole("button", { name: "Delete photo" }));
    expect(screen.getByText("Delete this photo?")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("alertdialog").querySelector("button"));

    await waitFor(() => {
      expect(screen.getByText("This photo is gone")).toBeInTheDocument();
    });
    expect(deleteMock).toHaveBeenCalledWith(
      "/photos/{id}",
      expect.objectContaining({ params: { path: { id: "p-7698" } } }),
    );
  });

  it("[AC-025] shows an error and keeps the photo when the delete call fails", async () => {
    deleteMock.mockRejectedValue(new Error("network down"));

    await renderPhotoDetail(OWN);

    fireEvent.click(screen.getByRole("button", { name: "Delete photo" }));
    fireEvent.click(screen.getByRole("alertdialog").querySelector("button"));

    await waitFor(() => {
      expect(screen.getByText("That photo could not be deleted. Try again.")).toBeInTheDocument();
    });
    expect(screen.queryByText("This photo is gone")).not.toBeInTheDocument();
  });
});

describe("PhotoDetail - no delete for a photo you do not own (AC-026)", () => {
  it("[AC-026] offers no delete action, only report, for a photo owned by someone else", async () => {
    await renderPhotoDetail();

    expect(screen.queryByRole("button", { name: "Delete photo" })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Report photo" })).toBeInTheDocument();
    expect(deleteMock).not.toHaveBeenCalled();
  });
});

describe("PhotoDetail - uses the display-sized version (AC-024)", () => {
  it("[AC-024] renders the server-generated display version of the photo, not the thumbnail", async () => {
    photoOverride = {
      data: {
        id: "p-7742",
        caption: PHOTO_CAPTION,
        authorUsername: "mira.kalnins",
        status: "ready",
        displayUrl: "https://cdn.example.com/photos/p-7742/display.jpg",
        thumbnailUrl: "https://cdn.example.com/photos/p-7742/thumb.jpg",
        likeCount: 128,
        commentCount: 3,
        viewerHasLiked: false,
        createdAt: new Date().toISOString(),},
      response: { status: 200 },
    };

    await renderPhotoDetail();

    await waitFor(() => {
      expect(getMock).toHaveBeenCalledWith(
        "/photos/{id}",
        expect.objectContaining({ params: { path: { id: "p-7742" } } }),
      );
    });

    const img = await screen.findByAltText("Photo by mira.kalnins: " + PHOTO_CAPTION);
    expect(img).toHaveAttribute("src", "https://cdn.example.com/photos/p-7742/display.jpg");
  });

  it("[AC-024] falls back to the placeholder while no display version is available yet", async () => {
    photoOverride = {
      data: {
        id: "p-7742",
        caption: PHOTO_CAPTION,
        authorUsername: "mira.kalnins",
        status: "processing",
        displayUrl: null,
        thumbnailUrl: null,
        likeCount: 128,
        commentCount: 3,
        viewerHasLiked: false,
        createdAt: new Date().toISOString(),},
      response: { status: 200 },
    };

    await renderPhotoDetail();

    await waitFor(() => {
      expect(getMock).toHaveBeenCalled();
    });

    const placeholder = screen.getByRole("img", {
      name: "Photo by mira.kalnins: " + PHOTO_CAPTION,
    });
    expect(placeholder.tagName).not.toBe("IMG");
    expect(document.querySelector("img")).not.toBeInTheDocument();
  });
});

function mockComments(byPhotoId) {
  commentsById = byPhotoId;
}

describe("PhotoDetail - comment list (AC-037)", () => {
  it("[AC-037] loads the flat comment list from GET /photos/{id}/comments, attributed to its author", async () => {
    mockComments({
      "p-7742": [
        {
          id: "c-1",
          photo_id: "p-7742",
          comment: "That light is doing all the work.",
          authorUsername: "tomas.lindqvist",
          createdAt: new Date().toISOString(),
        },
      ],
    });

    await renderPhotoDetail();

    await waitFor(() => {
      expect(getMock).toHaveBeenCalledWith(
        "/photos/{id}/comments",
        expect.objectContaining({ params: { path: { id: "p-7742" } } }),
      );
    });
    expect(await screen.findByText("That light is doing all the work.")).toBeInTheDocument();
    expect(screen.getByText("@tomas.lindqvist")).toBeInTheDocument();
  });

  it("[AC-037] shows the empty-comments message when the photo has none yet", async () => {
    mockComments({ "p-7742": [] });

    await renderPhotoDetail();

    expect(await screen.findByText("No comments yet")).toBeInTheDocument();
  });

  it("[AC-037] shows an error state when the comment list fails to load", async () => {
    mockComments({ "p-7742": "error" });

    await renderPhotoDetail();

    expect(await screen.findByText("Comments didn't load")).toBeInTheDocument();
  });

  it("[AC-037] submitting a comment within the limit posts it and shows it attributed to me", async () => {
    mockComments({ "p-7742": [] });
    postMock.mockResolvedValue({
      data: {
        id: "c-new",
        photo_id: "p-7742",
        comment: "Great shot!",
        authorUsername: "sana.ruiz",
        createdAt: new Date().toISOString(),
      },
      response: { status: 201 },
    });

    await renderPhotoDetail();
    await screen.findByText("No comments yet");

    fireEvent.change(screen.getByLabelText("Add a comment as @sana.ruiz"), {
      target: { value: "Great shot!" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Post comment" }));

    await waitFor(() => {
      expect(screen.getByText("Great shot!")).toBeInTheDocument();
    });
    expect(postMock).toHaveBeenCalledWith(
      "/photos/{id}/comments",
      expect.objectContaining({
        params: { path: { id: "p-7742" } },
        body: { comment: "Great shot!" },
      }),
    );
    expect(screen.getByText("@sana.ruiz")).toBeInTheDocument();
  });
});

describe("PhotoDetail - comment validation (AC-038)", () => {
  it("[AC-038] rejects an empty comment and states the length rule", async () => {
    mockComments({ "p-7742": [] });

    await renderPhotoDetail();
    await screen.findByText("No comments yet");

    fireEvent.click(screen.getByRole("button", { name: "Post comment" }));

    expect(
      screen.getByText("Write something first. A comment can't be empty."),
    ).toBeInTheDocument();
    expect(postMock).not.toHaveBeenCalled();
  });

  it("[AC-038] rejects a comment longer than the limit and states the length rule", async () => {
    mockComments({ "p-7742": [] });

    await renderPhotoDetail();
    await screen.findByText("No comments yet");

    const tooLong = "x".repeat(2201);
    fireEvent.change(screen.getByLabelText("Add a comment as @sana.ruiz"), {
      target: { value: tooLong },
    });
    fireEvent.click(screen.getByRole("button", { name: "Post comment" }));

    expect(
      screen.getByText("That comment is 2201 characters. Trim it to 2200 or fewer and post again."),
    ).toBeInTheDocument();
    expect(postMock).not.toHaveBeenCalled();
  });

  it("[AC-038] shows the server's length-rule message when the post is rejected", async () => {
    mockComments({ "p-7742": [] });
    postMock.mockResolvedValue({
      data: undefined,
      response: {
        status: 422,
        clone: () => ({
          json: () => Promise.resolve({ detail: "Comment must be 2200 characters or fewer." }),
        }),
      },
    });

    await renderPhotoDetail();
    await screen.findByText("No comments yet");

    fireEvent.change(screen.getByLabelText("Add a comment as @sana.ruiz"), {
      target: { value: "A fine comment." },
    });
    fireEvent.click(screen.getByRole("button", { name: "Post comment" }));

    await waitFor(() => {
      expect(screen.getByText("Comment must be 2200 characters or fewer.")).toBeInTheDocument();
    });
  });
});

describe("PhotoDetail - delete a comment (AC-039)", () => {
  it("[AC-039] deletes a comment I made and removes it from the list", async () => {
    mockComments({
      "p-7742": [
        {
          id: "c-mine",
          photo_id: "p-7742",
          comment: "My own words.",
          authorUsername: "sana.ruiz",
          createdAt: new Date().toISOString(),
        },
      ],
    });
    deleteMock.mockResolvedValue({
      data: { id: "c-mine", deleted: true },
      response: { status: 200 },
    });

    await renderPhotoDetail();
    expect(await screen.findByText("My own words.")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Delete" }));
    expect(screen.getByText("Delete this comment?")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("alertdialog").querySelector("button"));

    await waitFor(() => {
      expect(screen.queryByText("My own words.")).not.toBeInTheDocument();
    });
    expect(deleteMock).toHaveBeenCalledWith(
      "/comments/{id}",
      expect.objectContaining({ params: { path: { id: "c-mine" } } }),
    );
  });

  it("[AC-039] deletes a comment on a photo I own, even though someone else wrote it", async () => {
    mockComments({
      "p-7742": [],
      "p-7698": [
        {
          id: "c-other",
          photo_id: "p-7698",
          comment: "Nice glaze.",
          authorUsername: "mira.kalnins",
          createdAt: new Date().toISOString(),
        },
      ],
    });
    deleteMock.mockResolvedValue({
      data: { id: "c-other", deleted: true },
      response: { status: 200 },
    });

    await renderPhotoDetail(OWN);

    expect(await screen.findByText("Nice glaze.")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Delete (your photo)" }));
    fireEvent.click(screen.getByRole("alertdialog").querySelector("button"));

    await waitFor(() => {
      expect(screen.queryByText("Nice glaze.")).not.toBeInTheDocument();
    });
    expect(deleteMock).toHaveBeenCalledWith(
      "/comments/{id}",
      expect.objectContaining({ params: { path: { id: "c-other" } } }),
    );
  });

  it("[AC-039] shows an error and keeps the comment when the delete call fails", async () => {
    mockComments({
      "p-7742": [
        {
          id: "c-mine",
          photo_id: "p-7742",
          comment: "My own words.",
          authorUsername: "sana.ruiz",
          createdAt: new Date().toISOString(),
        },
      ],
    });
    deleteMock.mockRejectedValue(new Error("network down"));

    await renderPhotoDetail();
    expect(await screen.findByText("My own words.")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Delete" }));
    fireEvent.click(screen.getByRole("alertdialog").querySelector("button"));

    await waitFor(() => {
      expect(screen.getByText("That comment could not be deleted. Try again.")).toBeInTheDocument();
    });
    expect(screen.getByText("My own words.")).toBeInTheDocument();
  });
});

describe("PhotoDetail - like a photo (AC-034, AC-035, AC-036)", () => {
  it("[AC-034] liking an unliked photo calls POST /photos/{id}/likes and shows the increased count and liked state", async () => {
    postMock.mockResolvedValue({
      data: { id: "p-7742", likeCount: 129, viewerHasLiked: true },
      response: { status: 200 },
    });

    await renderPhotoDetail();

    expect(screen.getByRole("button", { name: "Like" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Like" }));

    await waitFor(() => {
      expect(screen.getByRole("button", { name: "Liked" })).toBeInTheDocument();
    });
    expect(screen.getByText("129")).toBeInTheDocument();
    expect(postMock).toHaveBeenCalledWith(
      "/photos/{id}/likes",
      expect.objectContaining({ params: { path: { id: "p-7742" } } }),
    );
    expect(deleteMock).not.toHaveBeenCalled();
  });

  it("[AC-035] liking the photo again while it is already liked does not record a second like", async () => {
    postMock.mockResolvedValue({
      data: { id: "p-7742", likeCount: 129, viewerHasLiked: true },
      response: { status: 200 },
    });

    await renderPhotoDetail();
    fireEvent.click(screen.getByRole("button", { name: "Like" }));

    await waitFor(() => {
      expect(screen.getByRole("button", { name: "Liked" })).toBeInTheDocument();
    });

    deleteMock.mockResolvedValue({
      data: { id: "p-7742", likeCount: 128, viewerHasLiked: false },
      response: { status: 200 },
    });
    // The only way to act on an already-liked photo from this control is to remove it:
    // clicking it again toggles the like off rather than sending a second like.
    fireEvent.click(screen.getByRole("button", { name: "Liked" }));

    await waitFor(() => {
      expect(screen.getByRole("button", { name: "Like" })).toBeInTheDocument();
    });
    expect(postMock).toHaveBeenCalledTimes(1);
  });

  it("[AC-036] removing a like calls DELETE /photos/{id}/likes and shows the decreased count and unliked state", async () => {
    postMock.mockResolvedValue({
      data: { id: "p-7742", likeCount: 129, viewerHasLiked: true },
      response: { status: 200 },
    });
    deleteMock.mockResolvedValue({
      data: { id: "p-7742", likeCount: 128, viewerHasLiked: false },
      response: { status: 200 },
    });

    await renderPhotoDetail();
    fireEvent.click(screen.getByRole("button", { name: "Like" }));

    await waitFor(() => {
      expect(screen.getByRole("button", { name: "Liked" })).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole("button", { name: "Liked" }));

    await waitFor(() => {
      expect(screen.getByRole("button", { name: "Like" })).toBeInTheDocument();
    });
    expect(screen.getByText("128")).toBeInTheDocument();
    expect(deleteMock).toHaveBeenCalledWith(
      "/photos/{id}/likes",
      expect.objectContaining({ params: { path: { id: "p-7742" } } }),
    );
  });
});

describe("PhotoDetail - report a photo or comment (AC-047, AC-048)", () => {
  it("[AC-047] submitting a report, with an optional reason, calls POST /reports and shows a confirmation", async () => {
    postMock.mockResolvedValue({
      data: {
        id: "r-1",
        target_type: "photo",
        target_id: "p-7742",
        reason: "Spam",
        status: "open",
        createdAt: new Date().toISOString(),
      },
      response: { status: 201 },
    });

    await renderPhotoDetail();
    fireEvent.click(screen.getByRole("button", { name: "Report photo" }));

    fireEvent.change(
      screen.getByPlaceholderText("Add a reason for the moderator, up to 300 characters"),
      {
        target: { value: "Spam" },
      },
    );
    fireEvent.click(screen.getByRole("button", { name: "Send report" }));

    await waitFor(() => {
      expect(
        screen.getByText(
          "Report sent. It has been added to the moderation queue for a moderator to review.",
        ),
      ).toBeInTheDocument();
    });
    expect(postMock).toHaveBeenCalledWith(
      "/reports",
      expect.objectContaining({
        body: { target_type: "photo", target_id: "p-7742", reason: "Spam" },
      }),
    );
  });

  it("[AC-047] a report with no reason is still sent, the reason left out of the request", async () => {
    postMock.mockResolvedValue({
      data: {
        id: "r-2",
        target_type: "photo",
        target_id: "p-7742",
        reason: null,
        status: "open",
        createdAt: new Date().toISOString(),
      },
      response: { status: 201 },
    });

    await renderPhotoDetail();
    fireEvent.click(screen.getByRole("button", { name: "Report photo" }));
    fireEvent.click(screen.getByRole("button", { name: "Send report" }));

    await waitFor(() => {
      expect(postMock).toHaveBeenCalledWith(
        "/reports",
        expect.objectContaining({
          body: { target_type: "photo", target_id: "p-7742", reason: undefined },
        }),
      );
    });
  });

  it("[AC-048] the server rejecting a duplicate report (409) tells me it is already reported", async () => {
    postMock.mockResolvedValue({ data: null, response: { status: 409 } });

    await renderPhotoDetail();
    fireEvent.click(screen.getByRole("button", { name: "Report photo" }));
    fireEvent.click(screen.getByRole("button", { name: "Send report" }));

    await waitFor(() => {
      expect(
        screen.getByText(
          "You already reported this. It's in the moderation queue, so there is nothing more to do.",
        ),
      ).toBeInTheDocument();
    });
  });

  it("[AC-048] reopening the report panel after it was already reported shows the already-reported message, with no further call", async () => {
    postMock.mockResolvedValueOnce({
      data: {
        id: "r-3",
        target_type: "photo",
        target_id: "p-7742",
        reason: null,
        status: "open",
        createdAt: new Date().toISOString(),
      },
      response: { status: 201 },
    });

    await renderPhotoDetail();
    fireEvent.click(screen.getByRole("button", { name: "Report photo" }));
    fireEvent.click(screen.getByRole("button", { name: "Send report" }));

    await waitFor(() => {
      expect(
        screen.getByText(
          "Report sent. It has been added to the moderation queue for a moderator to review.",
        ),
      ).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole("button", { name: "Report photo" }));

    expect(
      screen.getByText(
        "You already reported this. It's in the moderation queue, so there is nothing more to do.",
      ),
    ).toBeInTheDocument();
    expect(postMock).toHaveBeenCalledTimes(1);
  });

  it("[AC-047] shows an error and keeps the form open when the report call fails", async () => {
    postMock.mockRejectedValue(new Error("network down"));

    await renderPhotoDetail();
    fireEvent.click(screen.getByRole("button", { name: "Report photo" }));
    fireEvent.click(screen.getByRole("button", { name: "Send report" }));

    await waitFor(() => {
      expect(screen.getByText("That report could not be sent. Try again.")).toBeInTheDocument();
    });
    expect(screen.getByRole("button", { name: "Send report" })).toBeInTheDocument();
  });
});

describe("PhotoDetail - opens the photo named in the route", () => {
  it("shows the photo's real owner and caption from GET /photos/{id}", async () => {
    await renderPhotoDetail();

    expect(screen.getByText("@mira.kalnins")).toBeInTheDocument();
    expect(screen.getByText(PHOTO_CAPTION)).toBeInTheDocument();
    expect(getMock).toHaveBeenCalledWith(
      "/photos/{id}",
      expect.objectContaining({ params: { path: { id: "p-7742" } } }),
    );
  });

  it("says that no photo is open when the route has no id", () => {
    render(
      <MemoryRouter initialEntries={["/photo-detail"]}>
        <Routes>
          <Route path="/photo-detail" element={<PhotoDetail />} />
        </Routes>
      </MemoryRouter>,
    );

    expect(screen.getByText("Open a photo first")).toBeInTheDocument();
    expect(getMock).not.toHaveBeenCalledWith("/photos/{id}", expect.anything());
  });

  it("says the photo is not available when the API answers 404", async () => {
    photoOverride = { data: undefined, response: { status: 404 } };
    render(
      <MemoryRouter initialEntries={["/photo-detail/gone"]}>
        <Routes>
          <Route path="/photo-detail/:id" element={<PhotoDetail />} />
        </Routes>
      </MemoryRouter>,
    );

    expect(await screen.findByText("This photo is not available")).toBeInTheDocument();
  });
});

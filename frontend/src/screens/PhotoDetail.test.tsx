import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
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

function renderPhotoDetail() {
  render(
    <MemoryRouter>
      <PhotoDetail />
    </MemoryRouter>,
  );
}

// The caption the screen's mock data uses for photo p-7742 (owned by mira.kalnins).
const PHOTO_CAPTION =
  "Fog over Kalnciema bridge, ten minutes before the market opened. Borrowed 35mm, one roll left.";

// The screen opens on a photo someone else owns (p-7742); switch to the viewer's own
// photo (p-7698) to exercise the owner-only delete action.
function openOwnPhoto() {
  fireEvent.click(screen.getByRole("button", { name: "Open photo p-7698 by sana.ruiz" }));
}

beforeEach(() => {
  deleteMock.mockReset();
  getMock.mockReset();
  postMock.mockReset();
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

    renderPhotoDetail();
    openOwnPhoto();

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

    renderPhotoDetail();
    openOwnPhoto();

    fireEvent.click(screen.getByRole("button", { name: "Delete photo" }));
    fireEvent.click(screen.getByRole("alertdialog").querySelector("button"));

    await waitFor(() => {
      expect(screen.getByText("That photo could not be deleted. Try again.")).toBeInTheDocument();
    });
    expect(screen.queryByText("This photo is gone")).not.toBeInTheDocument();
  });
});

describe("PhotoDetail - no delete for a photo you do not own (AC-026)", () => {
  it("[AC-026] offers no delete action, only report, for a photo owned by someone else", () => {
    renderPhotoDetail();

    expect(screen.queryByRole("button", { name: "Delete photo" })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Report photo" })).toBeInTheDocument();
    expect(deleteMock).not.toHaveBeenCalled();
  });
});

describe("PhotoDetail - uses the display-sized version (AC-024)", () => {
  it("[AC-024] renders the server-generated display version of the photo, not the thumbnail", async () => {
    getMock.mockResolvedValue({
      data: {
        id: "p-7742",
        caption: "Fog over Kalnciema bridge.",
        status: "ready",
        display_url: "https://cdn.example.com/photos/p-7742/display.jpg",
        thumbnail_url: "https://cdn.example.com/photos/p-7742/thumb.jpg",
        like_count: 128,
        comment_count: 3,
        viewer_has_liked: false,
        created_at: new Date().toISOString(),
      },
      response: { status: 200 },
    });

    renderPhotoDetail();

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
    getMock.mockResolvedValue({
      data: {
        id: "p-7742",
        caption: "Fog over Kalnciema bridge.",
        status: "processing",
        display_url: null,
        thumbnail_url: null,
        like_count: 128,
        comment_count: 3,
        viewer_has_liked: false,
        created_at: new Date().toISOString(),
      },
      response: { status: 200 },
    });

    renderPhotoDetail();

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

describe("PhotoDetail - like a photo (AC-034, AC-035, AC-036)", () => {
  it("[AC-034] liking an unliked photo calls POST /photos/{id}/likes and shows the increased count and liked state", async () => {
    postMock.mockResolvedValue({
      data: { id: "p-7742", likeCount: 129, viewerHasLiked: true },
      response: { status: 200 },
    });

    renderPhotoDetail();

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

    renderPhotoDetail();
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

    renderPhotoDetail();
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

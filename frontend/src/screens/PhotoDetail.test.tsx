import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { api } from "@/api/client";
import PhotoDetail from "./PhotoDetail";

// The screen calls the API only through the generated client (src/api/client.ts).
vi.mock("@/api/client", () => ({
  api: { DELETE: vi.fn() },
}));

const deleteMock = api.DELETE as unknown as ReturnType<typeof vi.fn>;

function renderPhotoDetail() {
  render(
    <MemoryRouter>
      <PhotoDetail />
    </MemoryRouter>,
  );
}

// The screen opens on a photo someone else owns (p-7742); switch to the viewer's own
// photo (p-7698) to exercise the owner-only delete action.
function openOwnPhoto() {
  fireEvent.click(screen.getByRole("button", { name: "Open photo p-7698 by sana.ruiz" }));
}

beforeEach(() => {
  deleteMock.mockReset();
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

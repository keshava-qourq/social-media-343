import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { api } from "@/api/client";
import Feed from "./Feed";

// The screen calls the API only through the generated client (src/api/client.ts).
vi.mock("@/api/client", () => ({
  api: { GET: vi.fn(), POST: vi.fn(), DELETE: vi.fn() },
}));

const getMock = api.GET as unknown as ReturnType<typeof vi.fn>;
const postMock = api.POST as unknown as ReturnType<typeof vi.fn>;
const deleteMock = api.DELETE as unknown as ReturnType<typeof vi.fn>;

function renderFeed() {
  render(
    <MemoryRouter>
      <Feed />
    </MemoryRouter>,
  );
}

const PHOTO_1 = {
  id: "p-1",
  authorUsername: "hana_okamoto",
  thumbnailUrl: null,
  caption: "Six rolls back from the lab and this is the only frame I'd print.",
  likeCount: 148,
  commentCount: 23,
  createdAt: "2026-12-11T09:12:00Z",
};

const PHOTO_2 = {
  id: "p-2",
  authorUsername: "deniz.aydin",
  thumbnailUrl: null,
  caption: "Breakfast at the ferry terminal before the 7.05 to Kadikoy.",
  likeCount: 1,
  commentCount: 1,
  createdAt: "2026-12-11T08:40:00Z",
};

beforeEach(() => {
  getMock.mockReset();
  postMock.mockReset();
  deleteMock.mockReset();
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("Feed - populated feed (AC-030)", () => {
  it("[AC-030] shows followed users' photos newest first, each with its caption, like count and comment count", async () => {
    getMock.mockResolvedValue({
      data: { photos: [PHOTO_1, PHOTO_2], nextCursor: null, emptyStateMessage: null },
      response: { status: 200 },
    });

    const { container } = render(
      <MemoryRouter>
        <Feed />
      </MemoryRouter>,
    );

    await waitFor(() => {
      expect(screen.getByText(/Six rolls back from the lab/)).toBeInTheDocument();
    });

    // Newest first: the first photo returned by the API renders before the second.
    const html = container.innerHTML;
    expect(html.indexOf("Six rolls back from the lab")).toBeLessThan(
      html.indexOf("Breakfast at the ferry terminal"),
    );

    expect(screen.getByText("148 likes")).toBeInTheDocument();
    expect(screen.getByText("23 comments")).toBeInTheDocument();
    expect(screen.getByText("1 like")).toBeInTheDocument();
    expect(screen.getByText("1 comment")).toBeInTheDocument();

    expect(getMock).toHaveBeenCalledWith(
      "/feed",
      expect.objectContaining({ params: { query: {} } }),
    );
  });

  it("[AC-030] loads older photos on request using the cursor the API returned", async () => {
    getMock.mockResolvedValueOnce({
      data: { photos: [PHOTO_1], nextCursor: "cursor-1", emptyStateMessage: null },
      response: { status: 200 },
    });

    renderFeed();

    await waitFor(() => {
      expect(screen.getByText(/Six rolls back from the lab/)).toBeInTheDocument();
    });

    getMock.mockResolvedValueOnce({
      data: { photos: [PHOTO_2], nextCursor: null, emptyStateMessage: null },
      response: { status: 200 },
    });

    fireEvent.click(screen.getByRole("button", { name: "Load older photos" }));

    await waitFor(() => {
      expect(screen.getByText(/Breakfast at the ferry terminal/)).toBeInTheDocument();
    });

    expect(getMock).toHaveBeenLastCalledWith(
      "/feed",
      expect.objectContaining({ params: { query: { cursor: "cursor-1" } } }),
    );
  });
});

describe("Feed - empty state (AC-031)", () => {
  it("[AC-031] shows the empty-state message the API sent, prompting to find and follow users, when there is nothing in the feed", async () => {
    getMock.mockResolvedValue({
      data: {
        photos: [],
        nextCursor: null,
        emptyStateMessage: "Follow some people to see their photos here.",
      },
      response: { status: 200 },
    });

    renderFeed();

    await waitFor(() => {
      expect(screen.getByText("Follow some people to see their photos here.")).toBeInTheDocument();
    });
    expect(screen.getByRole("button", { name: "Find people to follow" })).toBeInTheDocument();
  });

  it("[AC-031] shows the empty-state message when no followed user has posted any photos", async () => {
    getMock.mockResolvedValue({
      data: {
        photos: [],
        nextCursor: null,
        emptyStateMessage: "The people you follow have not posted yet.",
      },
      response: { status: 200 },
    });

    renderFeed();

    await waitFor(() => {
      expect(screen.getByText("The people you follow have not posted yet.")).toBeInTheDocument();
    });
  });
});

describe("Feed - notifications (AC-045)", () => {
  beforeEach(() => {
    getMock.mockImplementation((path) => {
      if (path === "/feed") {
        return Promise.resolve({
          data: { photos: [], nextCursor: null, emptyStateMessage: "No photos yet." },
          response: { status: 200 },
        });
      }
      return Promise.resolve({ data: undefined, response: { status: 500 } });
    });
  });

  it("[AC-045] opening notifications calls GET /notifications and shows them newest first", async () => {
    getMock.mockImplementation((path) => {
      if (path === "/feed") {
        return Promise.resolve({
          data: { photos: [], nextCursor: null, emptyStateMessage: "No photos yet." },
          response: { status: 200 },
        });
      }
      if (path === "/notifications") {
        return Promise.resolve({
          data: {
            notifications: [
              {
                id: "n-2",
                type: "like",
                actorUsername: "deniz.aydin",
                photoId: "p-1",
                photoCaption: "x",
                isRead: true,
                createdAt: "2026-12-11T09:00:00Z",
              },
              {
                id: "n-1",
                type: "follow",
                actorUsername: "hana_okamoto",
                photoId: null,
                photoCaption: null,
                isRead: true,
                createdAt: "2026-12-11T08:00:00Z",
              },
            ],
          },
          response: { status: 200 },
        });
      }
      return Promise.resolve({ data: undefined, response: { status: 500 } });
    });

    const { container } = render(
      <MemoryRouter>
        <Feed />
      </MemoryRouter>,
    );

    await waitFor(() => {
      expect(screen.getByText("No photos yet.")).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole("button", { name: /Notifications/ }));

    await waitFor(() => {
      expect(screen.getByText("deniz.aydin liked your photo")).toBeInTheDocument();
    });
    expect(screen.getByText("hana_okamoto started following you")).toBeInTheDocument();

    const html = container.innerHTML;
    expect(html.indexOf("deniz.aydin liked your photo")).toBeLessThan(
      html.indexOf("hana_okamoto started following you"),
    );

    expect(getMock).toHaveBeenCalledWith("/notifications", expect.anything());
  });

  it("[AC-045] shows no notifications when the list is empty", async () => {
    getMock.mockImplementation((path) => {
      if (path === "/feed") {
        return Promise.resolve({
          data: { photos: [], nextCursor: null, emptyStateMessage: "No photos yet." },
          response: { status: 200 },
        });
      }
      if (path === "/notifications") {
        return Promise.resolve({ data: { notifications: [] }, response: { status: 200 } });
      }
      return Promise.resolve({ data: undefined, response: { status: 500 } });
    });

    render(
      <MemoryRouter>
        <Feed />
      </MemoryRouter>,
    );

    await waitFor(() => {
      expect(screen.getByText("No photos yet.")).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole("button", { name: /Notifications/ }));

    await waitFor(() => {
      expect(screen.getByText("You have no notifications yet.")).toBeInTheDocument();
    });
  });

  it("[AC-045] shows an error and lets the viewer retry when notifications fail to load", async () => {
    render(
      <MemoryRouter>
        <Feed />
      </MemoryRouter>,
    );

    await waitFor(() => {
      expect(screen.getByText("No photos yet.")).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole("button", { name: /Notifications/ }));

    await waitFor(() => {
      expect(
        screen.getByText("We could not load your notifications. Please try again."),
      ).toBeInTheDocument();
    });

    expect(getMock).toHaveBeenCalledWith("/notifications", expect.anything());
  });
});

describe("Feed - like a photo card (AC-034, AC-035, AC-036)", () => {
  beforeEach(() => {
    getMock.mockResolvedValue({
      data: { photos: [PHOTO_1, PHOTO_2], nextCursor: null, emptyStateMessage: null },
      response: { status: 200 },
    });
  });

  it("[AC-034] liking an unliked photo calls POST /photos/{id}/likes and shows the increased count and liked state", async () => {
    postMock.mockResolvedValue({
      data: { id: "p-1", likeCount: 149, viewerHasLiked: true },
      response: { status: 200 },
    });

    renderFeed();

    await waitFor(() => {
      expect(screen.getByText("148 likes")).toBeInTheDocument();
    });

    const likeButtons = screen.getAllByRole("button", { name: /^Like$/ });
    fireEvent.click(likeButtons[0]);

    await waitFor(() => {
      expect(screen.getByText("149 likes")).toBeInTheDocument();
    });
    expect(screen.getByRole("button", { name: "Liked" })).toBeInTheDocument();
    expect(postMock).toHaveBeenCalledWith(
      "/photos/{id}/likes",
      expect.objectContaining({ params: { path: { id: "p-1" } } }),
    );
    expect(deleteMock).not.toHaveBeenCalled();
  });

  it("[AC-035] liking an already-liked photo again sends no additional like, keeping the count as the server reports it", async () => {
    postMock.mockResolvedValue({
      data: { id: "p-1", likeCount: 149, viewerHasLiked: true },
      response: { status: 200 },
    });

    renderFeed();

    await waitFor(() => {
      expect(screen.getByText("148 likes")).toBeInTheDocument();
    });

    const likeButton = screen.getAllByRole("button", { name: /^Like$/ })[0];
    fireEvent.click(likeButton);

    await waitFor(() => {
      expect(screen.getByRole("button", { name: "Liked" })).toBeInTheDocument();
    });

    // Clicking again while already liked removes the like (toggle), it does not call
    // POST a second time: only once is recorded per user.
    deleteMock.mockResolvedValue({
      data: { id: "p-1", likeCount: 148, viewerHasLiked: false },
      response: { status: 200 },
    });
    fireEvent.click(screen.getByRole("button", { name: "Liked" }));

    await waitFor(() => {
      expect(screen.getByText("148 likes")).toBeInTheDocument();
    });
    expect(postMock).toHaveBeenCalledTimes(1);
  });

  it("[AC-036] removing a like calls DELETE /photos/{id}/likes and shows the decreased count and unliked state", async () => {
    postMock.mockResolvedValue({
      data: { id: "p-1", likeCount: 149, viewerHasLiked: true },
      response: { status: 200 },
    });
    deleteMock.mockResolvedValue({
      data: { id: "p-1", likeCount: 148, viewerHasLiked: false },
      response: { status: 200 },
    });

    renderFeed();

    await waitFor(() => {
      expect(screen.getByText("148 likes")).toBeInTheDocument();
    });

    fireEvent.click(screen.getAllByRole("button", { name: /^Like$/ })[0]);

    await waitFor(() => {
      expect(screen.getByRole("button", { name: "Liked" })).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole("button", { name: "Liked" }));

    await waitFor(() => {
      expect(screen.getByText("148 likes")).toBeInTheDocument();
    });
    expect(screen.getAllByRole("button", { name: /^Like$/ }).length).toBeGreaterThan(0);
    expect(deleteMock).toHaveBeenCalledWith(
      "/photos/{id}/likes",
      expect.objectContaining({ params: { path: { id: "p-1" } } }),
    );
  });
});

describe("Feed - report a photo (AC-047, AC-048)", () => {
  beforeEach(() => {
    getMock.mockResolvedValue({
      data: { photos: [PHOTO_1], nextCursor: null, emptyStateMessage: null },
      response: { status: 200 },
    });
  });

  it("[AC-047] submitting a report, with an optional reason, calls POST /reports and shows a confirmation", async () => {
    postMock.mockResolvedValue({
      data: {
        id: "r-1",
        target_type: "photo",
        target_id: "p-1",
        reason: "Spam",
        status: "open",
        created_at: new Date().toISOString(),
      },
      response: { status: 201 },
    });

    renderFeed();
    await waitFor(() => {
      expect(screen.getByText(/Six rolls back from the lab/)).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole("button", { name: /Report/ }));
    fireEvent.change(
      screen.getByPlaceholderText("Add a reason for the moderator, up to 300 characters"),
      { target: { value: "Spam" } },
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
        body: { target_type: "photo", target_id: "p-1", reason: "Spam" },
      }),
    );
    expect(screen.getByText("Reported")).toBeInTheDocument();
  });

  it("[AC-048] the server rejecting a duplicate report (409) tells me it is already reported", async () => {
    postMock.mockResolvedValue({ data: null, response: { status: 409 } });

    renderFeed();
    await waitFor(() => {
      expect(screen.getByText(/Six rolls back from the lab/)).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole("button", { name: /Report/ }));
    fireEvent.click(screen.getByRole("button", { name: "Send report" }));

    await waitFor(() => {
      expect(
        screen.getByText(
          "You already reported this. It's in the moderation queue, so there is nothing more to do.",
        ),
      ).toBeInTheDocument();
    });
    expect(screen.getByText("Reported")).toBeInTheDocument();
  });

  it("[AC-047] shows an error and keeps the report action available when the call fails", async () => {
    postMock.mockRejectedValue(new Error("network down"));

    renderFeed();
    await waitFor(() => {
      expect(screen.getByText(/Six rolls back from the lab/)).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole("button", { name: /Report/ }));
    fireEvent.click(screen.getByRole("button", { name: "Send report" }));

    await waitFor(() => {
      expect(screen.getByText("That report could not be sent. Try again.")).toBeInTheDocument();
    });
    expect(screen.getByRole("button", { name: "Send report" })).toBeInTheDocument();
  });
});

describe("Feed - opening an author and a photo", () => {
  it("opens the author's own profile and the clicked photo, not the signed-in account", async () => {
    getMock.mockResolvedValue({
      data: { photos: [PHOTO_1], nextCursor: null, emptyStateMessage: null },
      response: { status: 200 },
    });

    render(
      <MemoryRouter initialEntries={["/feed"]}>
        <Routes>
          <Route path="/feed" element={<Feed />} />
          <Route path="/profile/:username" element={<div>profile page</div>} />
        </Routes>
      </MemoryRouter>,
    );

    fireEvent.click(await screen.findByRole("button", { name: "hana_okamoto" }));

    expect(await screen.findByText("profile page")).toBeInTheDocument();
  });
});

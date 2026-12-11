import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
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

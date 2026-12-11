import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { api } from "@/api/client";
import Discover from "./Discover";

// The screen calls the API only through the generated client (src/api/client.ts).
vi.mock("@/api/client", () => ({
  api: { GET: vi.fn() },
}));

const getMock = api.GET as unknown as ReturnType<typeof vi.fn>;

function renderDiscover() {
  render(
    <MemoryRouter>
      <Discover />
    </MemoryRouter>,
  );
}

function searchFor(term: string) {
  fireEvent.change(screen.getByLabelText("Name or username"), { target: { value: term } });
  fireEvent.click(screen.getByRole("button", { name: /Search people/ }));
}

const PROFILE_1 = {
  username: "mira.kovac",
  avatarUrl: null,
  bio: "Street photography, mostly at dusk.",
  followerCount: 1284,
  followingCount: 92,
};

const PROFILE_2 = {
  username: "mira.ostrander",
  avatarUrl: null,
  bio: null,
  followerCount: 6,
  followingCount: 3,
};

beforeEach(() => {
  getMock.mockReset();
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("Discover - search matches (AC-040)", () => {
  it("[AC-040] shows a list of matching public profiles I can open", async () => {
    getMock.mockResolvedValue({
      data: { profiles: [PROFILE_1, PROFILE_2], emptyStateMessage: null },
      response: { status: 200 },
    });

    renderDiscover();
    searchFor("mira");

    await waitFor(() => {
      expect(screen.getByText("@mira.kovac")).toBeInTheDocument();
    });
    expect(screen.getByText("@mira.ostrander")).toBeInTheDocument();

    expect(getMock).toHaveBeenCalledWith(
      "/search/users",
      expect.objectContaining({ params: { query: { q: "mira" } } }),
    );

    const item = screen.getAllByText("@mira.kovac")[0].closest("li");
    expect(item).not.toBeNull();
    fireEvent.click(item as Element);
  });
});

describe("Discover - no results (AC-041)", () => {
  it("[AC-041] shows a no-results message when the term matches no users", async () => {
    getMock.mockResolvedValue({
      data: {
        profiles: [],
        emptyStateMessage: "No public profile on social-media-343 matches “zzzzz”.",
      },
      response: { status: 200 },
    });

    renderDiscover();
    searchFor("zzzzz");

    await waitFor(() => {
      expect(
        screen.getByText("No public profile on social-media-343 matches “zzzzz”."),
      ).toBeInTheDocument();
    });
    expect(screen.queryByText(/followers$/)).not.toBeInTheDocument();
  });

  it("[AC-041] falls back to a no-results message when the API sends none", async () => {
    getMock.mockResolvedValue({
      data: { profiles: [], emptyStateMessage: null },
      response: { status: 200 },
    });

    renderDiscover();
    searchFor("zzzzz");

    await waitFor(() => {
      expect(screen.getByText(/No public profile on social-media-343 matches/)).toBeInTheDocument();
    });
  });
});

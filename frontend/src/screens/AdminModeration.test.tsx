import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { api } from "@/api/client";
import AdminModeration from "./AdminModeration";

// The screen calls the API only through the generated client (src/api/client.ts).
vi.mock("@/api/client", () => ({
  api: { GET: vi.fn(), POST: vi.fn() },
}));

const getMock = api.GET as unknown as ReturnType<typeof vi.fn>;
const postMock = api.POST as unknown as ReturnType<typeof vi.fn>;

function renderScreen() {
  render(
    <MemoryRouter>
      <AdminModeration />
    </MemoryRouter>,
  );
}

const REPORT_PHOTO_1 = {
  reportId: "r-1",
  targetType: "photo",
  targetId: "ph-9c41",
  reason: "Spam or scam link",
  reporterUsername: "maya.ferrante",
  status: "open",
  createdAt: "2026-12-10T08:41:00Z",
};

const REPORT_PHOTO_2 = {
  reportId: "r-2",
  targetType: "photo",
  targetId: "ph-9c41",
  reason: "Impersonation",
  reporterUsername: "oni.adeyemi",
  status: "open",
  createdAt: "2026-12-10T09:04:00Z",
};

const REPORT_COMMENT_1 = {
  reportId: "r-3",
  targetType: "comment",
  targetId: "cm-2d80",
  reason: "Harassment",
  reporterUsername: "sofia.marchetti",
  status: "open",
  createdAt: "2026-12-10T06:14:00Z",
};

beforeEach(() => {
  getMock.mockReset();
  postMock.mockReset();
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("AdminModeration - queue loading (AC-049)", () => {
  it("[AC-049] shows a loading state while the queue is fetched", async () => {
    let resolveGet: (value: unknown) => void = () => {};
    getMock.mockReturnValue(
      new Promise((resolve) => {
        resolveGet = resolve;
      }),
    );

    renderScreen();

    expect(screen.getByText("Loading the moderation queue…")).toBeInTheDocument();

    resolveGet({ data: { reports: [] }, response: { status: 200 } });
    await waitFor(() => {
      expect(screen.queryByText("Loading the moderation queue…")).not.toBeInTheDocument();
    });
  });

  it("[AC-049] groups reports under their reported photo or comment and can open each item", async () => {
    getMock.mockResolvedValue({
      data: { reports: [REPORT_PHOTO_1, REPORT_PHOTO_2, REPORT_COMMENT_1] },
      response: { status: 200 },
    });

    renderScreen();

    await waitFor(() => {
      expect(screen.getByText("Photo ph-9c41")).toBeInTheDocument();
    });
    expect(screen.getByText("Comment cm-2d80")).toBeInTheDocument();
    // Both reports on the photo are grouped under the one item, "2 reports".
    expect(screen.getByText("2 reports")).toBeInTheDocument();
    expect(screen.getByText("1 report")).toBeInTheDocument();

    // Opening the item reveals its individual reports.
    fireEvent.click(screen.getByText("Photo ph-9c41"));
    await waitFor(() => {
      expect(screen.getByText("Spam or scam link")).toBeInTheDocument();
    });
    expect(screen.getByText("Impersonation")).toBeInTheDocument();
    expect(screen.getByText(/by @maya.ferrante/)).toBeInTheDocument();
    expect(screen.getByText(/by @oni.adeyemi/)).toBeInTheDocument();

    expect(getMock).toHaveBeenCalledWith("/admin/moderation/queue", {});
  });

  it("[AC-049] shows the clear-queue empty state when there are no open reports", async () => {
    getMock.mockResolvedValue({ data: { reports: [] }, response: { status: 200 } });

    renderScreen();

    await waitFor(() => {
      expect(screen.getByText("The queue is clear")).toBeInTheDocument();
    });
  });

  it("[AC-049] shows an error state with a retry when the queue fails to load", async () => {
    getMock.mockResolvedValueOnce({ data: null, response: { status: 500 } });

    renderScreen();

    await waitFor(() => {
      expect(screen.getByText("The queue did not load")).toBeInTheDocument();
    });

    getMock.mockResolvedValue({
      data: { reports: [REPORT_PHOTO_1] },
      response: { status: 200 },
    });
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));

    await waitFor(() => {
      expect(screen.getByText("Photo ph-9c41")).toBeInTheDocument();
    });
  });
});

describe("AdminModeration - access denied (AC-051)", () => {
  it("[AC-051] shows an admins-only message instead of the queue when access is denied", async () => {
    getMock.mockResolvedValue({ data: null, response: { status: 403 } });

    renderScreen();

    await waitFor(() => {
      expect(screen.getByText("Admins only")).toBeInTheDocument();
    });
    expect(screen.queryByText("The queue is clear")).not.toBeInTheDocument();
  });
});

describe("AdminModeration - ban action (AC-052)", () => {
  it("[AC-052] bans the user by id and shows the banned confirmation", async () => {
    getMock.mockResolvedValue({ data: { reports: [] }, response: { status: 200 } });
    postMock.mockResolvedValue({
      data: { id: "u-42", banned: true, sessionsRevoked: true },
      response: { status: 200 },
    });

    renderScreen();

    await waitFor(() => {
      expect(screen.getByText("The queue is clear")).toBeInTheDocument();
    });

    fireEvent.change(screen.getByLabelText("Ban a user by id"), {
      target: { value: "u-42" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Ban user" }));

    await waitFor(() => {
      expect(
        screen.getByText(
          "User u-42 is banned. Their sessions have ended and their profile and photos are hidden.",
        ),
      ).toBeInTheDocument();
    });

    expect(postMock).toHaveBeenCalledWith("/admin/users/{user_id}/ban", {
      params: { path: { user_id: "u-42" } },
    });
  });

  it("[AC-052] shows a retry message when the ban fails", async () => {
    getMock.mockResolvedValue({ data: { reports: [] }, response: { status: 200 } });
    postMock.mockResolvedValue({ data: null, response: { status: 404 } });

    renderScreen();

    await waitFor(() => {
      expect(screen.getByText("The queue is clear")).toBeInTheDocument();
    });

    fireEvent.change(screen.getByLabelText("Ban a user by id"), {
      target: { value: "u-missing" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Ban user" }));

    await waitFor(() => {
      expect(screen.getByText("No user was found with that id.")).toBeInTheDocument();
    });
  });
});

describe("AdminModeration - removing content (AC-050)", () => {
  it("[AC-050] removes the item from the queue and resolves its reports once removal succeeds", async () => {
    getMock.mockResolvedValue({
      data: { reports: [REPORT_PHOTO_1, REPORT_PHOTO_2] },
      response: { status: 200 },
    });
    postMock.mockResolvedValue({
      data: { targetType: "photo", targetId: "ph-9c41", removed: true, reportsResolved: 2 },
      response: { status: 200 },
    });

    renderScreen();

    await waitFor(() => {
      expect(screen.getByText("Photo ph-9c41")).toBeInTheDocument();
    });

    fireEvent.click(screen.getByText("Photo ph-9c41"));
    await waitFor(() => {
      expect(screen.getByRole("button", { name: /Remove photo/ })).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole("button", { name: /Remove photo/ }));

    await waitFor(() => {
      expect(screen.queryByText("Photo ph-9c41")).not.toBeInTheDocument();
    });
    expect(screen.getByText("Removed the photo. 2 reports resolved.")).toBeInTheDocument();

    expect(postMock).toHaveBeenCalledWith(
      "/admin/moderation/{target_type}/{target_id}/remove",
      expect.objectContaining({
        params: { path: { target_type: "photo", target_id: "ph-9c41" } },
      }),
    );
  });

  it("[AC-050] keeps the item and shows a retry message when removal fails", async () => {
    getMock.mockResolvedValue({
      data: { reports: [REPORT_COMMENT_1] },
      response: { status: 200 },
    });
    postMock.mockResolvedValue({ data: null, response: { status: 404 } });

    renderScreen();

    await waitFor(() => {
      expect(screen.getByText("Comment cm-2d80")).toBeInTheDocument();
    });

    fireEvent.click(screen.getByText("Comment cm-2d80"));
    await waitFor(() => {
      expect(screen.getByRole("button", { name: /Remove comment/ })).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole("button", { name: /Remove comment/ }));

    await waitFor(() => {
      expect(screen.getByText("That could not be removed. Try again.")).toBeInTheDocument();
    });
    expect(screen.getByText("Comment cm-2d80")).toBeInTheDocument();
  });
});

describe("AdminModeration - loads the queue once", () => {
  it("asks GET /admin/moderation/queue once, not again on every render", async () => {
    getMock.mockResolvedValue({ data: { reports: [REPORT_PHOTO_1] }, response: { status: 200 } });

    renderScreen();
    await waitFor(() => {
      expect(screen.queryByText("Loading the moderation queue…")).not.toBeInTheDocument();
    });
    await new Promise((resolve) => setTimeout(resolve, 300));

    expect(getMock).toHaveBeenCalledTimes(1);
  });
});

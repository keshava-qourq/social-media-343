// @ts-nocheck -- generated from the approved design under its JS runtime contract; not hand-written TypeScript.
import React from "react";

import * as UI from "@/lib/ui";
import { Icons } from "@/lib/icons";
import { brand } from "@/lib/brand";
import { useNavigate, useNavigateToPath } from "@/lib/navigate";
import { api } from "@/api/client";
import { clearSessionToken } from "@/lib/api";

const { Button, Avatar, Empty, Textarea } = UI;
const { AlertCircle, Plus, CheckCircle, Bell } = Icons;

// AC-044: a notification describes the action (follow, like or comment) and the user
// who did it. Rendered word for word the same regardless of read state.
function notificationMessage(n) {
  if (n.type === "follow") return n.actorUsername + " started following you";
  if (n.type === "like") return n.actorUsername + " liked your photo";
  if (n.type === "comment") return n.actorUsername + " commented on your photo";
  return n.actorUsername + " " + n.type;
}

const RING = "rgba(28, 24, 18, 0.13) 0px 0px 0px 1px inset";

function formatWhen(iso) {
  try {
    return new Date(iso).toLocaleString();
  } catch {
    return iso;
  }
}

export default function Screen() {
  const navigate = useNavigate();
  const navigateTo = useNavigateToPath();
  const fg = brand.primaryColor;
  const muted = brand.neutralColor;
  const acc = brand.accentColor;
  const surface = {
    backgroundColor: "rgba(255,255,255,0.55)",
    boxShadow: RING,
    borderRadius: "8px",
  };

  // AC-030 / AC-031: the home feed - followed users' ready photos newest first, or the
  // empty-state prompt when there is nothing to show - always comes from GET /feed, never
  // from a mock.
  const [state, setState] = React.useState("loading"); // loading | ready | error
  const [photos, setPhotos] = React.useState([]);
  const [nextCursor, setNextCursor] = React.useState(null);
  const [emptyMessage, setEmptyMessage] = React.useState("");
  const [moreState, setMoreState] = React.useState("idle"); // idle | loading | error | done
  // AC-034/AC-035/AC-036: like state per photo, kept locally and driven by the server's
  // response to POST/DELETE /feed photos.{id}/likes. The feed does not send whether the
  // viewer already liked a photo, so each card starts out not liked until the viewer acts.
  const [likeState, setLikeState] = React.useState({});

  // AC-047/AC-048: reporting a photo, optionally with a reason, calls POST /reports.
  // `reported` tracks which photos the viewer has already reported (confirmed by the
  // server, either a success or an ALREADY_REPORTED response) so the action is not
  // offered a second time; `reportOpenId` is which card's report form is open, and
  // `reportDraft`/`reportError` hold its per-photo draft reason and error.
  const [reportOpenId, setReportOpenId] = React.useState(null);
  const [reportDraft, setReportDraft] = React.useState({});
  const [reportError, setReportError] = React.useState({});
  const [reportBusy, setReportBusy] = React.useState({});
  const [reported, setReported] = React.useState([]);
  const [toast, setToast] = React.useState("");

  React.useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(""), 4200);
    return () => clearTimeout(t);
  }, [toast]);

  const openReport = (id) => {
    setReportOpenId(id);
    setReportError((m) => ({ ...m, [id]: "" }));
  };

  const cancelReport = (id) => {
    setReportOpenId(null);
    setReportError((m) => ({ ...m, [id]: "" }));
  };

  const submitReport = async (id, e) => {
    e.preventDefault();
    setReportError((m) => ({ ...m, [id]: "" }));
    setReportBusy((m) => ({ ...m, [id]: true }));
    try {
      const { data, response } = await api.POST("/reports", {
        body: {
          target_type: "photo",
          target_id: id,
          reason: (reportDraft[id] || "").trim() || undefined,
        },
      });
      if (response.status === 201 && data) {
        setReported((r) => [...r, id]);
        setToast(
          "Report sent. It has been added to the moderation queue for a moderator to review.",
        );
        setReportOpenId(null);
      } else if (response.status === 409) {
        setReported((r) => [...r, id]);
        setToast(
          "You already reported this. It's in the moderation queue, so there is nothing more to do.",
        );
        setReportOpenId(null);
      } else {
        setReportError((m) => ({ ...m, [id]: "That report could not be sent. Try again." }));
      }
    } catch {
      setReportError((m) => ({ ...m, [id]: "That report could not be sent. Try again." }));
    } finally {
      setReportBusy((m) => ({ ...m, [id]: false }));
    }
  };

  // AC-045/AC-046: in-app only notifications (follows, likes, comments). GET
  // /notifications returns them newest first and the server marks them read as part of
  // answering this call, so opening the panel is itself what marks them as read.
  const [notifOpen, setNotifOpen] = React.useState(false);
  const [notifState, setNotifState] = React.useState("idle"); // idle | loading | ready | error
  const [notifications, setNotifications] = React.useState([]);

  const loadNotifications = async () => {
    setNotifState("loading");
    try {
      const { data, response } = await api.GET("/notifications", {});
      if (response.status === 200 && data) {
        setNotifications(data.notifications ?? []);
        setNotifState("ready");
      } else {
        setNotifState("error");
      }
    } catch {
      setNotifState("error");
    }
  };

  const toggleNotifications = () => {
    if (notifOpen) {
      setNotifOpen(false);
      return;
    }
    setNotifOpen(true);
    loadNotifications();
  };

  const likeInfoFor = (p) => likeState[p.id] ?? { count: p.likeCount, liked: false };

  // AC-034: liking an unliked photo calls POST /photos/{id}/likes, increasing the count
  // and marking it liked by the viewer. AC-035: liking it again is a no-op, counted only
  // once. AC-036: removing a like calls DELETE /photos/{id}/likes, decreasing the count
  // and clearing the liked state. A failed call restores what was shown before the click.
  const toggleLike = async (p) => {
    const before = likeInfoFor(p);
    setLikeState((m) => ({
      ...m,
      [p.id]: { count: before.liked ? before.count - 1 : before.count + 1, liked: !before.liked },
    }));
    try {
      const { data, response } = before.liked
        ? await api.DELETE("/photos/{id}/likes", { params: { path: { id: p.id } } })
        : await api.POST("/photos/{id}/likes", { params: { path: { id: p.id } } });
      if (response.status === 200 && data) {
        setLikeState((m) => ({
          ...m,
          [p.id]: { count: data.likeCount, liked: data.viewerHasLiked },
        }));
      } else {
        setLikeState((m) => ({ ...m, [p.id]: before }));
      }
    } catch {
      setLikeState((m) => ({ ...m, [p.id]: before }));
    }
  };

  const loadFeed = async (cursor) => {
    try {
      const { data, response } = await api.GET("/feed", {
        params: { query: cursor ? { cursor } : {} },
      });
      if (response.status === 401) {
        clearSessionToken();
        navigate("auth");
        return null;
      }
      if (response.status === 200 && data) return data;
      return null;
    } catch {
      return null;
    }
  };

  React.useEffect(() => {
    let cancelled = false;
    setState("loading");
    (async () => {
      const data = await loadFeed(null);
      if (cancelled) return;
      if (!data) {
        setState("error");
        return;
      }
      setPhotos(data.photos ?? []);
      setNextCursor(data.nextCursor ?? null);
      setEmptyMessage(data.emptyStateMessage ?? "");
      setState("ready");
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const retry = () => {
    setState("loading");
    loadFeed(null).then((data) => {
      if (!data) {
        setState("error");
        return;
      }
      setPhotos(data.photos ?? []);
      setNextCursor(data.nextCursor ?? null);
      setEmptyMessage(data.emptyStateMessage ?? "");
      setState("ready");
    });
  };

  const loadOlder = async () => {
    setMoreState("loading");
    const data = await loadFeed(nextCursor);
    if (!data) {
      setMoreState("error");
      return;
    }
    setPhotos((prev) => [...prev, ...(data.photos ?? [])]);
    setNextCursor(data.nextCursor ?? null);
    setMoreState(data.nextCursor ? "idle" : "done");
  };

  return (
    <div
      className="sm343 min-h-full"
      style={{
        backgroundColor: brand.backgroundColor,
        color: fg,
        fontFamily: brand.fontBody,
        "--sm-accent": acc,
      }}
    >
      <div className="mx-auto w-full max-w-[780px] px-3 py-[22px] lg:px-[22px]">
        <header className="mb-[22px] flex items-start justify-between gap-2.5">
          <div>
            <h1
              className="text-[20px] font-semibold tracking-tight"
              style={{ fontFamily: brand.fontHeading }}
            >
              Home feed
            </h1>
            <p className="mt-1.5 text-[13px]" style={{ color: muted }}>
              Photos from the people you follow, newest first.
            </p>
          </div>
          <Button
            onClick={toggleNotifications}
            aria-expanded={notifOpen}
            className="flex items-center gap-1.5 text-[12px]"
            style={{ backgroundColor: "transparent", color: fg, boxShadow: RING }}
          >
            <Bell size={14} aria-hidden="true" />
            Notifications
          </Button>
        </header>

        {notifOpen && (
          <div className="mb-[22px] p-3" style={surface}>
            {notifState === "loading" && (
              <p aria-live="polite" className="text-[12px]" style={{ color: muted }}>
                Loading notifications
              </p>
            )}
            {notifState === "error" && (
              <div role="alert">
                <p className="text-[12px]" style={{ color: muted }}>
                  We could not load your notifications. Please try again.
                </p>
                <Button
                  onClick={loadNotifications}
                  className="mt-2.5 text-[12px]"
                  style={{ backgroundColor: fg, color: brand.backgroundColor, minHeight: "44px" }}
                >
                  Try again
                </Button>
              </div>
            )}
            {notifState === "ready" && notifications.length === 0 && (
              <p className="text-[12px]" style={{ color: muted }}>
                You have no notifications yet.
              </p>
            )}
            {notifState === "ready" && notifications.length > 0 && (
              <ol className="space-y-2.5">
                {notifications.map((n) => (
                  <li key={n.id} className="text-[13px] leading-[1.5]">
                    <span>{notificationMessage(n)}</span>{" "}
                    <span className="text-[11px]" style={{ color: muted }}>
                      {formatWhen(n.createdAt)}
                    </span>
                  </li>
                ))}
              </ol>
            )}
          </div>
        )}

        {state === "loading" && (
          <div aria-live="polite" className="p-3" style={surface}>
            <p className="text-[12px]" style={{ color: muted }}>
              Loading your feed
            </p>
            <div
              className="mt-2.5 aspect-[4/3] w-full animate-pulse"
              style={{ backgroundColor: "rgba(28,24,18,0.07)", borderRadius: "8px" }}
            />
          </div>
        )}

        {state === "error" && (
          <div role="alert" className="p-3" style={surface}>
            <p className="flex items-center gap-1.5 text-[13px] font-semibold">
              <AlertCircle size={14} aria-hidden="true" />
              The feed could not load
            </p>
            <p className="mt-1.5 text-[12px]" style={{ color: muted }}>
              We could not reach the photo service. Please try again.
            </p>
            <Button
              onClick={retry}
              className="mt-2.5 text-[12px]"
              style={{ backgroundColor: fg, color: brand.backgroundColor, minHeight: "44px" }}
            >
              Try again
            </Button>
          </div>
        )}

        {state === "ready" && photos.length === 0 && (
          <Empty
            title={emptyMessage || "Find people and follow them to see their photos here."}
            action={
              <Button
                onClick={() => navigate("discover")}
                style={{ backgroundColor: fg, color: brand.backgroundColor }}
              >
                Find people to follow
              </Button>
            }
          />
        )}

        {state === "ready" && photos.length > 0 && (
          <>
            <ol className="space-y-[22px]">
              {photos.map((p) => (
                <li key={p.id}>
                  <article style={surface} className="overflow-hidden">
                    <div className="flex items-center gap-2.5 p-3">
                      <Avatar name={p.authorUsername} className="h-9 w-9" />
                      <div className="min-w-0 flex-1">
                        <h3 className="text-[13px] font-semibold leading-tight">
                          <button
                            type="button"
                            onClick={() => navigateTo("/profile/" + encodeURIComponent(p.authorUsername))}
                            className="hover:underline"
                          >
                            {p.authorUsername}
                          </button>
                        </h3>
                        <p
                          className="truncate text-[11px]"
                          style={{ color: muted, fontVariantNumeric: "tabular-nums" }}
                        >
                          {formatWhen(p.createdAt)}
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => navigate("photo-detail/" + p.id)}
                      className="block w-full"
                      aria-label={"Open photo by " + p.authorUsername}
                    >
                      {p.thumbnailUrl ? (
                        <img
                          src={p.thumbnailUrl}
                          alt=""
                          className="block aspect-[4/3] w-full object-cover"
                          style={{ boxShadow: RING }}
                        />
                      ) : (
                        <span
                          role="img"
                          aria-hidden="true"
                          className="block aspect-[4/3] w-full"
                          style={{
                            backgroundColor: "rgba(28,24,18,0.07)",
                            boxShadow: RING,
                          }}
                        />
                      )}
                    </button>

                    <p className="px-3 pt-2.5 text-[13px] leading-[1.5]">
                      <span className="font-semibold">{p.authorUsername}</span> {p.caption}
                    </p>

                    <div
                      className="flex items-center gap-3 px-3 py-2.5 text-[12px]"
                      style={{ color: muted }}
                    >
                      <Button
                        aria-pressed={likeInfoFor(p).liked}
                        onClick={() => toggleLike(p)}
                        className="text-[12px]"
                        style={
                          likeInfoFor(p).liked
                            ? {
                                backgroundColor: acc,
                                color: brand.backgroundColor,
                                borderRadius: "50px",
                                minHeight: "36px",
                              }
                            : {
                                backgroundColor: "transparent",
                                color: fg,
                                boxShadow: RING,
                                borderRadius: "50px",
                                minHeight: "36px",
                              }
                        }
                      >
                        {likeInfoFor(p).liked ? (
                          <CheckCircle size={13} aria-hidden="true" />
                        ) : (
                          <Plus size={13} aria-hidden="true" />
                        )}
                        {likeInfoFor(p).liked ? "Liked" : "Like"}
                      </Button>
                      <span style={{ fontVariantNumeric: "tabular-nums" }}>
                        {likeInfoFor(p).count} {likeInfoFor(p).count === 1 ? "like" : "likes"}
                      </span>
                      <span style={{ fontVariantNumeric: "tabular-nums" }}>
                        {p.commentCount} {p.commentCount === 1 ? "comment" : "comments"}
                      </span>
                      {reported.indexOf(p.id) > -1 ? (
                        <span style={{ fontVariantNumeric: "tabular-nums" }}>Reported</span>
                      ) : (
                        <button
                          type="button"
                          className="inline-flex items-center gap-1"
                          style={{ color: muted }}
                          onClick={() => openReport(p.id)}
                        >
                          <AlertCircle size={12} aria-hidden="true" /> Report
                        </button>
                      )}
                    </div>

                    {reportOpenId === p.id && (
                      <form
                        onSubmit={(e) => submitReport(p.id, e)}
                        className="px-3 pb-2.5"
                        aria-label={"Report photo by " + p.authorUsername}
                      >
                        {reportError[p.id] && (
                          <p role="alert" className="mb-1.5 text-[12px]" style={{ color: fg }}>
                            {reportError[p.id]}
                          </p>
                        )}
                        <Textarea
                          aria-label="Reason (optional)"
                          placeholder="Add a reason for the moderator, up to 300 characters"
                          value={reportDraft[p.id] || ""}
                          onChange={(e) =>
                            setReportDraft((m) => ({ ...m, [p.id]: e.target.value }))
                          }
                          className="w-full"
                          style={{ boxShadow: RING, borderRadius: "8px", fontSize: "12px" }}
                        />
                        <div className="mt-1.5 flex gap-2">
                          <Button
                            type="submit"
                            disabled={reportBusy[p.id]}
                            className="text-[12px]"
                            style={{
                              backgroundColor: fg,
                              color: brand.backgroundColor,
                              minHeight: "36px",
                            }}
                          >
                            {reportBusy[p.id] ? "Sending…" : "Send report"}
                          </Button>
                          <Button
                            type="button"
                            onClick={() => cancelReport(p.id)}
                            className="text-[12px]"
                            style={{ backgroundColor: "transparent", color: muted }}
                          >
                            Cancel
                          </Button>
                        </div>
                      </form>
                    )}
                  </article>
                </li>
              ))}
            </ol>

            <div className="mt-[22px]">
              {moreState === "loading" && (
                <div aria-live="polite" className="p-3" style={surface}>
                  <p className="text-[12px]" style={{ color: muted }}>
                    Loading older photos
                  </p>
                </div>
              )}
              {moreState === "error" && (
                <div role="alert" className="p-3" style={surface}>
                  <p className="text-[12px]" style={{ color: muted }}>
                    We could not load older photos. Please try again.
                  </p>
                  <Button
                    onClick={loadOlder}
                    className="mt-2.5 text-[12px]"
                    style={{ backgroundColor: fg, color: brand.backgroundColor, minHeight: "44px" }}
                  >
                    Try again
                  </Button>
                </div>
              )}
              {moreState === "idle" && nextCursor && (
                <button
                  type="button"
                  onClick={loadOlder}
                  className="w-full px-3 py-2.5 text-[13px]"
                  style={{ ...surface, color: fg }}
                >
                  Load older photos
                </button>
              )}
              {(moreState === "done" || (!nextCursor && moreState !== "error")) &&
                moreState !== "loading" &&
                photos.length > 0 &&
                !nextCursor && (
                  <p
                    className="px-3 py-2.5 text-center text-[12px]"
                    style={{ ...surface, color: muted }}
                  >
                    That is the oldest photo from the people you follow.
                  </p>
                )}
            </div>
          </>
        )}
      </div>

      {toast && (
        <div
          role="status"
          className="fixed bottom-[22px] left-1/2 z-50 flex -translate-x-1/2 items-center gap-3 px-3.5 py-3"
          style={{
            backgroundColor: fg,
            color: brand.backgroundColor,
            borderRadius: "8px",
            fontSize: "12px",
            maxWidth: "520px",
          }}
        >
          <CheckCircle size={14} aria-hidden="true" />
          <span>{toast}</span>
        </div>
      )}
    </div>
  );
}

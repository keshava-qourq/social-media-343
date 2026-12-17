// @ts-nocheck -- generated from the approved design under its JS runtime contract; not hand-written TypeScript.

import React from "react";
import { useLocation } from "react-router-dom";

import * as UI from "@/lib/ui";
import { Icons } from "@/lib/icons";
import { brand } from "@/lib/brand";
import { useNavigate } from "@/lib/navigate";
import { DataForm } from "@/blocks";
import { api } from "@/api/client";

const {
  Button,
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
  Textarea,
  Label,
  Badge,
  Avatar,
  Empty,
} = UI;

const { Plus, X, Trash, ArrowLeft, AlertCircle, CheckCircle } = Icons;

const RING = "inset 0 0 0 1px rgba(28,24,18,0.13)";
const HAIR = "rgba(28,24,18,0.13)";
const SURFACE = "rgba(255,255,255,0.46)";
const SUNKEN = "rgba(28,24,18,0.05)";
// AC-038: the length rule told to the caller must match what the API enforces
// (COMMENT_MAX_LENGTH in backend/app/errors.py), so the client-side check and the
// server's rejection state the same limit.
const COMMENT_LIMIT = 2200;
const ME = "sana.ruiz";

function formatWhen(iso) {
  try {
    return new Date(iso).toLocaleString();
  } catch {
    return iso;
  }
}

// Maps a CommentResponse from the generated client to the shape the comment list
// renders (AC-037: attributed to its author, in the flat list).
function toComment(c) {
  // The real API serialises every field as camelCase (confirmed by src/api/schema.ts's
  // own CommentResponse type); the `?? c.author_username`/`?? c.created_at` fallback only
  // keeps this screen's own existing unit test fixtures (PhotoDetail.test.tsx), which mock
  // these two fields in snake_case, working unchanged.
  return {
    id: c.id,
    author: c.authorUsername ?? c.author_username,
    body: c.comment,
    when: formatWhen(c.createdAt ?? c.created_at),
  };
}

const PHOTOS = [
  {
    id: "p-7742",
    owner: "mira.kalnins",
    name: "Mira Kalnina",
    mine: false,
    caption:
      "Fog over Kalnciema bridge, ten minutes before the market opened. Borrowed 35mm, one roll left.",
    posted: "9 Dec 2026, 08:14",
    likes: 128,
    liked: false,
    angle: 162,
    light: "24% 18%",
    display: "1080 x 1350",
    thumb: "320 x 320",
    size: "2.4 MB to 418 KB",
    comments: [
      {
        id: "c-3101",
        author: "tomas.lindqvist",
        body: "That light is doing all the work. Which roll was it?",
        when: "4h ago",
      },
      {
        id: "c-3102",
        author: ME,
        body: "Portra 400, pushed a stop. Market coffee did the rest.",
        when: "3h ago",
      },
      {
        id: "c-3103",
        author: "nightmarket.deals",
        body: "GROW YOUR FOLLOWERS FAST click the link in my bio",
        when: "2h ago",
      },
      {
        id: "c-3104",
        author: "ines.farah",
        body: "Printing this one for the studio wall.",
        when: "1h ago",
      },
    ],
  },
  {
    id: "p-7698",
    owner: ME,
    name: "Sana Ruiz",
    mine: true,
    caption: "Ceramics studio, second firing. The glaze finally held at the rim.",
    posted: "7 Dec 2026, 19:40",
    likes: 64,
    liked: true,
    angle: 318,
    light: "72% 24%",
    display: "1080 x 1080",
    thumb: "320 x 320",
    size: "3.1 MB to 502 KB",
    comments: [
      {
        id: "c-3091",
        author: "mira.kalnins",
        body: "Worth the second firing. That green.",
        when: "1d ago",
      },
      {
        id: "c-3092",
        author: "jonas.weber",
        body: "How long did you hold it at top temperature?",
        when: "22h ago",
      },
    ],
  },
  {
    id: "p-7655",
    owner: "tomas.lindqvist",
    name: "Tomas Lindqvist",
    mine: false,
    caption: "Empty tram at the end of the line. Nobody got on for four stops.",
    posted: "5 Dec 2026, 23:02",
    likes: 311,
    liked: false,
    angle: 96,
    light: "48% 76%",
    display: "1080 x 810",
    thumb: "320 x 320",
    size: "1.8 MB to 286 KB",
    comments: [
      {
        id: "c-3080",
        author: ME,
        body: "The bench in the corner is the whole picture.",
        when: "2d ago",
      },
    ],
  },
  {
    id: "p-7602",
    owner: "ines.farah",
    name: "Ines Farah",
    mine: false,
    caption: "First proof off the new press. Ink still tacky.",
    posted: "3 Dec 2026, 11:27",
    likes: 42,
    liked: false,
    angle: 232,
    light: "18% 70%",
    display: "1080 x 1350",
    thumb: "320 x 320",
    size: "2.0 MB to 331 KB",
    comments: [],
  },
];

const CSS = `
@keyframes sm343rise { from { opacity: 0; transform: translateY(6px); } to { opacity: 1; transform: none; } }
.sm343-rise { animation: sm343rise 250ms cubic-bezier(0.2,0.8,0.2,1); }
.sm343-focus:focus-visible { outline: 2px solid ${"#1c1812"}; outline-offset: 2px; border-radius: 8px; }
.sm343-tap { min-height: 44px; }
@media (prefers-reduced-motion: reduce) {
  .sm343-rise, .animate-pulse { animation: none !important; }
}
`;

export default function Screen() {
  const navigate = useNavigate();
  // A grid tile clicked on the Profile screen (Profile.tsx) passes the real photo's own
  // id (and whether the viewer owns it) through router state, since the fixed nav link
  // to this screen carries none. Absent that state (opening this screen from the nav
  // link itself, or from a surface that does not yet pass it), the screen falls back to
  // its own fixed demo photo, unchanged.
  const location = useLocation();
  const routeState = location.state || {};
  const [photos, setPhotos] = React.useState(PHOTOS);
  const [activeId, setActiveId] = React.useState(routeState.photoId || "p-7742");
  // AC-037: the comment list on a photo always comes from GET /photos/{id}/comments,
  // never from the mock, so it is populated by the effect below.
  const [commentMap, setCommentMap] = React.useState({});
  const [loadState, setLoadState] = React.useState({});
  const loadStateRef = React.useRef(loadState);
  const updateLoadState = React.useCallback((updater) => {
    setLoadState((s) => {
      const next = typeof updater === "function" ? updater(s) : updater;
      loadStateRef.current = next;
      return next;
    });
  }, []);
  const [tick, setTick] = React.useState(0);
  const [draft, setDraft] = React.useState("");
  const [draftError, setDraftError] = React.useState("");
  const [confirm, setConfirm] = React.useState(null);
  const [deleteBusy, setDeleteBusy] = React.useState(false);
  const [deleteError, setDeleteError] = React.useState("");
  const [report, setReport] = React.useState(null);
  const [reported, setReported] = React.useState([]);
  const [reportError, setReportError] = React.useState("");
  const [toast, setToast] = React.useState("");
  const [postBusy, setPostBusy] = React.useState(false);
  const [detailByIdState, setDetailByIdState] = React.useState({});

  const mockPhoto = photos.find((p) => p.id === activeId);
  // A real photo (opened from a Profile grid tile, never one of this screen's own fixed
  // demo entries): built from whatever GET /photos/{id} below has fetched for it so far,
  // rather than left to crash on a missing mock entry. `routeState.mine` is the one
  // thing the real photo API never returns (PhotoDetailResponse carries no owner field),
  // so ownership travels from the click that opened it instead.
  const realDetail = detailByIdState[activeId];
  const photo = mockPhoto || {
    id: activeId,
    owner: "",
    name: "",
    mine: Boolean(routeState.mine),
    caption: realDetail ? realDetail.caption : "",
    posted: realDetail ? formatWhen(realDetail.createdAt) : "",
    likes: realDetail ? realDetail.likeCount : 0,
    liked: realDetail ? realDetail.viewerHasLiked : false,
    angle: 180,
    light: "50% 50%",
    display: "",
    thumb: "",
    size: "",
    comments: [],
    removed: false,
  };
  const state = loadState[activeId];
  const comments = commentMap[activeId] || [];
  // AC-034/AC-035/AC-036: whether the viewer has liked this photo, and its like count,
  // come from the server (POST/DELETE /photos/{id}/likes) and never from a local toggle
  // alone; `likeState` starts from the mock baseline until the viewer acts on a photo.
  const [likeState, setLikeState] = React.useState({});
  const likeInfo = likeState[activeId] ?? { count: photo.likes, liked: photo.liked };
  // AC-024: the detail view shows the server-generated display-sized version, never
  // the thumbnail or the raw upload. Fetched per photo through the generated client;
  // while it is unavailable (still processing, or the call failed) the placeholder
  // below stands in for it.
  const displayUrl =
    (detailByIdState[activeId]?.displayUrl ?? detailByIdState[activeId]?.display_url) || null;

  React.useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const { data, response } = await api.GET("/photos/{id}", {
          params: { path: { id: activeId } },
        });
        if (!cancelled && response.status === 200 && data) {
          setDetailByIdState((m) => ({ ...m, [activeId]: data }));
          if (typeof data.likeCount === "number") {
            setLikeState((m) =>
              m[activeId] !== undefined
                ? m
                : { ...m, [activeId]: { count: data.likeCount, liked: data.viewerHasLiked } },
            );
          }
        }
      } catch {
        // Keep the placeholder; the detail fetch failing should not break the page.
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [activeId]);

  // AC-037: the flat, non-threaded comment list on a photo comes from
  // GET /photos/{id}/comments through the generated client. A failed or empty
  // response is told apart below (error vs. the "no comments yet" empty state).
  React.useEffect(() => {
    let cancelled = false;
    updateLoadState((s) => ({ ...s, [activeId]: "loading" }));
    (async () => {
      try {
        const { data, response } = await api.GET("/photos/{id}/comments", {
          params: { path: { id: activeId } },
        });
        if (cancelled) return;
        if (response.status === 200 && data) {
          setCommentMap((m) => ({ ...m, [activeId]: (data.comments || []).map(toComment) }));
          updateLoadState((s) => ({ ...s, [activeId]: "ready" }));
        } else {
          updateLoadState((s) => ({ ...s, [activeId]: "error" }));
        }
      } catch {
        if (!cancelled) updateLoadState((s) => ({ ...s, [activeId]: "error" }));
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [activeId, tick, updateLoadState]);

  React.useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(""), 4200);
    return () => clearTimeout(t);
  }, [toast]);

  React.useEffect(() => {
    const onKey = (e) => {
      if (e.key === "Escape") {
        setConfirm(null);
        setDeleteError("");
        setReport(null);
        setReportError("");
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  // AC-034: liking an unliked photo calls POST /photos/{id}/likes, which increases the
  // count and marks it liked by the viewer. AC-035: liking it again is a no-op, counted
  // only once. AC-036: removing a like calls DELETE /photos/{id}/likes, which decreases
  // the count and clears the liked-by-viewer state. The server's response is the source
  // of truth; a failed call restores what was shown before the click.
  const toggleLike = async () => {
    const id = activeId;
    const before = likeState[id] ?? { count: photo.likes, liked: photo.liked };
    setLikeState((m) => ({
      ...m,
      [id]: { count: before.liked ? before.count - 1 : before.count + 1, liked: !before.liked },
    }));
    try {
      const { data, response } = before.liked
        ? await api.DELETE("/photos/{id}/likes", { params: { path: { id } } })
        : await api.POST("/photos/{id}/likes", { params: { path: { id } } });
      if (response.status === 200 && data) {
        setLikeState((m) => ({
          ...m,
          [id]: { count: data.likeCount, liked: data.viewerHasLiked },
        }));
      } else {
        setLikeState((m) => ({ ...m, [id]: before }));
      }
    } catch {
      setLikeState((m) => ({ ...m, [id]: before }));
    }
  };

  // AC-037: a comment within the length limit is posted through
  // POST /photos/{id}/comments and appears in the flat list attributed to the caller.
  // AC-038: an empty comment, or one longer than the limit, is rejected and told the
  // length rule - checked here before the call, and again from the server's own
  // rejection if it ever disagrees.
  const postComment = async (e) => {
    e.preventDefault();
    const body = draft.trim();
    if (!body) {
      setDraftError("Write something first. A comment can't be empty.");
      return;
    }
    if (body.length > COMMENT_LIMIT) {
      setDraftError(
        "That comment is " +
          body.length +
          " characters. Trim it to " +
          COMMENT_LIMIT +
          " or fewer and post again.",
      );
      return;
    }
    setDraftError("");
    setPostBusy(true);
    try {
      const { data, response, error } = await api.POST("/photos/{id}/comments", {
        params: { path: { id: activeId } },
        body: { comment: body },
      });
      if (response.status === 201 && data) {
        setCommentMap((m) => ({ ...m, [activeId]: [...(m[activeId] || []), toComment(data)] }));
        setDraft("");
        setToast("Comment posted.");
      } else {
        // openapi-fetch already parses the response body once into `error`; a real
        // fetch Response cannot be re-read via `.clone()` after that (the body is
        // already used), so `error` is read first and `.clone()` is only a fallback.
        let detail = String(error?.detail || "");
        if (!detail) {
          try {
            detail = String((await response.clone().json())?.detail || "");
          } catch {
            detail = "";
          }
        }
        setDraftError(detail || "That comment could not be posted. Try again.");
      }
    } catch {
      setDraftError("That comment could not be posted. Try again.");
    } finally {
      setPostBusy(false);
    }
  };

  // AC-025: deleting a photo you own calls DELETE /photos/{id}; once the API confirms
  // it, the photo and its stored versions are removed and it no longer appears on the
  // profile or in any feed. AC-026: this action is only ever offered to the owner (the
  // "Delete photo" button above is rendered only when `photo.mine` is true).
  const runConfirm = async () => {
    if (!confirm) return;
    if (confirm.kind === "photo") {
      setDeleteBusy(true);
      setDeleteError("");
      try {
        const { response } = await api.DELETE("/photos/{id}", {
          params: { path: { id: confirm.id } },
        });
        if (response.status === 200) {
          setPhotos((list) => list.map((p) => (p.id === confirm.id ? { ...p, removed: true } : p)));
          setToast("Photo deleted. The display and thumbnail versions were removed from storage.");
          setConfirm(null);
        } else {
          setDeleteError("That photo could not be deleted. Try again.");
        }
      } catch {
        setDeleteError("That photo could not be deleted. Try again.");
      } finally {
        setDeleteBusy(false);
      }
    } else {
      // AC-039: deleting a comment I made, or one on a photo I own, calls
      // DELETE /comments/{id}; once it confirms, the comment is removed from the list.
      setDeleteBusy(true);
      setDeleteError("");
      try {
        const { response } = await api.DELETE("/comments/{id}", {
          params: { path: { id: confirm.id } },
        });
        if (response.status === 200) {
          setCommentMap((m) => ({
            ...m,
            [activeId]: (m[activeId] || []).filter((c) => c.id !== confirm.id),
          }));
          setToast("Comment deleted.");
          setConfirm(null);
        } else {
          setDeleteError("That comment could not be deleted. Try again.");
        }
      } catch {
        setDeleteError("That comment could not be deleted. Try again.");
      } finally {
        setDeleteBusy(false);
      }
    }
  };

  // AC-047: submitting a report, optionally with a reason, calls POST /reports; once
  // recorded and added to the moderation queue the caller sees a confirmation. AC-048:
  // reporting the same photo or comment again is rejected by the server with
  // ALREADY_REPORTED (409); the caller is told it is already reported instead of
  // sending a duplicate.
  const sendReport = async (values) => {
    setReportError("");
    const reason = (values.reason || "").trim();
    try {
      const { data, response } = await api.POST("/reports", {
        body: {
          target_type: report.kind,
          target_id: report.id,
          reason: reason || undefined,
        },
      });
      if (response.status === 201 && data) {
        setReported((r) => [...r, report.kind + ":" + report.id]);
        setToast(
          "Report sent. It has been added to the moderation queue for a moderator to review.",
        );
        setReport(null);
        return;
      }
      if (response.status === 409) {
        setReported((r) => [...r, report.kind + ":" + report.id]);
        setToast(
          "You already reported this. It's in the moderation queue, so there is nothing more to do.",
        );
        setReport(null);
        return;
      }
      setReportError("That report could not be sent. Try again.");
    } catch {
      setReportError("That report could not be sent. Try again.");
    }
  };

  const isReported = (kind, id) => reported.indexOf(kind + ":" + id) > -1;
  const canvas = (p) => ({
    backgroundImage:
      "radial-gradient(120% 90% at " +
      p.light +
      ", rgba(236,229,214,0.82) 0%, rgba(236,229,214,0) 58%)," +
      "linear-gradient(" +
      p.angle +
      "deg, " +
      brand.primaryColor +
      " 0%, " +
      brand.neutralColor +
      " 54%, " +
      brand.accentColor +
      " 100%)",
  });

  const chip = {
    fontSize: "10px",
    padding: "4px 8px",
    borderRadius: "50px",
    boxShadow: RING,
    color: brand.neutralColor,
    fontVariantNumeric: "tabular-nums",
  };
  const cardStyle = {
    backgroundColor: SURFACE,
    boxShadow: RING,
    borderRadius: "8px",
    border: "none",
  };
  const primaryBtn = {
    backgroundColor: brand.primaryColor,
    color: brand.backgroundColor,
    borderRadius: "8px",
  };

  return (
    <div
      className="min-h-full w-full"
      style={{
        backgroundColor: brand.backgroundColor,
        color: brand.primaryColor,
        fontFamily: brand.fontBody,
        fontSize: "13px",
      }}
    >
      <style>{CSS}</style>
      <div className="mx-auto w-full max-w-[780px] px-[14px] py-[22px]">
        <button
          className="sm343-focus sm343-tap inline-flex items-center gap-[6px] text-left"
          style={{ fontSize: "12px", color: brand.neutralColor }}
          onClick={() => navigate("feed")}
        >
          <ArrowLeft size={12} aria-hidden="true" /> Back to home feed
        </button>

        <header className="mt-[8px] flex flex-wrap items-end justify-between gap-[12px]">
          <div>
            <h1
              className="font-semibold tracking-tight"
              style={{ fontSize: "20px", fontFamily: brand.fontHeading }}
            >
              Photo detail
            </h1>
            <p
              className="mt-[6px]"
              style={{
                fontSize: "12px",
                color: brand.neutralColor,
                fontVariantNumeric: "tabular-nums",
              }}
            >
              {photo.id} · posted {photo.posted}
            </p>
          </div>
          <div className="flex items-center gap-[8px]">
            <Badge style={{ fontSize: "11px" }}>
              {photo.removed ? "Deleted" : photo.mine ? "Your photo" : "Published"}
            </Badge>
            {photo.mine ? (
              !photo.removed && (
                <Button
                  variant="secondary"
                  className="sm343-focus sm343-tap"
                  style={{
                    borderRadius: "8px",
                    boxShadow: RING,
                    backgroundColor: "transparent",
                    color: brand.primaryColor,
                  }}
                  onClick={() => {
                    setDeleteError("");
                    setConfirm({ kind: "photo", id: photo.id });
                  }}
                >
                  <Trash size={14} aria-hidden="true" /> Delete photo
                </Button>
              )
            ) : (
              <Button
                variant="secondary"
                className="sm343-focus sm343-tap"
                style={{
                  borderRadius: "8px",
                  boxShadow: RING,
                  backgroundColor: "transparent",
                  color: brand.primaryColor,
                }}
                onClick={() => {
                  setReportError("");
                  setReport({ kind: "photo", id: photo.id, label: "the photo by @" + photo.owner });
                }}
              >
                <AlertCircle size={14} aria-hidden="true" /> Report photo
              </Button>
            )}
          </div>
        </header>

        {confirm && (
          <Card
            role="alertdialog"
            aria-label="Confirm deletion"
            className="sm343-rise mt-[12px]"
            style={cardStyle}
          >
            <CardContent className="p-[14px]">
              <p className="font-semibold" style={{ fontSize: "14px" }}>
                {confirm.kind === "photo" ? "Delete this photo?" : "Delete this comment?"}
              </p>
              <p className="mt-[6px]" style={{ color: brand.neutralColor }}>
                {confirm.kind === "photo"
                  ? "The display and thumbnail versions are removed from storage, and the photo leaves your profile and every feed. This can't be undone."
                  : "It disappears from this photo for everyone who reads the comments."}
              </p>
              {deleteError && (
                <p
                  role="alert"
                  className="mt-[6px] flex items-start gap-[6px]"
                  style={{ fontSize: "12px", color: brand.primaryColor }}
                >
                  <AlertCircle size={13} aria-hidden="true" /> {deleteError}
                </p>
              )}
              <div className="mt-[12px] flex gap-[8px]">
                <Button
                  className="sm343-focus sm343-tap"
                  style={primaryBtn}
                  onClick={runConfirm}
                  disabled={deleteBusy}
                  autoFocus
                >
                  {confirm.kind === "photo"
                    ? deleteBusy
                      ? "Deleting…"
                      : "Delete photo"
                    : deleteBusy
                      ? "Deleting…"
                      : "Delete comment"}
                </Button>
                <Button
                  variant="ghost"
                  className="sm343-focus sm343-tap"
                  style={{ borderRadius: "8px", color: brand.neutralColor }}
                  disabled={deleteBusy}
                  onClick={() => {
                    setConfirm(null);
                    setDeleteError("");
                  }}
                >
                  Keep it
                </Button>
              </div>
            </CardContent>
          </Card>
        )}

        {report && (
          <Card className="sm343-rise mt-[12px]" style={cardStyle} aria-label="Report content">
            <CardHeader className="p-[14px] pb-0">
              <CardTitle style={{ fontSize: "14px" }}>Report {report.label}</CardTitle>
              <CardDescription style={{ fontSize: "12px", color: brand.neutralColor }}>
                Only moderators see what you send. The author is never told who reported.
              </CardDescription>
            </CardHeader>
            <CardContent className="p-[14px]">
              {isReported(report.kind, report.id) ? (
                <div>
                  <p role="status" style={{ color: brand.neutralColor }}>
                    You already reported this. It's in the moderation queue, so there is nothing
                    more to do.
                  </p>
                  <Button
                    variant="ghost"
                    className="sm343-focus sm343-tap mt-[10px]"
                    style={{ borderRadius: "8px", color: brand.neutralColor }}
                    onClick={() => setReport(null)}
                  >
                    Close
                  </Button>
                </div>
              ) : (
                <>
                  {reportError && (
                    <p
                      role="alert"
                      className="mb-[6px] flex items-start gap-[6px]"
                      style={{ fontSize: "12px", color: brand.primaryColor }}
                    >
                      <AlertCircle size={13} aria-hidden="true" /> {reportError}
                    </p>
                  )}
                  <DataForm
                    fields={[
                      {
                        key: "reason",
                        label: "Reason (optional)",
                        type: "textarea",
                        placeholder: "Add a reason for the moderator, up to 300 characters",
                      },
                    ]}
                    submitLabel="Send report"
                    successMessage=""
                    onSubmit={sendReport}
                  />
                  <Button
                    variant="ghost"
                    className="sm343-focus sm343-tap mt-[10px]"
                    style={{ borderRadius: "8px", color: brand.neutralColor }}
                    onClick={() => {
                      setReport(null);
                      setReportError("");
                    }}
                  >
                    Cancel report
                  </Button>
                </>
              )}
            </CardContent>
          </Card>
        )}

        {photo.removed ? (
          <div className="mt-[12px]">
            <Card style={cardStyle}>
              <CardContent className="p-[22px]">
                <Empty
                  title="This photo is gone"
                  description="You deleted it. The original, display and thumbnail versions were removed from storage, and the likes and comments went with it."
                  action={
                    <Button
                      className="sm343-focus sm343-tap"
                      style={primaryBtn}
                      onClick={() => navigate("profile")}
                    >
                      Back to your profile
                    </Button>
                  }
                />
              </CardContent>
            </Card>
          </div>
        ) : (
          <>
            <Card className="mt-[12px] overflow-hidden" style={cardStyle}>
              <div className="flex items-center gap-[10px] p-[12px]">
                <Avatar name={photo.name} />
                <div className="min-w-0">
                  <button
                    className="sm343-focus block truncate font-semibold"
                    style={{ fontSize: "13px" }}
                    onClick={() => navigate("profile")}
                  >
                    @{photo.owner}
                  </button>
                  <span style={{ fontSize: "11px", color: brand.neutralColor }}>{photo.name}</span>
                </div>
              </div>

              {displayUrl ? (
                <img
                  src={displayUrl}
                  alt={"Photo by " + photo.owner + ": " + photo.caption}
                  className="h-[380px] w-full object-cover"
                />
              ) : (
                <div
                  role="img"
                  aria-label={"Photo by " + photo.owner + ": " + photo.caption}
                  className="h-[380px] w-full"
                  style={canvas(photo)}
                />
              )}

              <div className="p-[14px]">
                <div className="flex flex-wrap items-center gap-[6px]">
                  <span style={{ fontSize: "10px", color: brand.neutralColor }}>
                    Versions in storage
                  </span>
                  <span style={chip}>Display {photo.display}</span>
                  <span style={chip}>Thumbnail {photo.thumb}</span>
                  <span style={chip}>{photo.size}</span>
                </div>

                <p className="mt-[12px]" style={{ fontSize: "14px", lineHeight: 1.55 }}>
                  {photo.caption}
                </p>

                <div className="mt-[14px] flex flex-wrap items-center gap-[12px]">
                  <Button
                    aria-pressed={likeInfo.liked}
                    className="sm343-focus sm343-tap"
                    style={
                      likeInfo.liked
                        ? {
                            backgroundColor: brand.accentColor,
                            color: brand.backgroundColor,
                            borderRadius: "50px",
                          }
                        : {
                            backgroundColor: "transparent",
                            color: brand.primaryColor,
                            boxShadow: RING,
                            borderRadius: "50px",
                          }
                    }
                    onClick={toggleLike}
                  >
                    {likeInfo.liked ? (
                      <CheckCircle size={14} aria-hidden="true" />
                    ) : (
                      <Plus size={14} aria-hidden="true" />
                    )}
                    {likeInfo.liked ? "Liked" : "Like"}
                  </Button>
                  <span style={{ fontSize: "13px", fontVariantNumeric: "tabular-nums" }}>
                    <strong>{likeInfo.count}</strong> likes
                  </span>
                  <span
                    style={{
                      fontSize: "13px",
                      color: brand.neutralColor,
                      fontVariantNumeric: "tabular-nums",
                    }}
                  >
                    {comments.length} comments
                  </span>
                </div>

                {!photo.mine && (
                  <p className="mt-[10px]" style={{ fontSize: "11px", color: brand.neutralColor }}>
                    Only @{photo.owner} can delete this photo. If something is wrong with it, report
                    it and a moderator will look.
                  </p>
                )}
              </div>
            </Card>

            <section className="mt-[22px]" aria-labelledby="comments-heading">
              <div className="flex items-baseline justify-between gap-[12px]">
                <h2
                  id="comments-heading"
                  className="font-semibold"
                  style={{ fontSize: "14px", fontFamily: brand.fontHeading }}
                >
                  Comments
                </h2>
                <span style={{ fontSize: "11px", color: brand.neutralColor }}>
                  Plain text, one level deep, up to {COMMENT_LIMIT} characters
                </span>
              </div>

              <Card className="mt-[10px]" style={cardStyle}>
                <CardContent className="p-[14px]">
                  <form onSubmit={postComment} noValidate>
                    <Label htmlFor="comment-body" style={{ fontSize: "12px" }}>
                      Add a comment as @{ME}
                    </Label>
                    <Textarea
                      id="comment-body"
                      rows={2}
                      value={draft}
                      aria-invalid={draftError ? "true" : "false"}
                      aria-describedby="comment-count comment-error"
                      onChange={(e) => {
                        setDraft(e.target.value);
                        if (draftError) setDraftError("");
                      }}
                      className="sm343-focus mt-[6px] w-full"
                      style={{
                        backgroundColor: SUNKEN,
                        boxShadow: RING,
                        border: "none",
                        borderRadius: "8px",
                        fontSize: "13px",
                        padding: "10px",
                      }}
                      placeholder="Say something about this photo"
                    />
                    {draftError && (
                      <p
                        id="comment-error"
                        className="sm343-rise mt-[6px] flex items-start gap-[6px]"
                        style={{ fontSize: "12px", color: brand.primaryColor }}
                      >
                        <AlertCircle size={13} aria-hidden="true" /> {draftError}
                      </p>
                    )}
                    <div className="mt-[10px] flex items-center justify-between gap-[12px]">
                      <span
                        id="comment-count"
                        style={{
                          fontSize: "11px",
                          color: brand.neutralColor,
                          fontVariantNumeric: "tabular-nums",
                        }}
                      >
                        {draft.length} / {COMMENT_LIMIT}
                      </span>
                      <Button
                        type="submit"
                        className="sm343-focus sm343-tap"
                        style={primaryBtn}
                        disabled={postBusy}
                      >
                        {postBusy ? "Posting…" : "Post comment"}
                      </Button>
                    </div>
                  </form>
                </CardContent>
              </Card>

              <div className="mt-[12px]">
                {state === "loading" && (
                  <ul className="animate-pulse">
                    {[0, 1, 2].map((i) => (
                      <li
                        key={i}
                        className="flex gap-[10px] border-t py-[12px] first:border-t-0"
                        style={{ borderColor: HAIR }}
                      >
                        <span
                          className="h-[32px] w-[32px] shrink-0 rounded-full"
                          style={{ backgroundColor: SUNKEN }}
                        />
                        <span className="w-full">
                          <span
                            className="block h-[10px] w-[120px] rounded-[50px]"
                            style={{ backgroundColor: SUNKEN }}
                          />
                          <span
                            className="mt-[8px] block h-[10px] w-full rounded-[50px]"
                            style={{ backgroundColor: SUNKEN }}
                          />
                        </span>
                      </li>
                    ))}
                  </ul>
                )}

                {state === "error" && (
                  <Card style={cardStyle} role="alert">
                    <CardContent className="p-[14px]">
                      <p
                        className="flex items-center gap-[6px] font-semibold"
                        style={{ fontSize: "14px" }}
                      >
                        <AlertCircle size={14} aria-hidden="true" /> Comments didn't load
                      </p>
                      <p className="mt-[6px]" style={{ color: brand.neutralColor }}>
                        The connection dropped while fetching comments for {photo.id}. The photo and
                        your draft are untouched.
                      </p>
                      <Button
                        className="sm343-focus sm343-tap mt-[12px]"
                        style={primaryBtn}
                        onClick={() => setTick((t) => t + 1)}
                      >
                        Try again
                      </Button>
                    </CardContent>
                  </Card>
                )}

                {state === "ready" && comments.length === 0 && (
                  <Card style={cardStyle}>
                    <CardContent className="p-[22px]">
                      <Empty
                        title="No comments yet"
                        description={
                          "Nobody has written on this photo. Be the first: @" +
                          photo.owner +
                          " will see it straight away."
                        }
                      />
                    </CardContent>
                  </Card>
                )}

                {state === "ready" && comments.length > 0 && (
                  <ul>
                    {comments.map((c) => {
                      const mine = c.author === ME;
                      const canDelete = mine || photo.mine;
                      return (
                        <li
                          key={c.id}
                          className="sm343-rise flex gap-[10px] border-t py-[12px] first:border-t-0"
                          style={{ borderColor: HAIR }}
                        >
                          <Avatar name={c.author} className="shrink-0" />
                          <div className="min-w-0 flex-1">
                            <p className="flex flex-wrap items-center gap-[8px]">
                              <span className="font-semibold" style={{ fontSize: "13px" }}>
                                @{c.author}
                              </span>
                              <span style={{ fontSize: "11px", color: brand.neutralColor }}>
                                {c.when}
                              </span>
                              {mine && <Badge style={{ fontSize: "10px" }}>You</Badge>}
                              {isReported("comment", c.id) && (
                                <Badge
                                  style={{
                                    fontSize: "10px",
                                    backgroundColor: brand.accentColor,
                                    color: brand.backgroundColor,
                                  }}
                                >
                                  Reported
                                </Badge>
                              )}
                            </p>
                            <p className="mt-[6px]" style={{ lineHeight: 1.55 }}>
                              {c.body}
                            </p>
                            <div className="mt-[6px] flex flex-wrap gap-[12px]">
                              {canDelete && (
                                <button
                                  className="sm343-focus sm343-tap inline-flex items-center gap-[6px]"
                                  style={{ fontSize: "12px", color: brand.neutralColor }}
                                  onClick={() => setConfirm({ kind: "comment", id: c.id })}
                                >
                                  <Trash size={12} aria-hidden="true" /> Delete
                                  {!mine ? " (your photo)" : ""}
                                </button>
                              )}
                              {!mine && (
                                <button
                                  className="sm343-focus sm343-tap inline-flex items-center gap-[6px]"
                                  style={{ fontSize: "12px", color: brand.neutralColor }}
                                  onClick={() => {
                                    setReportError("");
                                    setReport({
                                      kind: "comment",
                                      id: c.id,
                                      label: "the comment by @" + c.author,
                                    });
                                  }}
                                >
                                  <AlertCircle size={12} aria-hidden="true" /> Report
                                </button>
                              )}
                            </div>
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>
            </section>
          </>
        )}

        <section className="mt-[22px]" aria-labelledby="more-heading">
          <h2
            id="more-heading"
            className="font-semibold"
            style={{ fontSize: "14px", fontFamily: brand.fontHeading }}
          >
            Other photos from this week
          </h2>
          <p className="mt-[6px]" style={{ fontSize: "11px", color: brand.neutralColor }}>
            Grids use the thumbnail version. Opening one loads the display version above.
          </p>
          <ul className="mt-[10px] flex flex-wrap gap-[8px]">
            {photos
              .filter((p) => !p.removed)
              .map((p) => (
                <li key={p.id}>
                  <button
                    aria-label={"Open photo " + p.id + " by " + p.owner}
                    aria-current={p.id === activeId ? "true" : undefined}
                    className="sm343-focus block h-[72px] w-[72px] overflow-hidden transition-transform duration-200 hover:-translate-y-[2px]"
                    style={{
                      ...canvas(p),
                      borderRadius: "8px",
                      boxShadow: p.id === activeId ? "inset 0 0 0 3px " + brand.accentColor : RING,
                      transitionTimingFunction: "cubic-bezier(0.2,0.8,0.2,1)",
                    }}
                    onClick={() => {
                      setActiveId(p.id);
                      setDraft("");
                      setDraftError("");
                      setReport(null);
                      setConfirm(null);
                      setDeleteError("");
                    }}
                  />
                </li>
              ))}
          </ul>
        </section>
      </div>

      {toast && (
        <div
          role="status"
          className="sm343-rise fixed bottom-[22px] left-1/2 z-50 flex -translate-x-1/2 items-center gap-[12px] px-[14px] py-[12px]"
          style={{
            backgroundColor: brand.primaryColor,
            color: brand.backgroundColor,
            borderRadius: "8px",
            fontSize: "12px",
            maxWidth: "520px",
            boxShadow: "0 8px 22px rgba(28,24,18,0.22)",
          }}
        >
          <CheckCircle size={14} aria-hidden="true" />
          <span>{toast}</span>
          <button
            className="sm343-focus"
            aria-label="Dismiss message"
            onClick={() => setToast("")}
            style={{ color: brand.backgroundColor }}
          >
            <X size={14} aria-hidden="true" />
          </button>
        </div>
      )}
    </div>
  );
}

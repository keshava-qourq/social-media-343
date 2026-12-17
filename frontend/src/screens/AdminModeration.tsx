// @ts-nocheck -- generated from the approved design under its JS runtime contract; not hand-written TypeScript.
import React from "react";

import * as UI from "@/lib/ui";
import { Icons } from "@/lib/icons";
import { brand } from "@/lib/brand";
import { useNavigate } from "@/lib/navigate";
import { api } from "@/api/client";
import { clearSessionToken } from "@/lib/api";

const { Button, Badge, Empty, Input, Label } = UI;
const { ChevronDown, Trash, AlertCircle, CheckCircle, X } = Icons;

const HAIR = "rgba(28, 24, 18, 0.13)";
const RING = "rgba(28, 24, 18, 0.13) 0px 0px 0px 1px inset";
const SURFACE = "rgba(255, 255, 255, 0.55)";
const SOFT = "rgba(255, 255, 255, 0.34)";
const EASE = "cubic-bezier(0.2, 0.8, 0.2, 1)";

function formatWhen(iso) {
  try {
    return new Date(iso).toLocaleString();
  } catch {
    return iso;
  }
}

// One item is one reported photo or comment, with every open report on it. The
// moderation queue (GET /admin/moderation/queue) returns a flat list of reports, so
// reports that target the same photo or comment are grouped here under a single key.
function groupByTarget(reports) {
  const order = [];
  const byKey = {};
  for (const r of reports) {
    const key = r.targetType + ":" + r.targetId;
    if (!byKey[key]) {
      byKey[key] = { key, targetType: r.targetType, targetId: r.targetId, reports: [] };
      order.push(key);
    }
    byKey[key].reports.push(r);
  }
  return order.map((key) => byKey[key]);
}

export default function Screen() {
  const navigate = useNavigate();

  // AC-049: the admin queue - reported photos and comments with their reports - always
  // comes from GET /admin/moderation/queue, never from a mock. AC-051: a non-admin (403)
  // or signed-out (401) caller is denied the queue, not shown it.
  const [queueState, setQueueState] = React.useState("loading"); // loading | ready | error | denied
  const [items, setItems] = React.useState([]);
  const [openKey, setOpenKey] = React.useState(null);
  const [removeBusy, setRemoveBusy] = React.useState({});
  const [removeError, setRemoveError] = React.useState({});
  const [notice, setNotice] = React.useState("");

  // AC-052: banning a user ends their sessions, blocks login, and hides their profile
  // and photos from the public. The admin identifies who to ban by user id.
  const [banUserId, setBanUserId] = React.useState("");
  const [banBusy, setBanBusy] = React.useState(false);
  const [banError, setBanError] = React.useState("");

  const loadQueue = React.useCallback(async () => {
    setQueueState("loading");
    try {
      const { data, response } = await api.GET("/admin/moderation/queue", {});
      if (response.status === 401) {
        clearSessionToken();
        navigate("auth");
        return;
      }
      if (response.status === 403) {
        setQueueState("denied");
        return;
      }
      if (response.status === 200 && data) {
        setItems(groupByTarget(data.reports ?? []));
        setQueueState("ready");
        return;
      }
      setQueueState("error");
    } catch {
      setQueueState("error");
    }
  }, [navigate]);

  React.useEffect(() => {
    loadQueue();
  }, [loadQueue]);

  const toggleOpen = (key) => {
    setOpenKey((cur) => (cur === key ? null : key));
    setRemoveError((m) => ({ ...m, [key]: "" }));
  };

  // AC-050: removing an item calls POST /admin/moderation/{target_type}/{target_id}/remove.
  // Once the server confirms it, the item (and every report on it) leaves the queue: it
  // no longer appears anywhere public and its reports are resolved.
  const removeItem = async (item) => {
    setRemoveBusy((m) => ({ ...m, [item.key]: true }));
    setRemoveError((m) => ({ ...m, [item.key]: "" }));
    try {
      const { data, response } = await api.POST(
        "/admin/moderation/{target_type}/{target_id}/remove",
        { params: { path: { target_type: item.targetType, target_id: item.targetId } } },
      );
      if (response.status === 200 && data) {
        setItems((list) => list.filter((i) => i.key !== item.key));
        setOpenKey((cur) => (cur === item.key ? null : cur));
        const n = data.reportsResolved ?? item.reports.length;
        setNotice(
          "Removed the " +
            item.targetType +
            ". " +
            n +
            (n === 1 ? " report" : " reports") +
            " resolved.",
        );
      } else {
        setRemoveError((m) => ({
          ...m,
          [item.key]: "That could not be removed. Try again.",
        }));
      }
    } catch {
      setRemoveError((m) => ({ ...m, [item.key]: "That could not be removed. Try again." }));
    } finally {
      setRemoveBusy((m) => ({ ...m, [item.key]: false }));
    }
  };

  // AC-052: ban the user by id, ending their sessions, blocking login and hiding
  // their profile and photos from the public.
  const banUser = async (event) => {
    event.preventDefault();
    const userId = banUserId.trim();
    if (!userId) return;
    setBanBusy(true);
    setBanError("");
    try {
      const { data, response } = await api.POST("/admin/users/{user_id}/ban", {
        params: { path: { user_id: userId } },
      });
      if (response.status === 200 && data) {
        setBanUserId("");
        setNotice(
          "User " +
            data.id +
            " is banned. Their sessions have ended and their profile and photos are hidden.",
        );
      } else if (response.status === 404) {
        setBanError("No user was found with that id.");
      } else {
        setBanError("That could not be banned. Try again.");
      }
    } catch {
      setBanError("That could not be banned. Try again.");
    } finally {
      setBanBusy(false);
    }
  };

  const openTarget = (item) => {
    navigate(item.targetType === "photo" ? "photo-detail" : "photo-detail");
  };

  const panelCard = { backgroundColor: SURFACE, borderRadius: 8, boxShadow: RING };

  if (queueState === "denied") {
    return (
      <div
        className="p-[22px]"
        style={{ fontFamily: brand.fontBody, color: brand.primaryColor, maxWidth: 780 }}
      >
        <h1 style={{ fontSize: 20, fontWeight: 600, letterSpacing: "-0.01em" }}>
          Moderation queue
        </h1>
        <div className="mt-[14px]" style={panelCard}>
          <Empty
            title="Admins only"
            description="Reported photos and comments are reviewed by admin accounts. Ask an admin to review the report, or to change your role."
            action={<Button onClick={() => navigate("feed")}>Back to home feed</Button>}
          />
        </div>
      </div>
    );
  }

  return (
    <div
      className="p-[22px]"
      style={{ fontFamily: brand.fontBody, color: brand.primaryColor, fontSize: 13, maxWidth: 780 }}
    >
      <style>{`
        @keyframes mqIn { from { opacity: 0; transform: translateY(-4px); } to { opacity: 1; transform: none; } }
        .mq-in { animation: mqIn 250ms ${EASE}; }
        @media (prefers-reduced-motion: reduce) { .mq-in { animation: none !important; } }
      `}</style>

      <header className="flex flex-wrap items-start justify-between gap-[12px]">
        <div>
          <h1 style={{ fontSize: 20, fontWeight: 600, letterSpacing: "-0.01em" }}>
            Moderation queue
          </h1>
          <p className="mt-[6px]" style={{ fontSize: 13, color: brand.neutralColor }}>
            Reported photos and comments, with who reported them and why.
          </p>
        </div>
        <Button
          variant="secondary"
          size="sm"
          onClick={loadQueue}
          disabled={queueState === "loading"}
          className="min-h-[44px]"
        >
          {queueState === "loading" ? "Refreshing" : "Refresh queue"}
        </Button>
      </header>

      <section className="mt-[14px]" style={panelCard}>
        <form
          onSubmit={banUser}
          className="flex flex-wrap items-end gap-[10px] p-[14px]"
          aria-label="Ban a user"
        >
          <div className="min-w-[200px] flex-1">
            <Label htmlFor="ban-user-id">Ban a user by id</Label>
            <Input
              id="ban-user-id"
              name="ban-user-id"
              value={banUserId}
              onChange={(e) => setBanUserId(e.target.value)}
              placeholder="User id"
              className="mt-[4px]"
            />
          </div>
          <Button
            type="submit"
            className="min-h-[44px]"
            style={{ backgroundColor: brand.primaryColor }}
            disabled={banBusy || !banUserId.trim()}
          >
            {banBusy ? "Banning…" : "Ban user"}
          </Button>
        </form>
        {banError ? (
          <p className="px-[14px] pb-[14px]" style={{ fontSize: 12, color: brand.accentColor }}>
            {banError}
          </p>
        ) : null}
      </section>

      {notice ? (
        <div
          role="status"
          className="mq-in mt-[14px] flex items-start gap-[10px] p-[14px]"
          style={{ ...panelCard, backgroundColor: SOFT }}
        >
          <CheckCircle
            size={14}
            aria-hidden="true"
            style={{ color: brand.accentColor, marginTop: 2, flex: "none" }}
          />
          <p style={{ fontSize: 13, lineHeight: 1.5 }}>{notice}</p>
          <button
            type="button"
            onClick={() => setNotice("")}
            aria-label="Dismiss this message"
            className="ml-auto flex h-[24px] w-[24px] flex-none items-center justify-center rounded-[50px] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2"
            style={{ outlineColor: brand.accentColor }}
          >
            <X size={12} aria-hidden="true" />
          </button>
        </div>
      ) : null}

      <section className="mt-[22px]" style={panelCard} aria-label="Reported items">
        <h2 className="sr-only">Reported items</h2>

        {queueState === "loading" ? (
          <div className="p-[22px] text-center" style={{ color: brand.neutralColor }}>
            Loading the moderation queue…
          </div>
        ) : queueState === "error" ? (
          <div className="p-[22px] text-center">
            <AlertCircle
              size={16}
              aria-hidden="true"
              style={{ color: brand.accentColor, margin: "0 auto" }}
            />
            <h3 className="mt-[10px]" style={{ fontSize: 14, fontWeight: 600 }}>
              The queue did not load
            </h3>
            <p
              className="mx-auto mt-[6px]"
              style={{ fontSize: 13, color: brand.neutralColor, maxWidth: 420, lineHeight: 1.5 }}
            >
              The moderation service could not be reached. Nothing was lost; try again.
            </p>
            <Button className="mt-[14px] min-h-[44px]" onClick={loadQueue}>
              Try again
            </Button>
          </div>
        ) : items.length === 0 ? (
          <Empty
            title="The queue is clear"
            description="Every reported photo and comment has been reviewed. New reports land here as soon as a member sends one."
          />
        ) : (
          <ul>
            {items.map((it, idx) => {
              const isOpen = openKey === it.key;
              const busy = !!removeBusy[it.key];
              const err = removeError[it.key];
              return (
                <li key={it.key} style={{ borderTop: idx ? "1px solid " + HAIR : "none" }}>
                  <button
                    type="button"
                    onClick={() => toggleOpen(it.key)}
                    aria-expanded={isOpen}
                    aria-controls={"panel-" + it.key}
                    className="flex w-full items-start gap-[12px] p-[14px] text-left transition-colors duration-200 hover:bg-[rgba(255,255,255,0.4)] focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2"
                    style={{ outlineColor: brand.accentColor, transitionTimingFunction: EASE }}
                  >
                    <span className="min-w-0 flex-1">
                      <span className="flex flex-wrap items-center gap-x-[8px] gap-y-[6px]">
                        <span style={{ fontSize: 14, fontWeight: 600 }}>
                          {it.targetType === "photo" ? "Photo" : "Comment"} {it.targetId}
                        </span>
                        <Badge variant="accent">Open</Badge>
                      </span>
                      {!isOpen ? (
                        <span
                          className="mt-[6px] block"
                          style={{ fontSize: 12, color: brand.primaryColor }}
                        >
                          {[...new Set(it.reports.map((r) => r.reason || "No reason given"))].join(
                            " · ",
                          )}
                        </span>
                      ) : null}
                      <span
                        className="mt-[6px] block"
                        style={{ fontSize: 11, color: brand.neutralColor }}
                      >
                        {it.reports.length} {it.reports.length === 1 ? "report" : "reports"}
                      </span>
                    </span>
                    <ChevronDown
                      size={14}
                      aria-hidden="true"
                      className="mt-[4px] flex-none transition-transform duration-200"
                      style={{
                        color: brand.neutralColor,
                        transform: isOpen ? "rotate(180deg)" : "none",
                        transitionTimingFunction: EASE,
                      }}
                    />
                  </button>

                  {isOpen ? (
                    <div id={"panel-" + it.key} className="mq-in px-[14px] pb-[14px]">
                      <div className="p-[12px]" style={{ borderRadius: 8, boxShadow: RING }}>
                        <h3 style={{ fontSize: 12, fontWeight: 600 }}>
                          Reports ({it.reports.length})
                        </h3>
                        <ul className="mt-[8px]">
                          {it.reports.map((r, k) => (
                            <li
                              key={r.reportId}
                              className="flex items-baseline justify-between gap-[10px] py-[6px]"
                              style={{ borderTop: k ? "1px solid " + HAIR : "none", fontSize: 12 }}
                            >
                              <span>
                                <span style={{ fontWeight: 600 }}>
                                  {r.reason || "No reason given"}
                                </span>
                                <span style={{ color: brand.neutralColor }}>
                                  {" "}
                                  by @{r.reporterUsername}
                                </span>
                              </span>
                              <span
                                style={{
                                  fontSize: 11,
                                  color: brand.neutralColor,
                                  fontVariantNumeric: "tabular-nums",
                                }}
                              >
                                {formatWhen(r.createdAt)}
                              </span>
                            </li>
                          ))}
                        </ul>
                      </div>

                      {err ? (
                        <p className="mt-[10px]" style={{ fontSize: 12, color: brand.accentColor }}>
                          {err}
                        </p>
                      ) : null}

                      <div className="mt-[12px] flex flex-wrap items-center gap-[8px]">
                        <Button
                          size="sm"
                          variant="ghost"
                          className="min-h-[44px]"
                          onClick={() => openTarget(it)}
                        >
                          Open {it.targetType === "photo" ? "photo" : "comment"}
                        </Button>
                        <Button
                          size="sm"
                          className="min-h-[44px]"
                          style={{ backgroundColor: brand.primaryColor }}
                          disabled={busy}
                          onClick={() => removeItem(it)}
                        >
                          <Trash size={13} aria-hidden="true" />
                          {busy ? "Removing…" : "Remove " + it.targetType}
                        </Button>
                      </div>
                    </div>
                  ) : null}
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}

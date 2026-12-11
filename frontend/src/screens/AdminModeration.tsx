// @ts-nocheck -- generated from the approved design under its JS runtime contract; not hand-written TypeScript.
/* eslint-disable @typescript-eslint/no-unused-vars */
import React from "react";

import * as UI from "@/lib/ui";
import { Icons } from "@/lib/icons";
import { brand } from "@/lib/brand";
import { useNavigate } from "@/lib/navigate";

const { Button, Input, Label, Badge, Tabs, Stat, Empty } = UI;

const { Search, Check, X, ChevronDown, Users, Trash, AlertCircle, CheckCircle } = Icons;

const SESSION = { name: "Priya Nair", username: "priya.nair", role: "admin" };

const HAIR = "rgba(28, 24, 18, 0.13)";
const RING = "rgba(28, 24, 18, 0.13) 0px 0px 0px 1px inset";
const SURFACE = "rgba(255, 255, 255, 0.55)";
const SOFT = "rgba(255, 255, 255, 0.34)";
const EASE = "cubic-bezier(0.2, 0.8, 0.2, 1)";

const QUEUE = [
  {
    id: "rpt-7741",
    type: "photo",
    ref: "ph_9c41",
    owner: "gridwork.co",
    name: "Gridwork Studio",
    text: "Free iPhone 16 giveaway. Tap the link in my bio before midnight to claim yours.",
    when: "10 Dec 2026, 08:41",
    age: "2h ago",
    status: "open",
    banned: false,
    reports: [
      { by: "maya.ferrante", reason: "Spam or scam link", at: "08:41" },
      { by: "tomas.lindqvist", reason: "Spam or scam link", at: "08:52" },
      { by: "oni.adeyemi", reason: "Impersonation", at: "09:04" },
      { by: "hilde.brandt", reason: "Spam or scam link", at: "09:19" },
      { by: "jo.mensah", reason: "Spam or scam link", at: "09:38" },
    ],
  },
  {
    id: "rpt-7738",
    type: "comment",
    ref: "cm_2d80",
    owner: "dario.vance",
    name: "Dario Vance",
    on: "photo by @sofia.marchetti",
    text: "Nobody wants your face in this tag. Delete the account already.",
    when: "10 Dec 2026, 06:12",
    age: "4h ago",
    status: "open",
    banned: false,
    reports: [
      { by: "sofia.marchetti", reason: "Harassment", at: "06:14" },
      { by: "ingrid.sollie", reason: "Harassment", at: "07:02" },
      { by: "ben.achterberg", reason: "Hate speech", at: "07:44" },
    ],
  },
  {
    id: "rpt-7735",
    type: "photo",
    ref: "ph_8a17",
    owner: "liam.okeefe",
    name: "Liam O'Keefe",
    text: "Boxing night at the Cross Keys, round four and his eye is gone.",
    when: "10 Dec 2026, 04:25",
    age: "6h ago",
    status: "open",
    banned: false,
    reports: [
      { by: "nadia.pernet", reason: "Violence or gore", at: "04:58" },
      { by: "will.tanaka", reason: "Violence or gore", at: "05:30" },
    ],
  },
  {
    id: "rpt-7730",
    type: "comment",
    ref: "cm_2d41",
    owner: "kabir.rao",
    name: "Kabir Rao",
    on: "photo by @elina.moss",
    text: "DM me for cheap followers. 5k for a tenner, bank transfer only.",
    when: "9 Dec 2026, 21:10",
    age: "Yesterday",
    status: "open",
    banned: false,
    reports: [{ by: "elina.moss", reason: "Spam or scam link", at: "21:12" }],
  },
  {
    id: "rpt-7728",
    type: "photo",
    ref: "ph_7f02",
    owner: "elina.moss",
    name: "Elina Moss",
    text: "Swim meet warm-up, lane four, 6am and freezing.",
    when: "9 Dec 2026, 18:22",
    age: "Yesterday",
    status: "open",
    banned: false,
    reports: [{ by: "anon.reporter.41", reason: "Nudity or sexual content", at: "18:40" }],
  },
  {
    id: "rpt-7719",
    type: "photo",
    ref: "ph_6b55",
    owner: "noor.hadid",
    name: "Noor Hadid",
    text: "Repost from the Ring Road crash, uncensored, full thread in comments.",
    when: "9 Dec 2026, 11:04",
    age: "Yesterday",
    status: "removed",
    banned: false,
    outcome: "Removed by Priya Nair, 9 Dec 2026, 17:05",
    reports: [
      { by: "hugo.bremer", reason: "Violence or gore", at: "11:20" },
      { by: "sana.qureshi", reason: "Violence or gore", at: "12:48" },
    ],
  },
  {
    id: "rpt-7712",
    type: "comment",
    ref: "cm_2c90",
    owner: "sven.dahl",
    name: "Sven Dahl",
    on: "photo by @liam.okeefe",
    text: "Agree with Mara, the second shot is the stronger one.",
    when: "8 Dec 2026, 19:31",
    age: "2 days ago",
    status: "kept",
    banned: false,
    outcome: "Kept by Priya Nair, 9 Dec 2026, 09:12",
    reports: [{ by: "mara.oduya", reason: "Harassment", at: "19:50" }],
  },
  {
    id: "rpt-7704",
    type: "photo",
    ref: "ph_5e13",
    owner: "pixel.farm",
    name: "Pixel Farm Prints",
    text: "Limited drop. Pay by bank transfer only, no refunds, no questions.",
    when: "8 Dec 2026, 09:17",
    age: "2 days ago",
    status: "removed",
    banned: true,
    outcome: "Removed and account banned by Priya Nair, 8 Dec 2026, 10:02",
    reports: [
      { by: "theo.brandao", reason: "Spam or scam link", at: "09:40" },
      { by: "ruth.ellery", reason: "Spam or scam link", at: "10:11" },
      { by: "jonas.petit", reason: "Impersonation", at: "11:02" },
      { by: "amara.diallo", reason: "Spam or scam link", at: "14:38" },
    ],
  },
];

const STATUS_WORD = { open: "Open", removed: "Removed", kept: "Kept" };

export default function Screen() {
  const navigate = useNavigate();
  const [items, setItems] = React.useState(QUEUE);
  const [tab, setTab] = React.useState("open");
  const [query, setQuery] = React.useState("");
  const [openId, setOpenId] = React.useState("rpt-7741");
  const [confirm, setConfirm] = React.useState(null);
  const [notice, setNotice] = React.useState(null);
  const [load, setLoad] = React.useState("ready");
  const [synced, setSynced] = React.useState("4 minutes ago");
  const timer = React.useRef(null);

  React.useEffect(() => () => clearTimeout(timer.current), []);

  const refresh = () => {
    setLoad("loading");
    clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      setLoad("ready");
      setSynced("just now");
    }, 700);
  };

  const openItems = items.filter((i) => i.status === "open");
  const openReports = openItems.reduce((n, i) => n + i.reports.length, 0);
  const removedCount = items.filter((i) => i.status === "removed").length;
  const bannedCount = items.filter((i) => i.banned).length;

  const q = query.trim().toLowerCase();
  const inTab = items.filter((i) =>
    tab === "open"
      ? i.status === "open"
      : tab === "closed"
        ? i.status !== "open"
        : i.status === "open" && i.type === tab,
  );
  const visible = q
    ? inTab.filter((i) =>
        (
          i.owner +
          " " +
          i.name +
          " " +
          i.text +
          " " +
          i.reports.map((r) => r.reason + r.by).join(" ")
        )
          .toLowerCase()
          .includes(q),
      )
    : inTab;

  const kindOf = (i) => (i.type === "photo" ? "photo" : "comment");

  const act = (item, kind) => {
    setItems((list) =>
      list.map((i) => {
        if (i.id !== item.id) return i;
        if (kind === "ban")
          return {
            ...i,
            banned: true,
            status: "removed",
            outcome: "Removed and account banned by " + SESSION.name + ", just now",
          };
        if (kind === "remove")
          return { ...i, status: "removed", outcome: "Removed by " + SESSION.name + ", just now" };
        return { ...i, status: "kept", outcome: "Kept by " + SESSION.name + ", just now" };
      }),
    );
    const n = item.reports.length;
    setNotice(
      kind === "ban"
        ? "Banned @" +
            item.owner +
            ". Their sessions ended, the " +
            kindOf(item) +
            " is gone and their profile is no longer public."
        : kind === "remove"
          ? "Removed the " +
            kindOf(item) +
            " from @" +
            item.owner +
            ". " +
            n +
            (n === 1 ? " report" : " reports") +
            " resolved."
          : "Kept the " +
            kindOf(item) +
            " from @" +
            item.owner +
            ". " +
            n +
            (n === 1 ? " report" : " reports") +
            " dismissed, nothing changed for members.",
    );
    setConfirm(null);
    setOpenId(null);
  };

  const onKeyDown = (e) => {
    if (e.key !== "Escape") return;
    if (confirm) setConfirm(null);
    else if (openId) setOpenId(null);
  };

  const label = { fontSize: 11, color: brand.neutralColor, letterSpacing: "0.02em" };
  const panelCard = { backgroundColor: SURFACE, borderRadius: 8, boxShadow: RING };

  if (SESSION.role !== "admin") {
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
            description={
              "Reported photos and comments are reviewed by admin accounts. You are signed in as @" +
              SESSION.username +
              ". Ask an admin to review the report, or to change your role."
            }
            action={<Button onClick={() => navigate("feed")}>Back to home feed</Button>}
          />
        </div>
      </div>
    );
  }

  return (
    <div
      onKeyDown={onKeyDown}
      className="p-[22px]"
      style={{ fontFamily: brand.fontBody, color: brand.primaryColor, fontSize: 13, maxWidth: 780 }}
    >
      <style>{`
        @keyframes mqIn { from { opacity: 0; transform: translateY(-4px); } to { opacity: 1; transform: none; } }
        .mq-in { animation: mqIn 250ms ${EASE}; }
        @media (prefers-reduced-motion: reduce) { .mq-in, .mq-sk { animation: none !important; } }
      `}</style>

      <header className="flex flex-wrap items-start justify-between gap-[12px]">
        <div>
          <h1 style={{ fontSize: 20, fontWeight: 600, letterSpacing: "-0.01em" }}>
            Moderation queue
          </h1>
          <p className="mt-[6px]" style={{ fontSize: 13, color: brand.neutralColor }}>
            Reported photos and comments from social-media-343 members, oldest report first within
            each item.
          </p>
        </div>
        <div className="flex items-center gap-[10px]">
          <span style={{ ...label }}>
            {load === "loading" ? "Checking for new reports" : "Synced " + synced}
          </span>
          <Button
            variant="secondary"
            size="sm"
            onClick={refresh}
            disabled={load === "loading"}
            className="min-h-[44px]"
          >
            {load === "loading" ? "Refreshing" : "Refresh queue"}
          </Button>
        </div>
      </header>

      <h2 className="sr-only">Queue overview</h2>
      <div
        className="mt-[14px] grid gap-[10px] sm:grid-cols-3"
        style={{ fontVariantNumeric: "tabular-nums" }}
      >
        <div style={panelCard} className="p-[14px]">
          <Stat
            label="Open reports"
            value={String(openReports)}
            hint={openItems.length + " items waiting"}
          />
        </div>
        <div style={panelCard} className="p-[14px]">
          <Stat label="Items removed" value={String(removedCount)} hint="Last 7 days" />
        </div>
        <div style={panelCard} className="p-[14px]">
          <Stat label="Accounts banned" value={String(bannedCount)} hint="Last 7 days" />
        </div>
      </div>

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
            onClick={() => setNotice(null)}
            aria-label="Dismiss this message"
            className="ml-auto flex h-[24px] w-[24px] flex-none items-center justify-center rounded-[50px] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2"
            style={{ outlineColor: brand.accentColor }}
          >
            <X size={12} aria-hidden="true" />
          </button>
        </div>
      ) : null}

      <div className="mt-[22px] flex flex-wrap items-end justify-between gap-[10px]">
        <Tabs
          tabs={[
            { key: "open", label: "Open (" + openItems.length + ")" },
            { key: "photo", label: "Photos" },
            { key: "comment", label: "Comments" },
            { key: "closed", label: "Closed" },
          ]}
          active={tab}
          onChange={(k) => {
            setTab(k);
            setConfirm(null);
            setOpenId(null);
          }}
        />
        <div className="w-full sm:w-[260px]">
          <Label htmlFor="mq-search" style={label}>
            Search by member, text or reason
          </Label>
          <Input
            id="mq-search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="harassment, @gridwork.co"
            className="mt-[6px]"
          />
        </div>
      </div>

      <section className="mt-[12px]" style={panelCard} aria-label="Reported items">
        <h2 className="sr-only">Reported items</h2>

        {load === "loading" ? (
          <ul className="mq-sk animate-pulse">
            {[0, 1, 2, 3].map((k) => (
              <li
                key={k}
                className="flex items-start gap-[12px] p-[14px]"
                style={{ borderTop: k ? "1px solid " + HAIR : "none" }}
              >
                <span
                  className="h-[14px] w-[36px] rounded-[50px]"
                  style={{ backgroundColor: HAIR }}
                />
                <span className="flex-1 space-y-[8px]">
                  <span
                    className="block h-[10px] w-1/3 rounded-[50px]"
                    style={{ backgroundColor: HAIR }}
                  />
                  <span
                    className="block h-[10px] w-3/4 rounded-[50px]"
                    style={{ backgroundColor: HAIR }}
                  />
                </span>
              </li>
            ))}
          </ul>
        ) : load === "error" ? (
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
              social-media-343 could not reach the moderation service. Your tab and search are kept,
              nothing was lost.
            </p>
            <Button className="mt-[14px] min-h-[44px]" onClick={refresh}>
              Try again
            </Button>
          </div>
        ) : visible.length === 0 ? (
          q ? (
            <Empty
              title="No reports match that search"
              description={
                "Nothing in this tab matches “" +
                query +
                "”. Try a username such as @elina.moss, or a reason such as harassment."
              }
              action={
                <Button variant="secondary" onClick={() => setQuery("")}>
                  Clear search
                </Button>
              }
            />
          ) : tab === "closed" ? (
            <Empty
              title="Nothing closed yet"
              description="Items you remove or keep move here with who decided and when."
            />
          ) : (
            <Empty
              title="The queue is clear"
              description="Every reported photo and comment has been reviewed. New reports land here as soon as a member sends one."
              action={
                <Button variant="secondary" onClick={() => navigate("discover")}>
                  Browse Discover
                </Button>
              }
            />
          )
        ) : (
          <ul>
            {visible.map((it, idx) => {
              const isOpen = openId === it.id;
              const top = it.reports[0];
              return (
                <li key={it.id} style={{ borderTop: idx ? "1px solid " + HAIR : "none" }}>
                  <button
                    type="button"
                    onClick={() => {
                      setOpenId(isOpen ? null : it.id);
                      setConfirm(null);
                    }}
                    aria-expanded={isOpen}
                    aria-controls={"panel-" + it.id}
                    className="flex w-full items-start gap-[12px] p-[14px] text-left transition-colors duration-200 hover:bg-[rgba(255,255,255,0.4)] focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2"
                    style={{ outlineColor: brand.accentColor, transitionTimingFunction: EASE }}
                  >
                    <span className="flex w-[52px] flex-none flex-col items-start gap-[6px] pt-[2px]">
                      <span aria-hidden="true" className="flex h-[12px] items-end gap-[3px]">
                        {Array.from({ length: Math.min(it.reports.length, 5) }).map((_, k) => (
                          <span
                            key={k}
                            style={{ width: 1, height: 12, backgroundColor: brand.accentColor }}
                          />
                        ))}
                      </span>
                      <span
                        style={{
                          fontSize: 11,
                          color: brand.neutralColor,
                          fontVariantNumeric: "tabular-nums",
                        }}
                      >
                        {it.reports.length} {it.reports.length === 1 ? "report" : "reports"}
                      </span>
                    </span>

                    <span className="min-w-0 flex-1">
                      <span className="flex flex-wrap items-center gap-x-[8px] gap-y-[6px]">
                        <span style={{ fontSize: 14, fontWeight: 600 }}>
                          {it.type === "photo" ? "Photo" : "Comment"} by @{it.owner}
                        </span>
                        <Badge variant={it.status === "open" ? "accent" : "default"}>
                          {STATUS_WORD[it.status]}
                        </Badge>
                        {it.banned ? <Badge>Account banned</Badge> : null}
                      </span>
                      <span
                        className="mt-[6px] block truncate"
                        style={{ fontSize: 13, color: brand.neutralColor }}
                      >
                        {it.type === "comment" ? "On " + it.on + ": " : ""}
                        {it.text}
                      </span>
                      <span
                        className="mt-[6px] block"
                        style={{ fontSize: 11, color: brand.neutralColor }}
                      >
                        {top.reason}, first reported {it.age}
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
                    <div id={"panel-" + it.id} className="mq-in px-[14px] pb-[14px]">
                      <div className="grid gap-[12px] md:grid-cols-2">
                        <div
                          className="p-[12px]"
                          style={{ borderRadius: 8, boxShadow: RING, backgroundColor: SOFT }}
                        >
                          <h3 style={{ fontSize: 12, fontWeight: 600 }}>
                            {it.type === "photo" ? "Reported photo" : "Reported comment"}
                          </h3>
                          <p
                            className="mt-[8px]"
                            style={{
                              fontSize: 13,
                              lineHeight: 1.55,
                              paddingLeft: 10,
                              borderLeft: "1px solid " + brand.accentColor,
                            }}
                          >
                            {it.text}
                          </p>
                          <dl
                            className="mt-[10px] grid grid-cols-[auto_1fr] gap-x-[10px] gap-y-[6px]"
                            style={{
                              fontSize: 11,
                              color: brand.neutralColor,
                              fontVariantNumeric: "tabular-nums",
                            }}
                          >
                            <dt>Posted</dt>
                            <dd style={{ color: brand.primaryColor }}>{it.when}</dd>
                            <dt>Member</dt>
                            <dd style={{ color: brand.primaryColor }}>
                              {it.name} (@{it.owner})
                            </dd>
                            <dt>Reference</dt>
                            <dd style={{ color: brand.primaryColor }}>{it.ref}</dd>
                          </dl>
                          <div className="mt-[10px] flex flex-wrap gap-[8px]">
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => navigate("photo-detail")}
                            >
                              Open {it.type === "photo" ? "photo" : "thread"}
                            </Button>
                            <Button size="sm" variant="ghost" onClick={() => navigate("profile")}>
                              Open @{it.owner}
                            </Button>
                          </div>
                        </div>

                        <div className="p-[12px]" style={{ borderRadius: 8, boxShadow: RING }}>
                          <h3 style={{ fontSize: 12, fontWeight: 600 }}>
                            Reports ({it.reports.length})
                          </h3>
                          <ul className="mt-[8px]">
                            {it.reports.map((r, k) => (
                              <li
                                key={r.by}
                                className="flex items-baseline justify-between gap-[10px] py-[6px]"
                                style={{
                                  borderTop: k ? "1px solid " + HAIR : "none",
                                  fontSize: 12,
                                }}
                              >
                                <span>
                                  <span style={{ fontWeight: 600 }}>{r.reason}</span>
                                  <span style={{ color: brand.neutralColor }}> by @{r.by}</span>
                                </span>
                                <span
                                  style={{
                                    fontSize: 11,
                                    color: brand.neutralColor,
                                    fontVariantNumeric: "tabular-nums",
                                  }}
                                >
                                  {r.at}
                                </span>
                              </li>
                            ))}
                          </ul>
                        </div>
                      </div>

                      {it.status !== "open" ? (
                        <p
                          className="mt-[12px]"
                          style={{ fontSize: 12, color: brand.neutralColor }}
                        >
                          {it.outcome}
                        </p>
                      ) : confirm && confirm.id === it.id ? (
                        <div
                          role="alertdialog"
                          aria-label="Confirm this decision"
                          className="mq-in mt-[12px] flex flex-wrap items-center justify-between gap-[10px] p-[12px]"
                          style={{ borderRadius: 8, boxShadow: RING, backgroundColor: SOFT }}
                        >
                          <p style={{ fontSize: 13, lineHeight: 1.5, maxWidth: 440 }}>
                            {confirm.kind === "ban"
                              ? "Ban @" +
                                it.owner +
                                "? Their sessions end, they cannot log in again, and their profile and photos leave public view."
                              : "Remove this " +
                                kindOf(it) +
                                "? Every stored version goes from S3 and it disappears from profiles and feeds. This cannot be undone."}
                          </p>
                          <span className="flex gap-[8px]">
                            <Button
                              size="sm"
                              variant="secondary"
                              className="min-h-[44px]"
                              onClick={() => setConfirm(null)}
                            >
                              Cancel
                            </Button>
                            <Button
                              size="sm"
                              className="min-h-[44px]"
                              style={{ backgroundColor: brand.primaryColor }}
                              onClick={() => act(it, confirm.kind)}
                            >
                              {confirm.kind === "ban" ? "Ban @" + it.owner : "Remove " + kindOf(it)}
                            </Button>
                          </span>
                        </div>
                      ) : (
                        <div className="mt-[12px] flex flex-wrap items-center gap-[8px]">
                          <Button
                            size="sm"
                            className="min-h-[44px]"
                            style={{ backgroundColor: brand.primaryColor }}
                            onClick={() => setConfirm({ id: it.id, kind: "remove" })}
                          >
                            <Trash size={13} aria-hidden="true" /> Remove {kindOf(it)}
                          </Button>
                          <Button
                            size="sm"
                            variant="secondary"
                            className="min-h-[44px]"
                            onClick={() => act(it, "keep")}
                          >
                            <Check size={13} aria-hidden="true" /> Keep, dismiss reports
                          </Button>
                          <Button
                            size="sm"
                            variant="ghost"
                            className="min-h-[44px]"
                            onClick={() => setConfirm({ id: it.id, kind: "ban" })}
                          >
                            <Users size={13} aria-hidden="true" /> Ban @{it.owner}
                          </Button>
                        </div>
                      )}
                    </div>
                  ) : null}
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <p className="mt-[12px]" style={{ fontSize: 11, color: brand.neutralColor, lineHeight: 1.5 }}>
        Removing an item resolves every report on it. Decisions are kept against your admin account,
        @{SESSION.username}, and cannot be edited afterwards.
      </p>
    </div>
  );
}

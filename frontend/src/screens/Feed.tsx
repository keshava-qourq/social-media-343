// @ts-nocheck -- generated from the approved design under its JS runtime contract; not hand-written TypeScript.
/* eslint-disable @typescript-eslint/no-unused-vars */
import React from "react";

import * as UI from "@/lib/ui";
import { Icons } from "@/lib/icons";
import { brand } from "@/lib/brand";
import { useNavigate } from "@/lib/navigate";

const { Button, Input, Label, Select, Badge, Avatar, Stat, Empty } = UI;

const { Check, Bell, Home, Clock, Trash, AlertCircle, CheckCircle, MoreHorizontal } = Icons;

const RING = "rgba(28, 24, 18, 0.13) 0px 0px 0px 1px inset";
const ME = { username: "ingrid.saeter", display_name: "Ingrid Saeter" };
const COMMENT_MAX = 220;
const REASONS = [
  "Spam or scam",
  "Nudity or sexual content",
  "Harassment or bullying",
  "Violence or self-harm",
  "Something else",
];

const PAGE_ONE = [
  {
    id: "p_4821",
    username: "hana_okamoto",
    display_name: "Hana Okamoto",
    day: "Today",
    time: "09:12",
    tone: 0,
    caption:
      "Six rolls back from the lab and this is the only frame I'd print. Shimokitazawa, late light.",
    alt: "A narrow street in warm late sunlight with laundry hung over a balcony",
    likes: 148,
    liked: false,
    comment_count: 23,
    comments: [
      { id: "c_901", author: "tobias.ek", body: "The grain on this is lovely. Which film?" },
      { id: "c_902", author: "lucia.ferrero", body: "That balcony. Print it big." },
    ],
  },
  {
    id: "p_4818",
    username: "deniz.aydin",
    display_name: "Deniz Aydin",
    day: "Today",
    time: "08:40",
    tone: 1,
    caption:
      "Breakfast at the ferry terminal before the 7.05 to Kadikoy. Simit and two teas, 64 lira.",
    alt: "Two tulip glasses of tea and a sesame ring on a metal table beside the water",
    likes: 96,
    liked: true,
    comment_count: 7,
    comments: [
      {
        id: "c_903",
        author: ME.username,
        body: "I miss this crossing more than I expected to.",
        mine: true,
      },
    ],
  },
  {
    id: "p_4812",
    username: "rowan.pierce",
    display_name: "Rowan Pierce",
    day: "Today",
    time: "07:26",
    tone: 2,
    caption: "Fog has not lifted all week. Not complaining.",
    alt: "A wooden pier disappearing into thick grey fog",
    likes: 61,
    liked: false,
    comment_count: 0,
    comments: [],
  },
  {
    id: "p_4804",
    username: "marit.lindqvist",
    display_name: "Marit Lindqvist",
    day: "Wednesday 9 December",
    time: "21:58",
    tone: 1,
    caption:
      "Cabin stove finally drawing properly after I swept the flue. Two hours, one sooty jumper.",
    alt: "A cast iron stove glowing in a dark timber room",
    likes: 212,
    liked: false,
    comment_count: 12,
    comments: [
      { id: "c_904", author: "kwame.mensah", body: "Nothing beats that first proper draw." },
    ],
  },
];

const PAGE_TWO = [
  {
    id: "p_4799",
    username: "kwame.mensah",
    display_name: "Kwame Mensah",
    day: "Wednesday 9 December",
    time: "19:12",
    tone: 0,
    caption:
      "Mum's jollof in the pot she has had since 1994. No recipe, she measures with her hand.",
    alt: "A wide aluminium pot of rice on a gas ring, steam rising",
    likes: 304,
    liked: false,
    comment_count: 31,
    comments: [
      {
        id: "c_905",
        author: "hana_okamoto",
        body: "Ask her for the hand measurement, I'll take notes.",
      },
    ],
  },
  {
    id: "p_4790",
    username: "lucia.ferrero",
    display_name: "Lucia Ferrero",
    day: "Wednesday 9 December",
    time: "16:33",
    tone: 2,
    caption: "Studio floor after glazing day. The blue got absolutely everywhere.",
    alt: "A concrete studio floor spattered with cobalt glaze",
    likes: 58,
    liked: false,
    comment_count: 4,
    comments: [],
  },
  {
    id: "p_4777",
    username: "tobias.ek",
    display_name: "Tobias Ek",
    day: "Tuesday 8 December",
    time: "18:05",
    tone: 1,
    caption: "Night ride home along the canal. Thirty one minutes, one puncture.",
    alt: "Bicycle lights reflected in black canal water at night",
    likes: 73,
    liked: false,
    comment_count: 2,
    comments: [
      {
        id: "c_906",
        author: "deniz.aydin",
        body: "Puncture at minus four is a particular kind of joy.",
      },
    ],
  },
];

const NEW_POST = {
  id: "p_4830",
  username: "marit.lindqvist",
  display_name: "Marit Lindqvist",
  day: "Today",
  time: "09:56",
  tone: 2,
  caption: "First snow on the jetty. Ran out in socks for this one.",
  alt: "Fresh snow on weathered planks of a lake jetty",
  likes: 3,
  liked: false,
  comment_count: 0,
  comments: [],
  fresh: true,
};

const NOTIFS = [
  {
    id: "n_61",
    type: "like",
    actor: "hana_okamoto",
    text: "liked your photo, Kiosk at Gronland",
    time: "4 min ago",
    read: false,
    to: "photo-detail",
  },
  {
    id: "n_60",
    type: "comment",
    actor: "tobias.ek",
    text: "commented: Did you shoot this on the 35?",
    time: "18 min ago",
    read: false,
    to: "photo-detail",
  },
  {
    id: "n_59",
    type: "follow",
    actor: "deniz.aydin",
    text: "started following you",
    time: "1 hr ago",
    read: false,
    to: "profile",
  },
  {
    id: "n_58",
    type: "like",
    actor: "lucia.ferrero",
    text: "liked your photo, Workshop window",
    time: "3 hr ago",
    read: true,
    to: "photo-detail",
  },
  {
    id: "n_57",
    type: "comment",
    actor: "kwame.mensah",
    text: "commented: Saving this for the next trip.",
    time: "Yesterday 20:14",
    read: true,
    to: "photo-detail",
  },
  {
    id: "n_56",
    type: "follow",
    actor: "rowan.pierce",
    text: "started following you",
    time: "Yesterday 17:02",
    read: true,
    to: "profile",
  },
];

export default function Screen() {
  const navigate = useNavigate();
  const fg = brand.primaryColor;
  const muted = brand.neutralColor;
  const acc = brand.accentColor;
  const hair = acc + "3d";
  const surface = {
    backgroundColor: "rgba(255,255,255,0.55)",
    boxShadow: RING,
    borderRadius: "8px",
  };
  const tile = (t) =>
    [
      `linear-gradient(145deg, ${acc} 0%, ${muted} 62%, ${fg} 100%)`,
      `linear-gradient(200deg, ${brand.backgroundColor} 0%, ${acc} 70%, ${muted} 100%)`,
      `linear-gradient(115deg, ${muted} 0%, ${acc} 48%, ${brand.backgroundColor} 100%)`,
    ][t];

  const [posts, setPosts] = React.useState(PAGE_ONE);
  const [phase, setPhase] = React.useState("ready");
  const [tries, setTries] = React.useState(0);
  const [sync, setSync] = React.useState({ state: "idle", at: "09:41" });
  const [notifs, setNotifs] = React.useState(NOTIFS);
  const [panel, setPanel] = React.useState(false);
  const [drafts, setDrafts] = React.useState({});
  const [errs, setErrs] = React.useState({});
  const [menu, setMenu] = React.useState(null);
  const [report, setReport] = React.useState(null);
  const [reasons, setReasons] = React.useState({});
  const [reported, setReported] = React.useState({});
  const [confirmDel, setConfirmDel] = React.useState(null);
  const timers = React.useRef([]);
  React.useEffect(() => () => timers.current.forEach(clearTimeout), []);
  const later = (fn, ms) => timers.current.push(setTimeout(fn, ms));

  const unread = notifs.filter((n) => !n.read).length;
  const freshCount = posts.filter((p) => p.fresh).length;

  const loadOlder = () => {
    setPhase("loading");
    later(() => {
      if (tries === 0) {
        setTries(1);
        setPhase("error");
      } else {
        setPosts((p) => [...p, ...PAGE_TWO]);
        setPhase("end");
      }
    }, 700);
  };

  const refresh = () => {
    setSync({ state: "checking", at: sync.at });
    later(() => {
      if (freshCount === 0) {
        setPosts((p) => [NEW_POST, ...p]);
        setSync({ state: "new", at: "09:58" });
      } else setSync({ state: "none", at: "09:58" });
    }, 600);
  };

  const toggleLike = (id) =>
    setPosts((ps) =>
      ps.map((p) =>
        p.id === id ? { ...p, liked: !p.liked, likes: p.likes + (p.liked ? -1 : 1) } : p,
      ),
    );

  const submitComment = (e, p) => {
    e.preventDefault();
    const body = (drafts[p.id] || "").trim();
    if (!body) {
      setErrs({
        ...errs,
        [p.id]: "Write something first. Comments can be 1 to " + COMMENT_MAX + " characters.",
      });
      return;
    }
    if (body.length > COMMENT_MAX) {
      setErrs({
        ...errs,
        [p.id]: "That is " + body.length + " characters. The limit is " + COMMENT_MAX + ".",
      });
      return;
    }
    setErrs({ ...errs, [p.id]: null });
    setDrafts({ ...drafts, [p.id]: "" });
    setPosts((ps) =>
      ps.map((x) =>
        x.id === p.id
          ? {
              ...x,
              comment_count: x.comment_count + 1,
              comments: [
                ...x.comments,
                { id: "c_" + Date.now(), author: ME.username, body, mine: true, fresh: true },
              ],
            }
          : x,
      ),
    );
  };

  const deleteComment = (pid, cid) => {
    setConfirmDel(null);
    setPosts((ps) =>
      ps.map((x) =>
        x.id === pid
          ? {
              ...x,
              comment_count: Math.max(0, x.comment_count - 1),
              comments: x.comments.filter((c) => c.id !== cid),
            }
          : x,
      ),
    );
  };

  const sendReport = (pid) => {
    setReported({ ...reported, [pid]: reasons[pid] || REASONS[0] });
    setReport(null);
  };

  const days = [];
  posts.forEach((p) => {
    const last = days[days.length - 1];
    if (last && last.day === p.day) last.items.push(p);
    else days.push({ day: p.day, items: [p] });
  });

  const chip = (active) => ({
    minHeight: "44px",
    borderRadius: "50px",
    boxShadow: RING,
    backgroundColor: active ? fg : "transparent",
    color: active ? brand.backgroundColor : fg,
    transition:
      "background-color 200ms cubic-bezier(0.2,0.8,0.2,1), color 200ms cubic-bezier(0.2,0.8,0.2,1)",
  });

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
      <style>{`
        .sm343 :focus-visible{outline:2px solid var(--sm-accent);outline-offset:2px;border-radius:8px}
        .sm343-in{animation:sm343in 300ms cubic-bezier(0.2,0.8,0.2,1) both}
        @keyframes sm343in{from{opacity:0;transform:translateY(-6px)}to{opacity:1;transform:none}}
        @media (prefers-reduced-motion:reduce){.sm343-in{animation:none}.sm343 *{transition-duration:1ms!important}}
      `}</style>

      <div className="mx-auto grid w-full max-w-[1120px] gap-[22px] px-3 py-[22px] lg:grid-cols-[minmax(0,780px)_300px] lg:px-[22px]">
        <main className="min-w-0">
          <header className="mb-[22px] flex flex-wrap items-end justify-between gap-3">
            <div>
              <h1
                className="text-[20px] font-semibold tracking-tight"
                style={{ fontFamily: brand.fontHeading }}
              >
                Home feed
              </h1>
              <p className="mt-1.5 text-[13px]" style={{ color: muted }}>
                Newest first from the 34 people you follow, as {ME.username}.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <span
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-[11px]"
                style={{ ...surface, color: muted, fontVariantNumeric: "tabular-nums" }}
              >
                <Clock size={11} aria-hidden="true" />
                {sync.state === "checking" ? "Checking" : "Synced " + sync.at}
              </span>
              <button
                type="button"
                onClick={refresh}
                disabled={sync.state === "checking"}
                className="px-3 text-[12px] disabled:opacity-60"
                style={chip(false)}
              >
                {sync.state === "checking" ? "Looking for new photos" : "Check for new photos"}
              </button>
              <button
                type="button"
                onClick={() => {
                  setPanel(!panel);
                  if (!panel) setNotifs((n) => n.map((x) => ({ ...x, read: true })));
                }}
                aria-expanded={panel}
                aria-controls="activity-panel"
                className="px-3 text-[12px] lg:hidden"
                style={chip(false)}
              >
                <Bell size={13} aria-hidden="true" className="mr-1.5 inline" />
                Activity{unread ? " (" + unread + ")" : ""}
              </button>
            </div>
          </header>

          <div className="mb-[22px] grid grid-cols-3" style={surface}>
            <div className="p-3">
              <Stat label="New since 09:41" value={String(freshCount)} />
            </div>
            <div className="p-3" style={{ borderLeft: "1px solid " + hair }}>
              <Stat label="People you follow" value="34" />
            </div>
            <div className="p-3" style={{ borderLeft: "1px solid " + hair }}>
              <Stat label="Unread activity" value={String(unread)} />
            </div>
          </div>

          {sync.state === "none" && (
            <p className="mb-3 px-3 py-2.5 text-[12px]" style={{ ...surface, color: muted }}>
              No new photos since 09:41. The feed is up to date.
            </p>
          )}

          {posts.length === 0 ? (
            <Empty
              title="Your feed is quiet"
              description="You are not following anyone yet. Find people on Discover and their photos will land here, newest first."
              action={
                <Button
                  onClick={() => navigate("discover")}
                  style={{ backgroundColor: fg, color: brand.backgroundColor }}
                >
                  Find people to follow
                </Button>
              }
            />
          ) : (
            days.map((group) => (
              <section
                key={group.day}
                aria-labelledby={"day-" + group.day.replace(/\s/g, "")}
                className="mb-[22px]"
              >
                <h2
                  id={"day-" + group.day.replace(/\s/g, "")}
                  className="mb-2.5 pl-[52px] text-[11px] font-medium uppercase tracking-wide"
                  style={{ color: muted }}
                >
                  {group.day}
                </h2>
                <ol className="space-y-[22px]">
                  {group.items.map((p) => (
                    <li
                      key={p.id}
                      className={
                        "grid grid-cols-[44px_minmax(0,1fr)] gap-2" + (p.fresh ? " sm343-in" : "")
                      }
                    >
                      <div className="relative pr-2 pt-3 text-right">
                        <span
                          className="text-[11px]"
                          style={{ color: muted, fontVariantNumeric: "tabular-nums" }}
                        >
                          {p.time}
                        </span>
                        <span
                          aria-hidden="true"
                          className="absolute right-0 top-7 bottom-0 w-px"
                          style={{ backgroundColor: hair }}
                        />
                      </div>

                      <article
                        onKeyDown={(e) => {
                          if (e.key === "Escape") {
                            setMenu(null);
                            setReport(null);
                          }
                        }}
                        style={surface}
                        className="min-w-0 overflow-hidden"
                      >
                        <div className="relative flex items-center gap-2.5 p-3">
                          <Avatar name={p.display_name} className="h-9 w-9" />
                          <div className="min-w-0 flex-1">
                            <h3 className="text-[13px] font-semibold leading-tight">
                              <button
                                type="button"
                                onClick={() => navigate("profile")}
                                className="hover:underline"
                              >
                                {p.username}
                              </button>
                            </h3>
                            <p className="truncate text-[11px]" style={{ color: muted }}>
                              {p.display_name}
                            </p>
                          </div>
                          <button
                            type="button"
                            aria-label={"More actions for the photo by " + p.username}
                            aria-expanded={menu === p.id}
                            onClick={() => {
                              setMenu(menu === p.id ? null : p.id);
                              setReport(null);
                            }}
                            className="flex h-11 w-11 items-center justify-center rounded-[8px]"
                            style={{ color: muted }}
                          >
                            <MoreHorizontal size={16} aria-hidden="true" />
                          </button>
                          {menu === p.id && (
                            <div
                              role="menu"
                              className="sm343-in absolute right-3 top-[52px] z-10 w-60 p-1.5"
                              style={{
                                ...surface,
                                backgroundColor: "rgba(255,255,255,0.96)",
                                boxShadow: RING + ", 0 8px 22px rgba(28,24,18,0.18)",
                              }}
                            >
                              <button
                                role="menuitem"
                                type="button"
                                onClick={() => {
                                  setMenu(null);
                                  navigate("photo-detail");
                                }}
                                className="flex min-h-11 w-full items-center rounded-[8px] px-2.5 text-left text-[13px] hover:bg-black/5"
                              >
                                Open photo
                              </button>
                              {reported[p.id] ? (
                                <p className="px-2.5 py-2 text-[12px]" style={{ color: muted }}>
                                  You already reported this photo for {reported[p.id].toLowerCase()}
                                  . No need to report it again.
                                </p>
                              ) : (
                                <button
                                  role="menuitem"
                                  type="button"
                                  onClick={() => {
                                    setMenu(null);
                                    setReport(p.id);
                                  }}
                                  className="flex min-h-11 w-full items-center rounded-[8px] px-2.5 text-left text-[13px] hover:bg-black/5"
                                >
                                  Report photo
                                </button>
                              )}
                            </div>
                          )}
                        </div>

                        <button
                          type="button"
                          onClick={() => navigate("photo-detail")}
                          className="block w-full"
                          aria-label={"Open photo by " + p.username + ": " + p.alt}
                        >
                          <span
                            role="img"
                            aria-hidden="true"
                            className="block aspect-[4/3] w-full"
                            style={{ backgroundImage: tile(p.tone), boxShadow: RING }}
                          />
                        </button>

                        <div className="flex items-center gap-1.5 px-3 pt-2.5">
                          <button
                            type="button"
                            aria-pressed={p.liked}
                            onClick={() => toggleLike(p.id)}
                            className="inline-flex items-center gap-1.5 px-3 text-[12px]"
                            style={chip(p.liked)}
                          >
                            {p.liked ? <Check size={13} aria-hidden="true" /> : null}
                            <span>{p.liked ? "Liked" : "Like"}</span>
                            <span style={{ fontVariantNumeric: "tabular-nums" }}>{p.likes}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => navigate("photo-detail")}
                            className="inline-flex items-center px-3 text-[12px]"
                            style={chip(false)}
                          >
                            <span style={{ fontVariantNumeric: "tabular-nums" }}>
                              {p.comment_count}
                            </span>
                            <span className="ml-1.5">
                              {p.comment_count === 1 ? "comment" : "comments"}
                            </span>
                          </button>
                        </div>

                        <p className="px-3 pt-2.5 text-[13px] leading-[1.5]">
                          <span className="font-semibold">{p.username}</span> {p.caption}
                        </p>

                        {report === p.id && (
                          <div
                            className="sm343-in mx-3 mt-2.5 p-3"
                            style={{
                              borderRadius: "8px",
                              boxShadow: RING,
                              backgroundColor: "rgba(28,24,18,0.04)",
                            }}
                          >
                            <h4 className="text-[13px] font-semibold">Report this photo</h4>
                            <p className="mt-1 text-[12px]" style={{ color: muted }}>
                              Moderators read every report. The owner is not told who reported.
                            </p>
                            <Label htmlFor={"reason-" + p.id} className="mt-2.5 block text-[12px]">
                              Reason
                            </Label>
                            <Select
                              id={"reason-" + p.id}
                              value={reasons[p.id] || REASONS[0]}
                              onChange={(e) => setReasons({ ...reasons, [p.id]: e.target.value })}
                              className="mt-1.5 text-[13px]"
                            >
                              {REASONS.map((r) => (
                                <option key={r} value={r}>
                                  {r}
                                </option>
                              ))}
                            </Select>
                            <div className="mt-2.5 flex gap-2">
                              <Button
                                onClick={() => sendReport(p.id)}
                                className="text-[12px]"
                                style={{
                                  backgroundColor: fg,
                                  color: brand.backgroundColor,
                                  minHeight: "44px",
                                }}
                              >
                                Send report
                              </Button>
                              <Button
                                variant="ghost"
                                onClick={() => setReport(null)}
                                className="text-[12px]"
                                style={{ minHeight: "44px", color: fg }}
                              >
                                Cancel
                              </Button>
                            </div>
                          </div>
                        )}

                        {reported[p.id] && report !== p.id && (
                          <p
                            className="mx-3 mt-2.5 flex items-start gap-1.5 px-2.5 py-2 text-[12px]"
                            style={{ borderRadius: "8px", boxShadow: RING, color: muted }}
                          >
                            <CheckCircle size={13} aria-hidden="true" className="mt-0.5" />
                            Reported for {reported[p.id].toLowerCase()}. It is in the moderation
                            queue.
                          </p>
                        )}

                        <div className="mt-2.5 px-3">
                          <span
                            aria-hidden="true"
                            className="block h-px w-full"
                            style={{ backgroundColor: hair }}
                          />
                        </div>

                        {p.comments.length === 0 ? (
                          <p className="px-3 pt-2.5 text-[12px]" style={{ color: muted }}>
                            No comments yet. Be the first to say something.
                          </p>
                        ) : (
                          <ul className="px-3 pt-2.5">
                            {p.comments.map((c) => (
                              <li
                                key={c.id}
                                className={
                                  "flex items-start gap-2 py-1.5 text-[13px] leading-[1.5]" +
                                  (c.fresh ? " sm343-in" : "")
                                }
                              >
                                {confirmDel === c.id ? (
                                  <span className="flex flex-wrap items-center gap-2">
                                    <span className="text-[12px]" style={{ color: muted }}>
                                      Delete your comment? This cannot be undone.
                                    </span>
                                    <Button
                                      variant="destructive"
                                      onClick={() => deleteComment(p.id, c.id)}
                                      className="text-[12px]"
                                      style={{ minHeight: "44px" }}
                                    >
                                      Delete comment
                                    </Button>
                                    <Button
                                      variant="ghost"
                                      onClick={() => setConfirmDel(null)}
                                      className="text-[12px]"
                                      style={{ minHeight: "44px", color: fg }}
                                    >
                                      Keep it
                                    </Button>
                                  </span>
                                ) : (
                                  <>
                                    <span className="min-w-0 flex-1">
                                      <span className="font-semibold">{c.author}</span> {c.body}
                                    </span>
                                    {c.mine && (
                                      <button
                                        type="button"
                                        aria-label={"Delete your comment: " + c.body.slice(0, 40)}
                                        onClick={() => setConfirmDel(c.id)}
                                        className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[8px]"
                                        style={{ color: muted }}
                                      >
                                        <Trash size={14} aria-hidden="true" />
                                      </button>
                                    )}
                                  </>
                                )}
                              </li>
                            ))}
                          </ul>
                        )}

                        {p.comment_count > p.comments.length && (
                          <button
                            type="button"
                            onClick={() => navigate("photo-detail")}
                            className="px-3 pt-1.5 text-[12px] underline"
                            style={{ color: muted }}
                          >
                            Read all {p.comment_count} comments
                          </button>
                        )}

                        <form onSubmit={(e) => submitComment(e, p)} className="p-3">
                          <Label
                            htmlFor={"cmt-" + p.id}
                            className="block text-[11px]"
                            style={{ color: muted }}
                          >
                            Comment as {ME.username}
                          </Label>
                          <div className="mt-1.5 flex gap-2">
                            <Input
                              id={"cmt-" + p.id}
                              value={drafts[p.id] || ""}
                              maxLength={400}
                              onChange={(e) => setDrafts({ ...drafts, [p.id]: e.target.value })}
                              placeholder="Plain text, up to 220 characters"
                              className="text-[13px]"
                              aria-describedby={errs[p.id] ? "cmt-err-" + p.id : "cmt-help-" + p.id}
                            />
                            <Button
                              type="submit"
                              className="shrink-0 text-[12px]"
                              style={{
                                backgroundColor: fg,
                                color: brand.backgroundColor,
                                minHeight: "44px",
                              }}
                            >
                              Post
                            </Button>
                          </div>
                          {errs[p.id] ? (
                            <p
                              id={"cmt-err-" + p.id}
                              role="alert"
                              className="mt-1.5 flex items-center gap-1.5 text-[12px]"
                              style={{ color: fg }}
                            >
                              <AlertCircle size={13} aria-hidden="true" />
                              {errs[p.id]}
                            </p>
                          ) : (
                            <p
                              id={"cmt-help-" + p.id}
                              className="mt-1.5 text-[11px]"
                              style={{ color: muted, fontVariantNumeric: "tabular-nums" }}
                            >
                              {(drafts[p.id] || "").length} of {COMMENT_MAX} characters
                            </p>
                          )}
                        </form>
                      </article>
                    </li>
                  ))}
                </ol>
              </section>
            ))
          )}

          <div className="pl-[52px]">
            {phase === "loading" && (
              <div aria-live="polite" className="p-3" style={surface}>
                <p className="text-[12px]" style={{ color: muted }}>
                  Loading older photos
                </p>
                <div
                  className="mt-2.5 aspect-[4/3] w-full animate-pulse"
                  style={{ backgroundColor: "rgba(28,24,18,0.07)", borderRadius: "8px" }}
                />
                <div
                  className="mt-2.5 h-3 w-2/3 animate-pulse"
                  style={{ backgroundColor: "rgba(28,24,18,0.07)", borderRadius: "8px" }}
                />
              </div>
            )}
            {phase === "error" && (
              <div role="alert" className="p-3" style={surface}>
                <p className="flex items-center gap-1.5 text-[13px] font-semibold">
                  <AlertCircle size={14} aria-hidden="true" />
                  The feed stopped loading
                </p>
                <p className="mt-1.5 text-[12px]" style={{ color: muted }}>
                  We could not reach the photo service for the older posts. Everything already
                  loaded is still here, and your draft comments are kept.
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
            {phase === "ready" && posts.length > 0 && (
              <button
                type="button"
                onClick={loadOlder}
                className="w-full px-3 text-[13px]"
                style={chip(false)}
              >
                Load older photos
              </button>
            )}
            {phase === "end" && (
              <p
                className="px-3 py-2.5 text-center text-[12px]"
                style={{ ...surface, color: muted }}
              >
                That is the oldest photo from the people you follow. New ones arrive at the top.
              </p>
            )}
          </div>
        </main>

        <aside
          id="activity-panel"
          aria-labelledby="activity-h"
          className={(panel ? "block " : "hidden ") + "lg:block"}
        >
          <div className="lg:sticky lg:top-[22px]" style={surface}>
            <div className="flex items-center justify-between gap-2 p-3">
              <h2 id="activity-h" className="flex items-center gap-1.5 text-[13px] font-semibold">
                <Bell size={14} aria-hidden="true" />
                Activity
              </h2>
              {unread > 0 ? (
                <Badge
                  style={{ backgroundColor: fg, color: brand.backgroundColor }}
                  className="text-[10px]"
                >
                  {unread} new
                </Badge>
              ) : null}
            </div>
            <div className="px-3">
              <span
                aria-hidden="true"
                className="block h-px w-full"
                style={{ backgroundColor: hair }}
              />
            </div>
            <ul>
              {notifs.map((n) => (
                <li key={n.id} style={{ borderBottom: "1px solid " + hair }}>
                  <button
                    type="button"
                    onClick={() => {
                      setNotifs((xs) => xs.map((x) => (x.id === n.id ? { ...x, read: true } : x)));
                      navigate(n.to);
                    }}
                    className="flex w-full items-start gap-2 p-3 text-left transition-colors hover:bg-black/5"
                  >
                    <Avatar name={n.actor} className="h-7 w-7 shrink-0" />
                    <span className="min-w-0 flex-1">
                      <span className="block text-[12px] leading-[1.5]">
                        <span className="font-semibold">{n.actor}</span> {n.text}
                      </span>
                      <span
                        className="mt-1 flex items-center gap-1.5 text-[11px]"
                        style={{ color: muted, fontVariantNumeric: "tabular-nums" }}
                      >
                        {n.time}
                        {!n.read && (
                          <span className="inline-flex items-center gap-1" style={{ color: fg }}>
                            <span
                              aria-hidden="true"
                              className="h-1.5 w-1.5 rounded-full"
                              style={{ backgroundColor: acc }}
                            />
                            Unread
                          </span>
                        )}
                      </span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
            <div className="p-3">
              {unread > 0 ? (
                <Button
                  variant="ghost"
                  onClick={() => setNotifs((n) => n.map((x) => ({ ...x, read: true })))}
                  className="w-full text-[12px]"
                  style={{ minHeight: "44px", color: fg, boxShadow: RING }}
                >
                  Mark all as read
                </Button>
              ) : (
                <p className="text-[12px]" style={{ color: muted }}>
                  All read. Follows, likes and comments on your photos show up here.
                </p>
              )}
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}

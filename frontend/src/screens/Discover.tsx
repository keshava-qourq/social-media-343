// @ts-nocheck -- generated from the approved design under its JS runtime contract; not hand-written TypeScript.
/* eslint-disable @typescript-eslint/no-unused-vars */
import React from "react";
import { useNavigate as useRouterNavigate } from "react-router-dom";

import * as UI from "@/lib/ui";
import { Icons } from "@/lib/icons";
import { brand } from "@/lib/brand";
import { useNavigate } from "@/lib/navigate";
import { DataList } from "@/blocks";
import { api } from "@/api/client";

const { Button, Input, Label, Separator, Empty } = UI;

const { Search, Check, X, Users, Home, Clock, AlertCircle } = Icons;

const PRODUCT = "social-media-343";

const PHOTOS = [
  {
    id: "p_8412",
    user: "mira.kovac",
    caption: "Last light on Ilica, 1/60 at f2.",
    likes: 142,
    comments: 18,
    when: "2 hours ago",
    angle: 145,
  },
  {
    id: "p_8409",
    user: "ama.boateng",
    caption: "Fabric stalls at Makola. Everything is loud and I love it.",
    likes: 387,
    comments: 41,
    when: "4 hours ago",
    angle: 200,
  },
  {
    id: "p_8402",
    user: "yuki.mori",
    caption: "Fog sitting on the Daisetsuzan ridge at 5:40.",
    likes: 96,
    comments: 7,
    when: "6 hours ago",
    angle: 110,
  },
  {
    id: "p_8398",
    user: "daniel.ocampo",
    caption: "First roll back from the lab. Two frames survived.",
    likes: 23,
    comments: 4,
    when: "9 hours ago",
    angle: 255,
  },
  {
    id: "p_8391",
    user: "hanna.lindqvist",
    caption: "Rye starter finally behaving after four days.",
    likes: 61,
    comments: 12,
    when: "Yesterday",
    angle: 170,
  },
  {
    id: "p_8386",
    user: "lukas.brenner",
    caption: "Gravel switchbacks above Chur, just before the rain.",
    likes: 210,
    comments: 26,
    when: "Yesterday",
    angle: 320,
  },
];

const toRgba = (hex, a) => {
  const h = String(hex).replace("#", "");
  const n = parseInt(
    h.length === 3
      ? h
          .split("")
          .map((c) => c + c)
          .join("")
      : h,
    16,
  );
  return "rgba(" + ((n >> 16) & 255) + ", " + ((n >> 8) & 255) + ", " + (n & 255) + ", " + a + ")";
};

export default function Screen() {
  const navigate = useNavigate();
  // AC-040's "a list of matching public profiles I can open": a result's username goes
  // straight into the route, never through the slug-sanitising `navigate()` above (it
  // lower-cases and collapses "." and "_", which real usernames contain), so the result
  // opens the same username the search matched.
  const routerNavigate = useRouterNavigate();
  const fg = brand.primaryColor;
  const muted = brand.neutralColor;
  const accent = brand.accentColor;
  const bg = brand.backgroundColor;
  const hair = "inset 0 0 0 1px " + toRgba(fg, 0.13);
  const ease = "cubic-bezier(0.2, 0.8, 0.2, 1)";

  const tones = [
    [accent, fg],
    [muted, accent],
    [fg, muted],
    [accent, muted],
    [muted, fg],
    [fg, accent],
  ];

  const [query, setQuery] = React.useState("");
  const [submitted, setSubmitted] = React.useState(null);
  // idle | loading | ready | error
  const [searchState, setSearchState] = React.useState("idle");
  const [results, setResults] = React.useState([]);
  const [emptyMessage, setEmptyMessage] = React.useState("");
  const [fieldError, setFieldError] = React.useState("");
  const [sheetState, setSheetState] = React.useState("ready");
  const [loadedWhen, setLoadedWhen] = React.useState("4 minutes ago");
  const timers = React.useRef([]);

  React.useEffect(() => () => timers.current.forEach(clearTimeout), []);

  // AC-040 / AC-041: matching public profiles, or the no-results empty-state, always come
  // from GET /search/users, never from a mock.
  const runSearch = async (event) => {
    event.preventDefault();
    const q = query.trim().replace(/^@/, "");
    if (q.length < 2) {
      setFieldError("Type at least 2 characters, like a name or a username.");
      return;
    }
    setFieldError("");
    setSubmitted(q);
    setSearchState("loading");
    try {
      const { data, response } = await api.GET("/search/users", { params: { query: { q } } });
      if (response.status === 200 && data) {
        setResults(data.profiles ?? []);
        setEmptyMessage(
          data.emptyStateMessage ||
            "No public profile on " +
              PRODUCT +
              " matches “" +
              q +
              "”. Check the spelling, or search part of a name.",
        );
        setSearchState("ready");
      } else {
        setSearchState("error");
      }
    } catch {
      setSearchState("error");
    }
  };

  const clearSearch = () => {
    setQuery("");
    setSubmitted(null);
    setSearchState("idle");
    setResults([]);
    setEmptyMessage("");
    setFieldError("");
  };

  const refreshSheet = () => {
    setSheetState("loading");
    timers.current.push(
      setTimeout(() => {
        setSheetState("ready");
        setLoadedWhen("just now");
      }, 520),
    );
  };

  const items = results.map((p) => ({
    id: p.username,
    title: "@" + p.username,
    subtitle: p.bio || "No bio yet.",
    meta: p.followerCount.toLocaleString("en-GB") + " followers",
  }));

  const listState =
    searchState === "loading"
      ? "loading"
      : searchState === "error"
        ? "error"
        : items.length
          ? "ready"
          : "empty";

  return (
    <div className="w-full" style={{ backgroundColor: bg, color: fg, fontFamily: brand.fontBody }}>
      <style>{`
        .ds-f:focus-visible { outline: 2px solid ${fg}; outline-offset: 2px; border-radius: 8px; }
        @keyframes ds-rise { from { opacity: 0; transform: translateY(6px); } to { opacity: 1; transform: none; } }
        @keyframes ds-breathe { 0%, 100% { opacity: .45; } 50% { opacity: .8; } }
        .ds-rise { animation: ds-rise 250ms ${ease} both; }
        .ds-skel { animation: ds-breathe 1200ms ${ease} infinite; }
        .ds-tile { transition: transform 200ms ${ease}; }
        .ds-tile:hover .ds-plate { transform: translateY(-2px); }
        .ds-plate { transition: transform 200ms ${ease}; }
        @media (prefers-reduced-motion: reduce) {
          .ds-rise, .ds-skel { animation: none; }
          .ds-plate, .ds-tile { transition: none; }
          .ds-tile:hover .ds-plate { transform: none; }
        }
      `}</style>

      <div className="mx-auto w-full max-w-[780px] p-[22px]">
        <header className="flex flex-wrap items-end justify-between gap-[12px]">
          <div>
            <h1
              className="font-semibold tracking-tight"
              style={{ fontSize: "20px", fontFamily: brand.fontHeading, color: fg }}
            >
              Discover
            </h1>
            <p className="mt-[6px] max-w-[52ch]" style={{ fontSize: "13px", color: muted }}>
              Find people by name or username, and look through what the {PRODUCT} community posted
              in the last day.
            </p>
          </div>
          <Button
            variant="ghost"
            className="ds-f min-h-[44px]"
            style={{ fontSize: "12px", color: muted, boxShadow: hair, borderRadius: "8px" }}
            onClick={() => navigate("feed")}
          >
            <Home size={14} aria-hidden="true" />
            Home feed
          </Button>
        </header>

        <div
          className="mt-[14px] flex flex-wrap items-center gap-[10px] rounded-[8px] px-[12px] py-[10px]"
          style={{ backgroundColor: toRgba(accent, 0.16), boxShadow: hair }}
        >
          <Users size={14} aria-hidden="true" style={{ color: muted }} />
          <p className="flex-1" style={{ fontSize: "12px", color: fg }}>
            You are browsing as a visitor. Discover is public. Sign in to follow the people you find
            here.
          </p>
          <Button
            variant="outline"
            className="ds-f min-h-[44px]"
            style={{ fontSize: "12px", borderRadius: "8px", boxShadow: hair, color: fg }}
            onClick={() => navigate("auth")}
          >
            Sign in
          </Button>
        </div>

        <section className="mt-[22px]" aria-labelledby="find-people">
          <h2 id="find-people" className="font-semibold" style={{ fontSize: "14px", color: fg }}>
            Find people
          </h2>

          <form
            onSubmit={runSearch}
            noValidate
            className="mt-[10px] rounded-[8px] p-[14px]"
            style={{ backgroundColor: toRgba(fg, 0.04), boxShadow: hair }}
          >
            <Label htmlFor="people-q" style={{ fontSize: "12px", color: fg }}>
              Name or username
            </Label>
            <p className="mt-[6px]" style={{ fontSize: "11px", color: muted }}>
              We match public profiles only. Two characters is enough to start.
            </p>
            <div className="mt-[8px] flex flex-wrap items-start gap-[8px]">
              <div className="min-w-[200px] flex-1">
                <Input
                  id="people-q"
                  name="q"
                  type="search"
                  value={query}
                  autoComplete="off"
                  onChange={(e) => {
                    setQuery(e.target.value);
                    if (fieldError) setFieldError("");
                  }}
                  placeholder="mira.kovac"
                  aria-invalid={fieldError ? "true" : undefined}
                  aria-describedby={fieldError ? "people-q-error" : undefined}
                  className="ds-f w-full min-h-[44px]"
                  style={{
                    fontSize: "13px",
                    borderRadius: "8px",
                    backgroundColor: bg,
                    color: fg,
                    boxShadow: hair,
                    border: "none",
                  }}
                />
              </div>
              <Button
                type="submit"
                className="ds-f min-h-[44px]"
                style={{
                  fontSize: "13px",
                  borderRadius: "8px",
                  backgroundColor: fg,
                  color: bg,
                  transition: "opacity 200ms " + ease,
                }}
              >
                <Search size={14} aria-hidden="true" />
                Search people
              </Button>
              {submitted ? (
                <Button
                  type="button"
                  variant="ghost"
                  className="ds-f min-h-[44px]"
                  style={{ fontSize: "12px", color: muted, borderRadius: "8px" }}
                  onClick={clearSearch}
                >
                  <X size={14} aria-hidden="true" />
                  Clear
                </Button>
              ) : null}
            </div>
            {fieldError ? (
              <p
                id="people-q-error"
                className="ds-rise mt-[8px] flex items-center gap-[6px]"
                style={{ fontSize: "12px", color: fg }}
              >
                <AlertCircle size={14} aria-hidden="true" style={{ color: accent }} />
                {fieldError}
              </p>
            ) : null}
          </form>

          <div aria-live="polite" className="mt-[12px]">
            {submitted === null ? (
              <p style={{ fontSize: "12px", color: muted }}>
                Not sure who to look for? Try Hanna, or the username yuki.mori.
              </p>
            ) : (
              <div className="ds-rise">
                <p className="mb-[8px]" style={{ fontSize: "12px", color: muted }}>
                  {searchState === "loading"
                    ? "Searching profiles for “" + submitted + "”"
                    : searchState === "error"
                      ? "We could not search right now."
                      : items.length +
                        (items.length === 1 ? " profile matches “" : " profiles match “") +
                        submitted +
                        "”"}
                </p>
                <DataList
                  items={items}
                  layout="rows"
                  state={listState}
                  emptyText={emptyMessage}
                  onItemClick={(item) => routerNavigate(`/profile/${item.id}`)}
                />
                {listState === "empty" ? (
                  <p className="mt-[8px]" style={{ fontSize: "12px", color: muted }}>
                    Check the spelling, or search part of a name.
                  </p>
                ) : null}
              </div>
            )}
          </div>
        </section>

        <div className="my-[22px]" style={{ color: toRgba(fg, 0.13) }}>
          <Separator />
        </div>

        <section aria-labelledby="contact-sheet">
          <div className="flex flex-wrap items-end justify-between gap-[10px]">
            <div>
              <h2
                id="contact-sheet"
                className="font-semibold"
                style={{ fontSize: "14px", color: fg }}
              >
                Contact sheet
              </h2>
              <p className="mt-[6px]" style={{ fontSize: "12px", color: muted }}>
                Recent public photos, newest first. Open a frame to see it full size.
              </p>
            </div>
            <div className="flex items-center gap-[10px]">
              <span style={{ fontSize: "11px", color: muted, fontVariantNumeric: "tabular-nums" }}>
                {sheetState === "loading" ? "Loading frames" : "Loaded " + loadedWhen}
              </span>
              <Button
                variant="outline"
                className="ds-f min-h-[44px]"
                disabled={sheetState === "loading"}
                style={{
                  fontSize: "12px",
                  borderRadius: "8px",
                  boxShadow: hair,
                  color: fg,
                  opacity: sheetState === "loading" ? 0.5 : 1,
                }}
                onClick={refreshSheet}
              >
                <Clock size={14} aria-hidden="true" />
                {sheetState === "loading" ? "Refreshing" : "Refresh"}
              </Button>
            </div>
          </div>

          {sheetState === "loading" ? (
            <ul className="mt-[12px] grid grid-cols-2 gap-[12px] md:grid-cols-3">
              {PHOTOS.map((p) => (
                <li key={p.id}>
                  <div
                    className="ds-skel aspect-square w-full rounded-[8px]"
                    style={{ backgroundColor: toRgba(fg, 0.1), boxShadow: hair }}
                  />
                  <div
                    className="ds-skel mt-[8px] h-[10px] w-full rounded-[50px]"
                    style={{ backgroundColor: toRgba(fg, 0.1) }}
                  />
                  <div
                    className="ds-skel mt-[6px] h-[10px] w-1/2 rounded-[50px]"
                    style={{ backgroundColor: toRgba(fg, 0.1) }}
                  />
                </li>
              ))}
            </ul>
          ) : PHOTOS.length === 0 ? (
            <div className="mt-[12px]">
              <Empty
                title="No public photos yet"
                description={
                  "Nobody on " +
                  PRODUCT +
                  " has posted a public photo today. Search for a person above, or check back after the weekend."
                }
              />
            </div>
          ) : (
            <ul className="mt-[12px] grid grid-cols-2 gap-[12px] md:grid-cols-3">
              {PHOTOS.map((p, i) => (
                <li key={p.id} className="ds-rise" style={{ animationDelay: i * 40 + "ms" }}>
                  <button
                    type="button"
                    onClick={() => navigate("photo-detail")}
                    className="ds-f ds-tile block w-full text-left"
                    aria-label={"Open photo by @" + p.user + ": " + p.caption}
                  >
                    <span
                      className="ds-plate relative block aspect-square w-full overflow-hidden rounded-[8px]"
                      style={{
                        backgroundImage:
                          "linear-gradient(" +
                          p.angle +
                          "deg, " +
                          tones[i % tones.length][0] +
                          ", " +
                          tones[i % tones.length][1] +
                          ")",
                        boxShadow: hair,
                      }}
                    >
                      <span
                        className="absolute bottom-[8px] left-[8px] rounded-[50px] px-[10px] py-[6px]"
                        style={{
                          fontSize: "10px",
                          backgroundColor: toRgba(fg, 0.74),
                          color: bg,
                        }}
                      >
                        @{p.user}
                      </span>
                    </span>
                    <span
                      className="mt-[8px] block line-clamp-2"
                      style={{ fontSize: "13px", color: fg }}
                    >
                      {p.caption}
                    </span>
                    <span
                      className="mt-[6px] flex flex-wrap items-center gap-[10px]"
                      style={{ fontSize: "11px", color: muted, fontVariantNumeric: "tabular-nums" }}
                    >
                      <span>{p.likes} likes</span>
                      <span>{p.comments} comments</span>
                      <span>{p.when}</span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}

          <p className="mt-[14px]" style={{ fontSize: "11px", color: muted }}>
            That is every public photo from the past 24 hours. Photos removed by their owner or by
            moderation, and accounts that are banned, never appear on this sheet.
          </p>
        </section>
      </div>
    </div>
  );
}

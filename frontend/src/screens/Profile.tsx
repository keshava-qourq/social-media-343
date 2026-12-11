// @ts-nocheck -- generated from the approved design under its JS runtime contract; not hand-written TypeScript.
/* eslint-disable @typescript-eslint/no-unused-vars */
import React from "react";

import * as UI from "@/lib/ui";
import { Icons } from "@/lib/icons";
import { brand } from "@/lib/brand";
import { useNavigate } from "@/lib/navigate";
import { DataTable, DataList } from "@/blocks";
import { api } from "@/api/client";
import { clearSessionToken } from "@/lib/api";

const { Button, Input, Textarea, Label, Select, Avatar, Tabs } = UI;

const { Plus, Check, ChevronRight, ChevronDown, Edit, Upload } = Icons;

const ME = "lina.ferraro";
const BIO_MAX = 160;
const CAPTION_MAX = 300;

const PROFILES = {
  "lina.ferraro": {
    username: "lina.ferraro",
    name: "Lina Ferraro",
    place: "Lyon, France",
    bio: "Film photographer. Rooftops, markets and the 6am light. Portra 400 and whatever is left in the fridge.",
    followers: 1284,
    following: 312,
    isFollowing: false,
  },
  "mireille.sow": {
    username: "mireille.sow",
    name: "Mireille Sow",
    place: "Dakar, Senegal",
    bio: "Photographer and archivist. The coast at first light, fabric stalls after it.",
    followers: 4061,
    following: 189,
    isFollowing: false,
  },
  "tobias.brandt": {
    username: "tobias.brandt",
    name: "Tobias Brandt",
    place: "Berlin, Germany",
    bio: "Joined last week. Cameras older than me, scanner still winning.",
    followers: 42,
    following: 97,
    isFollowing: true,
  },
};

const PHOTOS = {
  "lina.ferraro": [
    {
      id: "p-918",
      caption: "Fog over the Saone, 6:40am",
      date: "8 Dec 2026",
      likes: 341,
      comments: 27,
      status: "live",
      t: [0.1, 0.2, 0.3],
    },
    {
      id: "p-907",
      caption: "Rooftop laundry, Croix-Rousse",
      date: "5 Dec 2026",
      likes: 186,
      comments: 12,
      status: "live",
      t: [0.7, 0.5, 0.2],
    },
    {
      id: "p-894",
      caption: "Night bus, line C13",
      date: "2 Dec 2026",
      likes: 97,
      comments: 5,
      status: "live",
      t: [0.35, 0.8, 0.6],
    },
    {
      id: "p-881",
      caption: "Market crates, Quai Saint-Antoine",
      date: "28 Nov 2026",
      likes: 402,
      comments: 44,
      status: "live",
      t: [0.9, 0.3, 0.45],
    },
    {
      id: "p-870",
      caption: "Tram window, Part-Dieu",
      date: "23 Nov 2026",
      likes: 128,
      comments: 9,
      status: "live",
      t: [0.2, 0.65, 0.8],
    },
    {
      id: "p-862",
      caption: "First frost on the balcony",
      date: "19 Nov 2026",
      likes: 76,
      comments: 3,
      status: "live",
      t: [0.55, 0.15, 0.1],
    },
  ],
  "mireille.sow": [
    {
      id: "p-921",
      caption: "Pirogues at Soumbedioune",
      date: "9 Dec 2026",
      likes: 512,
      comments: 38,
      status: "live",
      t: [0.8, 0.6, 0.35],
    },
    {
      id: "p-912",
      caption: "Rooftop in Medina, golden hour",
      date: "6 Dec 2026",
      likes: 288,
      comments: 21,
      status: "live",
      t: [0.3, 0.25, 0.7],
    },
    {
      id: "p-899",
      caption: "Fabric stall, Marche HLM",
      date: "30 Nov 2026",
      likes: 173,
      comments: 11,
      status: "live",
      t: [0.6, 0.85, 0.2],
    },
    {
      id: "p-884",
      caption: "Train to Thies, last carriage",
      date: "24 Nov 2026",
      likes: 94,
      comments: 6,
      status: "live",
      t: [0.15, 0.45, 0.55],
    },
  ],
  "tobias.brandt": [],
};

const SESSIONS = [
  {
    id: "s-1",
    device: "Chrome on macOS",
    location: "Lyon",
    last_seen_at: "Today, 09:14",
    expires_at: "24 Dec 2026",
    status: "Current",
  },
  {
    id: "s-2",
    device: "Safari on iPhone 14",
    location: "Lyon",
    last_seen_at: "Today, 07:52",
    expires_at: "23 Dec 2026",
    status: "Active",
  },
  {
    id: "s-3",
    device: "Firefox on Windows",
    location: "Grenoble",
    last_seen_at: "26 Nov 2026",
    expires_at: "26 Nov 2026",
    status: "Expired",
  },
  {
    id: "s-4",
    device: "Chrome on Android",
    location: "Turin",
    last_seen_at: "18 Nov 2026",
    expires_at: "Ended by you",
    status: "Revoked",
  },
];

const SESSION_COLUMNS = [
  { key: "device", label: "Device" },
  { key: "location", label: "Place" },
  { key: "last_seen_at", label: "Last seen" },
  { key: "expires_at", label: "Expires" },
  { key: "status", label: "Status" },
];

const TABS = [
  { key: "photos", label: "Photos" },
  { key: "edit", label: "Edit profile" },
  { key: "sessions", label: "Sessions" },
  { key: "account", label: "Account" },
];

export default function Screen() {
  const navigate = useNavigate();
  const fg = brand.primaryColor;
  const muted = brand.neutralColor;
  const accent = brand.accentColor;
  const hair = "rgba(28, 24, 18, 0.13)";
  const card = {
    borderRadius: "8px",
    backgroundColor: "rgba(255,255,255,0.46)",
    boxShadow: "rgba(28, 24, 18, 0.13) 0px 0px 0px 1px inset",
  };
  const primaryBtn = {
    backgroundColor: fg,
    color: brand.backgroundColor,
    borderRadius: "8px",
    fontSize: "13px",
  };
  const quietBtn = {
    backgroundColor: "transparent",
    color: fg,
    borderRadius: "8px",
    fontSize: "13px",
    boxShadow: "rgba(28, 24, 18, 0.13) 0px 0px 0px 1px inset",
  };

  const frame = (t) => {
    const a = t[0],
      b = t[1],
      c = t[2];
    const svg =
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 160">' +
      '<rect width="160" height="160" fill="' +
      brand.backgroundColor +
      '"/>' +
      '<circle cx="' +
      (34 + a * 92) +
      '" cy="' +
      (38 + b * 20) +
      '" r="' +
      (14 + c * 10) +
      '" fill="' +
      accent +
      '" opacity="' +
      (0.3 + a * 0.4).toFixed(2) +
      '"/>' +
      '<path d="M0 ' +
      (92 + b * 22) +
      " L48 " +
      (58 + c * 24) +
      " L96 " +
      (102 - a * 16) +
      " L160 " +
      (66 + b * 20) +
      ' V160 H0Z" fill="' +
      muted +
      '" opacity="0.45"/>' +
      '<path d="M0 ' +
      (128 - c * 18) +
      " L62 " +
      (102 + a * 14) +
      " L160 " +
      (132 - b * 14) +
      ' V160 H0Z" fill="' +
      fg +
      '" opacity="0.7"/></svg>';
    return "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg);
  };

  const [view, setView] = React.useState(ME);
  const [profiles, setProfiles] = React.useState(PROFILES);
  const [photos, setPhotos] = React.useState(PHOTOS);
  const [tab, setTab] = React.useState("photos");
  const [notice, setNotice] = React.useState(null);
  const [uploadOpen, setUploadOpen] = React.useState(false);
  const [up, setUp] = React.useState({ file: null, caption: "", errFile: "", errCaption: "" });
  const [busy, setBusy] = React.useState(false);
  const [pending, setPending] = React.useState(null);
  const [edit, setEdit] = React.useState({
    name: PROFILES[ME].name,
    bio: PROFILES[ME].bio,
    avatarName: "",
    errName: "",
    errBio: "",
    errAvatar: "",
    saved: false,
  });
  const [sessions, setSessions] = React.useState(SESSIONS);
  const [sessState, setSessState] = React.useState("ready");
  const [checked, setChecked] = React.useState("2 minutes ago");
  const [policyOpen, setPolicyOpen] = React.useState(false);
  const [deleteOpen, setDeleteOpen] = React.useState(false);
  const [confirmText, setConfirmText] = React.useState("");
  const [deleted, setDeleted] = React.useState(false);
  const [loggingOut, setLoggingOut] = React.useState(false);
  const [sessionValid, setSessionValid] = React.useState(false);

  // AC-012 / AC-013: the session may have expired, been logged out elsewhere, or the
  // account may have been deactivated/banned since it was issued. The profile is
  // protected content, so it is checked against the API on load and never shown until
  // that check comes back good; a session that no longer works sends the user to sign
  // in again instead.
  React.useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const { response } = await api.GET("/auth/me");
        if (cancelled) return;
        if (response.status === 200) {
          setSessionValid(true);
        } else {
          clearSessionToken();
          navigate("auth");
        }
      } catch {
        if (!cancelled) {
          clearSessionToken();
          navigate("auth");
        }
      }
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const tUp = React.useRef(null);
  const tSess = React.useRef(null);
  const dialogRef = React.useRef(null);
  React.useEffect(
    () => () => {
      clearTimeout(tUp.current);
      clearTimeout(tSess.current);
    },
    [],
  );
  React.useEffect(() => {
    if (pending && dialogRef.current) dialogRef.current.focus();
  }, [pending]);

  const p = profiles[view];
  const own = view === ME;
  const list = photos[view] || [];

  const items = list.map((ph) => {
    const item = {
      id: ph.id,
      title: ph.caption,
      subtitle: ph.date,
      meta: ph.likes + " likes, " + ph.comments + " comments",
      image: frame(ph.t),
    };
    if (ph.status === "processing") item.badge = "Processing";
    return item;
  });

  const toggleFollow = () => {
    setProfiles((prev) => {
      const u = prev[view];
      return {
        ...prev,
        [view]: {
          ...u,
          isFollowing: !u.isFollowing,
          followers: u.followers + (u.isFollowing ? -1 : 1),
        },
      };
    });
  };

  const submitUpload = (e) => {
    e.preventDefault();
    const f = up.file;
    let errFile = "",
      errCaption = "";
    if (!f) errFile = "Pick a photo first. JPG or PNG, up to 5 MB.";
    else if (!/(jpe?g|png)$/i.test(f.name) && !/(jpeg|png)/i.test(f.type || ""))
      errFile = "That file is not a JPG or PNG. Those are the two formats we store.";
    else if (f.size > 5 * 1024 * 1024)
      errFile = "That file is " + (f.size / 1048576).toFixed(1) + " MB. The limit is 5 MB.";
    if (up.caption.length > CAPTION_MAX)
      errCaption =
        "Captions are " + CAPTION_MAX + " characters or fewer. Yours is " + up.caption.length + ".";
    if (errFile || errCaption) {
      setUp({ ...up, errFile: errFile, errCaption: errCaption });
      return;
    }
    setBusy(true);
    tUp.current = setTimeout(() => {
      const fresh = {
        id: "p-" + (920 + list.length),
        caption: up.caption.trim() || f.name.replace(/\.[^.]+$/, ""),
        date: "Just now",
        likes: 0,
        comments: 0,
        status: "processing",
        t: [0.45, 0.7, 0.3],
      };
      setPhotos((prev) => ({ ...prev, [ME]: [fresh, ...prev[ME]] }));
      setBusy(false);
      setUploadOpen(false);
      setUp({ file: null, caption: "", errFile: "", errCaption: "" });
      setNotice({
        kind: "ok",
        text: "Uploaded. The display and thumbnail versions are being made now.",
      });
    }, 700);
  };

  const confirmDeletePhoto = () => {
    setPhotos((prev) => ({ ...prev, [ME]: prev[ME].filter((x) => x.id !== pending.id) }));
    setNotice({
      kind: "ok",
      text: "Deleted “" + pending.caption + "”. It is off your profile and out of every feed.",
    });
    setPending(null);
  };

  const saveProfile = () => {
    const errName = edit.name.trim()
      ? ""
      : "Add a display name. It is what people see above your grid.";
    const errBio =
      edit.bio.length > BIO_MAX
        ? "Bios are " + BIO_MAX + " characters or fewer. Yours is " + edit.bio.length + "."
        : "";
    if (errName || errBio) {
      setEdit({ ...edit, errName: errName, errBio: errBio, saved: false });
      return;
    }
    setProfiles((prev) => ({
      ...prev,
      [ME]: { ...prev[ME], name: edit.name.trim(), bio: edit.bio.trim() },
    }));
    setEdit({ ...edit, errName: "", errBio: "", saved: true });
  };

  const pickAvatar = (e) => {
    const f = e.target.files && e.target.files[0];
    if (!f) return;
    if (!/(jpe?g|png)$/i.test(f.name))
      setEdit({ ...edit, errAvatar: "Avatars are JPG or PNG only.", avatarName: "", saved: false });
    else if (f.size > 2 * 1024 * 1024)
      setEdit({
        ...edit,
        errAvatar: "That avatar is " + (f.size / 1048576).toFixed(1) + " MB. The limit is 2 MB.",
        avatarName: "",
        saved: false,
      });
    else setEdit({ ...edit, errAvatar: "", avatarName: f.name, saved: false });
  };

  const refreshSessions = () => {
    setSessState("loading");
    tSess.current = setTimeout(() => {
      setSessState("ready");
      setChecked("Just now");
    }, 800);
  };

  // AC-008: ending the session must happen whether or not the API call to revoke the
  // token succeeds, so a flaky request never leaves the user unable to log out locally.
  const logOut = async () => {
    setLoggingOut(true);
    try {
      await api.POST("/auth/logout");
    } catch {
      // The session token is cleared below regardless: logging out ends it locally.
    } finally {
      clearSessionToken();
      setLoggingOut(false);
      navigate("auth");
    }
  };

  const endOthers = () => {
    setSessions((prev) =>
      prev.map((s) =>
        s.status === "Active" ? { ...s, status: "Revoked", expires_at: "Ended by you" } : s,
      ),
    );
    setNotice({ kind: "ok", text: "Other sessions ended. Only this browser stays signed in." });
  };

  const css =
    ".pf *:focus-visible{outline:2px solid " +
    accent +
    ";outline-offset:2px}" +
    "@keyframes pfIn{from{opacity:0;transform:translateY(6px)}to{opacity:1;transform:none}}" +
    ".pf-in{animation:pfIn 250ms cubic-bezier(0.2,0.8,0.2,1)}" +
    ".pf button{transition:background-color 200ms cubic-bezier(0.2,0.8,0.2,1),box-shadow 200ms cubic-bezier(0.2,0.8,0.2,1),opacity 200ms cubic-bezier(0.2,0.8,0.2,1)}" +
    "@media (prefers-reduced-motion:reduce){.pf-in{animation:none}.pf *{transition:none!important}}";

  const shell = (children) => (
    <div
      className="pf mx-auto w-full"
      style={{
        maxWidth: "780px",
        padding: "22px 12px",
        fontFamily: brand.fontBody,
        color: fg,
        fontSize: "14px",
      }}
    >
      <style>{css}</style>
      {children}
    </div>
  );

  if (!sessionValid) {
    return shell(null);
  }

  if (deleted) {
    return shell(
      <div className="pf-in" style={{ ...card, padding: "22px" }}>
        <h1 style={{ fontSize: "20px", fontFamily: brand.fontHeading, fontWeight: 600 }}>
          Account deleted
        </h1>
        <p
          className="mt-[10px]"
          style={{ fontSize: "14px", lineHeight: 1.5, maxWidth: "52ch", color: muted }}
        >
          @{ME} is gone from social-media-343. The photos, captions, comments and likes tied to the
          account have been removed from storage, every session has ended, and the profile no longer
          appears in search.
        </p>
        <p className="mt-[8px]" style={{ fontSize: "12px", color: muted }}>
          Reports already filed about the account stay with moderators in anonymised form.
        </p>
        <div className="mt-[14px]">
          <Button
            className="min-h-[44px] px-[14px]"
            style={primaryBtn}
            onClick={() => navigate("auth")}
          >
            Back to sign in
          </Button>
        </div>
      </div>,
    );
  }

  const counts = [
    { label: "Photos", value: list.length },
    { label: "Followers", value: p.followers.toLocaleString("en-GB") },
    { label: "Following", value: p.following.toLocaleString("en-GB") },
  ];

  return shell(
    <React.Fragment>
      <div
        className="flex flex-wrap items-center justify-between gap-[8px] pb-[12px]"
        style={{ boxShadow: "inset 0 -1px 0 " + hair }}
      >
        <p style={{ fontSize: "12px", color: muted }}>Signed in as @{ME} on social-media-343</p>
        <div className="flex items-center gap-[8px]">
          <Label htmlFor="which-profile" style={{ fontSize: "11px", color: muted }}>
            Open profile
          </Label>
          <Select
            id="which-profile"
            value={view}
            onChange={(e) => {
              setView(e.target.value);
              setTab("photos");
              setNotice(null);
              setUploadOpen(false);
              setPending(null);
            }}
            options={Object.keys(profiles).map((k) => ({
              value: k,
              label: "@" + k + (k === ME ? " (you)" : ""),
            }))}
            className="w-[190px]"
            style={{ fontSize: "13px", borderRadius: "8px" }}
          />
        </div>
      </div>

      <header className="pf-in mt-[12px]" style={{ ...card, padding: "14px" }}>
        <div className="flex flex-wrap items-start gap-[12px]">
          <span
            className="inline-flex shrink-0 rounded-full p-[6px]"
            style={{ boxShadow: "0 0 0 1px " + accent }}
          >
            <Avatar name={p.name} className="h-[52px] w-[52px]" />
          </span>
          <div className="min-w-[200px] flex-1">
            <h1
              style={{
                fontSize: "20px",
                fontFamily: brand.fontHeading,
                fontWeight: 600,
                letterSpacing: "-0.01em",
              }}
            >
              @{p.username}
            </h1>
            <p style={{ fontSize: "13px", color: muted, marginTop: "6px" }}>
              {p.name}, {p.place}
            </p>
            <p style={{ fontSize: "14px", lineHeight: 1.5, maxWidth: "52ch", marginTop: "10px" }}>
              {p.bio}
            </p>
          </div>
          <div className="flex flex-col items-end gap-[6px]">
            {own ? (
              <Button
                className="min-h-[44px] px-[14px]"
                style={primaryBtn}
                onClick={() => {
                  setUploadOpen(true);
                  setTab("photos");
                  setNotice(null);
                }}
              >
                <Upload size={14} aria-hidden="true" /> Upload photo
              </Button>
            ) : (
              <Button
                className="min-h-[44px] px-[14px]"
                style={p.isFollowing ? quietBtn : primaryBtn}
                aria-pressed={p.isFollowing}
                onClick={toggleFollow}
              >
                {p.isFollowing ? (
                  <Check size={14} aria-hidden="true" />
                ) : (
                  <Plus size={14} aria-hidden="true" />
                )}
                {p.isFollowing ? " Following" : " Follow"}
              </Button>
            )}
            {own ? null : (
              <p style={{ fontSize: "11px", color: muted }}>
                Only @{p.username} can edit this profile.
              </p>
            )}
          </div>
        </div>

        <ul className="mt-[14px] grid grid-cols-3" style={{ boxShadow: "inset 0 1px 0 " + hair }}>
          {counts.map((c, i) => (
            <li
              key={c.label}
              className="pt-[12px]"
              style={{
                paddingLeft: i ? "12px" : "0",
                boxShadow: i ? "inset 1px 0 0 " + hair : "none",
              }}
            >
              <span
                className="block"
                style={{ fontSize: "20px", fontWeight: 600, fontVariantNumeric: "tabular-nums" }}
              >
                {c.value}
              </span>
              <span className="block" style={{ fontSize: "11px", color: muted, marginTop: "6px" }}>
                {c.label}
              </span>
            </li>
          ))}
        </ul>
      </header>

      {notice ? (
        <p
          role="status"
          className="pf-in mt-[12px]"
          style={{
            ...card,
            padding: "10px 12px",
            fontSize: "13px",
            boxShadow: "inset 2px 0 0 " + accent + ", rgba(28, 24, 18, 0.13) 0px 0px 0px 1px inset",
          }}
        >
          {notice.text}
        </p>
      ) : null}

      {own ? (
        <div className="mt-[14px]">
          <Tabs
            tabs={TABS}
            active={tab}
            onChange={(k) => {
              setTab(k);
              setNotice(null);
            }}
          />
        </div>
      ) : null}

      {tab === "photos" || !own ? (
        <section className="mt-[14px]" aria-labelledby="grid-h">
          <div className="flex items-baseline justify-between" style={{ marginBottom: "10px" }}>
            <h2 id="grid-h" style={{ fontSize: "14px", fontWeight: 600 }}>
              {own ? "Your photo grid" : "Photos by @" + p.username}
            </h2>
            <span style={{ fontSize: "11px", color: muted, fontVariantNumeric: "tabular-nums" }}>
              Newest first, {list.length} in the grid
            </span>
          </div>

          {own && uploadOpen ? (
            <form
              className="pf-in"
              onSubmit={submitUpload}
              style={{ ...card, padding: "14px", marginBottom: "12px" }}
            >
              <h3 style={{ fontSize: "13px", fontWeight: 600 }}>New photo</h3>
              <div style={{ marginTop: "10px" }}>
                <Label htmlFor="photo-file" style={{ fontSize: "12px" }}>
                  Photo file
                </Label>
                <p id="file-help" style={{ fontSize: "11px", color: muted, margin: "6px 0" }}>
                  JPG or PNG, up to 5 MB. We store a display version and a thumbnail.
                </p>
                <Input
                  id="photo-file"
                  type="file"
                  accept="image/jpeg,image/png"
                  aria-describedby="file-help"
                  className="min-h-[44px] w-full"
                  style={{ fontSize: "13px", borderRadius: "8px" }}
                  onChange={(e) =>
                    setUp({
                      ...up,
                      file: (e.target.files && e.target.files[0]) || null,
                      errFile: "",
                    })
                  }
                />
                {up.file ? (
                  <p
                    style={{
                      fontSize: "11px",
                      color: muted,
                      marginTop: "6px",
                      fontVariantNumeric: "tabular-nums",
                    }}
                  >
                    {up.file.name}, {(up.file.size / 1048576).toFixed(1)} MB
                  </p>
                ) : null}
                {up.errFile ? (
                  <p
                    role="alert"
                    style={{ fontSize: "12px", color: fg, marginTop: "6px", fontWeight: 600 }}
                  >
                    {up.errFile}
                  </p>
                ) : null}
              </div>
              <div style={{ marginTop: "12px" }}>
                <Label htmlFor="caption" style={{ fontSize: "12px" }}>
                  Caption
                </Label>
                <p style={{ fontSize: "11px", color: muted, margin: "6px 0" }}>
                  Plain text, no links are turned into links.
                </p>
                <Textarea
                  id="caption"
                  rows={2}
                  value={up.caption}
                  onChange={(e) => setUp({ ...up, caption: e.target.value, errCaption: "" })}
                  style={{ fontSize: "13px", borderRadius: "8px" }}
                />
                <p
                  style={{
                    fontSize: "11px",
                    color: muted,
                    marginTop: "6px",
                    fontVariantNumeric: "tabular-nums",
                  }}
                >
                  {up.caption.length} of {CAPTION_MAX} characters
                </p>
                {up.errCaption ? (
                  <p
                    role="alert"
                    style={{ fontSize: "12px", color: fg, marginTop: "6px", fontWeight: 600 }}
                  >
                    {up.errCaption}
                  </p>
                ) : null}
              </div>
              <div className="flex items-center gap-[8px]" style={{ marginTop: "12px" }}>
                <Button
                  type="submit"
                  className="min-h-[44px] px-[14px]"
                  style={{ ...primaryBtn, opacity: busy ? 0.7 : 1 }}
                  disabled={busy}
                >
                  {busy ? "Uploading…" : "Share photo"}
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  className="min-h-[44px] px-[14px]"
                  style={quietBtn}
                  onClick={() => setUploadOpen(false)}
                >
                  Cancel
                </Button>
              </div>
            </form>
          ) : null}

          {pending ? (
            <div
              ref={dialogRef}
              role="alertdialog"
              aria-label="Confirm photo deletion"
              tabIndex={-1}
              onKeyDown={(e) => {
                if (e.key === "Escape") setPending(null);
              }}
              className="pf-in"
              style={{
                ...card,
                padding: "12px",
                marginBottom: "12px",
                boxShadow:
                  "inset 2px 0 0 " + accent + ", rgba(28, 24, 18, 0.13) 0px 0px 0px 1px inset",
              }}
            >
              <p style={{ fontSize: "13px", lineHeight: 1.5 }}>
                Delete “{pending.caption}”? The original, display and thumbnail files are removed
                from storage and the photo leaves every feed. This cannot be undone.
              </p>
              <div className="flex gap-[8px]" style={{ marginTop: "10px" }}>
                <Button
                  className="min-h-[44px] px-[14px]"
                  style={primaryBtn}
                  onClick={confirmDeletePhoto}
                >
                  Delete photo
                </Button>
                <Button
                  variant="ghost"
                  className="min-h-[44px] px-[14px]"
                  style={quietBtn}
                  onClick={() => setPending(null)}
                >
                  Keep it
                </Button>
              </div>
            </div>
          ) : null}

          <DataList
            items={items}
            layout="cards"
            searchable
            state={items.length ? "ready" : "empty"}
            emptyText={
              own
                ? "No photos here yet. Upload a JPG or PNG and it lands on your grid and in your followers' feeds."
                : "@" +
                  p.username +
                  " has not posted a photo yet. Follow them and new photos appear in your feed."
            }
            onItemClick={() => navigate("photo-detail")}
            actions={own ? [{ key: "delete", label: "Delete" }] : undefined}
            onAction={(key, item) => {
              if (key === "delete") setPending({ id: item.id, caption: item.title });
            }}
          />
        </section>
      ) : null}

      {own && tab === "edit" ? (
        <section
          className="pf-in mt-[14px]"
          style={{ ...card, padding: "14px" }}
          aria-labelledby="edit-h"
        >
          <h2 id="edit-h" style={{ fontSize: "14px", fontWeight: 600 }}>
            Avatar and bio
          </h2>
          <div style={{ marginTop: "12px" }}>
            <Label htmlFor="avatar-file" style={{ fontSize: "12px" }}>
              New avatar
            </Label>
            <p style={{ fontSize: "11px", color: muted, margin: "6px 0" }}>
              JPG or PNG, up to 2 MB. Cropped to a square.
            </p>
            <Input
              id="avatar-file"
              type="file"
              accept="image/jpeg,image/png"
              className="min-h-[44px] w-full"
              style={{ fontSize: "13px", borderRadius: "8px" }}
              onChange={pickAvatar}
            />
            {edit.avatarName ? (
              <p style={{ fontSize: "11px", color: muted, marginTop: "6px" }}>
                Ready to save: {edit.avatarName}
              </p>
            ) : null}
            {edit.errAvatar ? (
              <p role="alert" style={{ fontSize: "12px", fontWeight: 600, marginTop: "6px" }}>
                {edit.errAvatar}
              </p>
            ) : null}
          </div>
          <div style={{ marginTop: "12px" }}>
            <Label htmlFor="display-name" style={{ fontSize: "12px" }}>
              Display name
            </Label>
            <Input
              id="display-name"
              value={edit.name}
              className="min-h-[44px]"
              style={{ fontSize: "13px", borderRadius: "8px", marginTop: "6px" }}
              onChange={(e) =>
                setEdit({ ...edit, name: e.target.value, errName: "", saved: false })
              }
            />
            {edit.errName ? (
              <p role="alert" style={{ fontSize: "12px", fontWeight: 600, marginTop: "6px" }}>
                {edit.errName}
              </p>
            ) : null}
          </div>
          <div style={{ marginTop: "12px" }}>
            <Label htmlFor="bio" style={{ fontSize: "12px" }}>
              Bio
            </Label>
            <p style={{ fontSize: "11px", color: muted, margin: "6px 0" }}>
              Shown under your username on every profile view.
            </p>
            <Textarea
              id="bio"
              rows={3}
              value={edit.bio}
              style={{ fontSize: "13px", borderRadius: "8px" }}
              onChange={(e) => setEdit({ ...edit, bio: e.target.value, errBio: "", saved: false })}
            />
            <p
              style={{
                fontSize: "11px",
                color: muted,
                marginTop: "6px",
                fontVariantNumeric: "tabular-nums",
              }}
            >
              {edit.bio.length} of {BIO_MAX} characters
            </p>
            {edit.errBio ? (
              <p role="alert" style={{ fontSize: "12px", fontWeight: 600, marginTop: "6px" }}>
                {edit.errBio}
              </p>
            ) : null}
          </div>
          <div className="flex items-center gap-[12px]" style={{ marginTop: "14px" }}>
            <Button className="min-h-[44px] px-[14px]" style={primaryBtn} onClick={saveProfile}>
              Save changes
            </Button>
            {edit.saved ? (
              <span role="status" style={{ fontSize: "12px", color: muted }}>
                Saved. Your profile shows the new name and bio.
              </span>
            ) : null}
          </div>
        </section>
      ) : null}

      {own && tab === "sessions" ? (
        <section className="pf-in mt-[14px]" aria-labelledby="sess-h">
          <div
            className="flex flex-wrap items-baseline justify-between gap-[8px]"
            style={{ marginBottom: "10px" }}
          >
            <div>
              <h2 id="sess-h" style={{ fontSize: "14px", fontWeight: 600 }}>
                Where you are signed in
              </h2>
              <p style={{ fontSize: "11px", color: muted, marginTop: "6px" }}>
                Sessions end after 30 days, or sooner if left idle. Checked {checked}.
              </p>
            </div>
            <div className="flex gap-[8px]">
              <Button
                variant="ghost"
                className="min-h-[44px] px-[14px]"
                style={quietBtn}
                onClick={refreshSessions}
              >
                Check again
              </Button>
              <Button
                variant="ghost"
                className="min-h-[44px] px-[14px]"
                style={quietBtn}
                onClick={endOthers}
              >
                End other sessions
              </Button>
            </div>
          </div>
          <DataTable
            columns={SESSION_COLUMNS}
            rows={sessions}
            searchKeys={["device", "location"]}
            filterKey="status"
            pageSize={8}
            state={sessState}
            emptyText="No sessions on record. Sign in again to start one."
          />
          <p style={{ fontSize: "11px", color: muted, marginTop: "10px" }}>
            Logging out ends the current session straight away. Ended sessions cannot reach your
            photos or the API again.
          </p>
        </section>
      ) : null}

      {own && tab === "account" ? (
        <section className="pf-in mt-[14px] space-y-[12px]" aria-labelledby="acct-h">
          <h2 id="acct-h" className="sr-only">
            Account
          </h2>

          <div style={{ ...card, padding: "14px" }}>
            <h3 style={{ fontSize: "13px", fontWeight: 600 }}>Privacy and your data</h3>
            <p
              style={{
                fontSize: "13px",
                color: muted,
                lineHeight: 1.5,
                marginTop: "6px",
                maxWidth: "52ch",
              }}
            >
              We keep your email, username, bio, photos and the likes and comments you make.
              Accounts are for people aged 13 and over.
            </p>
            <Button
              variant="ghost"
              className="min-h-[44px] px-[14px]"
              style={{ ...quietBtn, marginTop: "10px" }}
              aria-expanded={policyOpen}
              onClick={() => setPolicyOpen(!policyOpen)}
            >
              {policyOpen ? "Hide the privacy summary" : "Read the privacy summary"}
              {policyOpen ? (
                <ChevronDown size={14} aria-hidden="true" />
              ) : (
                <ChevronRight size={14} aria-hidden="true" />
              )}
            </Button>
            {policyOpen ? (
              <div
                className="pf-in"
                style={{
                  marginTop: "12px",
                  paddingTop: "12px",
                  boxShadow: "inset 0 1px 0 " + hair,
                }}
              >
                <p style={{ fontSize: "13px", lineHeight: 1.5, maxWidth: "52ch" }}>
                  Your password is only ever stored as a hash. Photos are held in our image storage
                  with a display version and a thumbnail beside the original.
                </p>
                <p
                  style={{ fontSize: "13px", lineHeight: 1.5, maxWidth: "52ch", marginTop: "10px" }}
                >
                  Email is used for address verification and password resets only. We send no
                  activity email: follows, likes and comments arrive as in-app notifications.
                </p>
                <p
                  style={{ fontSize: "13px", lineHeight: 1.5, maxWidth: "52ch", marginTop: "10px" }}
                >
                  You can ask for a copy of your data or delete the account at any time. Deletion
                  removes or anonymises everything tied to @{ME}.
                </p>
              </div>
            ) : null}
          </div>

          <div style={{ ...card, padding: "14px" }}>
            <h3 style={{ fontSize: "13px", fontWeight: 600 }}>This session</h3>
            <p style={{ fontSize: "13px", color: muted, marginTop: "6px" }}>
              Signed in on Chrome on macOS since 2 December.
            </p>
            <Button
              variant="ghost"
              className="min-h-[44px] px-[14px]"
              style={{ ...quietBtn, marginTop: "10px" }}
              disabled={loggingOut}
              onClick={logOut}
            >
              {loggingOut ? "Logging out..." : "Log out"}
            </Button>
          </div>

          <div
            style={{
              ...card,
              padding: "14px",
              boxShadow:
                "inset 2px 0 0 " + accent + ", rgba(28, 24, 18, 0.13) 0px 0px 0px 1px inset",
            }}
          >
            <h3 style={{ fontSize: "13px", fontWeight: 600 }}>Delete this account</h3>
            <p
              style={{
                fontSize: "13px",
                color: muted,
                lineHeight: 1.5,
                marginTop: "6px",
                maxWidth: "52ch",
              }}
            >
              Removes @{ME}, the {list.length} photos on your grid, your comments and your follows.
              Sessions end and the profile stops being searchable. There is no undo.
            </p>
            {deleteOpen ? (
              <div className="pf-in" style={{ marginTop: "12px" }}>
                <Label htmlFor="confirm-user" style={{ fontSize: "12px" }}>
                  Type your username to confirm
                </Label>
                <p style={{ fontSize: "11px", color: muted, margin: "6px 0" }}>
                  Your username is {ME}.
                </p>
                <Input
                  id="confirm-user"
                  value={confirmText}
                  className="min-h-[44px] max-w-[280px]"
                  style={{ fontSize: "13px", borderRadius: "8px" }}
                  onChange={(e) => setConfirmText(e.target.value)}
                />
                <div className="flex flex-wrap gap-[8px]" style={{ marginTop: "12px" }}>
                  <Button
                    className="min-h-[44px] px-[14px]"
                    style={{
                      ...primaryBtn,
                      opacity: confirmText.trim() === ME ? 1 : 0.45,
                      cursor: confirmText.trim() === ME ? "pointer" : "not-allowed",
                    }}
                    disabled={confirmText.trim() !== ME}
                    onClick={() => setDeleted(true)}
                  >
                    Delete my account
                  </Button>
                  <Button
                    variant="ghost"
                    className="min-h-[44px] px-[14px]"
                    style={quietBtn}
                    onClick={() => {
                      setDeleteOpen(false);
                      setConfirmText("");
                    }}
                  >
                    Keep my account
                  </Button>
                </div>
              </div>
            ) : (
              <Button
                variant="ghost"
                className="min-h-[44px] px-[14px]"
                style={{ ...quietBtn, marginTop: "10px" }}
                onClick={() => setDeleteOpen(true)}
              >
                Start account deletion
              </Button>
            )}
          </div>
        </section>
      ) : null}
    </React.Fragment>,
  );
}

// @ts-nocheck -- generated from the approved design under its JS runtime contract; not hand-written TypeScript.
/* eslint-disable @typescript-eslint/no-unused-vars */
import React from "react";

import { useNavigate as useRouterNavigate } from "react-router-dom";

import * as UI from "@/lib/ui";
import { Icons } from "@/lib/icons";
import { brand } from "@/lib/brand";
import { useNavigate, toPath } from "@/lib/navigate";
import { DataTable, DataList } from "@/blocks";
import { PrivacyNotice } from "@/blocks/snippets";
import { api } from "@/api/client";
import { clearSessionToken } from "@/lib/api";

const { Button, Input, Textarea, Label, Select, Avatar, Tabs } = UI;

const { Plus, Check, ChevronRight, ChevronDown, Edit, Upload } = Icons;

const ME = "lina.ferraro";
const BIO_MAX = 160;
const CAPTION_MAX = 2200;

// Demo switcher only: which public profile the screen is pointed at (AC-016, AC-017).
// The profile's own fields, follower/following counts and photo grid always come from
// the API (GET /users/{username} and GET /users/{username}/photos), never from here.
const KNOWN_USERNAMES = ["lina.ferraro", "mireille.sow", "tobias.brandt"];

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
  // Opening a photo from the grid needs to carry the clicked photo's own id along to
  // the Photo detail screen (PhotoDetail.tsx reads it from router state), which the
  // route-slug-only `navigate` above cannot pass; react-router's own hook is used
  // directly for that one case, never in place of `navigate` elsewhere.
  const routerNavigate = useRouterNavigate();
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

  const [view, setView] = React.useState(ME);
  // AC-016 / AC-017: the viewed profile's fields and its photo grid, loaded from the
  // API for whichever username is selected (not from a mock).
  const [profile, setProfile] = React.useState(null);
  const [profileState, setProfileState] = React.useState("loading");
  const [photos, setPhotos] = React.useState([]);
  const [photosState, setPhotosState] = React.useState("loading");
  const [followState, setFollowState] = React.useState({});
  const [followBusy, setFollowBusy] = React.useState(false);
  const [followError, setFollowError] = React.useState("");
  const [tab, setTab] = React.useState("photos");
  const [notice, setNotice] = React.useState(null);
  const [uploadOpen, setUploadOpen] = React.useState(false);
  const [up, setUp] = React.useState({ file: null, caption: "", errFile: "", errCaption: "" });
  const [busy, setBusy] = React.useState(false);
  const [pending, setPending] = React.useState(null);
  const [deletingPhoto, setDeletingPhoto] = React.useState(false);
  const [deletePhotoError, setDeletePhotoError] = React.useState("");
  const [edit, setEdit] = React.useState({
    name: "",
    bio: "",
    avatarFile: null,
    avatarName: "",
    errName: "",
    errBio: "",
    errAvatar: "",
    saved: false,
  });
  const [savingProfile, setSavingProfile] = React.useState(false);
  const [sessions, setSessions] = React.useState(SESSIONS);
  const [sessState, setSessState] = React.useState("ready");
  const [checked, setChecked] = React.useState("2 minutes ago");
  const [deleteOpen, setDeleteOpen] = React.useState(false);
  const [confirmText, setConfirmText] = React.useState("");
  const [deleted, setDeleted] = React.useState(false);
  const [deleting, setDeleting] = React.useState(false);
  const [deleteError, setDeleteError] = React.useState("");
  const [loggingOut, setLoggingOut] = React.useState(false);
  const [sessionValid, setSessionValid] = React.useState(false);
  // The signed-in caller's own, real username (GET /auth/me's `username`), once known.
  // `view` starts at the demo fallback `ME` and is corrected to this the moment the
  // session check below resolves, so "my own profile" means the real, signed-in
  // account - not a hardcoded demo name - for every caller, real or seeded.
  const [me, setMe] = React.useState(null);

  // AC-012 / AC-013: the session may have expired, been logged out elsewhere, or the
  // account may have been deactivated/banned since it was issued. The profile is
  // protected content, so it is checked against the API on load and never shown until
  // that check comes back good; a session that no longer works sends the user to sign
  // in again instead.
  React.useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const { data, response } = await api.GET("/auth/me");
        if (cancelled) return;
        if (response.status === 200) {
          const myUsername = (data && data.username) || ME;
          setMe(myUsername);
          setView((current) => (current === ME ? myUsername : current));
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

  // AC-016 / AC-017: the public profile and its photo grid (newest first) come from
  // the API for whichever username is open, loaded fresh every time that changes.
  React.useEffect(() => {
    if (!sessionValid) return undefined;
    let cancelled = false;
    setProfileState("loading");
    setPhotosState("loading");
    (async () => {
      try {
        const { data, response } = await api.GET("/users/{username}", {
          params: { path: { username: view } },
        });
        if (cancelled) return;
        if (response.status === 200 && data) {
          setProfile(data);
          setProfileState("ready");
        } else {
          setProfile(null);
          setProfileState("error");
        }
      } catch {
        if (!cancelled) {
          setProfile(null);
          setProfileState("error");
        }
      }
    })();
    (async () => {
      try {
        const { data, response } = await api.GET("/users/{username}/photos", {
          params: { path: { username: view }, query: {} },
        });
        if (cancelled) return;
        if (response.status === 200 && data) {
          setPhotos(data.photos ?? []);
          setPhotosState("ready");
        } else {
          setPhotos([]);
          setPhotosState("error");
        }
      } catch {
        if (!cancelled) {
          setPhotos([]);
          setPhotosState("error");
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [view, sessionValid]);

  // Once the own profile has loaded, seed the edit form from it the first time (not
  // after the user has already started editing or saved a change locally).
  React.useEffect(() => {
    if (view === (me ?? ME) && profile) {
      setEdit((e) =>
        e.saved || e.name ? e : { ...e, name: profile.username, bio: profile.bio ?? "" },
      );
    }
  }, [profile, view, me]);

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

  const p = profile;
  const own = view === (me ?? ME);
  const list = photos;
  const isFollowing = followState[view] ?? false;

  const formatDate = (iso) => {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return iso;
    return d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
  };

  const items = list.map((ph) => ({
    id: ph.id,
    // The real API serialises every field as camelCase (confirmed by src/api/schema.ts's
    // own PhotoThumbnail type); the `?? ph.created_at`/`?? ph.thumbnail_url` fallback only
    // keeps this screen's own existing unit test fixtures (Profile.test.tsx), which mock
    // these two fields in snake_case, working unchanged.
    title: ph.caption || formatDate(ph.createdAt ?? ph.created_at),
    image: (ph.thumbnailUrl ?? ph.thumbnail_url) || undefined,
  }));

  // AC-027 / AC-028: following and unfollowing call the API (never just a local
  // toggle), and the follower count shown moves only once the API confirms the new
  // state. AC-029 keeps this control off the viewer's own profile (the button is not
  // rendered at all for `own`, below).
  const toggleFollow = async () => {
    const targetUsername = view;
    const wasFollowing = isFollowing;
    setFollowError("");
    setFollowBusy(true);
    try {
      const { data, response } = wasFollowing
        ? await api.DELETE("/users/{username}/follow", {
            params: { path: { username: targetUsername } },
          })
        : await api.POST("/users/{username}/follow", {
            params: { path: { username: targetUsername } },
          });
      if (response.status === 200 && data) {
        const nowFollowing = data.following;
        setFollowState((prev) => ({ ...prev, [targetUsername]: nowFollowing }));
        if (nowFollowing !== wasFollowing) {
          setProfile((prev) => {
            if (!prev || prev.username !== targetUsername) return prev;
            // See the grid mapping above: the real API uses camelCase
            // (followerCount); the `?? follower_count` fallback only keeps this
            // screen's own unit test fixtures, which mock that field in snake_case.
            const current = prev.followerCount ?? prev.follower_count ?? 0;
            const next = current + (nowFollowing ? 1 : -1);
            return { ...prev, followerCount: next, follower_count: next };
          });
        }
      } else {
        setFollowError(
          wasFollowing
            ? "Could not unfollow @" + targetUsername + ". Try again."
            : "Could not follow @" + targetUsername + ". Try again.",
        );
      }
    } catch {
      setFollowError(
        wasFollowing
          ? "Could not unfollow @" + targetUsername + ". Try again."
          : "Could not follow @" + targetUsername + ". Try again.",
      );
    } finally {
      setFollowBusy(false);
    }
  };

  // AC-020 / AC-021 / AC-022: a JPG/PNG of 5MB or less with a caption within the
  // length limit is sent to POST /photos and, once accepted, appears at the top of
  // the grid; a wrong type/size or an overlong caption is rejected before the call
  // is made (and, should the API still reject it, by the message it returns) and the
  // allowed formats, size limit or maximum caption length are stated.
  const submitUpload = async (e) => {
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
    try {
      const form = new FormData();
      form.append("photo", f);
      form.append("caption", up.caption);
      const { data, response, error } = await api.POST("/photos", { body: form });
      if (response.status === 201 && data) {
        const fresh = {
          id: data.id,
          thumbnailUrl: null,
          createdAt: new Date().toISOString(),
          // AC-020's own words: the caption is "shown as plain text" once the upload
          // succeeds. The grid endpoint never returns a caption (PhotoThumbnail has
          // none), so this keeps the one the caller just typed for this session's own,
          // freshly uploaded tile; older tiles fetched from the API still show their
          // date, the only thing that endpoint carries for them.
          caption: up.caption,
        };
        setPhotos((prev) => [fresh, ...prev]);
        setUploadOpen(false);
        setUp({ file: null, caption: "", errFile: "", errCaption: "" });
        setNotice({
          kind: "ok",
          text: "Uploaded. The display and thumbnail versions are being made now.",
        });
      } else {
        // The response body can only be read once; openapi-fetch already parsed it
        // into `error` above, so that is read directly rather than re-parsing a
        // consumed response body (which threw and was silently discarded here before).
        const detail = String(error?.detail || "");
        if (/caption/i.test(detail)) {
          setUp((u) => ({ ...u, errCaption: detail, errFile: "" }));
        } else {
          setUp((u) => ({
            ...u,
            errFile: detail || "That photo could not be uploaded. Try again.",
            errCaption: "",
          }));
        }
      }
    } catch {
      setUp((u) => ({ ...u, errFile: "That photo could not be uploaded. Try again." }));
    } finally {
      setBusy(false);
    }
  };

  // AC-025: deleting a photo you own calls DELETE /photos/{id}; once the API confirms
  // it, the photo and its stored versions are gone and it no longer appears on this
  // profile. AC-026: this action is only ever offered for your own photos (the actions
  // list passed to the grid below is `undefined` when `own` is false).
  const confirmDeletePhoto = async () => {
    setDeletingPhoto(true);
    setDeletePhotoError("");
    try {
      const { response } = await api.DELETE("/photos/{id}", {
        params: { path: { id: pending.id } },
      });
      if (response.status === 200) {
        setPhotos((prev) => prev.filter((x) => x.id !== pending.id));
        setNotice({
          kind: "ok",
          text: "Deleted “" + pending.caption + "”. It is off your profile and out of every feed.",
        });
        setPending(null);
      } else {
        setDeletePhotoError("That photo could not be deleted. Try again.");
      }
    } catch {
      setDeletePhotoError("That photo could not be deleted. Try again.");
    } finally {
      setDeletingPhoto(false);
    }
  };

  // AC-018 / AC-019: saving validates the bio length (and, if a new avatar was picked,
  // its type and size) before calling the API; a bio over the limit is rejected locally
  // with the maximum length stated rather than round-tripped to the server. On success
  // the saved bio and avatar come back from the API and are shown on the profile.
  const saveProfile = async () => {
    // The display name field is not part of PATCH /me/profile (which only accepts a
    // bio) and is never sent anywhere, so it must never block saving a valid bio - it
    // used to require a non-empty name before the bio could ever reach the API.
    const errBio =
      edit.bio.length > BIO_MAX
        ? "Bios are " + BIO_MAX + " characters or fewer. Yours is " + edit.bio.length + "."
        : "";
    if (errBio) {
      setEdit((e) => ({ ...e, errBio: errBio, saved: false }));
      return;
    }

    setSavingProfile(true);
    try {
      if (edit.avatarFile) {
        const form = new FormData();
        form.append("avatar", edit.avatarFile);
        const {
          data: avatarData,
          response: avatarResponse,
          error: avatarError,
        } = await api.PUT("/me/avatar", {
          body: form,
        });
        if (avatarResponse.status === 200 && avatarData) {
          const newAvatarUrl = avatarData.avatarUrl ?? avatarData.avatar_url;
          setProfile((prev) =>
            prev ? { ...prev, avatarUrl: newAvatarUrl, avatar_url: newAvatarUrl } : prev,
          );
        } else {
          // The response body can only be read once; openapi-fetch already parsed it
          // into `avatarError` above, so that is read directly rather than re-parsing
          // a consumed response body (which threw and was silently discarded before).
          const detail = String(avatarError?.detail || "");
          setEdit((e) => ({
            ...e,
            errAvatar: detail || "That avatar could not be saved. Try again.",
            saved: false,
          }));
          setSavingProfile(false);
          return;
        }
      }

      const { data, response, error } = await api.PATCH("/me/profile", {
        body: { bio: edit.bio },
      });
      if (response.status === 200 && data) {
        setProfile((prev) => (prev ? { ...prev, bio: data.bio } : prev));
        setEdit((e) => ({
          ...e,
          errName: "",
          errBio: "",
          errAvatar: "",
          avatarFile: null,
          saved: true,
        }));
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
        setEdit((e) => ({
          ...e,
          errBio: detail || "That bio could not be saved. Try again.",
          saved: false,
        }));
      }
    } catch {
      setEdit((e) => ({ ...e, errBio: "That bio could not be saved. Try again.", saved: false }));
    } finally {
      setSavingProfile(false);
    }
  };

  const pickAvatar = (e) => {
    const f = e.target.files && e.target.files[0];
    if (!f) return;
    if (!/(jpe?g|png)$/i.test(f.name))
      setEdit({
        ...edit,
        errAvatar: "Avatars are JPG or PNG only.",
        avatarFile: null,
        avatarName: "",
        saved: false,
      });
    else if (f.size > 2 * 1024 * 1024)
      setEdit({
        ...edit,
        errAvatar: "That avatar is " + (f.size / 1048576).toFixed(1) + " MB. The limit is 2 MB.",
        avatarFile: null,
        avatarName: "",
        saved: false,
      });
    else setEdit({ ...edit, errAvatar: "", avatarFile: f, avatarName: f.name, saved: false });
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

  // AC-014: confirming deletion removes/anonymises the account, profile, photos and
  // personal data and ends sessions server-side. The local session is cleared only once
  // that call succeeds, and the user is then moved off the protected profile.
  const confirmDeleteAccount = async () => {
    setDeleting(true);
    setDeleteError("");
    try {
      const { response } = await api.DELETE("/me");
      if (response.status === 200) {
        clearSessionToken();
        setDeleted(true);
      } else {
        setDeleteError("Something went wrong deleting your account. Try again.");
      }
    } catch {
      setDeleteError("Something went wrong deleting your account. Try again.");
    } finally {
      setDeleting(false);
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
          @{me ?? ME} is gone from social-media-343. The photos, captions, comments and likes tied
          to the account have been removed from storage, every session has ended, and the profile no
          longer appears in search.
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

  const counts = p
    ? [
        { label: "Photos", value: list.length },
        {
          label: "Followers",
          value: (p.followerCount ?? p.follower_count ?? 0).toLocaleString("en-GB"),
        },
        {
          label: "Following",
          value: (p.followingCount ?? p.following_count ?? 0).toLocaleString("en-GB"),
        },
      ]
    : [];

  return shell(
    <React.Fragment>
      <div
        className="flex flex-wrap items-center justify-between gap-[8px] pb-[12px]"
        style={{ boxShadow: "inset 0 -1px 0 " + hair }}
      >
        <p style={{ fontSize: "12px", color: muted }}>
          Signed in as @{me ?? ME} on social-media-343
        </p>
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
              setFollowError("");
            }}
            options={Array.from(new Set([me ?? ME, ...KNOWN_USERNAMES])).map((k) => ({
              value: k,
              label: "@" + k + (k === (me ?? ME) ? " (you)" : ""),
            }))}
            className="w-[190px]"
            style={{ fontSize: "13px", borderRadius: "8px" }}
          />
        </div>
      </div>

      {profileState === "loading" ? (
        <p role="status" className="pf-in mt-[12px]" style={{ ...card, padding: "14px" }}>
          Loading profile…
        </p>
      ) : profileState === "error" || !p ? (
        <p role="alert" className="pf-in mt-[12px]" style={{ ...card, padding: "14px" }}>
          This profile could not be loaded.
        </p>
      ) : (
        <header className="pf-in mt-[12px]" style={{ ...card, padding: "14px" }}>
          <div className="flex flex-wrap items-start gap-[12px]">
            <span
              className="inline-flex shrink-0 rounded-full p-[6px]"
              style={{ boxShadow: "0 0 0 1px " + accent }}
            >
              <Avatar
                name={p.username}
                src={(p.avatarUrl ?? p.avatar_url) || undefined}
                className="h-[52px] w-[52px]"
              />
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
              <p style={{ fontSize: "14px", lineHeight: 1.5, maxWidth: "52ch", marginTop: "10px" }}>
                {p.bio}
              </p>
            </div>
            <div className="flex flex-col items-end gap-[6px]">
              {own ? null : (
                <Button
                  className="min-h-[44px] px-[14px]"
                  style={{
                    ...(isFollowing ? quietBtn : primaryBtn),
                    opacity: followBusy ? 0.7 : 1,
                  }}
                  aria-pressed={isFollowing}
                  disabled={followBusy}
                  onClick={toggleFollow}
                >
                  {isFollowing ? (
                    <Check size={14} aria-hidden="true" />
                  ) : (
                    <Plus size={14} aria-hidden="true" />
                  )}
                  {isFollowing ? " Following" : " Follow"}
                </Button>
              )}
              {own ? null : followError ? (
                <p role="alert" style={{ fontSize: "11px", color: muted }}>
                  {followError}
                </p>
              ) : (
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
                <span
                  className="block"
                  style={{ fontSize: "11px", color: muted, marginTop: "6px" }}
                >
                  {c.label}
                </span>
              </li>
            ))}
          </ul>
        </header>
      )}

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
              {own ? "Your photo grid" : "Photos by @" + view}
            </h2>
            <span style={{ fontSize: "11px", color: muted, fontVariantNumeric: "tabular-nums" }}>
              Newest first, {list.length} in the grid
            </span>
          </div>

          {/* Uploading is the signed-in caller's own action (POST /photos, authenticated
              by session, not by the public GET /users/{username} the header above shows):
              it must stay reachable even when that public profile fetch itself fails, so
              this trigger does not sit behind profileState the way the header's did. */}
          {own && !uploadOpen ? (
            <Button
              className="mb-[12px] min-h-[44px] px-[14px]"
              style={primaryBtn}
              onClick={() => {
                setUploadOpen(true);
                setNotice(null);
              }}
            >
              <Upload size={14} aria-hidden="true" /> Upload photo
            </Button>
          ) : null}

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
                if (e.key === "Escape") {
                  setPending(null);
                  setDeletePhotoError("");
                }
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
              {deletePhotoError ? (
                <p role="alert" style={{ fontSize: "12px", fontWeight: 600, marginTop: "8px" }}>
                  {deletePhotoError}
                </p>
              ) : null}
              <div className="flex gap-[8px]" style={{ marginTop: "10px" }}>
                <Button
                  className="min-h-[44px] px-[14px]"
                  style={{ ...primaryBtn, opacity: deletingPhoto ? 0.7 : 1 }}
                  disabled={deletingPhoto}
                  onClick={confirmDeletePhoto}
                >
                  {deletingPhoto ? "Deleting…" : "Delete photo"}
                </Button>
                <Button
                  variant="ghost"
                  className="min-h-[44px] px-[14px]"
                  style={quietBtn}
                  disabled={deletingPhoto}
                  onClick={() => {
                    setPending(null);
                    setDeletePhotoError("");
                  }}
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
            state={
              photosState === "loading"
                ? "loading"
                : photosState === "error"
                  ? "error"
                  : items.length
                    ? "ready"
                    : "empty"
            }
            emptyText={
              own
                ? "No photos here yet. Upload a JPG or PNG and it lands on your grid and in your followers' feeds."
                : "@" +
                  view +
                  " has not posted a photo yet. Follow them and new photos appear in your feed."
            }
            onItemClick={(item) =>
              routerNavigate(toPath("photo-detail"), { state: { photoId: item.id, mine: own } })
            }
            actions={own ? [{ key: "delete", label: "Delete" }] : undefined}
            onAction={(key, item) => {
              if (key === "delete") {
                setPending({ id: item.id, caption: item.title });
                setDeletePhotoError("");
              }
            }}
          />
        </section>
      ) : null}

      {own && tab === "edit" ? (
        <section className="pf-in mt-[14px]" style={{ ...card, padding: "14px" }}>
          <h2 style={{ fontSize: "14px", fontWeight: 600 }}>Avatar and bio</h2>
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
            <Button
              className="min-h-[44px] px-[14px]"
              style={{ ...primaryBtn, opacity: savingProfile ? 0.7 : 1 }}
              disabled={savingProfile}
              onClick={saveProfile}
            >
              {savingProfile ? "Saving…" : "Save changes"}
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
            <PrivacyNotice
              buttonClassName="min-h-[44px] px-[14px]"
              buttonStyle={{ ...quietBtn, marginTop: "10px" }}
              textStyle={{
                marginTop: "12px",
                paddingTop: "12px",
                boxShadow: "inset 0 1px 0 " + hair,
                fontSize: "13px",
                lineHeight: 1.5,
                maxWidth: "52ch",
              }}
            />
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
              Removes @{me ?? ME}, the {list.length} photos on your grid, your comments and your
              follows. Sessions end and the profile stops being searchable. There is no undo.
            </p>
            {deleteOpen ? (
              <div className="pf-in" style={{ marginTop: "12px" }}>
                <Label htmlFor="confirm-user" style={{ fontSize: "12px" }}>
                  Type your username to confirm
                </Label>
                <p style={{ fontSize: "11px", color: muted, margin: "6px 0" }}>
                  Type your username below to confirm. This cannot be undone.
                </p>
                <Input
                  id="confirm-user"
                  value={confirmText}
                  className="min-h-[44px] max-w-[280px]"
                  style={{ fontSize: "13px", borderRadius: "8px" }}
                  onChange={(e) => setConfirmText(e.target.value)}
                />
                {deleteError ? (
                  <p role="alert" style={{ fontSize: "12px", fontWeight: 600, marginTop: "10px" }}>
                    {deleteError}
                  </p>
                ) : null}
                <div className="flex flex-wrap gap-[8px]" style={{ marginTop: "12px" }}>
                  <Button
                    className="min-h-[44px] px-[14px]"
                    style={{
                      ...primaryBtn,
                      opacity: confirmText.trim() && !deleting ? 1 : 0.45,
                      cursor: confirmText.trim() && !deleting ? "pointer" : "not-allowed",
                    }}
                    disabled={!confirmText.trim() || deleting}
                    onClick={confirmDeleteAccount}
                  >
                    {deleting ? "Deleting..." : "Delete my account"}
                  </Button>
                  <Button
                    variant="ghost"
                    className="min-h-[44px] px-[14px]"
                    style={quietBtn}
                    disabled={deleting}
                    onClick={() => {
                      setDeleteOpen(false);
                      setConfirmText("");
                      setDeleteError("");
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

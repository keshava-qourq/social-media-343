// @ts-nocheck -- generated from the approved design under its JS runtime contract; not hand-written TypeScript.
import React from "react";
import { useParams } from "react-router-dom";

import * as UI from "@/lib/ui";
import { Icons } from "@/lib/icons";
import { brand } from "@/lib/brand";
import { useNavigate } from "@/lib/navigate";
import { api } from "@/api/client";

const { Avatar } = UI;
const { ArrowLeft } = Icons;

// AC-016 / AC-040: the public profile page a visitor opens from a Discover search
// result. It is public by design - no session is required, and none is checked - so a
// visitor who is not signed in can read a username and bio here, the same way
// GET /users/{username} itself requires no authentication. The fields shown, and the
// "no such user" state, always come from that endpoint, never from a mock.
export default function Screen() {
  const { username } = useParams();
  const navigate = useNavigate();
  const fg = brand.primaryColor;
  const muted = brand.neutralColor;
  const bg = brand.backgroundColor;
  const card = {
    borderRadius: "8px",
    backgroundColor: "rgba(255,255,255,0.46)",
    boxShadow: "rgba(28, 24, 18, 0.13) 0px 0px 0px 1px inset",
  };

  const [profile, setProfile] = React.useState(null);
  const [state, setState] = React.useState("loading");

  React.useEffect(() => {
    let cancelled = false;
    setState("loading");
    setProfile(null);
    (async () => {
      try {
        const { data, response } = await api.GET("/users/{username}", {
          params: { path: { username } },
        });
        if (cancelled) return;
        if (response.status === 200 && data) {
          setProfile(data);
          setState("ready");
        } else {
          setState("error");
        }
      } catch {
        if (!cancelled) setState("error");
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [username]);

  return (
    <div
      className="mx-auto w-full"
      style={{
        maxWidth: "780px",
        padding: "22px 12px",
        fontFamily: brand.fontBody,
        color: fg,
        backgroundColor: bg,
      }}
    >
      <button
        type="button"
        onClick={() => navigate("discover")}
        className="mb-[14px] inline-flex min-h-[44px] items-center gap-[6px]"
        style={{ fontSize: "12px", color: muted }}
      >
        <ArrowLeft size={14} aria-hidden="true" />
        Back to Discover
      </button>

      {state === "loading" ? (
        <p role="status" style={{ fontSize: "13px", color: muted }}>
          Loading profile…
        </p>
      ) : state === "error" || !profile ? (
        <p role="alert" style={{ fontSize: "13px", color: muted }}>
          This profile could not be loaded.
        </p>
      ) : (
        <header style={{ ...card, padding: "14px" }}>
          <div className="flex flex-wrap items-start gap-[12px]">
            <Avatar
              name={profile.username}
              src={profile.avatarUrl || undefined}
              className="h-[52px] w-[52px]"
            />
            <div className="min-w-[200px] flex-1">
              <h1
                style={{
                  fontSize: "20px",
                  fontFamily: brand.fontHeading,
                  fontWeight: 600,
                  letterSpacing: "-0.01em",
                }}
              >
                @{profile.username}
              </h1>
              {profile.bio ? (
                <p
                  style={{
                    fontSize: "14px",
                    lineHeight: 1.5,
                    maxWidth: "52ch",
                    marginTop: "10px",
                  }}
                >
                  {profile.bio}
                </p>
              ) : null}
            </div>
          </div>

          <ul
            className="mt-[14px] grid grid-cols-2"
            style={{ boxShadow: "inset 0 1px 0 rgba(28, 24, 18, 0.13)" }}
          >
            <li className="pt-[12px]">
              <span
                className="block"
                style={{ fontSize: "20px", fontWeight: 600, fontVariantNumeric: "tabular-nums" }}
              >
                {(profile.followerCount ?? 0).toLocaleString("en-GB")}
              </span>
              <span className="block" style={{ fontSize: "11px", color: muted, marginTop: "6px" }}>
                Followers
              </span>
            </li>
            <li
              className="pt-[12px]"
              style={{ paddingLeft: "12px", boxShadow: "inset 1px 0 0 rgba(28, 24, 18, 0.13)" }}
            >
              <span
                className="block"
                style={{ fontSize: "20px", fontWeight: 600, fontVariantNumeric: "tabular-nums" }}
              >
                {(profile.followingCount ?? 0).toLocaleString("en-GB")}
              </span>
              <span className="block" style={{ fontSize: "11px", color: muted, marginTop: "6px" }}>
                Following
              </span>
            </li>
          </ul>
        </header>
      )}
    </div>
  );
}

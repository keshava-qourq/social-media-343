// @ts-nocheck -- generated from the approved design under its JS runtime contract; not hand-written TypeScript.
/* eslint-disable @typescript-eslint/no-unused-vars */
import React from "react";
import { useLocation } from "react-router-dom";

import * as UI from "@/lib/ui";
import { Icons } from "@/lib/icons";
import { brand } from "@/lib/brand";
import { useNavigate } from "@/lib/navigate";
import { api } from "@/api/client";
import { setSessionToken } from "@/lib/api";
import { PrivacyNotice } from "@/blocks/snippets";

const { Check, X, ArrowLeft, AlertCircle, CheckCircle } = Icons;

// Grainline - Sign in or create account (route: auth). Shown before sign-in: full page, no app shell.
const PRODUCT = "Grainline";
const K = (typeof UI !== "undefined" && UI) || {};
const ICO = (typeof Icons !== "undefined" && Icons) || {};
const Btn = K.Button || ((p) => <button {...p} />);
const Inp = K.Input || ((p) => <input {...p} />);
const Lbl = K.Label || ((p) => <label {...p} />);
const Chk = K.Checkbox || ((p) => <input type="checkbox" {...p} />);
const TabStrip = K.Tabs || (() => null);
const Ic = (n) => ICO[n] || (() => null);
const AlertIcon = Ic("AlertCircle");
const OkIcon = Ic("CheckCircle");
const BackIcon = Ic("ArrowLeft");
const CloseIcon = Ic("X");

const ACCOUNT = { email: "lena.koch@fastmail.de" };
const SHEET = [
  { id: "ph_4821", user: "@aino.k", caption: "Harbour fog, 06:40" },
  { id: "ph_4803", user: "@tomas.bruun", caption: "Tram window, Lisboa" },
  { id: "ph_4790", user: "@ruth.adeyemi", caption: "Kitchen light, Sunday" },
];

const CSS = `
.gl-focus:focus-visible { outline: 2px solid var(--gl-accent); outline-offset: 2px; }
.gl-in { transition: box-shadow 200ms cubic-bezier(.2,.8,.2,1), background-color 200ms cubic-bezier(.2,.8,.2,1); }
.gl-in:hover { box-shadow: var(--gl-ring-strong); }
.gl-in:focus { box-shadow: 0 0 0 1px var(--gl-accent) inset, 0 0 0 3px rgba(125,114,96,.22); outline: none; }
.gl-primary { transition: background-color 200ms cubic-bezier(.2,.8,.2,1), transform 200ms cubic-bezier(.2,.8,.2,1); }
.gl-primary:hover:not(:disabled) { background-color: var(--gl-primary-hover) !important; }
.gl-primary:active:not(:disabled) { transform: translateY(1px); }
.gl-primary:disabled { opacity: .55; cursor: not-allowed; }
.gl-quiet { transition: color 200ms cubic-bezier(.2,.8,.2,1), box-shadow 200ms cubic-bezier(.2,.8,.2,1); }
.gl-quiet:hover { color: var(--gl-fg) !important; }
.gl-enter { animation: glIn 250ms cubic-bezier(.2,.8,.2,1) both; }
@keyframes glIn { from { opacity: 0; transform: translateY(6px); } to { opacity: 1; transform: none; } }
@media (prefers-reduced-motion: reduce) {
  .gl-enter { animation: none; }
  .gl-primary, .gl-in, .gl-quiet { transition-duration: 1ms; }
}
`;

// Defined once at module scope (not inside Screen's render) so React keeps the same
// component identity across renders: an input nested inside a function that is redefined
// on every render is a new element type each time, which makes React unmount and remount
// it - and any element it contains - dropping focus and the in-progress keystroke (AC-057).
function Field({ id, label, hint, error, children }) {
  return (
    <div style={{ display: "grid", gap: "6px" }}>
      <Lbl htmlFor={id} className="text-[12px] font-semibold" style={{ color: brand.primaryColor }}>
        {label}
      </Lbl>
      {hint ? (
        <p className="text-[11px] leading-[1.5]" style={{ color: brand.neutralColor }}>
          {hint}
        </p>
      ) : null}
      {children}
      {error ? (
        <p
          id={id + "-error"}
          className="flex items-start gap-[6px] text-[12px] font-medium leading-[1.5]"
          style={{ color: brand.primaryColor }}
        >
          <AlertIcon className="mt-[2px] h-[13px] w-[13px] shrink-0" aria-hidden="true" />
          <span>{error}</span>
        </p>
      ) : null}
    </div>
  );
}

function Notice({ active, onDismiss }) {
  if (!active) return null;
  const NIcon = active.Icon;
  const muted = { color: brand.neutralColor };
  return (
    <div
      className="gl-enter flex items-start gap-[10px] rounded-[8px] p-[12px]"
      role="status"
      aria-live="polite"
      style={{ backgroundColor: "rgba(125,114,96,0.16)", boxShadow: "var(--gl-ring)" }}
    >
      <NIcon className="mt-[1px] h-[14px] w-[14px] shrink-0" aria-hidden="true" />
      <div className="min-w-0 flex-1">
        <p className="text-[12px] font-semibold">{active.word}</p>
        <p className="mt-[6px] text-[12px] leading-[1.55]" style={muted}>
          {active.text}
        </p>
        {active.action ? (
          <button
            type="button"
            onClick={active.action.on}
            className="gl-focus gl-quiet mt-[10px] rounded-[8px] px-[10px] py-[8px] text-[12px] font-semibold"
            style={{
              color: brand.primaryColor,
              backgroundColor: "rgba(255,255,255,0.6)",
              boxShadow: "var(--gl-ring)",
            }}
          >
            {active.action.label}
          </button>
        ) : null}
      </div>
      <button
        type="button"
        onClick={onDismiss}
        aria-label="Dismiss this message"
        className="gl-focus gl-quiet -mr-[6px] -mt-[6px] flex h-[44px] w-[44px] items-center justify-center rounded-[8px]"
        style={muted}
      >
        <CloseIcon className="h-[14px] w-[14px]" aria-hidden="true" />
      </button>
    </div>
  );
}

const primaryStyle = {
  width: "100%",
  height: "44px",
  fontSize: "13px",
  fontWeight: 600,
  borderRadius: "8px",
  backgroundColor: "#2563EB",
  color: brand.backgroundColor,
  border: "none",
};

function SubmitButton({ busy, label, loading }) {
  return (
    <Btn type="submit" disabled={busy} className="gl-primary gl-focus" style={primaryStyle}>
      {busy ? loading : label}
    </Btn>
  );
}

function BackRow({ label, onClick }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="gl-focus gl-quiet flex h-[44px] items-center gap-[6px] rounded-[8px] text-[12px] font-semibold"
      style={{ color: brand.neutralColor }}
    >
      <BackIcon className="h-[13px] w-[13px]" aria-hidden="true" />
      {label}
    </button>
  );
}

export default function Screen() {
  const navigate = useNavigate();
  const location = useLocation();
  // The verification link lands here as /auth?token=... . A token in the URL means the
  // screen's first job, before anything else renders, is to consume it against the API.
  const verifyToken = React.useMemo(
    () => new URLSearchParams(location.search).get("token"),
    // Read once, at mount: a token already consumed should not re-trigger a second
    // call if the URL is otherwise unchanged while the screen is open.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );
  // The reset link lands here as /auth?reset_token=... (a separate query key from the
  // verification link's `token`, so the two flows never collide on the same URL shape).
  // There is no endpoint to check a reset token on its own - only POST /auth/password/reset,
  // which also sets the password - so AC-011's "link no longer valid" message is shown
  // once the user submits a new password against it, not before.
  const resetToken = React.useMemo(
    () => new URLSearchParams(location.search).get("reset_token"),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );
  const [mode, setMode] = React.useState(
    verifyToken ? "checking" : resetToken ? "reset" : "signin",
  );
  const [busy, setBusy] = React.useState(false);
  const [errors, setErrors] = React.useState({});
  const [formError, setFormError] = React.useState("");
  const [signin, setSignin] = React.useState({ email: ACCOUNT.email, password: "" });
  const [signup, setSignup] = React.useState({ username: "", email: "", password: "", age: false });
  const [forgotEmail, setForgotEmail] = React.useState("");
  const [resendEmail, setResendEmail] = React.useState("");
  const [newPass, setNewPass] = React.useState({ password: "", confirm: "" });
  const [notice, setNotice] = React.useState(null);
  const [resends, setResends] = React.useState(0);
  const [pending, setPending] = React.useState("");
  const timer = React.useRef(null);
  const headingRef = React.useRef(null);
  const first = React.useRef(true);

  React.useEffect(() => () => clearTimeout(timer.current), []);
  React.useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    if (headingRef.current) headingRef.current.focus();
  }, [mode]);

  // AC-004 / AC-005: a link opened while it is still valid marks the email verified;
  // one that has expired or was already used is reported as no longer valid, with a
  // way to ask for a fresh one.
  React.useEffect(() => {
    if (!verifyToken) return;
    let cancelled = false;
    (async () => {
      try {
        const { data, response } = await api.GET("/auth/verify", {
          params: { query: { token: verifyToken } },
        });
        if (cancelled) return;
        if (response.status === 200) {
          setPending(data?.email ?? "");
          setNotice(null);
          setMode("verified");
        } else if (response.status === 410) {
          setNotice({ kind: "link-expired", email: "" });
          setMode("signin");
        } else {
          setNotice({ kind: "link-invalid", email: "" });
          setMode("signin");
        }
      } catch {
        if (!cancelled) {
          setNotice({ kind: "link-invalid", email: "" });
          setMode("signin");
        }
      }
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const vars = {
    "--gl-fg": brand.primaryColor,
    "--gl-muted": brand.neutralColor,
    "--gl-accent": brand.accentColor,
    "--gl-bg": brand.backgroundColor,
    "--gl-neutral": brand.neutralColor,
    "--gl-primary-hover": "#1D4ED8",
    "--gl-ring": "rgba(28, 24, 18, 0.13) 0px 0px 0px 1px inset",
    "--gl-ring-strong": "rgba(28, 24, 18, 0.28) 0px 0px 0px 1px inset",
    fontFamily: brand.fontBody,
    backgroundColor: brand.backgroundColor,
    color: brand.primaryColor,
  };
  const ring = { boxShadow: "var(--gl-ring)" };
  const muted = { color: brand.neutralColor };
  const inputStyle = {
    width: "100%",
    height: "44px",
    padding: "0 12px",
    fontSize: "14px",
    borderRadius: "8px",
    border: "none",
    backgroundColor: "rgba(255,255,255,0.72)",
    color: brand.primaryColor,
    boxShadow: "var(--gl-ring)",
    fontVariantNumeric: "tabular-nums",
  };
  const go = (next) => {
    setErrors({});
    setFormError("");
    setMode(next);
  };
  const isEmail = (v) => /^\S+@\S+\.\S+$/.test(String(v).trim());

  // AC-006 / AC-007: the generic error below is shown for any failure, whether the
  // email or the password was wrong, exactly as NFR-003 requires - it never says which.
  const submitSignin = async (e) => {
    e.preventDefault();
    const errs = {};
    if (!isEmail(signin.email)) errs.email = "Enter your email address, like name@example.com.";
    if (!signin.password) errs.password = "Enter your password.";
    setErrors(errs);
    setFormError("");
    if (Object.keys(errs).length) return;

    setBusy(true);
    try {
      const { data, response } = await api.POST("/auth/login", {
        body: { email: signin.email.trim(), password: signin.password },
      });
      if (response.status === 200 && data?.token) {
        setSessionToken(data.token);
        navigate("feed");
      } else if (response.status === 403) {
        // AC-053: a banned account is told so distinctly, not left behind the generic
        // "that email and password don't match" message AC-007 uses for everything else.
        setFormError("This account has been banned. Contact support if you think this is wrong.");
      } else {
        setFormError(
          "That email and password don't match an account. Check for a typo, or reset your password.",
        );
      }
    } catch {
      setFormError(
        "That email and password don't match an account. Check for a typo, or reset your password.",
      );
    } finally {
      setBusy(false);
    }
  };

  const submitSignup = async (e) => {
    e.preventDefault();
    const errs = {};
    const u = signup.username.trim().toLowerCase();
    if (!/^[a-z0-9._]{3,20}$/.test(u))
      errs.username = "Usernames are 3 to 20 characters: letters, numbers, dots and underscores.";
    if (!isEmail(signup.email)) errs.email = "Enter your email address, like name@example.com.";
    if (signup.password.length < 8 || !/\d/.test(signup.password))
      errs.password = "Use at least 8 characters, including one number.";
    if (!signup.age)
      errs.age = "The minimum age to sign up is 13. Tick the box to confirm you are 13 or older.";
    setErrors(errs);
    setFormError("");
    if (Object.keys(errs).length) return;

    setBusy(true);
    try {
      const { response, error } = await api.POST("/auth/signup", {
        body: {
          email: signup.email.trim(),
          username: u,
          password: signup.password,
          age_confirmed: signup.age,
        },
      });
      // The response body can only be read once; openapi-fetch already parsed it into
      // `error` above, so that is read directly rather than re-parsing a consumed
      // response body (which throws and was silently discarded here before).
      const detail = String(error?.detail || "");
      if (response.status === 201) {
        setPending(signup.email.trim());
        setResends(0);
        setMode("check-email");
      } else if (response.status === 409) {
        if (detail.toLowerCase().includes("username")) {
          setErrors({ username: "@" + u + " is taken. Try another one." });
        } else {
          setErrors({
            email: "An account already uses this email. Sign in instead, or reset the password.",
          });
        }
      } else if (response.status === 422) {
        if (detail.toLowerCase().includes("13") || detail.toLowerCase().includes("age")) {
          setErrors({
            age: "The minimum age to sign up is 13. Tick the box to confirm you are 13 or older.",
          });
        } else {
          setErrors({ password: "Use at least 8 characters, including one number." });
        }
      } else {
        setFormError("Something went wrong creating your account. Try again.");
      }
    } catch {
      setFormError("Something went wrong creating your account. Try again.");
    } finally {
      setBusy(false);
    }
  };

  // AC-009: the request is emailed to the address if it is registered, but the response
  // never says whether it was - the same "if this address has an account" message is
  // shown whether the call succeeds or the address is unknown to the API.
  const submitForgot = async (e) => {
    e.preventDefault();
    if (!isEmail(forgotEmail)) {
      setErrors({ forgot: "Enter the email address on your account." });
      return;
    }
    setErrors({});
    setFormError("");
    setBusy(true);
    try {
      const { response } = await api.POST("/auth/password/forgot", {
        body: { email: forgotEmail.trim() },
      });
      if (response.status === 200) {
        setMode("reset-sent");
      } else {
        setFormError("Something went wrong sending the reset link. Try again.");
      }
    } catch {
      setFormError("Something went wrong sending the reset link. Try again.");
    } finally {
      setBusy(false);
    }
  };

  // AC-010 / AC-011: a valid, unused, unexpired token updates the stored password hash
  // (NFR-001) and revokes existing sessions; a token that has expired or was already
  // used is reported as no longer valid, with a way to request a new one.
  const submitReset = async (e) => {
    e.preventDefault();
    const errs = {};
    if (newPass.password.length < 8 || !/\d/.test(newPass.password))
      errs.np = "Use at least 8 characters, including one number.";
    if (newPass.confirm !== newPass.password) errs.nc = "The two passwords don't match yet.";
    setErrors(errs);
    if (Object.keys(errs).length) return;

    setBusy(true);
    try {
      const { response } = await api.POST("/auth/password/reset", {
        body: { token: resetToken || "", new_password: newPass.password },
      });
      setNewPass({ password: "", confirm: "" });
      if (response.status === 200) {
        setNotice({ kind: "reset-done" });
        setMode("signin");
      } else if (response.status === 410) {
        setNotice({ kind: "reset-link-expired" });
        setMode("signin");
      } else {
        setNotice({ kind: "reset-link-invalid" });
        setMode("signin");
      }
    } catch {
      setFormError("Something went wrong saving your password. Try again.");
    } finally {
      setBusy(false);
    }
  };

  const resend = () => {
    const n = resends + 1;
    setResends(n);
    if (n > 2) setFormError("That's three links in a row. Wait 10 minutes, then ask again.");
    else setFormError("");
  };

  const submitResendVerification = async (e) => {
    e.preventDefault();
    if (!isEmail(resendEmail)) {
      setErrors({ resend: "Enter the email address on your account." });
      return;
    }
    setErrors({});
    setFormError("");
    setBusy(true);
    try {
      const { response } = await api.POST("/auth/verify/resend", {
        body: { email: resendEmail.trim() },
      });
      if (response.status === 200) {
        setNotice({ kind: "sent", email: resendEmail.trim() });
        setResendEmail("");
        go("signin");
      } else {
        setErrors({
          resend: "We couldn't send a new link for that address. Check it and try again.",
        });
      }
    } catch {
      setErrors({
        resend: "We couldn't send a new link for that address. Check it and try again.",
      });
    } finally {
      setBusy(false);
    }
  };

  const noticeCopy = {
    "link-expired": {
      Icon: AlertIcon,
      word: "Link expired",
      text: "That verification link has expired or was already used. Links are good for 24 hours.",
      action: {
        label: "Send a new link",
        on: () => go("resend-verification"),
      },
    },
    "link-invalid": {
      Icon: AlertIcon,
      word: "Link not valid",
      text: "That verification link isn't valid. Request a new one below.",
      action: {
        label: "Send a new link",
        on: () => go("resend-verification"),
      },
    },
    sent: {
      Icon: OkIcon,
      word: "Sent",
      text: "A new verification link is on its way to " + (notice?.email || "") + ".",
    },
    "reset-done": {
      Icon: OkIcon,
      word: "Password updated",
      text: "Your password is saved and your other sessions were signed out. Sign in to continue.",
    },
    "reset-link-expired": {
      Icon: AlertIcon,
      word: "Link expired",
      text: "That reset link has expired or was already used. Reset links are good for 60 minutes.",
      action: {
        label: "Send a new link",
        on: () => go("forgot"),
      },
    },
    "reset-link-invalid": {
      Icon: AlertIcon,
      word: "Link not valid",
      text: "That reset link isn't valid. Request a new one below.",
      action: {
        label: "Send a new link",
        on: () => go("forgot"),
      },
    },
  };
  const active = notice ? noticeCopy[notice.kind] : null;

  const titles = {
    signin: ["Sign in to Grainline", "Your feed, in the order things were posted."],
    signup: ["Create your account", "Free, 13 and over, no algorithm sorting your photos."],
    forgot: ["Reset your password", "We'll email a link that works once, for 60 minutes."],
    "reset-sent": ["Check your inbox", "Reset links expire after 60 minutes."],
    reset: ["Choose a new password", "Signing in again everywhere else happens automatically."],
    "check-email": ["Confirm your email", "One link, then your profile is live."],
    verified: ["Email confirmed", "Your account is ready to use."],
    checking: ["Confirming your email", "This only takes a moment."],
    "resend-verification": [
      "Get a new verification link",
      "We'll email a link that works once, for 24 hours.",
    ],
  };
  const [title, sub] = titles[mode];

  return (
    <div className="min-h-screen w-full" style={vars}>
      <style>{CSS}</style>
      <div className="flex min-h-screen flex-col lg:flex-row">
        <aside
          className="shrink-0 px-[22px] py-[22px] lg:fixed lg:inset-y-0 lg:left-0 lg:w-[340px] lg:px-[22px] lg:py-[48px]"
          style={{ backgroundColor: brand.primaryColor, color: brand.backgroundColor }}
        >
          <div className="flex h-full flex-col gap-[22px]">
            <div>
              <p
                className="text-[20px] font-semibold tracking-[-0.01em]"
                style={{ fontFamily: brand.fontHeading }}
              >
                {PRODUCT}
              </p>
              <p
                className="mt-[10px] max-w-[280px] text-[13px] leading-[1.6]"
                style={{ color: "rgba(236,229,214,0.72)" }}
              >
                A quiet place to post photographs and follow the people who make them.
              </p>
            </div>

            <div className="hidden lg:block">
              <div
                className="rounded-[8px] p-[6px]"
                style={{ backgroundColor: "rgba(236,229,214,0.07)" }}
              >
                <div
                  className="h-[8px] w-full"
                  aria-hidden="true"
                  style={{
                    background:
                      "repeating-linear-gradient(to right, " +
                      brand.backgroundColor +
                      " 0 5px, transparent 5px 13px)",
                    opacity: 0.3,
                  }}
                />
                <ul className="my-[6px] grid grid-cols-3 gap-[6px]">
                  {SHEET.map((p, i) => (
                    <li
                      key={p.id}
                      className="aspect-square rounded-[8px]"
                      style={{
                        background:
                          "linear-gradient(" +
                          (140 + i * 25) +
                          "deg, " +
                          brand.accentColor +
                          " 0%, " +
                          brand.neutralColor +
                          " " +
                          (45 + i * 8) +
                          "%, " +
                          brand.primaryColor +
                          " 100%)",
                        boxShadow: "rgba(236,229,214,0.18) 0px 0px 0px 1px inset",
                      }}
                    >
                      <span className="sr-only">{p.caption + " by " + p.user}</span>
                    </li>
                  ))}
                </ul>
                <div
                  className="h-[8px] w-full"
                  aria-hidden="true"
                  style={{
                    background:
                      "repeating-linear-gradient(to right, " +
                      brand.backgroundColor +
                      " 0 5px, transparent 5px 13px)",
                    opacity: 0.3,
                  }}
                />
              </div>
              <h2
                className="mt-[14px] text-[11px] font-semibold uppercase tracking-[0.08em]"
                style={{ color: "rgba(236,229,214,0.6)" }}
              >
                Posted in the last hour
              </h2>
              <ul className="mt-[10px] space-y-[8px]">
                {SHEET.map((p) => (
                  <li
                    key={p.id}
                    className="text-[12px] leading-[1.5]"
                    style={{ color: "rgba(236,229,214,0.82)" }}
                  >
                    <span className="font-semibold" style={{ color: brand.backgroundColor }}>
                      {p.user}
                    </span>
                    <span className="px-[6px]" aria-hidden="true">
                      /
                    </span>
                    {p.caption}
                  </li>
                ))}
              </ul>
            </div>

            <p
              className="mt-auto hidden text-[11px] leading-[1.6] lg:block"
              style={{ color: "rgba(236,229,214,0.55)" }}
            >
              Free to join. 13 and over. We email you about verification and password resets only.
            </p>
          </div>
        </aside>

        <main className="flex flex-1 justify-center px-[14px] py-[22px] lg:ml-[340px] lg:px-[22px] lg:py-[48px]">
          <div className="w-full max-w-[440px]">
            <h1
              ref={headingRef}
              tabIndex={-1}
              className="gl-focus text-[20px] font-semibold tracking-[-0.01em]"
              style={{ fontFamily: brand.fontHeading }}
            >
              {title}
            </h1>
            <p className="mt-[8px] text-[13px] leading-[1.6]" style={muted}>
              {sub}
            </p>

            <div className="mt-[14px] space-y-[14px]">
              <Notice active={active} onDismiss={() => setNotice(null)} />

              <div
                className="rounded-[8px] p-[22px]"
                style={{ backgroundColor: "rgba(255,255,255,0.55)", ...ring }}
              >
                {(mode === "signin" || mode === "signup") && (
                  <div className="mb-[14px]">
                    <TabStrip
                      tabs={[
                        { key: "signin", label: "Sign in" },
                        { key: "signup", label: "Create account" },
                      ]}
                      active={mode}
                      onChange={(k) => go(k)}
                    />
                  </div>
                )}

                {formError && mode !== "check-email" ? (
                  <div
                    className="gl-enter mb-[14px] flex items-start gap-[10px] rounded-[8px] p-[12px]"
                    role="alert"
                    style={{ backgroundColor: "rgba(125,114,96,0.2)", boxShadow: "var(--gl-ring)" }}
                  >
                    <AlertIcon className="mt-[1px] h-[14px] w-[14px] shrink-0" aria-hidden="true" />
                    <p className="text-[12px] font-medium leading-[1.55]">{formError}</p>
                  </div>
                ) : null}

                {mode === "signin" && (
                  <form onSubmit={submitSignin} noValidate className="space-y-[14px]">
                    <Field id="signin-email" label="Email address" error={errors.email}>
                      <Inp
                        id="signin-email"
                        type="email"
                        autoComplete="email"
                        className="gl-in gl-focus"
                        style={inputStyle}
                        value={signin.email}
                        aria-invalid={errors.email ? "true" : undefined}
                        aria-describedby={errors.email ? "signin-email-error" : undefined}
                        onChange={(e) => setSignin({ ...signin, email: e.target.value })}
                      />
                    </Field>
                    <Field id="signin-password" label="Password" error={errors.password}>
                      <Inp
                        id="signin-password"
                        type="password"
                        autoComplete="current-password"
                        className="gl-in gl-focus"
                        style={inputStyle}
                        value={signin.password}
                        aria-invalid={errors.password ? "true" : undefined}
                        aria-describedby={errors.password ? "signin-password-error" : undefined}
                        onChange={(e) => setSignin({ ...signin, password: e.target.value })}
                      />
                    </Field>
                    <SubmitButton busy={busy} label="Sign in" loading="Signing in..." />
                    <button
                      type="button"
                      onClick={() => {
                        setForgotEmail(signin.email);
                        go("forgot");
                      }}
                      className="gl-focus gl-quiet h-[44px] w-full rounded-[8px] text-[12px] font-semibold"
                      style={muted}
                    >
                      Forgot your password?
                    </button>
                  </form>
                )}

                {mode === "signup" && (
                  <form onSubmit={submitSignup} noValidate className="space-y-[14px]">
                    <Field
                      id="su-username"
                      label="Username"
                      hint="3 to 20 characters. People find you at grainline.app/@yourname."
                      error={errors.username}
                    >
                      <Inp
                        id="su-username"
                        className="gl-in gl-focus"
                        style={inputStyle}
                        value={signup.username}
                        autoComplete="username"
                        aria-invalid={errors.username ? "true" : undefined}
                        aria-describedby={errors.username ? "su-username-error" : undefined}
                        onChange={(e) => setSignup({ ...signup, username: e.target.value })}
                      />
                    </Field>
                    <Field
                      id="su-email"
                      label="Email address"
                      hint="We send one verification link here."
                      error={errors.email}
                    >
                      <Inp
                        id="su-email"
                        type="email"
                        className="gl-in gl-focus"
                        style={inputStyle}
                        value={signup.email}
                        autoComplete="email"
                        aria-invalid={errors.email ? "true" : undefined}
                        aria-describedby={errors.email ? "su-email-error" : undefined}
                        onChange={(e) => setSignup({ ...signup, email: e.target.value })}
                      />
                    </Field>
                    <Field
                      id="su-password"
                      label="Password"
                      hint="At least 8 characters, including one number."
                      error={errors.password}
                    >
                      <Inp
                        id="su-password"
                        type="password"
                        className="gl-in gl-focus"
                        style={inputStyle}
                        value={signup.password}
                        autoComplete="new-password"
                        aria-invalid={errors.password ? "true" : undefined}
                        aria-describedby={errors.password ? "su-password-error" : undefined}
                        onChange={(e) => setSignup({ ...signup, password: e.target.value })}
                      />
                    </Field>
                    <div style={{ display: "grid", gap: "6px" }}>
                      <div className="flex items-start gap-[10px]">
                        <Chk
                          id="su-age"
                          checked={signup.age}
                          aria-describedby={errors.age ? "su-age-error" : undefined}
                          className="gl-focus mt-[2px]"
                          onChange={(e) => {
                            const v =
                              typeof e === "boolean"
                                ? e
                                : e && e.target
                                  ? e.target.checked
                                  : !signup.age;
                            setSignup({ ...signup, age: v });
                          }}
                        />
                        <Lbl
                          htmlFor="su-age"
                          className="text-[12px] font-medium leading-[1.55]"
                          style={{ color: brand.primaryColor }}
                        >
                          I am 13 years old or older.
                        </Lbl>
                      </div>
                      {errors.age ? (
                        <p
                          id="su-age-error"
                          className="flex items-start gap-[6px] text-[12px] font-medium leading-[1.5]"
                        >
                          <AlertIcon
                            className="mt-[2px] h-[13px] w-[13px] shrink-0"
                            aria-hidden="true"
                          />
                          <span>{errors.age}</span>
                        </p>
                      ) : null}
                    </div>
                    <p className="text-[11px] leading-[1.6]" style={muted}>
                      Creating an account means you accept the Grainline{" "}
                      <button
                        type="button"
                        data-testid="privacy-policy-link"
                        onClick={() => navigate("profile")}
                        className="gl-focus gl-quiet font-semibold underline underline-offset-[3px]"
                        style={{ color: brand.primaryColor }}
                      >
                        privacy notice
                      </button>{" "}
                      and community rules, printed in full on the settings page.
                    </p>
                    <PrivacyNotice
                      className="text-[11px] leading-[1.6]"
                      buttonClassName="gl-focus gl-quiet font-semibold underline underline-offset-[3px]"
                      buttonStyle={{ color: brand.primaryColor }}
                      textStyle={{ marginTop: "8px" }}
                    />
                    <SubmitButton
                      busy={busy}
                      label="Create account"
                      loading="Creating account..."
                    />
                  </form>
                )}

                {mode === "check-email" && (
                  <div className="gl-enter space-y-[14px]">
                    <p className="text-[13px] leading-[1.6]">
                      We sent a link to <strong>{pending}</strong>. Open it within 24 hours to
                      finish setting up
                      {" @"}
                      {signup.username.trim().toLowerCase()}.
                    </p>
                    {formError ? (
                      <p
                        className="flex items-start gap-[6px] text-[12px] font-medium leading-[1.55]"
                        role="alert"
                      >
                        <AlertIcon
                          className="mt-[2px] h-[13px] w-[13px] shrink-0"
                          aria-hidden="true"
                        />
                        <span>{formError}</span>
                      </p>
                    ) : resends > 0 ? (
                      <p
                        className="flex items-start gap-[6px] text-[12px] font-medium leading-[1.55]"
                        role="status"
                      >
                        <OkIcon
                          className="mt-[2px] h-[13px] w-[13px] shrink-0"
                          aria-hidden="true"
                        />
                        <span>Another link is on its way. The older ones stop working.</span>
                      </p>
                    ) : null}
                    <Btn
                      type="button"
                      onClick={() => go("verified")}
                      className="gl-primary gl-focus"
                      style={primaryStyle}
                    >
                      I've confirmed my email
                    </Btn>
                    <div className="flex flex-wrap items-center gap-[10px]">
                      <button
                        type="button"
                        onClick={resend}
                        disabled={resends > 2}
                        className="gl-focus gl-quiet h-[44px] rounded-[8px] px-[12px] text-[12px] font-semibold disabled:opacity-50"
                        style={{
                          ...muted,
                          backgroundColor: "rgba(255,255,255,0.6)",
                          boxShadow: "var(--gl-ring)",
                        }}
                      >
                        Send the link again
                      </button>
                      <button
                        type="button"
                        onClick={() => go("signup")}
                        className="gl-focus gl-quiet h-[44px] rounded-[8px] text-[12px] font-semibold"
                        style={muted}
                      >
                        Use a different email
                      </button>
                    </div>
                  </div>
                )}

                {mode === "verified" && (
                  <div className="gl-enter space-y-[14px]">
                    <p className="flex items-start gap-[10px] text-[13px] leading-[1.6]">
                      <OkIcon className="mt-[2px] h-[15px] w-[15px] shrink-0" aria-hidden="true" />
                      <span>
                        <strong>{pending}</strong> is verified. Sign in to open your feed and post
                        your first photo.
                      </span>
                    </p>
                    <Btn
                      type="button"
                      className="gl-primary gl-focus"
                      style={primaryStyle}
                      onClick={() => {
                        setSignin({ email: pending, password: "" });
                        setNotice(null);
                        go("signin");
                      }}
                    >
                      Go to sign in
                    </Btn>
                  </div>
                )}

                {mode === "checking" && (
                  <p
                    className="gl-enter text-[13px] leading-[1.6]"
                    role="status"
                    aria-live="polite"
                  >
                    Confirming your email…
                  </p>
                )}

                {mode === "resend-verification" && (
                  <form onSubmit={submitResendVerification} noValidate className="space-y-[14px]">
                    <Field
                      id="resend-email"
                      label="Email address"
                      hint="The address you signed up with."
                      error={errors.resend}
                    >
                      <Inp
                        id="resend-email"
                        type="email"
                        autoComplete="email"
                        className="gl-in gl-focus"
                        style={inputStyle}
                        value={resendEmail}
                        aria-invalid={errors.resend ? "true" : undefined}
                        aria-describedby={errors.resend ? "resend-email-error" : undefined}
                        onChange={(e) => setResendEmail(e.target.value)}
                      />
                    </Field>
                    <SubmitButton busy={busy} label="Send verification link" loading="Sending..." />
                    <BackRow label="Back to sign in" onClick={() => go("signin")} />
                  </form>
                )}

                {mode === "forgot" && (
                  <form onSubmit={submitForgot} noValidate className="space-y-[14px]">
                    <Field
                      id="forgot-email"
                      label="Email address"
                      hint="The address you signed up with."
                      error={errors.forgot}
                    >
                      <Inp
                        id="forgot-email"
                        type="email"
                        autoComplete="email"
                        className="gl-in gl-focus"
                        style={inputStyle}
                        value={forgotEmail}
                        aria-invalid={errors.forgot ? "true" : undefined}
                        aria-describedby={errors.forgot ? "forgot-email-error" : undefined}
                        onChange={(e) => setForgotEmail(e.target.value)}
                      />
                    </Field>
                    <SubmitButton
                      busy={busy}
                      label="Email me a reset link"
                      loading="Sending link..."
                    />
                    <BackRow label="Back to sign in" onClick={() => go("signin")} />
                  </form>
                )}

                {mode === "reset-sent" && (
                  <div className="gl-enter space-y-[14px]">
                    <p className="text-[13px] leading-[1.6]">
                      If <strong>{forgotEmail.trim()}</strong> has a Grainline account, a reset link
                      is on the way. It works once and expires after 60 minutes.
                    </p>
                    <div className="flex flex-wrap items-center gap-[10px]">
                      <button
                        type="button"
                        onClick={() => go("forgot")}
                        className="gl-focus gl-quiet h-[44px] rounded-[8px] px-[12px] text-[12px] font-semibold"
                        style={{
                          ...muted,
                          backgroundColor: "rgba(255,255,255,0.6)",
                          boxShadow: "var(--gl-ring)",
                        }}
                      >
                        Send to another address
                      </button>
                      <BackRow label="Back to sign in" onClick={() => go("signin")} />
                    </div>
                  </div>
                )}

                {mode === "reset" && (
                  <form onSubmit={submitReset} noValidate className="space-y-[14px]">
                    <Field
                      id="np"
                      label="New password"
                      hint="At least 8 characters, including one number."
                      error={errors.np}
                    >
                      <Inp
                        id="np"
                        type="password"
                        autoComplete="new-password"
                        className="gl-in gl-focus"
                        style={inputStyle}
                        value={newPass.password}
                        aria-invalid={errors.np ? "true" : undefined}
                        aria-describedby={errors.np ? "np-error" : undefined}
                        onChange={(e) => setNewPass({ ...newPass, password: e.target.value })}
                      />
                    </Field>
                    <Field id="nc" label="New password again" error={errors.nc}>
                      <Inp
                        id="nc"
                        type="password"
                        autoComplete="new-password"
                        className="gl-in gl-focus"
                        style={inputStyle}
                        value={newPass.confirm}
                        aria-invalid={errors.nc ? "true" : undefined}
                        aria-describedby={errors.nc ? "nc-error" : undefined}
                        onChange={(e) => setNewPass({ ...newPass, confirm: e.target.value })}
                      />
                    </Field>
                    <SubmitButton
                      busy={busy}
                      label="Save new password"
                      loading="Saving password..."
                    />
                    <BackRow label="Back to sign in" onClick={() => go("signin")} />
                  </form>
                )}
              </div>

              <p className="text-[12px] leading-[1.6]" style={muted}>
                Just looking?{" "}
                <button
                  type="button"
                  onClick={() => navigate("discover")}
                  className="gl-focus gl-quiet rounded-[8px] font-semibold underline underline-offset-[3px]"
                  style={{ color: brand.primaryColor }}
                >
                  Browse public photos on Discover
                </button>
                . Following, liking and posting need an account.
              </p>
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}

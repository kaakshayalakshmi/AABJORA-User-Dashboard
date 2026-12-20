import { useState, type FormEvent } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { ArrowRight, Eye, EyeOff } from "lucide-react";
import { usePortal } from "./context";
import { api, describe, type Member } from "./model";

const titles: Record<string, string> = {
  login: "Welcome back",
  register: "Create your account",
  forgot: "Forgot password?",
  reset: "Set a new password",
};
export function Auth({ page }: { page: string }) {
  const nav = useNavigate(),
    loc = useLocation();
  const { updateUser, refresh, notify } = usePortal();
  const [visible, reveal] = useState(false),
    [error, err] = useState(""),
    [success, set] = useState(""),
    [busy, wait] = useState(false);
  const register = page === "register",
    reset = page === "reset",
    forgot = page === "forgot";
  const state = loc.state;
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    err("");
    set("");
    const data = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;
    if (
      (register || reset) &&
      (!/\p{L}/u.test(data.password) ||
        !/[0-9]/.test(data.password) ||
        new TextEncoder().encode(data.password).length > 72)
    ) {
      err("Use a letter and a number, up to 72 bytes.");
      return;
    }
    if (reset && data.password !== data.confirm) {
      err("Your passwords don’t match.");
      return;
    }
    if (reset) {
      data.token = loc.hash.slice(1);
      delete data.confirm;
    }
    wait(true);
    try {
      if (forgot) {
        set((await api<{ message: string }>("/auth/forgot", "POST", data)).message);
        return;
      }
      if (reset) {
        await api("/auth/reset", "POST", data);
        notify("Password changed. Sign in again.");
        nav("/login", { replace: true });
        return;
      }
      const user = await api<Member>("/auth/" + page, "POST", data);
      updateUser(user);
      if (state?.save) {
        await api("/saved/" + Number(state.save), "PUT");
        notify("Opportunity saved.");
      }
      await refresh();
      nav(state?.next || (user.role === "ADMIN" ? "/admin" : "/dashboard"), { replace: true });
    } catch (e) {
      err(describe(e));
    } finally {
      wait(false);
    }
  }
  return (
    <section className="auth-page">
      <div className="wrap auth-layout">
        <div className="auth-visual">
          <img src="/flight.webp" alt="" />
          <h2>Keep your search in one place.</h2>
          <p>Save roles, follow deadlines and track your applications.</p>
        </div>
        <form className="box padded stack" onSubmit={submit}>
          <div>
            <h1>{titles[page]}</h1>
            <p>
              {forgot
                ? "Enter your registered email to request a reset link."
                : reset
                  ? "Choose a new password for your account."
                  : register
                    ? "Start saving opportunities and applying."
                    : "Sign in to your AABJORA account."}
            </p>
          </div>
          {register && (
            <label>
              Full name
              <input
                name="name"
                required
                maxLength={90}
                autoComplete="name"
                placeholder="Your full name"
              />
            </label>
          )}
          {!reset && (
            <label>
              Email address
              <input
                name="email"
                type="email"
                required
                maxLength={254}
                autoComplete="email"
                placeholder="you@example.com"
              />
            </label>
          )}
          {!forgot && (
            <div>
              <label htmlFor="password">{reset ? "New password" : "Password"}</label>
              <div className="password">
                <input
                  id="password"
                  type={visible ? "text" : "password"}
                  name="password"
                  autoComplete={register || reset ? "new-password" : "current-password"}
                  required
                  minLength={register || reset ? 10 : 1}
                  maxLength={72}
                  placeholder="Enter your password"
                />
                <button
                  type="button"
                  aria-label={visible ? "Hide password" : "Show password"}
                  className="icon"
                  onClick={() => reveal(!visible)}
                >
                  {visible ? <EyeOff /> : <Eye />}
                </button>
              </div>
              {register || reset ? (
                <small>At least 10 characters with a letter and a number.</small>
              ) : (
                <Link className="link" to="/forgot">
                  Forgot password?
                </Link>
              )}
            </div>
          )}
          {reset && (
            <label>
              Confirm password
              <input type="password" autoComplete="new-password" name="confirm" required />
            </label>
          )}
          {error && (
            <div role="alert" className="error">
              {error}
            </div>
          )}
          {success && (
            <div role="status" className="tip">
              {success}
            </div>
          )}
          <button className="btn" disabled={busy}>
            {busy
              ? "Please wait…"
              : forgot
                ? "Send reset link"
                : reset
                  ? "Reset password"
                  : register
                    ? "Create account"
                    : "Log in"}
            <ArrowRight size={18} />
          </button>
          <div className="center">
            {register ? "Already registered? " : page === "login" ? "New to AABJORA? " : ""}
            <Link className="link" state={state} to={page === "login" ? "/register" : "/login"}>
              {page === "login" ? "Create an account" : "Log in"}
            </Link>
          </div>
        </form>
      </div>
    </section>
  );
}

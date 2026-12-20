import { useState, type FormEvent } from "react";
import { Link, NavLink, useLocation } from "react-router-dom";
import {
  Bell,
  Bookmark,
  UserRound,
  BriefcaseBusiness,
  LayoutDashboard,
  ArrowRight,
  Paperclip,
  Download,
  Trash2,
  Check,
  Settings,
  ArrowUpRight,
} from "lucide-react";
import { usePortal } from "./context";
import {
  api,
  describe,
  progress,
  tags,
  dateText,
  phase,
  stages,
  type Stage,
  type Member,
  type Tracked,
} from "./model";
import { Card, Mark, Empty, Dialog } from "./ui";

function Profile() {
  const { user, updateUser, notify } = usePortal();
  const loc = useLocation();
  const [busy, setBusy] = useState(false),
    [error, fail] = useState("");
  const m = user!;
  async function save(method: string, body?: unknown) {
    setBusy(true);
    fail("");
    try {
      const value = await api<Member>(method === "PUT" ? "/me" : "/me/resume", method, body);
      updateUser(value);
      notify(
        method === "PUT"
          ? "Profile updated."
          : method === "POST"
            ? "Résumé uploaded."
            : "Résumé removed.",
      );
    } catch (e) {
      fail(describe(e));
    } finally {
      setBusy(false);
    }
  }
  function edit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    save("PUT", Object.fromEntries(new FormData(e.currentTarget)));
  }
  return (
    <div className="stack">
      <div className="row between">
        <h2>My profile</h2>
        <strong>{progress(m)}% complete</strong>
      </div>
      <progress max="100" value={progress(m)} aria-label="Profile completion" />
      <section className="box padded stack">
        <h3>Résumé</h3>
        <div className="row wrap-row">
          <label className="btn soft upload">
            <Paperclip size={17} />
            {m.hasResume ? "Replace PDF" : "Upload PDF"}
            <input
              type="file"
              aria-label="Upload PDF resume"
              accept="application/pdf"
              disabled={busy}
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (!file) return;
                if (file.size > 5 * 1024 * 1024 || file.type !== "application/pdf") {
                  fail("Choose a PDF up to 5 MB.");
                  return;
                }
                const data = new FormData();
                data.append("file", file);
                save("POST", data);
                e.target.value = "";
              }}
            />
          </label>
          {m.hasResume ? (
            <>
              <a href="/api/me/resume" className="btn outline">
                <Download size={16} />
                Download
              </a>
              <button
                disabled={busy}
                className="icon danger"
                aria-label="Remove resume"
                onClick={() => {
                  if (
                    confirm(
                      "Remove your résumé from your profile? Existing applications keep their copy.",
                    )
                  )
                    save("DELETE");
                }}
              >
                <Trash2 size={18} />
              </button>
            </>
          ) : (
            <small>PDF up to 5 MB</small>
          )}
        </div>
        {loc.state?.next && (
          <Link className="link" to={loc.state.next}>
            Return to opportunity <ArrowRight size={16} />
          </Link>
        )}
      </section>
      {error && (
        <div role="alert" className="error">
          {error}
        </div>
      )}
      <form className="box padded stack" onSubmit={edit}>
        <h3>Personal details</h3>
        <div className="form-grid">
          <label>
            Full name
            <input required maxLength={90} name="name" defaultValue={m.name} />
          </label>
          <label>
            Account email
            <input readOnly value={m.email} />
          </label>
          <label>
            City
            <input name="city" maxLength={120} placeholder="Chennai" defaultValue={m.city} />
          </label>
          <label>
            Headline
            <input
              name="headline"
              maxLength={150}
              placeholder="Computer science student"
              defaultValue={m.headline}
            />
          </label>
        </div>
        <label>
          Education
          <textarea
            name="education"
            maxLength={3000}
            defaultValue={m.education}
            placeholder="Degree, institution, year and grade"
          />
        </label>
        <label>
          Skills separated by commas
          <input
            name="skills"
            maxLength={600}
            defaultValue={m.skills}
            placeholder="Java, React, SQL"
          />
        </label>
        <label>
          Experience and projects
          <textarea
            name="experience"
            maxLength={4000}
            defaultValue={m.experience}
            placeholder="Describe a project, internship or previous role."
          />
        </label>
        <button className="btn" disabled={busy}>
          {busy ? "Saving…" : "Save changes"}
        </button>
      </form>
    </div>
  );
}

export function Timeline({ item }: { item: Tracked }) {
  return (
    <ol className="timeline">
      {item.history.map((step, i) => (
        <li key={i}>
          <Check size={13} />
          <div>
            <strong>{stages[step.stage]}</strong>
            <small>{dateText(step.changedAt)}</small>
          </div>
        </li>
      ))}
    </ol>
  );
}
function Applications() {
  const { tracked, refresh, notify } = usePortal();
  const [filter, set] = useState("");
  const [change, setChange] = useState<{ item: Tracked; next: Stage } | null>(null),
    [busy, wait] = useState(false);
  async function act() {
    if (!change) return;
    wait(true);
    const { item, next } = change;
    try {
      const path = "/applications/" + item.application.id;
      if (next === "WITHDRAWN") await api(path + "/withdraw", "POST");
      else await api(path + "/external", "PATCH", { stage: next });
      await refresh();
      setChange(null);
      notify("Application updated.");
    } catch (e) {
      setChange(null);
      notify(describe(e));
    } finally {
      wait(false);
    }
  }
  const items = tracked.filter((t) => !filter || t.application.stage === filter);
  return (
    <div className="stack">
      <div className="row between wrap-row">
        <h2>My applications</h2>
        <select aria-label="Filter status" value={filter} onChange={(e) => set(e.target.value)}>
          <option value="">All statuses</option>
          {Object.entries(stages).map(([key, value]) => (
            <option key={key} value={key}>
              {value}
            </option>
          ))}
        </select>
      </div>
      {!items.length && (
        <Empty title="No applications here yet">
          <Link className="link" to="/">
            Browse opportunities
          </Link>
        </Empty>
      )}
      {items.map((item) => {
        const a = item.application,
          active = a.stage === "SUBMITTED" || a.stage === "SHORTLISTED";
        return (
          <article className="box padded stack" key={a.id}>
            <div className="row wrap-row">
              <Mark company={a.company} />
              <div className="grow">
                <h3>{a.title}</h3>
                <small>
                  {a.company} · {a.kind}
                  {a.source === "Example" ? " · Practice" : ""}
                </small>
              </div>
              <span className="badge" data-kind={a.stage}>
                {stages[a.stage]}
              </span>
            </div>
            <Timeline item={item} />
            {a.link && (
              <small>
                Self-reported. Changes here only update your tracker.{" "}
                <a className="link" href={a.link} target="_blank" rel="noreferrer">
                  Open employer site <ArrowUpRight size={15} />
                </a>
              </small>
            )}
            {a.note && (
              <details>
                <summary>My application message</summary>
                <p>{a.note}</p>
              </details>
            )}
            <div className="row between wrap-row">
              {!a.archived ? (
                <Link className="link" to={"/opportunity/" + a.opportunityId}>
                  View listing
                </Link>
              ) : (
                <small>Listing removed</small>
              )}
              {active && a.link && (
                <select
                  aria-label="Record employer update"
                  value=""
                  onChange={(e) => setChange({ item, next: e.target.value as Stage })}
                >
                  <option value="" disabled>
                    Record update
                  </option>
                  {a.stage === "SUBMITTED" && <option value="SHORTLISTED">Shortlisted</option>}
                  <option value="ACCEPTED">Accepted</option>
                  <option value="REJECTED">Rejected</option>
                </select>
              )}
              {active && (
                <button
                  className="link danger"
                  onClick={() => setChange({ item, next: "WITHDRAWN" })}
                >
                  {a.link ? "Mark withdrawn" : "Withdraw"}
                </button>
              )}
            </div>
          </article>
        );
      })}
      {change && (
        <Dialog
          title={change.next === "WITHDRAWN" ? "Withdraw application?" : "Record status?"}
          close={() => setChange(null)}
        >
          <p>
            Change {change.item.application.title} to {stages[change.next].toLowerCase()}?{" "}
            {change.item.application.link
              ? "This only updates your personal tracker. Withdraw on the employer’s site separately."
              : "You won’t be able to reapply to this listing."}
          </p>
          <button className="btn" onClick={act} disabled={busy}>
            Confirm update
          </button>
        </Dialog>
      )}
    </div>
  );
}
function Inbox() {
  const { notices, refresh, notify } = usePortal();
  async function read() {
    try {
      await api("/notifications/read", "PUT");
      await refresh();
    } catch (e) {
      notify(describe(e));
    }
  }
  return (
    <div className="stack">
      <div className="row between">
        <h2>Notifications</h2>
        <button className="link" onClick={read}>
          Mark all read
        </button>
      </div>
      {!notices.length && (
        <Empty title="You’re all caught up">
          <p>Application updates and deadline reminders will appear here.</p>
        </Empty>
      )}
      {notices.map((n) => (
        <Link className={"box padded " + (n.seen ? "" : "unread")} key={n.id} to={n.target}>
          <small>
            {!n.seen && "New · "}
            {dateText(n.createdAt)}
          </small>
          <p>{n.message}</p>
        </Link>
      ))}
    </div>
  );
}
function Overview() {
  const { saved, tracked, user, roles } = usePortal();
  const m = user!,
    matches = tags(m.skills).map((x) => x.toLowerCase());
  const score = (r: string) => matches.filter((t) => r.toLowerCase().includes(t)).length;
  const suggested = roles
    .filter(
      (r) =>
        phase(r) === "active" &&
        !tracked.some((t) => t.application.opportunityId === r.id) &&
        r.source !== "Example",
    )
    .sort((a, b) => score(b.title + b.skills) - score(a.title + a.skills))
    .slice(0, 4);
  return (
    <div className="stack">
      <h2>Welcome, {m.name.split(" ")[0]}</h2>
      <div className="stats">
        {[
          ["Saved", saved.length, "/saved"],
          ["Applied", tracked.length, "/applications"],
          [
            "Shortlisted",
            tracked.filter((t) => t.application.stage === "SHORTLISTED").length,
            "/applications",
          ],
        ].map(([name, n, path]) => (
          <Link className="box" to={String(path)} key={name}>
            <span>{name}</span>
            <b>{n}</b>
          </Link>
        ))}
      </div>
      <section className="box padded stack">
        <div className="row between">
          <h3>Profile completion</h3>
          <strong>{progress(m)}%</strong>
        </div>
        <progress max="100" value={progress(m)} aria-label="Profile completion" />
        <Link className="link" to="/profile">
          {progress(m) === 100 ? "Edit profile" : "Complete your profile"} <ArrowRight size={16} />
        </Link>
      </section>
      <h3>{matches.length ? "Recommended for you" : "Explore these roles"}</h3>
      <div className="cards">
        {suggested.map((r) => (
          <Card key={r.id} role={r} />
        ))}
      </div>
    </div>
  );
}

export function Account({ page }: { page: string }) {
  const { user, roles, saved } = usePortal();
  const items = roles.filter((r) => saved.includes(r.id));
  return (
    <div className="wrap page account">
      <aside className="box account-nav">
        <div className="row">
          <span className="avatar">{user!.name[0].toUpperCase()}</span>
          <strong>{user!.name}</strong>
        </div>
        <nav aria-label="Personal">
          <NavLink to="/dashboard">
            <LayoutDashboard />
            Dashboard
          </NavLink>
          <NavLink to="/profile">
            <UserRound />
            Profile
          </NavLink>
          <NavLink to="/saved">
            <Bookmark />
            Saved
          </NavLink>
          <NavLink to="/applications">
            <BriefcaseBusiness />
            My applications
          </NavLink>
          <NavLink to="/inbox">
            <Bell />
            Notifications
          </NavLink>
          {user?.role === "ADMIN" && (
            <NavLink to="/admin">
              <Settings />
              Admin panel
            </NavLink>
          )}
        </nav>
      </aside>
      <section>
        {page === "dashboard" ? (
          <Overview />
        ) : page === "profile" ? (
          <Profile />
        ) : page === "applications" ? (
          <Applications />
        ) : page === "inbox" ? (
          <Inbox />
        ) : (
          <div className="stack">
            <h2>Saved opportunities</h2>
            {items.length ? (
              <div className="cards">
                {items.map((r) => (
                  <Card key={r.id} role={r} />
                ))}
              </div>
            ) : (
              <Empty title="No saved roles yet">
                <p>Use the bookmark on a listing to save it here.</p>
                <Link to="/" className="btn">
                  Browse opportunities
                </Link>
              </Empty>
            )}
          </div>
        )}
      </section>
    </div>
  );
}

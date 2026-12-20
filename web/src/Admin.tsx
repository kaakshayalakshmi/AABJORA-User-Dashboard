import { useEffect, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import {
  Plus,
  PenLine,
  Trash2,
  RefreshCw,
  Download,
  ArrowLeft,
  Users,
  BriefcaseBusiness,
  GraduationCap,
  Files,
} from "lucide-react";
import { api, describe, fields, stages, dateText, phase, type Role, type Tracked } from "./model";
import { usePortal } from "./context";
import { Dialog, Empty, Mark } from "./ui";
import { Timeline } from "./Account";

type Stats = {
  users: number;
  jobs: number;
  internships: number;
  applications: number;
  shortlisted: number;
  accepted: number;
  rejected: number;
  withdrawn: number;
};
type Person = { id: number; name: string; email: string; enabled: boolean; createdAt: string };
type Modal =
  | { type: "edit"; role?: Role }
  | { type: "delete"; role: Role }
  | { type: "access"; person: Person };

function Editor({
  role: r,
  submit,
  busy,
}: {
  role?: Role;
  submit: (method: string, path: string, body: unknown) => void;
  busy: boolean;
}) {
  function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const d = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;
    submit(r ? "PUT" : "POST", "/opportunities" + (r ? "/" + r.id : ""), {
      ...d,
      monthlyPay: d.monthlyPay ? Number(d.monthlyPay) : null,
      deadline: d.deadline || null,
      opensOn: d.opensOn || null,
    });
  }
  return (
    <form onSubmit={save} className="stack">
      <div className="form-grid">
        <label>
          Title
          <input required maxLength={150} name="title" defaultValue={r?.title} />
        </label>
        <label>
          Company
          <input required maxLength={110} name="company" defaultValue={r?.company} />
        </label>
        <label>
          Type
          <select name="kind" defaultValue={r?.kind}>
            <option>Job</option>
            <option>Internship</option>
          </select>
        </label>
        <label>
          Field
          <input
            list="areas"
            required
            name="category"
            maxLength={100}
            defaultValue={r?.category}
            placeholder="Choose or type a field"
          />
          <datalist id="areas">
            {fields.map((f) => (
              <option key={f}>{f}</option>
            ))}
          </datalist>
        </label>
        <label>
          Location
          <input required name="location" maxLength={180} defaultValue={r?.location} />
        </label>
        <label>
          Work mode
          <select name="workMode" defaultValue={r?.workMode}>
            <option>On-site</option>
            <option>Hybrid</option>
            <option>Remote</option>
            <option>Unspecified</option>
          </select>
        </label>
        <label>
          Monthly INR pay
          <input
            type="number"
            name="monthlyPay"
            min={0}
            max={100000000}
            defaultValue={r?.monthlyPay ?? ""}
            placeholder="Blank if undisclosed"
          />
        </label>
        <label>
          Other pay terms
          <input
            name="payNote"
            maxLength={120}
            defaultValue={r?.payNote}
            placeholder="If INR pay is blank"
          />
        </label>
        <label>
          Opens on
          <input type="date" name="opensOn" defaultValue={r?.opensOn || ""} />
        </label>
        <label>
          Deadline
          <input type="date" name="deadline" defaultValue={r?.deadline || ""} />
        </label>
        <label>
          Duration or intake
          <input
            required
            name="period"
            maxLength={110}
            defaultValue={r?.period}
            placeholder="Full-time or 3 months"
          />
        </label>
        <label>
          Skills
          <input
            name="skills"
            maxLength={500}
            defaultValue={r?.skills}
            placeholder="Comma-separated"
          />
        </label>
      </div>
      <label>
        Description
        <textarea name="description" required maxLength={5000} defaultValue={r?.description} />
      </label>
      <label>
        Eligibility
        <textarea name="eligibility" required maxLength={3000} defaultValue={r?.eligibility} />
      </label>
      <label>
        External application URL
        <input
          name="link"
          type="url"
          readOnly={!!r}
          placeholder="Optional https://…"
          defaultValue={r?.link}
        />
      </label>
      <small>
        Leave the URL blank and set a deadline to receive applications here. External listings
        redirect applicants to the provider.
      </small>
      <button className="btn" disabled={busy}>
        {busy ? "Saving…" : r ? "Save changes" : "Publish listing"}
      </button>
    </form>
  );
}

export function Admin() {
  const { roles, reloadRoles, notify } = usePortal();
  const [tab, setTab] = useState("Listings"),
    [q, search] = useState(""),
    [modal, open] = useState<Modal | null>(null);
  const [stats, setStats] = useState<Stats>(),
    [people, setPeople] = useState<Person[]>([]),
    [inbox, setInbox] = useState<Tracked[]>([]);
  const [busy, wait] = useState(false),
    [error, fail] = useState("");
  async function load() {
    const [counts, members, apps] = await Promise.all([
      api<Stats>("/admin/stats"),
      api<Person[]>("/admin/users"),
      api<Tracked[]>("/admin/applications"),
    ]);
    setStats(counts);
    setPeople(members);
    setInbox(apps);
  }
  useEffect(() => {
    load().catch((e) => fail(describe(e)));
  }, []);
  async function update(method: string, path: string, body?: unknown) {
    wait(true);
    fail("");
    try {
      const result = await api<{ added: number } | undefined>("/admin" + path, method, body);
      await Promise.all([load(), reloadRoles()]);
      open(null);
      notify(
        path === "/jobicy"
          ? String(result?.added) + " remote listings added from Jobicy."
          : "Changes saved.",
      );
    } catch (e) {
      fail(describe(e));
    } finally {
      wait(false);
    }
  }
  function close() {
    open(null);
    fail("");
  }
  const match = (text: string) => text.toLowerCase().includes(q.trim().toLowerCase());
  const listings = roles.filter((r) =>
    match(r.title + " " + r.company + " " + r.category + " " + r.source),
  );
  const members = people.filter((p) => match(p.name + " " + p.email));
  const apps = inbox.filter(({ application: a }) =>
    match(a.name + " " + a.title + " " + a.company + " " + a.stage + " " + a.email),
  );
  return (
    <div className="wrap page stack">
      <Link className="back" to="/dashboard">
        <ArrowLeft size={16} /> Student dashboard
      </Link>
      <div className="row between wrap-row">
        <h1>Admin dashboard</h1>
        <div className="row wrap-row">
          <button className="btn outline" disabled={busy} onClick={() => update("POST", "/jobicy")}>
            <RefreshCw size={16} />
            Import from Jobicy
          </button>
          <button className="btn" onClick={() => open({ type: "edit" })}>
            <Plus size={18} />
            Add opportunity
          </button>
        </div>
      </div>
      {stats && (
        <>
          <div className="stats">
            {[
              [Users, "Students", stats.users],
              [BriefcaseBusiness, "Jobs", stats.jobs],
              [GraduationCap, "Internships", stats.internships],
              [Files, "Applications", stats.applications],
            ].map(([Icon, title, n]) => {
              const I = Icon as typeof Users;
              return (
                <div className="box" key={String(title)}>
                  <I size={20} />
                  <span>{String(title)}</span>
                  <b>{String(n)}</b>
                </div>
              );
            })}
          </div>
          <section className="box padded">
            <h3>Application outcomes</h3>
            <div className="metrics">
              {(["shortlisted", "accepted", "rejected", "withdrawn"] as const).map((key) => (
                <div key={key}>
                  <div className="row between">
                    <span>{key}</span>
                    <strong>{stats[key]}</strong>
                  </div>
                  <progress value={stats[key]} max={stats.applications || 1} />
                </div>
              ))}
            </div>
            <small>Only applications submitted directly to AABJORA are visible to admins.</small>
          </section>
        </>
      )}
      <div className="row between wrap-row">
        <div className="tabs">
          {["Listings", "Applications", "Users"].map((name) => (
            <button
              key={name}
              aria-pressed={tab === name}
              onClick={() => {
                setTab(name);
                search("");
                load().catch((e) => fail(describe(e)));
              }}
            >
              {name}
            </button>
          ))}
        </div>
        <input
          className="filter-search"
          type="search"
          placeholder={"Search " + tab.toLowerCase()}
          aria-label="Admin search"
          value={q}
          onChange={(e) => search(e.target.value)}
        />
      </div>
      {error && !modal && (
        <div role="alert" className="error">
          {error}
        </div>
      )}
      {tab === "Listings" ? (
        <div className="box admin-list">
          {!listings.length && <Empty title="No matching roles" />}
          {listings.map((r) => (
            <div className="row wrap-row" key={r.id}>
              <Mark company={r.company} />
              <div className="grow">
                <Link to={"/opportunity/" + r.id}>
                  <b>{r.title}</b>
                </Link>
                <small>
                  {r.company} · {r.kind} · {r.source}
                </small>
              </div>
              <small>
                {phase(r) === "closed"
                  ? "Closed"
                  : r.deadline
                    ? "By " + dateText(r.deadline)
                    : "Check source"}
              </small>
              {r.source !== "Jobicy" && (
                <button
                  className="icon"
                  aria-label={"Edit " + r.title}
                  onClick={() => open({ type: "edit", role: r })}
                >
                  <PenLine size={18} />
                </button>
              )}
              <button
                className="icon danger"
                aria-label={"Delete " + r.title}
                onClick={() => open({ type: "delete", role: r })}
              >
                <Trash2 size={18} />
              </button>
            </div>
          ))}
        </div>
      ) : tab === "Users" ? (
        <div className="box admin-list">
          {!members.length && <Empty title="No matching users" />}
          {members.map((p) => (
            <div className="row wrap-row" key={p.id}>
              <div className="grow">
                <strong>{p.name}</strong>
                <small>{p.email}</small>
              </div>
              <small>Joined {dateText(p.createdAt)}</small>
              <button className="btn outline" onClick={() => open({ type: "access", person: p })}>
                {p.enabled ? "Suspend" : "Reactivate"}
              </button>
            </div>
          ))}
        </div>
      ) : (
        <>
          {!apps.length && <Empty title="No matching applications" />}
          {apps.map((item) => {
            const a = item.application;
            return (
              <article className="box padded stack" key={a.id}>
                <div className="row between wrap-row">
                  <h3>
                    {a.name} · {a.title}
                  </h3>
                  <span className="badge" data-kind={a.stage}>
                    {stages[a.stage]}
                  </span>
                </div>
                <small>
                  {a.email} · {a.company} · {a.source}
                </small>
                <p>{a.note}</p>
                <Timeline item={item} />
                <div className="row between wrap-row">
                  <a className="link" href={"/api/admin/applications/" + a.id + "/resume"}>
                    <Download size={16} /> Résumé
                  </a>
                  {["SUBMITTED", "SHORTLISTED"].includes(a.stage) && (
                    <div className="row wrap-row">
                      {(a.stage === "SUBMITTED"
                        ? ["SHORTLISTED", "ACCEPTED", "REJECTED"]
                        : ["ACCEPTED", "REJECTED"]
                      ).map((stage) => (
                        <button
                          key={stage}
                          className={"btn " + (stage === "REJECTED" ? "outline danger" : "soft")}
                          disabled={busy}
                          onClick={() => {
                            if (
                              confirm(
                                "Mark " +
                                  a.name +
                                  " as " +
                                  stage.toLowerCase() +
                                  "? This notifies the applicant.",
                              )
                            )
                              update("PATCH", "/applications/" + a.id, { stage });
                          }}
                        >
                          {stage === "SHORTLISTED"
                            ? "Shortlist"
                            : stage === "ACCEPTED"
                              ? "Accept"
                              : "Reject"}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </article>
            );
          })}
        </>
      )}
      {modal && (
        <Dialog
          title={
            modal.type === "edit"
              ? modal.role
                ? "Edit opportunity"
                : "New opportunity"
              : modal.type === "delete"
                ? "Remove listing?"
                : "Change access?"
          }
          close={close}
        >
          {modal.type === "edit" ? (
            <Editor role={modal.role} busy={busy} submit={update} />
          ) : modal.type === "delete" ? (
            <>
              <p>
                Remove {modal.role.title} from discovery and saved lists? Application history will
                be retained.
              </p>
              <button
                className="btn"
                disabled={busy}
                onClick={() => update("DELETE", "/opportunities/" + modal.role.id)}
              >
                Remove listing
              </button>
            </>
          ) : (
            <>
              <p>
                {modal.person.enabled ? "Suspend" : "Restore access for"} {modal.person.email}?
              </p>
              <button
                className="btn"
                disabled={busy}
                onClick={() =>
                  update("PATCH", "/users/" + modal.person.id, { enabled: !modal.person.enabled })
                }
              >
                Confirm
              </button>
            </>
          )}
          {error && (
            <div role="alert" className="error">
              {error}
            </div>
          )}
        </Dialog>
      )}
    </div>
  );
}

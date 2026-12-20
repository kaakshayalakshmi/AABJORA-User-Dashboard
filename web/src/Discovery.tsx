import { useEffect, useState, type ReactNode } from "react";
import { Link, useLocation, useNavigate, useParams, useSearchParams } from "react-router-dom";
import {
  ArrowRight,
  Search,
  MapPin,
  Clock3,
  ChevronDown,
  LayoutGrid,
  List,
  SlidersHorizontal,
  BriefcaseBusiness,
  ArrowUpRight,
  Wallet,
  CalendarDays,
  Layers,
  Check,
  Building2,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import { api, dateText, describe, phase, pay, tags, type Role } from "./model";
import { usePortal } from "./context";
import { Card, Mark, Empty, Dialog, Kind, Save, Back } from "./ui";

export function Discover() {
  const { roles, user } = usePortal();
  const [params, setParams] = useSearchParams();
  const path = useLocation().pathname;
  const kind = path === "/jobs" ? "Job" : path === "/internships" ? "Internship" : "";
  const [view, setView] = useState(localStorage.getItem("job-view") || "grid");
  const q = params.get("q") || "",
    loc = params.get("location") || "";
  const [query, setQuery] = useState(q),
    [location, setLocation] = useState(loc);
  const page = Number(params.get("page")) || 1;
  useEffect(() => {
    setQuery(q);
    setLocation(loc);
  }, [q, loc, path]);
  const [field, mode, money, via, when, sort] = ["field", "mode", "pay", "via", "when", "sort"].map(
    (p) => params.get(p) || "",
  );
  function change(changes: Record<string, string>, scroll = false) {
    // Read the latest URL if two controls change before React finishes rendering.
    const next = new URLSearchParams(window.location.search);
    next.delete("page");
    for (const [key, value] of Object.entries(changes)) {
      if (value) next.set(key, value);
      else next.delete(key);
    }
    setParams(next);
    if (scroll) document.getElementById("results")?.scrollIntoView({ behavior: "smooth" });
  }
  const categories = Array.from(new Set(roles.map((r) => r.category))).sort();
  const cities = Array.from(new Set(roles.flatMap((r) => tags(r.location)))).sort();
  const result = roles.filter((r) => {
    if (kind && kind !== r.kind) return false;
    if (field && field !== r.category) return false;
    if (mode && mode !== r.workMode) return false;
    if (money && (r.monthlyPay === null || r.monthlyPay < Number(money))) return false;
    if (
      (via === "AABJORA" && r.link) ||
      (via === "External" && !r.link) ||
      (via === "Jobicy" && r.source !== "Jobicy")
    )
      return false;
    if (when && when !== phase(r)) return false;
    if (!when && phase(r) === "closed") return false;
    const region =
      r.location +
      " " +
      r.workMode +
      (/Bengaluru|Chennai|Hyderabad|Gurugram|Thiruvananthapuram/.test(r.location) ? " India" : "");
    if (loc && !region.toLowerCase().includes(loc.toLowerCase().replace("bangalore", "bengaluru")))
      return false;
    const haystack = [
      r.title,
      r.company,
      r.category,
      r.skills,
      r.workMode,
      r.period,
      r.kind,
      r.description,
      r.source,
    ]
      .join(" ")
      .toLowerCase();
    return q
      .toLowerCase()
      .split(/\s+/)
      .every((word) => haystack.includes(word));
  });
  if (sort === "pay") result.sort((a, b) => (b.monthlyPay ?? -1) - (a.monthlyPay ?? -1));
  if (sort === "date")
    result.sort((a, b) => (a.deadline || "9999").localeCompare(b.deadline || "9999"));
  if (sort === "recent") result.sort((a, b) => b.id - a.id);
  if (sort === "match" && user) {
    const rank = (r: Role) =>
      tags(user.skills).filter((t) =>
        (r.title + " " + r.skills).toLowerCase().includes(t.toLowerCase()),
      ).length;
    result.sort((a, b) => rank(b) - rank(a));
  }
  const pages = Math.ceil(result.length / 9),
    current = Math.max(1, Math.min(page, pages));
  function filter(
    key: string,
    label: string,
    icon: ReactNode,
    choices: (string | [string, string])[],
  ) {
    const value = params.get(key) || "";
    const options = choices.map((c) => (typeof c === "string" ? [c, c] : c));
    return (
      <label className={"select " + (value ? "on" : "")} key={key}>
        {icon}
        {options.find((c) => c[0] === value)?.[1] || label}
        <ChevronDown size={15} />
        <select
          aria-label={label}
          value={value}
          onChange={(e) => change({ [key]: e.target.value })}
        >
          <option value="">{label}</option>
          {options.map(([v, text]) => (
            <option key={v} value={v}>
              {text}
            </option>
          ))}
        </select>
      </label>
    );
  }
  const popular = ["Software", "Design", "Marketing", "Remote"];
  const any = Boolean(q || loc || field || mode || money || via || when || sort);
  return (
    <>
      <section className="hero">
        <div className="wrap hero-content">
          <div className="intro">
            <h1>
              {kind ? (kind === "Job" ? "Find your next " : "Explore ") : "Find your next "}
              <span>
                {kind ? (kind === "Job" ? "job." : "internships.") : "big move."}
                <svg aria-hidden="true" viewBox="0 0 230 16" preserveAspectRatio="none">
                  <path
                    d="M3 13Q99 -4 226 8Q151 6 66 14"
                    stroke="currentColor"
                    strokeWidth="4"
                    strokeLinecap="round"
                    fill="none"
                  />
                </svg>
              </span>
            </h1>
            <p>
              {kind === "Job"
                ? "From graduate roles to experienced hires, find a team that fits."
                : kind
                  ? "Build practical skills with internships and research placements."
                  : "Discover jobs and internships that match your skills and interests."}
            </p>
            <form
              className="search-bar"
              role="search"
              onSubmit={(e) => {
                e.preventDefault();
                change({ q: query.trim(), location: location.trim() }, true);
              }}
            >
              <label>
                <Search />
                <input
                  aria-label="Search roles"
                  type="search"
                  value={query}
                  placeholder="Job title, skill or company"
                  onChange={(e) => setQuery(e.target.value)}
                />
              </label>
              <label>
                <MapPin />
                <input
                  aria-label="Location"
                  placeholder="Location"
                  list="places"
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                />
                <datalist id="places">
                  {cities.map((city) => (
                    <option key={city}>{city}</option>
                  ))}
                  <option>Remote</option>
                </datalist>
              </label>
              <button className="btn">Search</button>
            </form>
            <div className="popular">
              <strong>Popular</strong>
              {popular.map((word) => (
                <button
                  key={word}
                  onClick={() => {
                    setQuery(word);
                    setLocation("");
                    setParams({ q: word });
                    document.querySelector("#results")?.scrollIntoView({ behavior: "smooth" });
                  }}
                >
                  {word}
                </button>
              ))}
            </div>
          </div>
          <div className="art">
            <img src="/flight.webp" alt="" fetchPriority="high" />
          </div>
        </div>
      </section>
      <section className="wrap results" id="results">
        <div className="row between result-head">
          <div className="row">
            <h2>{kind ? kind + "s" : "Explore opportunities"}</h2>
            <span className="count" role="status">
              {result.length}
            </span>
          </div>
          <div className="row sorters">
            <span>Sort by</span>
            {filter("sort", "Featured", null, [
              ["date", "Deadline"],
              ["pay", "Highest INR pay"],
              ["recent", "Recently added"],
              ...(user ? [["match", "Skill match"] as [string, string]] : []),
            ])}
            <div className="views">
              {["grid", "list"].map((type) => (
                <button
                  key={type}
                  className="icon"
                  aria-pressed={view === type}
                  aria-label={type + " view"}
                  onClick={() => {
                    setView(type);
                    localStorage.setItem("job-view", type);
                  }}
                >
                  {type === "grid" ? <LayoutGrid /> : <List />}
                </button>
              ))}
            </div>
          </div>
        </div>
        <div className="filters">
          {filter("field", "All fields", <Layers />, categories)}
          {filter("mode", "Work mode", <BriefcaseBusiness />, ["Remote", "Hybrid", "On-site"])}
          {filter("pay", "Monthly pay", <Wallet />, [
            ["1", "Paid in INR"],
            ["3000", "₹3,000+"],
            ["10000", "₹10,000+"],
            ["15000", "₹15,000+"],
            ["30000", "₹30,000+"],
          ])}
          {filter("when", "Application dates", <CalendarDays />, [
            ["active", "Current window"],
            ["upcoming", "Opening soon"],
            ["closed", "Past deadline"],
          ])}
          {filter("via", "Apply via", <SlidersHorizontal />, [
            "AABJORA",
            "External",
            ...(roles.some((r) => r.source === "Jobicy") ? ["Jobicy"] : []),
          ])}
          {any && (
            <button
              className="link"
              onClick={() => {
                setQuery("");
                setLocation("");
                setParams({});
              }}
            >
              Clear all
            </button>
          )}
        </div>
        {q || loc ? (
          <p className="muted">Results for {[q, loc].filter(Boolean).join(" · ")}</p>
        ) : null}
        {result.length ? (
          <div className={"cards " + view}>
            {result.slice((current - 1) * 9, current * 9).map((r) => (
              <Card key={r.id} role={r} />
            ))}
          </div>
        ) : (
          <Empty title="No matches found">
            <p>Try a different skill, city or filter.</p>
            <button className="btn" onClick={() => setParams({})}>
              Reset filters
            </button>
          </Empty>
        )}
        {pages > 1 && (
          <div className="pagination">
            <button
              className="icon"
              disabled={current === 1}
              aria-label="Previous page"
              onClick={() => change({ page: String(current - 1) }, true)}
            >
              <ChevronLeft />
            </button>
            <span>
              Page {current} of {pages}
            </span>
            <button
              className="icon"
              disabled={current === pages}
              aria-label="Next page"
              onClick={() => change({ page: String(current + 1) }, true)}
            >
              <ChevronRight />
            </button>
          </div>
        )}
        <p className="caption">
          Confirm availability on the employer’s site. Practice listings are for testing only.
          {roles.some((r) => r.source === "Jobicy") && (
            <>
              {" "}
              Remote listings provided by{" "}
              <a href="https://jobicy.com" target="_blank" rel="noreferrer">
                Jobicy
              </a>
              .
            </>
          )}
        </p>
      </section>
    </>
  );
}

export function Detail() {
  const { id } = useParams();
  const { roles, user, tracked, refresh, notify } = usePortal();
  const role = roles.find((r) => r.id === Number(id));
  const nav = useNavigate();
  const [open, setOpen] = useState(false),
    [note, setNote] = useState(""),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  if (!role)
    return (
      <div className="wrap page">
        <Back />
        <Empty title="This listing is no longer available" />
      </div>
    );
  const r = role,
    external = !!r.link,
    state = phase(r);
  const application = tracked.find((t) => t.application.opportunityId === r.id);
  async function submit() {
    setBusy(true);
    setError("");
    try {
      await api("/applications", "POST", {
        opportunityId: r.id,
        note,
        confirmedExternal: external,
      });
      await refresh();
      setOpen(false);
      nav("/applications");
      notify(external ? "Application added to your tracker." : "Application submitted.");
    } catch (e) {
      setError(describe(e));
    } finally {
      setBusy(false);
    }
  }
  const action = () => {
    if (!user) nav("/login", { state: { next: "/opportunity/" + id } });
    else setOpen(true);
  };
  return (
    <div className="wrap page">
      <Back />
      <div className="detail-grid">
        <section className="box padded stack">
          <div className="row">
            <Mark company={r.company} />
            <strong>{r.company}</strong>
            <Kind role={r} />
          </div>
          <h1>{r.title}</h1>
          <div className="meta">
            <span>
              <MapPin />
              {r.location}
            </span>
            <span>
              <Clock3 />
              {r.period}
            </span>
            {r.workMode !== "Unspecified" && (
              <span>
                <Building2 />
                {r.workMode}
              </span>
            )}
          </div>
          <hr />
          {r.source === "Example" && (
            <div className="tip">
              Practice listing. Your application stays in this local AABJORA instance. There is no
              employer vacancy.
            </div>
          )}
          <div>
            <h3>About this {r.kind.toLowerCase()}</h3>
            <p>{r.description}</p>
          </div>
          <div>
            <h3>Who can apply</h3>
            <p>{r.eligibility}</p>
          </div>
          {r.skills && (
            <div>
              <h3>Skills</h3>
              <div className="chip-row">
                {tags(r.skills).map((s, i) => (
                  <span key={i} className="badge">
                    {s}
                  </span>
                ))}
              </div>
            </div>
          )}
        </section>
        <aside className="box padded stack">
          <h2>Application details</h2>
          <dl>
            {[
              ["Field", r.category],
              ["Pay", pay(r) || "See listing"],
              ...(r.opensOn ? [["Opens", dateText(r.opensOn)]] : []),
              ["Deadline", r.deadline ? dateText(r.deadline) : "Check source"],
              ["Source", r.source === "Portal" ? "AABJORA" : r.source],
              ...(r.checkedOn ? [["Listed as of", dateText(r.checkedOn)]] : []),
            ].map(([k, v]) => (
              <div key={k}>
                <dt>{k}</dt>
                <dd>{v}</dd>
              </div>
            ))}
          </dl>
          {external && (
            <>
              <small>
                Check eligibility and dates with the provider. You must submit on their site.
              </small>
              <a className="btn" href={r.link} target="_blank" rel="noopener noreferrer">
                {state !== "active"
                  ? "View source"
                  : r.source === "Jobicy"
                    ? "Apply on Jobicy"
                    : "Visit application site"}
                <ArrowUpRight size={18} />
              </a>
            </>
          )}
          {application ? (
            <Link className="btn soft" to="/applications">
              Track application <ArrowRight size={16} />
            </Link>
          ) : state === "active" ? (
            <button className={external ? "link" : "btn"} onClick={action}>
              {external ? "I’ve applied · Track here" : "Apply now"}
            </button>
          ) : (
            <strong>
              {state === "closed"
                ? "Applications closed"
                : "Applications open " + dateText(r.opensOn!)}
            </strong>
          )}
          <Save id={r.id} label />
          <small>Save a listing with a deadline to get a reminder.</small>
        </aside>
      </div>
      {open && user && (
        <Dialog
          title={external ? "Track an external application" : "Apply for " + r.title}
          close={() => setOpen(false)}
        >
          <form
            className="stack"
            onSubmit={(e) => {
              e.preventDefault();
              submit();
            }}
          >
            {external ? (
              <>
                <p>
                  This adds a personal record for {r.company}. It sends nothing to the employer. You
                  can update the status yourself.
                </p>
                <label className="row">
                  <input type="checkbox" required />I submitted on the provider’s site.
                </label>
              </>
            ) : (
              <>
                <div>
                  <strong>{user.name}</strong>
                  <p>{user.email}</p>
                </div>
                {user.hasResume ? (
                  <a href="/api/me/resume" className="link">
                    Check attached résumé
                  </a>
                ) : (
                  <Link to="/profile" state={{ next: "/opportunity/" + id }} className="btn soft">
                    Upload a PDF résumé first
                  </Link>
                )}
                <label>
                  Why are you interested?
                  <textarea
                    placeholder="Describe a relevant project or skill…"
                    required
                    minLength={10}
                    maxLength={3000}
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                  />
                </label>
                <small>
                  Your name, email, message and current résumé will be shared with the AABJORA
                  administrator.{r.source === "Example" && " This is a practice application."}
                </small>
              </>
            )}
            {error && (
              <div className="error" role="alert">
                {error}
              </div>
            )}
            <button className="btn" disabled={busy || (!external && !user.hasResume)}>
              {busy ? "Saving…" : external ? "Add to tracker" : "Submit application"}
              <Check size={18} />
            </button>
          </form>
        </Dialog>
      )}
    </div>
  );
}

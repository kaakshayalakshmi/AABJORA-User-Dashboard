import { useEffect, useRef, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { Bookmark, ArrowRight, MapPin, Clock3, X, ArrowLeft, SearchX } from "lucide-react";
import { usePortal } from "./context";
import { phase, dateText, pay, tags, type Role } from "./model";

export function Brand() {
  return (
    <Link className="brand" to="/" aria-label="AABJORA home">
      <img src="/mark.svg" width="37" height="36" alt="" />
      AABJORA
    </Link>
  );
}

export function Mark({ company }: { company: string }) {
  const icons: Record<string, ReactNode> = {
    Google: (
      <svg viewBox="0 0 24 24" width="28">
        <path
          fill="#4285f4"
          d="M23.52 12.27c0-.85-.08-1.67-.22-2.45H12v4.64h6.46a5.51 5.51 0 0 1-2.4 3.61v3h3.88c2.27-2.09 3.58-5.16 3.58-8.8Z"
        />
        <path
          fill="#34a853"
          d="M12 24c3.24 0 5.96-1.07 7.94-2.91l-3.88-3.02c-1.08.72-2.45 1.15-4.06 1.15-3.13 0-5.79-2.11-6.74-4.95H1.25v3.11A12 12 0 0 0 12 24Z"
        />
        <path
          fill="#fbbc05"
          d="M5.26 14.27A7.22 7.22 0 0 1 5.26 9.73V6.62H1.25a12 12 0 0 0 0 10.76Z"
        />
        <path
          fill="#ea4335"
          d="M12 4.77c1.76 0 3.34.61 4.58 1.8L20 3.15A11.5 11.5 0 0 0 12 0 12 12 0 0 0 1.25 6.62l4.01 3.11A7.1 7.1 0 0 1 12 4.77Z"
        />
      </svg>
    ),
    Figma: (
      <svg viewBox="0 0 20 30" width="20">
        <path d="M10 0H5a5 5 0 0 0 0 10h5" fill="#f24e1e" />
        <path d="M10 0h5a5 5 0 0 1 0 10h-5" fill="#ff7262" />
        <path d="M10 10H5a5 5 0 0 0 0 10h5" fill="#a259ff" />
        <circle cx="15" cy="15" r="5" fill="#1abcfe" />
        <path d="M10 20H5a5 5 0 1 0 5 5" fill="#0acf83" />
      </svg>
    ),
    Stripe: (
      <svg width="23" viewBox="0 0 20 28">
        <path
          fill="#fff"
          d="M8.1 8.2c0-1.1.9-1.6 2.4-1.6 2.2 0 5.1.7 7.3 1.9V1.7A19 19 0 0 0 10.5.3C4.5.3.8 3.4.8 8.6c0 8.1 11.1 6.8 11.1 10.3 0 1.4-1.1 1.9-2.8 1.9-2.3 0-5.6-1-7.9-2.3v6.9a20.2 20.2 0 0 0 8 1.8c6.1 0 10.2-3 10.2-8.3 0-8.7-11.3-7.2-11.3-10.7Z"
        />
      </svg>
    ),
    Amazon: (
      <svg width="33" viewBox="0 0 33 33">
        <text x="7" y="23" fontSize="32" fontWeight="800" fontFamily="Georgia" fill="#161d26">
          a
        </text>
        <path
          d="M2 25q14 10 28 0m-5 0 5-1-1 5"
          stroke="#ff9900"
          strokeWidth="2"
          fill="none"
          strokeLinecap="round"
        />
      </svg>
    ),
    "Goldman Sachs": (
      <span className="gs">
        Goldman
        <br />
        Sachs
      </span>
    ),
    Canonical: <span className="ubuntu">◉</span>,
    Groww: (
      <svg viewBox="0 0 32 32" width="31">
        <circle cx="16" cy="16" r="16" fill="#5367ff" />
        <path
          d="m1 21 8-8 8 6 14-9A16 16 0 0 1 1 21"
          fill="#00c49a"
          stroke="white"
          strokeWidth="2"
        />
      </svg>
    ),
  };
  return (
    <span className="company-icon" data-company={company} aria-hidden="true">
      {icons[company] ||
        company
          .split(" ")
          .slice(0, 2)
          .map((word) => word[0])
          .join("")}
    </span>
  );
}
export function Kind({ role }: { role: Role }) {
  return (
    <span className="badge" data-kind={role.kind}>
      {role.kind}
      {role.source === "Example" ? " · Practice" : ""}
    </span>
  );
}
export function Save({ id, label = false }: { id: number; label?: boolean }) {
  const { saved, toggle } = usePortal();
  const active = saved.includes(id);
  return (
    <button
      className={label ? "btn outline" : "icon save"}
      aria-pressed={active}
      aria-label={active ? "Remove from saved" : "Save opportunity"}
      onClick={() => toggle(id)}
    >
      <Bookmark size={20} fill={active ? "currentColor" : "none"} />
      {label && (active ? "Saved" : "Save")}
    </button>
  );
}
export function Card({ role: r }: { role: Role }) {
  const state = phase(r);
  return (
    <article className="job-card box">
      <div className="row">
        <Mark company={r.company} />
        <div className="company-name">
          {r.company}
          {r.source === "Jobicy" && <small>via Jobicy</small>}
        </div>
        <Save id={r.id} />
      </div>
      <div className="card-copy">
        <h3>
          <Link to={"/opportunity/" + r.id}>{r.title}</Link>
        </h3>
        <div className="meta">
          <span>
            <MapPin />
            {r.location.split(",")[0]}
            {r.location.includes(",") ? " +" + (r.location.split(",").length - 1) : ""}
          </span>
          <span>
            <Clock3 />
            {r.period}
          </span>
        </div>
      </div>
      <div className="chip-row">
        <Kind role={r} />
        {r.workMode !== "Unspecified" && <span className="badge">{r.workMode}</span>}
        <span className="badge">{r.category}</span>
      </div>
      <div className="card-end row between">
        <span>
          {state === "closed"
            ? "Closed"
            : state === "upcoming"
              ? "Opens " + dateText(r.opensOn!)
              : pay(r) ||
                (r.deadline
                  ? "By " + dateText(r.deadline)
                  : tags(r.skills).slice(0, 2).join(" · "))}
        </span>
        <span className="accent">
          View details <ArrowRight size={16} />
        </span>
      </div>
    </article>
  );
}
export function Empty({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="empty box">
      <SearchX size={34} />
      <h3>{title}</h3>
      {children}
    </div>
  );
}
export function Back() {
  return (
    <Link className="back" to="/">
      <ArrowLeft size={17} /> All opportunities
    </Link>
  );
}
export function Dialog({
  title,
  close,
  children,
}: {
  title: string;
  close: () => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  return (
    <dialog
      ref={ref}
      aria-labelledby="dialog-title"
      onCancel={close}
      onClick={(e) => {
        if (e.target === ref.current) close();
      }}
    >
      <div className="modal">
        <div className="row between">
          <h2 id="dialog-title">{title}</h2>
          <button aria-label="Close" className="icon" onClick={close}>
            <X />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  );
}

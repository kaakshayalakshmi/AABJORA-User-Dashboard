import { useEffect, useRef, useState, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import {
  Link,
  NavLink,
  BrowserRouter,
  Navigate,
  Route,
  Routes,
  useNavigate,
  useLocation,
} from "react-router-dom";
import {
  Sun,
  Moon,
  Sunset,
  Check,
  ChevronDown,
  ArrowUpRight,
  UserRound,
  LogOut,
  Menu,
  Bell,
  Bookmark,
  Layers,
  PanelsTopLeft,
  BriefcaseBusiness,
  X,
} from "lucide-react";
import { Session, usePortal } from "./context";
import { api, describe, type Member, type Role, type Notice, type Tracked } from "./model";
import { Brand, Empty } from "./ui";
import { Discover, Detail } from "./Discovery";
import { Auth } from "./Auth";
import { Account } from "./Account";
import { Admin } from "./Admin";
import "./styles.css";

const themes = [
  { name: "Light", icon: Sun },
  { name: "Dark", icon: Moon },
  { name: "Solarized", icon: Sunset },
];
function Header() {
  const { user, notices, signOut } = usePortal();
  const [theme, choose] = useState(localStorage.getItem("aabjora-theme") || "Light");
  const [menu, show] = useState("");
  const location = useLocation();
  const header = useRef<HTMLElement>(null);
  const ThemeIcon = themes.find((t) => t.name === theme)?.icon || Sun;
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    localStorage.setItem("aabjora-theme", theme);
  }, [theme]);
  useEffect(() => show(""), [location]);
  useEffect(() => {
    const close = (e: PointerEvent) => {
      if (!header.current?.contains(e.target as Node)) show("");
    };
    const escape = (e: KeyboardEvent) => {
      if (e.key === "Escape") show("");
    };
    document.addEventListener("pointerdown", close);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", close);
      document.removeEventListener("keydown", escape);
    };
  }, []);
  function toggle(name: string) {
    show(menu === name ? "" : name);
  }
  return (
    <header ref={header}>
      <div className="wrap nav">
        <Brand />
        <nav aria-label="Main" className={menu === "mobile" ? "open" : ""}>
          <NavLink end to="/">
            Explore
          </NavLink>
          <NavLink to="/jobs">Jobs</NavLink>
          <NavLink to="/internships">Internships</NavLink>
          <NavLink to="/saved">
            <Bookmark size={16} />
            Saved
          </NavLink>
          {user && <NavLink to="/dashboard">Dashboard</NavLink>}
          {!user && (
            <Link to="/login" className="mobile">
              Log in
            </Link>
          )}
        </nav>
        <div className="row nav-actions">
          <div className="anchor">
            <button
              className="icon"
              aria-label="Choose theme"
              aria-expanded={menu === "theme"}
              onClick={() => toggle("theme")}
            >
              <ThemeIcon size={21} />
            </button>
            {menu === "theme" && (
              <div className="popup theme">
                {themes.map(({ icon: I, name }) => (
                  <button
                    key={name}
                    aria-pressed={theme === name}
                    onClick={() => {
                      choose(name);
                      show("");
                    }}
                  >
                    <I />
                    {name}
                    {theme === name && <Check />}
                  </button>
                ))}
              </div>
            )}
          </div>
          <i className="separator" />
          {user ? (
            <>
              <Link to="/inbox" className="icon anchor" aria-label="Notifications">
                <Bell size={20} />
                {notices.some((n) => !n.seen) && <i className="dot" />}
              </Link>
              <div className="anchor">
                <button
                  className="row"
                  aria-label="Account menu"
                  aria-expanded={menu === "user"}
                  onClick={() => toggle("user")}
                >
                  <span className="avatar">{user.name[0].toUpperCase()}</span>
                  <ChevronDown size={15} />
                </button>
                {menu === "user" && (
                  <div className="popup">
                    <b>{user.name}</b>
                    {user.role === "ADMIN" && (
                      <Link to="/admin">
                        <PanelsTopLeft />
                        Admin panel
                      </Link>
                    )}
                    <Link to="/dashboard">
                      <Layers />
                      Dashboard
                    </Link>
                    <Link to="/profile">
                      <UserRound />
                      Edit profile
                    </Link>
                    <Link to="/applications">
                      <BriefcaseBusiness />
                      Applications
                    </Link>
                    <button
                      onClick={() => {
                        show("");
                        signOut();
                      }}
                    >
                      <LogOut />
                      Log out
                    </button>
                  </div>
                )}
              </div>
            </>
          ) : (
            <>
              <Link className="login-link" to="/login">
                Log in
              </Link>
              <Link className="btn" to="/register">
                Get started <ArrowUpRight size={17} />
              </Link>
            </>
          )}
          <button
            className="icon mobile"
            aria-label="Site navigation"
            onClick={() => toggle("mobile")}
          >
            {menu === "mobile" ? <X /> : <Menu />}
          </button>
        </div>
      </div>
    </header>
  );
}

function Gate({ children, admin = false }: { children: ReactNode; admin?: boolean }) {
  const { user } = usePortal();
  const loc = useLocation();
  if (!user) return <Navigate to="/login" replace state={{ next: loc.pathname + loc.search }} />;
  if (admin && user.role !== "ADMIN") return <Navigate to="/dashboard" replace />;
  return children;
}

function App() {
  const [roles, setRoles] = useState<Role[]>([]);
  const [user, updateUser] = useState<Member | null>(null);
  const [saved, setSaved] = useState<number[]>([]);
  const [tracked, setTracked] = useState<Tracked[]>([]);
  const [notices, setNotices] = useState<Notice[]>([]);
  const [toast, notify] = useState("");
  const [loading, load] = useState(true);
  const [failure, fail] = useState("");
  const nav = useNavigate(),
    location = useLocation();
  const pending = useRef(new Set<number>());
  async function reloadRoles() {
    setRoles(await api<Role[]>("/opportunities"));
  }
  function clear() {
    updateUser(null);
    setSaved([]);
    setTracked([]);
    setNotices([]);
  }
  async function refresh() {
    const [s, t, n] = await Promise.all([
      api<number[]>("/saved"),
      api<Tracked[]>("/applications"),
      api<Notice[]>("/notifications"),
    ]);
    setSaved(s);
    setTracked(t);
    setNotices(n);
  }
  async function init() {
    load(true);
    fail("");
    try {
      await reloadRoles();
      const account = await api<Member | null>("/session");
      if (account) {
        updateUser(account);
        await refresh();
      }
    } catch (e) {
      fail(describe(e));
    } finally {
      load(false);
    }
  }
  useEffect(() => {
    init();
    const expire = () => {
      clear();
      notify("Please sign in again.");
    };
    window.addEventListener("auth-expired", expire);
    return () => window.removeEventListener("auth-expired", expire);
  }, []);
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [location.pathname]);
  useEffect(() => {
    if (toast) {
      const timer = setTimeout(() => notify(""), 4000);
      return () => clearTimeout(timer);
    }
  }, [toast]);
  useEffect(() => {
    if (!user) return;
    const sync = () => {
      if (document.visibilityState === "visible") refresh().catch(() => {});
    };
    const timer = setInterval(sync, 60000);
    window.addEventListener("focus", sync);
    return () => {
      clearInterval(timer);
      window.removeEventListener("focus", sync);
    };
  }, [user?.id]);
  async function signOut() {
    try {
      await api("/auth/logout", "POST");
      clear();
      nav("/");
      notify("Logged out.");
    } catch (e) {
      notify(describe(e));
    }
  }
  async function toggle(id: number) {
    if (!user) {
      nav("/login", { state: { next: location.pathname + location.search, save: id } });
      return;
    }
    if (pending.current.has(id)) return;
    pending.current.add(id);
    const remove = saved.includes(id);
    try {
      await api("/saved/" + id, remove ? "DELETE" : "PUT");
      setSaved((prev) =>
        remove ? prev.filter((i) => i !== id) : Array.from(new Set([...prev, id])),
      );
      notify(remove ? "Removed from saved." : "Saved to your dashboard.");
    } catch (e) {
      notify(describe(e));
    } finally {
      pending.current.delete(id);
    }
  }
  return (
    <Session.Provider
      value={{
        roles,
        user,
        saved,
        tracked,
        notices,
        refresh,
        updateUser,
        reloadRoles,
        toggle,
        notify,
        signOut,
      }}
    >
      <a className="skip" href="#main">
        Skip to content
      </a>
      <Header />
      <main id="main">
        {loading ? (
          <div className="empty" role="status">
            Loading opportunities…
          </div>
        ) : failure ? (
          <div className="wrap page">
            <Empty title="Couldn’t connect to AABJORA">
              <p>{failure}</p>
              <button className="btn" onClick={init}>
                Try again
              </button>
            </Empty>
          </div>
        ) : (
          <Routes>
            {["/", "/jobs", "/internships"].map((path) => (
              <Route key={path} path={path} element={<Discover />} />
            ))}
            <Route path="/opportunity/:id" element={<Detail />} />
            {["login", "register", "forgot", "reset"].map((page) => (
              <Route key={page} path={"/" + page} element={<Auth key={page} page={page} />} />
            ))}
            {["dashboard", "profile", "saved", "applications", "inbox"].map((page) => (
              <Route
                key={page}
                path={"/" + page}
                element={
                  <Gate>
                    <Account page={page} />
                  </Gate>
                }
              />
            ))}
            <Route
              path="/admin"
              element={
                <Gate admin>
                  <Admin />
                </Gate>
              }
            />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        )}
      </main>
      <footer>
        <div className="wrap row between">
          <Brand />
          <span>© {new Date().getFullYear()} AABJORA</span>
          <div className="row">
            <Link to="/jobs">Jobs</Link>
            <Link to="/internships">Internships</Link>
            <Link to="/dashboard">Dashboard</Link>
          </div>
        </div>
      </footer>
      {toast && (
        <button className="toast" role="status" onClick={() => notify("")}>
          {toast}
          <X size={16} />
        </button>
      )}
    </Session.Provider>
  );
}
createRoot(document.getElementById("root")!).render(
  <BrowserRouter>
    <App />
  </BrowserRouter>,
);

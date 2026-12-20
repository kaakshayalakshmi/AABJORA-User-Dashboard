import { Menu, Moon, Sun, X } from 'lucide-react';
import { NavLink, Link } from 'react-router-dom';
import { useState } from 'react';
import Logo from './Logo';
import { useApp } from '../context/AppContext';

const links = [
  { to: '/', label: 'Home', end: true },
  { to: '/jobs', label: 'Jobs' },
  { to: '/internships', label: 'Internships' },
  { to: '/opportunities', label: 'Explore' },
  { to: '/dashboard', label: 'Dashboard' },
];

export default function Navbar() {
  const [open, setOpen] = useState(false);
  const { theme, toggleTheme } = useApp();
  const close = () => setOpen(false);
  return (
    <header className="site-header">
      <nav className="nav shell" aria-label="Primary navigation">
        <Logo />
        <div className="nav-links desktop-nav">
          {links.map((link) => <NavLink key={link.to} end={link.end} to={link.to} className={({ isActive }) => isActive ? 'active' : undefined}>{link.label}</NavLink>)}
        </div>
        <div className="nav-actions desktop-nav">
          <button className="icon-button theme-toggle" type="button" onClick={toggleTheme} aria-label={`Switch to ${theme === 'light' ? 'dark' : 'light'} theme`}>
            {theme === 'light' ? <Moon size={18} /> : <Sun size={18} />}
          </button>
          <Link className="text-link" to="/login">Log in</Link>
          <Link className="button button-small" to="/register">Create account</Link>
        </div>
        <div className="mobile-controls">
          <button className="icon-button theme-toggle" type="button" onClick={toggleTheme} aria-label={`Switch to ${theme === 'light' ? 'dark' : 'light'} theme`}>
            {theme === 'light' ? <Moon size={18} /> : <Sun size={18} />}
          </button>
          <button className="icon-button menu-button" type="button" onClick={() => setOpen((current) => !current)} aria-expanded={open} aria-controls="mobile-menu" aria-label={open ? 'Close navigation menu' : 'Open navigation menu'}>
            {open ? <X /> : <Menu />}
          </button>
        </div>
      </nav>
      {open && <div className="mobile-menu" id="mobile-menu">
        <div className="shell">
          {links.map((link) => <NavLink key={link.to} end={link.end} to={link.to} onClick={close} className={({ isActive }) => isActive ? 'active' : undefined}>{link.label}</NavLink>)}
          <div className="mobile-auth"><Link to="/login" onClick={close}>Log in</Link><Link className="button" to="/register" onClick={close}>Create account</Link></div>
        </div>
      </div>}
    </header>
  );
}

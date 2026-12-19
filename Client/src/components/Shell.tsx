import { Link, NavLink, Navigate, Outlet, useLocation } from 'react-router-dom';
import { Compass, Map, Settings } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { Avatar, Button, LoadingBlock } from './ui';

export function Brand({ onDark = false }: { onDark?: boolean }) {
  return (
    <Link className={`brand ${onDark ? 'brand-on-dark' : ''}`} to="/">
      <span className="brand-mark" aria-hidden="true">
        <Compass size={18} strokeWidth={1.75} />
      </span>
      <span className="brand-name">SquadTrip</span>
    </Link>
  );
}

export function ProtectedShell({ showPassage }: { showPassage: boolean }) {
  const { user, loading, signOut } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="page-center">
        <LoadingBlock label="Checking your session…" />
      </div>
    );
  }
  if (!user) {
    const next = encodeURIComponent(location.pathname + location.search);
    return <Navigate to={`/signin?next=${next}`} replace />;
  }

  const immersive = (showPassage && location.pathname === '/') || location.pathname === '/rooms/new' || location.pathname === '/settings';
  const trips = location.pathname === '/' || location.pathname === '/trips';
  const navClass = ({ isActive }: { isActive: boolean }) => `topnav-link ${isActive ? 'active' : ''}`;

  return (
    <div className={immersive ? undefined : `shell${trips ? ' travel-theme' : ''}`}>
      {!immersive && (
        <>
          <a className="skip-link" href="#main">
            Skip to content
          </a>
          <header className="topbar">
            <div className="topbar-inner">
              <Brand />
              <nav className="topnav" aria-label="Main">
                <Link to="/trips" className={navClass({ isActive: trips })} aria-current={trips ? 'page' : undefined}>
                  <Map size={16} strokeWidth={1.75} aria-hidden="true" />
                  <span>My trips</span>
                </Link>
                <NavLink to="/settings" className={navClass}>
                  <Settings size={16} strokeWidth={1.75} aria-hidden="true" />
                  <span>Profile</span>
                </NavLink>
              </nav>
              <div className="topbar-user">
                <Link to="/settings" aria-label="Open profile"><Avatar name={user.name} avatarId={user.avatarId ?? 'explorer'} size="sm" /></Link>
                <span className="user-name">{user.name}</span>
                <Button variant="subtle" size="sm" onClick={signOut}>
                  Sign out
                </Button>
              </div>
            </div>
          </header>
        </>
      )}
      <main id="main" className={immersive ? undefined : 'main'} tabIndex={-1}>
        <Outlet />
      </main>
    </div>
  );
}

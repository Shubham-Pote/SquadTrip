import { Link, NavLink, Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { LoadingBlock } from './ui';

export function ProtectedShell() {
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

  return (
    <div className="shell">
      <header className="topbar">
        <div className="topbar-inner">
          <Link className="brand" to="/">
            <span className="brand-mark" aria-hidden="true">S</span>
            <span>SquadTrip</span>
          </Link>
          <nav className="topnav" aria-label="Main">
            <NavLink to="/" end className={({ isActive }) => (isActive ? 'active' : undefined)}>
              My trips
            </NavLink>
            <NavLink to="/settings" className={({ isActive }) => (isActive ? 'active' : undefined)}>
              Settings
            </NavLink>
          </nav>
          <div className="topbar-user">
            <span className="avatar small" aria-hidden="true">{user.name.charAt(0).toUpperCase()}</span>
            <span className="user-name">{user.name}</span>
            <button type="button" className="btn subtle small" onClick={signOut}>
              Sign out
            </button>
          </div>
        </div>
      </header>
      <main className="main">
        <Outlet />
      </main>
    </div>
  );
}

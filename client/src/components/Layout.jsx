import { NavLink, Outlet, useNavigate } from "react-router-dom";
import { useAuth } from "../auth.jsx";
import Seal from "./Seal.jsx";

export default function Layout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  async function handleLogout() {
    await logout();
    navigate("/login", { replace: true });
  }

  return (
    <>
      <header className="topbar">
        <div className="topbar-inner">
          <span className="brand">
            <Seal size={22} />
            Secure Messages
          </span>

          <nav className="nav" aria-label="Main">
            <NavLink to="/" end>
              Messages
            </NavLink>
            <NavLink to="/compose">Write</NavLink>
            {user.role === "admin" && <NavLink to="/admin">Security log</NavLink>}
          </nav>

          <div className="account">
            <span className="muted">{user.username}</span>
            <button type="button" className="btn ghost" onClick={handleLogout}>
              Sign out
            </button>
          </div>
        </div>
      </header>

      <Outlet />
    </>
  );
}

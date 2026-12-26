import { Link, NavLink } from "react-router-dom";
import { useAuth } from "../lib/auth";

function Navbar() {
  const { user, logOut } = useAuth();
  const isStaff = user?.role === "BARBER" || user?.role === "SHOP_OWNER";
  return (
    <header className="navbar">
      <Link to="/" className="brand">BarberBook</Link>
      <nav>
        {user?.role === "CUSTOMER" && <NavLink to="/my-bookings">My bookings</NavLink>}
        {isStaff && <NavLink to="/dashboard">Dashboard</NavLink>}
        {user?.role === "PLATFORM_ADMIN" && <NavLink to="/admin">Admin</NavLink>}
        {user ? (
          <button className="link" onClick={logOut}>Log out</button>
        ) : (
          <NavLink to="/login">Log in</NavLink>
        )}
      </nav>
    </header>
  );
}

export default Navbar;

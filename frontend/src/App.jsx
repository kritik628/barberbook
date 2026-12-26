import { Link, Route, Routes } from "react-router-dom";
import Navbar from "./components/Navbar";
import RequireRole from "./components/RequireRole";
import Admin from "./pages/Admin";
import Dashboard from "./pages/Dashboard";
import Home from "./pages/Home";
import Login from "./pages/Login";
import MyBookings from "./pages/MyBookings";
import Register from "./pages/Register";
import RegisterShop from "./pages/RegisterShop";
import ShopPage from "./pages/ShopPage";

function App() {
  return (
    <>
      <Navbar />
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/shop/:slug" element={<ShopPage />} />
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
        <Route path="/register-shop" element={<RegisterShop />} />
        <Route path="/my-bookings" element={<RequireRole roles={["CUSTOMER"]}><MyBookings /></RequireRole>} />
        <Route path="/dashboard" element={<RequireRole roles={["BARBER", "SHOP_OWNER"]}><Dashboard /></RequireRole>} />
        <Route path="/admin" element={<RequireRole roles={["PLATFORM_ADMIN"]}><Admin /></RequireRole>} />
        <Route path="*" element={<main className="page"><h1>Page not found</h1><Link to="/">Go home</Link></main>} />
      </Routes>
    </>
  );
}

export default App;

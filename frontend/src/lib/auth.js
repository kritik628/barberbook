import { createContext, useContext } from "react";

export const AuthContext = createContext(null);

// Any component can ask: const { user, logIn, logOut } = useAuth()
export const useAuth = () => useContext(AuthContext);

// Where each role lands after logging in
export const homeFor = (user) =>
  ({ PLATFORM_ADMIN: "/admin", SHOP_OWNER: "/dashboard", BARBER: "/dashboard" })[user.role] ?? "/";

import { useEffect, useState } from "react";
import { api, getToken, saveToken } from "../lib/api";
import { AuthContext } from "../lib/auth";

// Remembers who is logged in and shares it with the whole app.
function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [checking, setChecking] = useState(Boolean(getToken()));

  useEffect(() => {
    if (!getToken()) return;
    api("/auth/me")
      .then((data) => setUser(data.user))
      .catch((err) => {
        if (err.status === 401 || err.status === 403) saveToken(null);
      })
      .finally(() => setChecking(false));
  }, []);

  function logIn({ token, user }) {
    saveToken(token);
    setUser(user);
  }
  function logOut() {
    saveToken(null);
    setUser(null);
  }

  if (checking) return <p className="page muted">Loading...</p>;
  return <AuthContext.Provider value={{ user, logIn, logOut }}>{children}</AuthContext.Provider>;
}

export default AuthProvider;

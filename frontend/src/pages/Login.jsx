import { Link, Navigate, useLocation } from "react-router-dom";
import Form from "../components/Form";
import { api } from "../lib/api";
import { homeFor, useAuth } from "../lib/auth";
import { phoneField } from "../lib/fields";

function Login() {
  const { user, logIn } = useAuth();
  const { state } = useLocation();
  if (user) return <Navigate to={state?.from ?? homeFor(user)} replace />;

  return (
    <main className="page narrow">
      <h1>Log in</h1>
      <Form
        fields={[phoneField, { name: "password", label: "Password", type: "password", autoComplete: "current-password" }]}
        submitLabel="Log in"
        onSubmit={async (values) => logIn(await api("/auth/login", { method: "POST", body: values }))}
      />
      <p className="muted">New here? <Link to="/register" state={state}>Create an account</Link></p>
    </main>
  );
}

export default Login;

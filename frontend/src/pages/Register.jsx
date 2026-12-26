import { Link, Navigate, useLocation } from "react-router-dom";
import Form from "../components/Form";
import { api } from "../lib/api";
import { homeFor, useAuth } from "../lib/auth";
import { nameField, passwordField, phoneField } from "../lib/fields";

function Register() {
  const { user, logIn } = useAuth();
  const { state } = useLocation();
  if (user) return <Navigate to={state?.from ?? homeFor(user)} replace />;

  return (
    <main className="page narrow">
      <h1>Create your account</h1>
      <Form
        fields={[nameField, phoneField, passwordField]}
        submitLabel="Create account"
        onSubmit={async (values) => logIn(await api("/auth/register", { method: "POST", body: values }))}
      />
      <p className="muted small">
        Your name and number are shown only to the shop you book, so the barber knows who is coming.
      </p>
      <p className="muted">Already have an account? <Link to="/login" state={state}>Log in</Link></p>
    </main>
  );
}

export default Register;

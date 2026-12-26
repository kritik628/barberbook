import { Navigate } from "react-router-dom";
import Form from "../components/Form";
import { api } from "../lib/api";
import { homeFor, useAuth } from "../lib/auth";
import { nameField, passwordField, phoneField } from "../lib/fields";

function RegisterShop() {
  const { user, logIn } = useAuth();
  if (user) return <Navigate to={homeFor(user)} replace />;

  return (
    <main className="page narrow">
      <h1>Add your shop</h1>
      <p className="muted">We check every new shop before customers can see it.</p>
      <Form
        fields={[
          { name: "shopName", label: "Shop name", minLength: 2 },
          { name: "address", label: "Address", minLength: 5 },
          { name: "city", label: "City", minLength: 2 },
          nameField,
          phoneField,
          passwordField,
        ]}
        submitLabel="Add my shop"
        onSubmit={async (values) => logIn(await api("/auth/register-shop", { method: "POST", body: values }))}
      />
    </main>
  );
}

export default RegisterShop;

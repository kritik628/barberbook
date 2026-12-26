import { useState } from "react";
import Form from "../../components/Form";
import { api } from "../../lib/api";
import { passwordField, phoneField } from "../../lib/fields";

function BarbersTab({ shop, reloadShop }) {
  const [message, setMessage] = useState("");

  async function add(values) {
    await api("/manage/barbers", { method: "POST", body: values });
    reloadShop();
  }
  async function toggle(barber) {
    setMessage("");
    try {
      await api(`/manage/barbers/${barber.id}`, { method: "PATCH", body: { active: !barber.active } });
    } catch (err) {
      setMessage(err.message);
    }
    reloadShop();
  }

  return (
    <>
      {message && <p className="error" role="alert">{message}</p>}
      <ul className="list">
        {shop.barbers.map((b) => (
          <li key={b.id} className={b.active ? "item" : "item off"}>
            <div>
              <strong>{b.name}{b.user?.role === "SHOP_OWNER" && " (owner)"}</strong>
              <p>Login: {b.user?.phone ?? "none"}{!b.active && " · turned off"}</p>
            </div>
            <div className="actions"><button onClick={() => toggle(b)}>{b.active ? "Turn off" : "Turn on"}</button></div>
          </li>
        ))}
      </ul>
      <h2>Add a barber</h2>
      <Form
        fields={[
          { name: "name", label: "Barber's name", minLength: 2 },
          phoneField,
          { ...passwordField, hint: "At least 8 characters. Tell it to the barber." },
        ]}
        submitLabel="Add barber"
        onSubmit={add}
      />
    </>
  );
}

export default BarbersTab;

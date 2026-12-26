import { useState } from "react";
import Form from "../../components/Form";
import { api } from "../../lib/api";

const DURATIONS = [15, 30, 45, 60, 75, 90, 120].map((m) => ({ value: m, label: `${m} minutes` }));

function ServicesTab({ shop, reloadShop }) {
  const [message, setMessage] = useState("");

  async function add({ name, priceInr, durationMin }) {
    await api("/manage/services", {
      method: "POST",
      body: { name, priceInr: Number(priceInr), durationMin: Number(durationMin) },
    });
    reloadShop();
  }
  async function change(service, changes) {
    setMessage("");
    try {
      await api(`/manage/services/${service.id}`, { method: "PATCH", body: changes });
    } catch (err) {
      setMessage(err.message);
    }
    reloadShop();
  }
  function changePrice(service) {
    const price = window.prompt(`New price of ${service.name} in ₹`, service.priceInr);
    if (price !== null) change(service, { priceInr: Number(price) });
  }

  return (
    <>
      {message && <p className="error" role="alert">{message}</p>}
      <ul className="list">
        {shop.services.map((s) => (
          <li key={s.id} className={s.active ? "item" : "item off"}>
            <div>
              <strong>{s.name}</strong>
              <p>₹{s.priceInr} · {s.durationMin} min{!s.active && " · hidden"}</p>
            </div>
            <div className="actions">
              <button onClick={() => changePrice(s)}>Change price</button>
              <button onClick={() => change(s, { active: !s.active })}>{s.active ? "Hide" : "Show"}</button>
            </div>
          </li>
        ))}
      </ul>
      <h2>Add a service</h2>
      <Form
        fields={[
          { name: "name", label: "Service name", minLength: 2 },
          { name: "priceInr", label: "Price in ₹", type: "number", min: 1, step: 1 },
          { name: "durationMin", label: "Time needed", options: DURATIONS, defaultValue: 30 },
        ]}
        submitLabel="Add service"
        onSubmit={add}
      />
    </>
  );
}

export default ServicesTab;

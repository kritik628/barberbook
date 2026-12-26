import { useState } from "react";
import { api } from "../lib/api";
import { useLoad } from "../lib/useLoad";

function Admin() {
  const shops = useLoad("/admin/shops");
  const stats = useLoad("/admin/stats");
  const [message, setMessage] = useState("");

  async function setStatus(shop, status) {
    setMessage("");
    try {
      await api(`/admin/shops/${shop.id}/status`, { method: "PATCH", body: { status } });
    } catch (err) {
      setMessage(err.message);
    }
    shops.reload();
    stats.reload();
  }

  const error = shops.error || stats.error || message;
  return (
    <main className="page">
      <h1>Platform admin</h1>
      {error && <p className="error" role="alert">{error}</p>}
      {stats.data && (
        <div className="stats">
          <div><strong>{stats.data.shops}</strong><span>active shops</span></div>
          <div><strong>{stats.data.customers}</strong><span>customers</span></div>
          <div><strong>{stats.data.bookings}</strong><span>bookings</span></div>
          <div><strong>{stats.data.completed}</strong><span>completed</span></div>
        </div>
      )}
      <ul className="list">
        {shops.data?.shops.map((s) => (
          <li key={s.id} className="item">
            <div>
              <strong>{s.name}</strong>
              <p>{s.address}, {s.city} · {s.phone}</p>
              <p className="muted">{s._count.barbers} barbers · {s._count.bookings} bookings</p>
            </div>
            <div className="actions">
              <span className={`badge ${s.status}`}>{{ PENDING: "Waiting", ACTIVE: "Active", SUSPENDED: "Paused" }[s.status]}</span>
              {s.status === "ACTIVE" ? (
                <button onClick={() => setStatus(s, "SUSPENDED")}>Pause</button>
              ) : (
                <button className="primary" onClick={() => setStatus(s, "ACTIVE")}>{s.status === "PENDING" ? "Approve" : "Turn on"}</button>
              )}
            </div>
          </li>
        ))}
      </ul>
    </main>
  );
}

export default Admin;

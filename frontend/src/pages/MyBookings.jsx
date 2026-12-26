import { useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../lib/api";
import { useAuth } from "../lib/auth";
import { formatDay, formatTime, STATUS_LABEL } from "../lib/format";
import { payForBooking } from "../lib/pay";
import { useLoad } from "../lib/useLoad";

function MyBookings() {
  const { user } = useAuth();
  const { data, error, reload } = useLoad("/bookings/mine");
  const [message, setMessage] = useState("");

  async function run(action) {
    setMessage("");
    try {
      await action();
    } catch (err) {
      setMessage(err.message);
    }
    reload();
  }

  const cancel = (booking) =>
    window.confirm("Cancel this booking?") &&
    run(() => api(`/bookings/${booking.id}/cancel`, { method: "POST" }));

  return (
    <main className="page">
      <h1>My bookings</h1>
      {(error || message) && <p className="error" role="alert">{error || message}</p>}
      {!data && !error && <p className="muted">Loading...</p>}
      {data?.bookings.length === 0 && <p className="muted">No bookings yet. <Link to="/">Find a shop</Link></p>}
      <ul className="list">
        {data?.bookings.map((b) => {
          const upcoming = new Date(b.startsAt) > new Date();
          return (
            <li key={b.id} className="item">
              <div>
                <strong>{formatDay(b.startsAt)}, {formatTime(b.startsAt)}</strong>
                <p>{b.service.name} with {b.barber.name} · ₹{b.priceInr}</p>
                <p className="muted"><Link to={`/shop/${b.shop.slug}`}>{b.shop.name}</Link>, {b.shop.address}</p>
              </div>
              <div className="actions">
                <span className={`badge ${b.status}`}>{STATUS_LABEL[b.status]}</span>
                {b.payment?.status === "PAID" && <span className="badge CONFIRMED">Paid</span>}
                {b.payment?.status === "REFUND_DUE" && <span className="badge PENDING_PAYMENT">Refund due</span>}
                {b.status === "PENDING_PAYMENT" && <button className="primary" onClick={() => run(() => payForBooking(b, user))}>Pay now</button>}
                {upcoming && ["CONFIRMED", "PENDING_PAYMENT"].includes(b.status) && <button onClick={() => cancel(b)}>Cancel</button>}
              </div>
            </li>
          );
        })}
      </ul>
    </main>
  );
}

export default MyBookings;

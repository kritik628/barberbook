import { useCallback, useState } from "react";
import { api } from "../../lib/api";
import { dayFromToday, formatDay, formatTime, STATUS_LABEL } from "../../lib/format";
import { useLiveShop } from "../../lib/useLiveShop";
import { useLoad } from "../../lib/useLoad";

function BookingsTab({ shop, isOwner }) {
  const [date, setDate] = useState(dayFromToday(0));
  const [message, setMessage] = useState("");
  const { data, error, reload } = useLoad(`/manage/bookings?date=${date}`);
  const stats = useLoad(isOwner ? "/manage/stats" : null);
  const reloadStats = stats.reload;

  // New bookings appear by themselves, without refreshing the page.
  useLiveShop(shop.id, useCallback(() => { reload(); reloadStats(); }, [reload, reloadStats]));

  async function setStatus(booking, status, question) {
    if (question && !window.confirm(question)) return;
    setMessage("");
    try {
      await api(`/manage/bookings/${booking.id}/status`, { method: "PATCH", body: { status } });
    } catch (err) {
      setMessage(err.message);
    }
    reload();
    reloadStats();
  }

  return (
    <>
      {stats.data && (
        <div className="stats">
          <div><strong>₹{stats.data.revenueInr}</strong><span>earned this month</span></div>
          <div><strong>{stats.data.bookings.COMPLETED ?? 0}</strong><span>done this month</span></div>
          <div><strong>{stats.data.bookings.NO_SHOW ?? 0}</strong><span>did not come</span></div>
          {stats.data.refundsDue > 0 && <div><strong>{stats.data.refundsDue}</strong><span>refunds due</span></div>}
        </div>
      )}
      <div className="row">
        <button className={date === dayFromToday(0) ? "slot selected" : "slot"} onClick={() => setDate(dayFromToday(0))}>Today</button>
        <button className={date === dayFromToday(1) ? "slot selected" : "slot"} onClick={() => setDate(dayFromToday(1))}>Tomorrow</button>
        <input type="date" aria-label="Pick a day" value={date} onChange={(e) => e.target.value && setDate(e.target.value)} />
      </div>
      <h2>{formatDay(`${date}T12:00:00+05:30`)}</h2>
      {(error || message) && <p className="error" role="alert">{error || message}</p>}
      {data?.bookings.length === 0 && <p className="muted">No bookings on this day.</p>}
      <ul className="list">
        {data?.bookings.map((b) => {
          const started = new Date(b.startsAt) <= new Date();
          return (
            <li key={b.id} className="item">
              <div>
                <strong>{formatTime(b.startsAt)} · {b.customerName}</strong>
                <p>{b.service.name} with {b.barber.name} · ₹{b.priceInr}{b.payment?.status === "PAID" && " (paid online)"}</p>
                {b.customerPhone && (
                  <p className="muted">
                    <a href={`tel:+91${b.customerPhone}`}>Call {b.customerPhone}</a>
                    {" · "}
                    <a href={`https://wa.me/91${b.customerPhone}`} target="_blank" rel="noreferrer">WhatsApp</a>
                  </p>
                )}
              </div>
              <div className="actions">
                <span className={`badge ${b.status}`}>{STATUS_LABEL[b.status]}</span>
                {b.status === "CONFIRMED" && started && (
                  <>
                    <button className="primary" onClick={() => setStatus(b, "COMPLETED")}>Done</button>
                    <button onClick={() => setStatus(b, "NO_SHOW")}>Did not come</button>
                  </>
                )}
                {["CONFIRMED", "PENDING_PAYMENT"].includes(b.status) && !started && (
                  <button onClick={() => setStatus(b, "CANCELLED", `Cancel the booking of ${b.customerName}?`)}>Cancel</button>
                )}
              </div>
            </li>
          );
        })}
      </ul>
    </>
  );
}

export default BookingsTab;

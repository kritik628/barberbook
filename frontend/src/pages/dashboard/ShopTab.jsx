import { useState } from "react";
import Form from "../../components/Form";
import { api } from "../../lib/api";
import { minutesToTime, timeToMinutes, WEEKDAYS } from "../../lib/format";

function ShopTab({ shop, reloadShop }) {
  const [hours, setHours] = useState(shop.hours);
  const [message, setMessage] = useState({ text: "", ok: true });
  const link = `${window.location.origin}/shop/${shop.slug}`;

  const changeDay = (weekday, changes) =>
    setHours(hours.map((h) => (h.weekday === weekday ? { ...h, ...changes } : h)));

  async function saveHours() {
    try {
      const body = { hours: hours.map(({ weekday, opensAt, closesAt, closed }) => ({ weekday, opensAt, closesAt, closed })) };
      await api("/manage/hours", { method: "PUT", body });
      setMessage({ text: "Opening hours saved", ok: true });
      reloadShop();
    } catch (err) {
      setMessage({ text: err.message, ok: false });
    }
  }
  async function saveShop({ onlinePayments, ...values }) {
    await api("/manage/shop", { method: "PATCH", body: { ...values, onlinePayments: onlinePayments === "yes" } });
    reloadShop();
  }

  return (
    <>
      <p>Your booking link for customers:<br /><a href={link}>{link}</a></p>

      <h2>Opening hours</h2>
      <div className="hours">
        {hours.map((h) => (
          <div key={h.weekday} className="day">
            <span className="weekday">{WEEKDAYS[h.weekday]}</span>
            <label className="choice">
              <input type="checkbox" checked={!h.closed} onChange={(e) => changeDay(h.weekday, { closed: !e.target.checked })} /> Open
            </label>
            {!h.closed && (
              <div className="times">
                <input type="time" aria-label={`${WEEKDAYS[h.weekday]} opens at`} value={minutesToTime(h.opensAt)} onChange={(e) => e.target.value && changeDay(h.weekday, { opensAt: timeToMinutes(e.target.value) })} />
                <input type="time" aria-label={`${WEEKDAYS[h.weekday]} closes at`} value={minutesToTime(h.closesAt)} onChange={(e) => e.target.value && changeDay(h.weekday, { closesAt: timeToMinutes(e.target.value) })} />
              </div>
            )}
          </div>
        ))}
      </div>
      <button className="primary" onClick={saveHours}>Save hours</button>
      {message.text && <p className={message.ok ? "success" : "error"} role="status">{message.text}</p>}

      <h2>Shop details</h2>
      <Form
        key={JSON.stringify([shop.name, shop.address, shop.city, shop.phone, shop.onlinePayments])}
        fields={[
          { name: "name", label: "Shop name", defaultValue: shop.name },
          { name: "address", label: "Address", defaultValue: shop.address },
          { name: "city", label: "City", defaultValue: shop.city },
          { name: "phone", label: "Shop phone", type: "tel", pattern: "[6-9][0-9]{9}", title: "10-digit mobile number", defaultValue: shop.phone },
          {
            name: "onlinePayments", label: "Online payment (test mode, no real money)",
            options: [{ value: "no", label: "Off" }, { value: "yes", label: "On" }],
            defaultValue: shop.onlinePayments ? "yes" : "no",
            hint: "Keep this Off for a real shop. Customers will pay you at the shop.",
          },
        ]}
        submitLabel="Save details"
        onSubmit={saveShop}
      />
    </>
  );
}

export default ShopTab;

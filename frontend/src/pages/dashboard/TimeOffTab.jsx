import { useState } from "react";
import Form from "../../components/Form";
import { api } from "../../lib/api";
import { dayFromToday, formatDay, formatTime, toIso } from "../../lib/format";
import { useLoad } from "../../lib/useLoad";

function TimeOffTab({ barbers }) {
  const { data, error, reload } = useLoad("/manage/time-off");
  const [message, setMessage] = useState("");

  async function add({ barberId, date, from, to, reason }) {
    await api("/manage/time-off", {
      method: "POST",
      body: { barberId, startsAt: toIso(date, from), endsAt: toIso(date, to), reason },
    });
    reload();
  }
  async function remove(id) {
    setMessage("");
    try {
      await api(`/manage/time-off/${id}`, { method: "DELETE" });
    } catch (err) {
      setMessage(err.message);
    }
    reload();
  }

  return (
    <>
      <p className="muted">Lunch, leave or any break. Customers cannot book this time.</p>
      <Form
        fields={[
          { name: "barberId", label: "Barber", options: barbers.map((b) => ({ value: b.id, label: b.name })) },
          { name: "date", label: "Day", type: "date", min: dayFromToday(0), defaultValue: dayFromToday(0) },
          { name: "from", label: "From", type: "time", defaultValue: "13:00" },
          { name: "to", label: "To", type: "time", defaultValue: "14:00" },
          { name: "reason", label: "Reason (optional)", required: false, maxLength: 100 },
        ]}
        submitLabel="Block this time"
        onSubmit={add}
      />
      {(error || message) && <p className="error" role="alert">{error || message}</p>}
      <ul className="list">
        {data?.timeOff.map((t) => (
          <li key={t.id} className="item">
            <div>
              <strong>{t.barber.name}</strong>
              <p>{formatDay(t.startsAt)}, {formatTime(t.startsAt)} to {formatTime(t.endsAt)} {t.reason && `(${t.reason})`}</p>
            </div>
            <div className="actions"><button onClick={() => remove(t.id)}>Remove</button></div>
          </li>
        ))}
      </ul>
    </>
  );
}

export default TimeOffTab;

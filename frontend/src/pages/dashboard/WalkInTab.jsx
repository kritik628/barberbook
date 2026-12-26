import { useCallback, useState } from "react";
import Form from "../../components/Form";
import SlotPicker from "../../components/SlotPicker";
import { api } from "../../lib/api";
import { dayFromToday, formatTime } from "../../lib/format";
import { useLiveShop } from "../../lib/useLiveShop";
import { useLoad } from "../../lib/useLoad";

// For customers who call or walk in without using the app
function WalkInTab({ shop, barbers }) {
  const services = shop.services.filter((s) => s.active);
  const [serviceId, setServiceId] = useState(services[0]?.id);
  const [barberId, setBarberId] = useState(barbers[0]?.id);
  const [date, setDate] = useState(dayFromToday(0));
  const [time, setTime] = useState("");
  const [done, setDone] = useState("");

  const ready = serviceId && barberId;
  const { data, error, reload } = useLoad(
    ready ? `/manage/availability?barberId=${barberId}&serviceId=${serviceId}&date=${date}` : null
  );
  useLiveShop(shop.id, useCallback(() => reload(), [reload]));

  if (!ready) return <p className="muted">Add at least one service and one barber first.</p>;

  const pick = (setter) => (e) => {
    setter(e.target.type === "date" ? e.target.value || date : Number(e.target.value));
    setTime("");
    setDone("");
  };

  async function save(values) {
    if (!time) throw new Error("Pick a time first");
    try {
      await api("/manage/bookings/walk-in", {
        method: "POST",
        body: { ...values, barberId, serviceId, startsAt: time },
      });
      setDone(`Saved: ${values.customerName} at ${formatTime(time)}`);
      setTime("");
    } finally {
      reload();
    }
  }

  return (
    <>
      <div className="form inline">
        <label>Service
          <select value={serviceId} onChange={pick(setServiceId)}>
            {services.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
        </label>
        <label>Barber
          <select value={barberId} onChange={pick(setBarberId)}>
            {barbers.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
          </select>
        </label>
        <label>Day<input type="date" value={date} min={dayFromToday(0)} max={dayFromToday(30)} onChange={pick(setDate)} /></label>
      </div>
      {error ? <p className="error" role="alert">{error}</p> : <SlotPicker slots={data?.slots} value={time} onSelect={(t) => { setTime(t); setDone(""); }} />}
      <Form
        fields={[
          { name: "customerName", label: "Customer name", minLength: 2 },
          { name: "customerPhone", label: "Mobile number (optional)", type: "tel", inputMode: "numeric", pattern: "[6-9][0-9]{9}", title: "10-digit mobile number", required: false },
        ]}
        submitLabel={time ? `Save for ${formatTime(time)}` : "Pick a time above"}
        onSubmit={save}
      />
      {done && <p className="success" role="status">{done}</p>}
    </>
  );
}

export default WalkInTab;

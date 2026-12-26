import { formatTime } from "../lib/format";

// Shows all time slots. Taken ones are crossed out.
function SlotPicker({ slots, value, onSelect }) {
  if (!slots) return <p className="muted">Loading times...</p>;
  if (!slots.some((s) => s.available)) return <p className="muted">No free time on this day. Try another day.</p>;
  return (
    <div className="slots">
      {slots.map((slot) => (
        <button
          type="button"
          key={slot.startsAt}
          className={slot.startsAt === value ? "slot selected" : "slot"}
          disabled={!slot.available}
          aria-pressed={slot.startsAt === value}
          onClick={() => onSelect(slot.startsAt)}
        >
          {formatTime(slot.startsAt)}
        </button>
      ))}
    </div>
  );
}

export default SlotPicker;

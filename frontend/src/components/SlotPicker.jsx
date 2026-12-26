import { formatTime, partOfDay } from "../lib/format";

// Shows all time slots, grouped by part of the day. Taken ones are crossed out.
function SlotPicker({ slots, value, onSelect }) {
  if (!slots) return <p className="muted">Loading times...</p>;
  if (!slots.some((s) => s.available)) return <p className="muted">No free time on this day. Try another day.</p>;
  return ["Morning", "Afternoon", "Evening"].map((part) => {
    const group = slots.filter((s) => partOfDay(s.startsAt) === part);
    if (group.length === 0) return null;
    return (
      <div key={part} className="part">
        <h3>{part}</h3>
        <div className="slots">
          {group.map((slot) => (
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
      </div>
    );
  });
}

export default SlotPicker;

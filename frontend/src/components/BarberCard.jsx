// Each barber stands at their own mirror
function BarberCard({ barber, selected, onSelect }) {
  return (
    <button
      type="button"
      className={selected ? "barber selected" : "barber"}
      aria-pressed={selected}
      onClick={() => onSelect(barber.id)}
    >
      <span className="mirror" aria-hidden="true">{barber.name[0].toUpperCase()}</span>
      {barber.name}
    </button>
  );
}

export default BarberCard;

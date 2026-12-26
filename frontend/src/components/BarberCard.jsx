function BarberCard({ barber, selected, onSelect }) {
  return (
    <button
      type="button"
      className={selected ? "card selected" : "card"}
      aria-pressed={selected}
      onClick={() => onSelect(barber.id)}
    >
      <h3>{barber.name}</h3>
    </button>
  );
}

export default BarberCard;

function BarberCard({ barber, selected, disabled, onSelect }) {
  return (
    <button
      className={selected ? "card selected" : "card"}
      disabled={disabled}
      onClick={() => onSelect(barber.id)}
    >
      <h3>{barber.name}</h3>
      <p>{barber.available ? "Available" : "Unavailable"}</p>
    </button>
  );
}

export default BarberCard;
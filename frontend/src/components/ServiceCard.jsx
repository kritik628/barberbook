// One line of the rate list on the wall
function ServiceCard({ service, selected, onSelect }) {
  return (
    <button
      type="button"
      className={selected ? "rate selected" : "rate"}
      aria-pressed={selected}
      onClick={() => onSelect(service.id)}
    >
      <span className="rate-name">{service.name}</span>{" "}
      <span className="rate-price">₹{service.priceInr}</span>{" "}
      <span className="rate-time">{service.durationMin} min</span>
    </button>
  );
}

export default ServiceCard;

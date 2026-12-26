function ServiceCard({ service, selected, onSelect }) {
  return (
    <button
      type="button"
      className={selected ? "card selected" : "card"}
      aria-pressed={selected}
      onClick={() => onSelect(service.id)}
    >
      <h3>{service.name}</h3>
      <p>₹{service.priceInr} · {service.durationMin} min</p>
    </button>
  );
}

export default ServiceCard;

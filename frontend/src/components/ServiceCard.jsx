function ServiceCard({ service, selected, onSelect }) {
  return (
    <button
      className={selected ? "card selected" : "card"}
      onClick={() => onSelect(service.id)}
    >
      <h3>{service.name}</h3>
      <p>₹{service.price} · {service.durationMin} min</p>
    </button>
  );
}

export default ServiceCard;
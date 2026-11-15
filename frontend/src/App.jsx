import { useState } from "react";
import Navbar from "./components/Navbar";
import ServiceCard from "./components/ServiceCard";
import BarberCard from "./components/BarberCard";
import { services, barbers } from "./data";

function App() {
  const [selectedServiceId, setSelectedServiceId] = useState(null);
  const [selectedBarberId, setSelectedBarberId] = useState(null);

  // Derived data: computed from state, not stored
  const selectedService = services.find((s) => s.id === selectedServiceId);
  const selectedBarber = barbers.find((b) => b.id === selectedBarberId);

  function handleSelectService(id) {
    setSelectedServiceId(id);
    setSelectedBarberId(null); // the old barber may not offer the new service
  }

  return (
    <>
      <Navbar />
      <main className="page">
        <h2 id="services">Choose a service</h2>
        <div className="grid">
          {services.map((service) => (
            <ServiceCard
              key={service.id}
              service={service}
              selected={service.id === selectedServiceId}
              onSelect={handleSelectService}
            />
          ))}
        </div>

        <h2 id="barbers">Choose a barber</h2>
        <div className="grid">
          {barbers.map((barber) => {
            const offersService = selectedService
              ? barber.services.includes(selectedService.id)
              : true;
            return (
              <BarberCard
                key={barber.id}
                barber={barber}
                selected={barber.id === selectedBarberId}
                disabled={!barber.available || !offersService}
                onSelect={setSelectedBarberId}
              />
            );
          })}
        </div>

        <section className="summary">
          {selectedService && selectedBarber ? (
            <p>
              {selectedService.name} with {selectedBarber.name}: ₹{selectedService.price},{" "}
              {selectedService.durationMin} min
            </p>
          ) : (
            <p>Select a service and a barber to see your summary.</p>
          )}
        </section>
      </main>
    </>
  );
}

export default App;
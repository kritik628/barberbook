export const services = [
  { id: 1, name: "Haircut", price: 300, durationMin: 30 },
  { id: 2, name: "Beard trim", price: 150, durationMin: 15 },
  { id: 3, name: "Haircut + beard", price: 400, durationMin: 45 },
];

export const barbers = [
  { id: 1, name: "Ravi", available: true, services: [1, 2, 3] },
  { id: 2, name: "Imran", available: false, services: [1, 3] },
  { id: 3, name: "Aman", available: true, services: [1, 2] },
];
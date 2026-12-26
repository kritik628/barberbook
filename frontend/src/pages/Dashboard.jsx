import { useState } from "react";
import { useAuth } from "../lib/auth";
import { useLoad } from "../lib/useLoad";
import BookingsTab from "./dashboard/BookingsTab";
import WalkInTab from "./dashboard/WalkInTab";
import TimeOffTab from "./dashboard/TimeOffTab";
import ServicesTab from "./dashboard/ServicesTab";
import BarbersTab from "./dashboard/BarbersTab";
import ShopTab from "./dashboard/ShopTab";

const TABS = [
  { name: "Bookings", Tab: BookingsTab },
  { name: "Walk-in", Tab: WalkInTab },
  { name: "Time off", Tab: TimeOffTab },
  { name: "Services", Tab: ServicesTab, ownerOnly: true },
  { name: "Barbers", Tab: BarbersTab, ownerOnly: true },
  { name: "Shop", Tab: ShopTab, ownerOnly: true },
];

function Dashboard() {
  const { user } = useAuth();
  const isOwner = user.role === "SHOP_OWNER";
  const { data, error, reload } = useLoad("/manage/shop");
  const [current, setCurrent] = useState("Bookings");

  if (error) return <main className="page"><p className="error" role="alert">{error}</p></main>;
  if (!data) return <main className="page muted">Loading...</main>;

  const { shop } = data;
  const tabs = TABS.filter((t) => isOwner || !t.ownerOnly);
  const { Tab } = tabs.find((t) => t.name === current);
  // A barber works only with their own calendar, the owner with everyone's.
  const barbers = shop.barbers.filter((b) => b.active && (isOwner || b.id === user.barberId));

  return (
    <main className="page">
      <h1>{shop.name}</h1>
      {shop.status === "PENDING" && (
        <p className="notice">Your shop is waiting for approval. Customers cannot see it yet, but you can add services and barbers now.</p>
      )}
      {shop.status === "SUSPENDED" && <p className="notice">Your shop is paused by the platform. Customers cannot book.</p>}
      <div className="tabs">
        {tabs.map((t) => (
          <button key={t.name} className={t.name === current ? "slot selected" : "slot"} aria-pressed={t.name === current} onClick={() => setCurrent(t.name)}>
            {t.name}
          </button>
        ))}
      </div>
      <Tab shop={shop} barbers={barbers} isOwner={isOwner} reloadShop={reload} />
    </main>
  );
}

export default Dashboard;

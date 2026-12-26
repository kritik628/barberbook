import { useCallback, useState } from "react";
import { useLocation, useNavigate, useParams, useSearchParams } from "react-router-dom";
import BarberCard from "../components/BarberCard";
import ServiceCard from "../components/ServiceCard";
import Signboard from "../components/Signboard";
import SlotPicker from "../components/SlotPicker";
import { api } from "../lib/api";
import { useAuth } from "../lib/auth";
import { dayFromToday, formatDay, formatTime } from "../lib/format";
import { payForBooking } from "../lib/pay";
import { useLiveShop } from "../lib/useLiveShop";
import { useLoad } from "../lib/useLoad";

function ShopPage() {
  const { slug } = useParams();
  const { user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const { data, error } = useLoad(`/shops/${slug}`);
  const shop = data?.shop;

  // The choices live in the address bar, so they survive logging in and refreshing.
  const [params, setParams] = useSearchParams();
  const service = shop?.services.find((s) => s.id === Number(params.get("service")));
  const barber = shop?.barbers.find((b) => b.id === Number(params.get("barber")));
  const date = params.get("date") ?? dayFromToday(0);
  const time = params.get("time");
  const choose = (changes) => {
    setMessage("");
    setParams({ ...Object.fromEntries(params), ...changes }, { replace: true, preventScrollReset: true });
  };

  const ready = service && barber;
  const slotsLoad = useLoad(
    ready ? `/shops/${slug}/availability?barberId=${barber.id}&serviceId=${service.id}&date=${date}` : null
  );
  const slots = slotsLoad.data?.slots;
  const slot = slots?.find((s) => s.startsAt === time);
  const canBook = slot?.available;

  const { reload } = slotsLoad;
  useLiveShop(shop?.id, useCallback(() => reload(), [reload]));

  const [payMode, setPayMode] = useState("AT_SHOP");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  async function book() {
    if (!user) return navigate("/login", { state: { from: location } });
    setBusy(true);
    setMessage("");
    try {
      const { booking } = await api("/bookings", {
        method: "POST",
        body: { shopId: shop.id, barberId: barber.id, serviceId: service.id, startsAt: time, paymentMode: payMode },
      });
      if (payMode === "ONLINE") {
        // If payment fails or is closed, "My bookings" has a Pay button.
        await payForBooking(booking, user).catch(() => {});
      }
      navigate("/my-bookings");
    } catch (err) {
      setMessage(err.message);
      reload();
    }
    setBusy(false);
  }

  if (error) return <main className="page"><p className="error" role="alert">{error}</p></main>;
  if (!shop) return <main className="page muted">Loading...</main>;

  return (
    <main className="page booking">
      <header>
        <Signboard shop={shop} as="h1" />
        <p>{shop.address}, {shop.city}. Call <a href={`tel:+91${shop.phone}`}>{shop.phone}</a></p>
      </header>

      <div>

      <h2>Choose a service</h2>
      <div className="rates">
        {shop.services.map((s) => (
          <ServiceCard key={s.id} service={s} selected={s === service} onSelect={(id) => choose({ service: id, time: "" })} />
        ))}
      </div>
      {shop.services.length === 0 && <p className="muted">This shop has not added services yet.</p>}

      <h2>Choose a barber</h2>
      <div className="barbers">
        {shop.barbers.map((b) => (
          <BarberCard key={b.id} barber={b} selected={b === barber} onSelect={(id) => choose({ barber: id, time: "" })} />
        ))}
      </div>

      <h2>Choose a time</h2>
      <div className="days">
        {Array.from({ length: 14 }, (_, n) => dayFromToday(n)).map((d, n) => (
          <button type="button" key={d} className={d === date ? "slot selected" : "slot"} aria-pressed={d === date} onClick={() => choose({ date: d, time: "" })}>
            {n === 0 ? "Today" : formatDay(`${d}T12:00:00+05:30`)}
          </button>
        ))}
      </div>
      {!ready && <p className="muted">Choose a service and a barber to see free times.</p>}
      {ready && !slotsLoad.error && <SlotPicker slots={slots} value={time} onSelect={(t) => choose({ time: t })} />}
      {slotsLoad.error && <p className="error" role="alert">{slotsLoad.error}</p>}

      </div>

      <section className="summary">
        {ready && slot ? (
          <>
            <p><strong>{service.name}</strong> with {barber.name}</p>
            <p>{formatDay(time)}, {formatTime(time)}</p>
            <p className="total">₹{service.priceInr}</p>
            {shop.onlinePayments && (
              <div className="row">
                <label className="choice"><input type="radio" name="pay" checked={payMode === "AT_SHOP"} onChange={() => setPayMode("AT_SHOP")} /> Pay at shop</label>
                <label className="choice"><input type="radio" name="pay" checked={payMode === "ONLINE"} onChange={() => setPayMode("ONLINE")} /> Pay online (test mode)</label>
              </div>
            )}
            {!canBook && <p className="error">Someone just booked this time. Please pick another one.</p>}
          </>
        ) : (
          <p className="muted">Your booking will show here.</p>
        )}
        {message && <p className="error" role="alert">{message}</p>}
        <button className="primary" disabled={!canBook || busy || (user && user.role !== "CUSTOMER")} onClick={book}>
          {busy ? "Booking..." : user ? "Book now" : "Log in to book"}
        </button>
        {user && user.role !== "CUSTOMER" && <p className="muted">Only customer accounts can book here. Use the dashboard for walk-ins.</p>}
      </section>
    </main>
  );
}

export default ShopPage;

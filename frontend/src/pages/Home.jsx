import { useState } from "react";
import { Link } from "react-router-dom";
import { useLoad } from "../lib/useLoad";

function Home() {
  const [search, setSearch] = useState("");
  const { data, error } = useLoad(`/shops?search=${encodeURIComponent(search)}`);

  return (
    <main className="page">
      <h1>Skip the waiting bench.</h1>
      <p className="muted">Pick your barber, pick a free time, and walk in when it is your turn.</p>
      <input
        className="search"
        type="search"
        placeholder="Search shop or area"
        aria-label="Search shop or area"
        maxLength={60}
        value={search}
        onChange={(e) => setSearch(e.target.value)}
      />
      {error && <p className="error" role="alert">{error}</p>}
      <div className="grid">
        {data?.shops.map((shop) => (
          <Link key={shop.id} to={`/shop/${shop.slug}`} className="card">
            <h3>{shop.name}</h3>
            <p>{shop.address}, {shop.city}</p>
          </Link>
        ))}
      </div>
      {data?.shops.length === 0 && <p className="muted">No shop found.</p>}
      <p className="muted footer">
        Do you run a barber shop? <Link to="/register-shop">Add your shop</Link>
      </p>
    </main>
  );
}

export default Home;

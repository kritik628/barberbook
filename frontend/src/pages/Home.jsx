import { useState } from "react";
import { Link } from "react-router-dom";
import Bench from "../components/Bench";
import Signboard from "../components/Signboard";
import { useLoad } from "../lib/useLoad";

function Home() {
  const [search, setSearch] = useState("");
  const { data, error } = useLoad(`/shops?search=${encodeURIComponent(search)}`);

  return (
    <main>
      <section className="hero">
        <h1>Skip the waiting bench.</h1>
        <p>Pick your barber and a free time. Walk in when it is your turn.</p>
        <Bench />
      </section>
      <div className="page">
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
        <div className="shops">
          {data?.shops.map((shop) => (
            <Link key={shop.id} to={`/shop/${shop.slug}`} className="shop">
              <Signboard shop={shop} />
              <p>{shop.address}, {shop.city}</p>
            </Link>
          ))}
        </div>
        {data?.shops.length === 0 && <p className="muted">No shop found. Try a different name or area.</p>}
        <p className="muted footer">
          Do you run a barber shop? <Link to="/register-shop">Add your shop</Link>
        </p>
      </div>
    </main>
  );
}

export default Home;

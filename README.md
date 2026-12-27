<img width="942" height="461" alt="Screenshot 2026-12-27 131015" src="https://github.com/user-attachments/assets/6e641292-c9e2-46c0-882f-546ccd771f08" />
# BarberBook

Online booking for barber shops. Customers see free slots live and book one. Barbers and shop owners run their day from a phone.

**Live site:** https://barberbook-u03y.onrender.com

**Try it (demo shop, no real people):** log in with password `demo12345` as

| Role | Mobile number |
| --- | --- |
| Customer | 6000000003 |
| Barber | 6000000002 |
| Shop owner | 6000000001 |

## The interesting part: no double booking

If many people press "Book" for the same slot at the same moment, exactly one gets it. Two layers make sure of that:

1. **Row lock.** Bookings for one barber are handled one at a time (`SELECT ... FOR UPDATE`).
2. **Exclusion constraint.** PostgreSQL itself refuses two overlapping bookings for the same barber, even if the code has a bug.

30 people booking one slot at once, repeated 20 times:

| Method | Result |
| --- | --- |
| | Check, then insert (no protection) | about 10 bookings for one slot | (no protection) | about 28 bookings for one slot |
| | Exclusion constraint only | always 1 booking, but some runs had database deadlocks (up to 11 in 600 requests) | | always 1 booking, but around 10% of requests fail with a database deadlock |
| **Lock + constraint (BarberBook)** | **20 of 20 rounds: 1 success (201) and 29 conflicts (409)** |

Live updates reached 20 connected screens in about 16 ms (median), measured on my laptop with no internet delay. Run `npm run measure` in `backend` to measure on your own machine. 20 connected screens in 17 ms (median) and 21 ms (95th percentile), measured on one 2-core Linux machine with no internet delay. Run `npm run measure` in `backend` to measure on your own machine.

## Features

- 4 roles: customer, barber, shop owner, platform admin
- Each shop's data is separate. The shop id always comes from the logged-in user, never from the request
- 34 REST API endpoints, checked with Zod
- Live slot updates with Socket.IO
- Razorpay (test mode) with signature checks and webhooks that are safe to repeat
- Walk-in customers, time off, opening hours, monthly numbers

## Tech

React, Node.js, Express, PostgreSQL, Prisma, Socket.IO, Razorpay, Docker, Jest, Supertest, Playwright, GitHub Actions

## Run it on your computer

You need Node.js 22 or newer. PostgreSQL is started for you.

```
cd backend
copy .env.example .env      (on Mac/Linux: cp .env.example .env)
npm install
npm run db:local            (keep this terminal open)
```

In a second terminal:

```
cd backend
npm run db:setup
npm run dev
```

In a third terminal:

```
cd frontend
npm install
npm run dev
```

Open http://localhost:5173

Or with Docker: `docker compose up --build`, then open http://localhost:4000

## Tests

```
cd backend
npm run test:coverage       (61 API tests)

cd ../frontend
npm run build
cd ../e2e
npm install
npm run browser             (first time only)
npm test                    (6 browser tests)
```

## Known limits

- Phone numbers are not verified with an OTP yet
- No "forgot password" page. An owner can reset a barber's password
- Refunds are marked in the dashboard but sent by hand
- Socket.IO runs on one server. More servers would need a Redis adapter

## Folders

| Folder | What is inside |
| --- | --- |
| `backend/src/services/bookings.js` | The booking engine |
| `backend/prisma` | Database tables and the exclusion constraint |
| `backend/tests` | API tests |
| `frontend/src` | React app |
| `e2e` | Browser tests |
| `static-prototype` | My first HTML/CSS/JS version (Days 1 to 5) |

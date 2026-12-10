# KisanSetu

KisanSetu is a full-stack agricultural marketplace for farmers, sugar mills, and local sugarcane buyers (kolhus). Farmers can compare buyers, publish available crops, receive offers, track orders, and follow payment status.

## Features

### Farmers

- Register and manage a farmer profile, farms, and crops.
- Save farm address details and optionally add coordinates manually or from device location. Coordinates enable distance and transport estimates.
- Compare mill and kolhu rates using distance, transport costs, and estimated net earnings; filter by minimum price and maximum distance.
- Publish sugarcane listings, review competing offers, and accept or reject offers, including partial-quantity purchases.
- View digital sugarcane slips (parchi), payments, marketplace orders, and notifications.
- Submit one rating and review per completed marketplace order.

### Mills and kolhus

- Create a buyer profile and manage sugarcane purchase and transport rates.
- Browse farmer listings and submit offers.
- Track accepted orders, delivery details, and payment status.
- View buyer analytics.

### Marketplace and administration

- Conditional quantity allocation prevents accepting offers beyond a listing's remaining quantity.
- Orders include delivery status, optional scheduled delivery, vehicle notes, weighment details, and payment status.
- Farmers and buyers receive marketplace notifications. Marketplace changes are audit logged.
- Analytics summarize farmer, buyer, and administrator activity.
- A price guide uses recent accepted offers and published buyer rates. It is a statistical median guide, not a machine-learning prediction.

## Technology

| Area | Technologies |
| --- | --- |
| Frontend | React 19, TypeScript, Vite, React Router, Tailwind CSS, Axios |
| Backend | Node.js, Express 5, TypeScript, Zod |
| Database | PostgreSQL, Prisma 7 |
| Authentication | JWT, bcryptjs, role-based authorization |

The frontend lazy-loads pages by route, preloads common destinations on hover or keyboard focus, and caches selected reads briefly to reduce repeat requests. In development, API response durations are printed in the browser console.

## Requirements

- Node.js and npm
- A PostgreSQL database (Neon or another PostgreSQL host)
- Git

## Local setup

### 1. Install dependencies

From the repository root:

```bash
cd backend
npm ci
```

In a second step, install the frontend dependencies:

```bash
cd ../frontend
npm ci
```

### 2. Configure the backend

Create `backend/.env` with your local database connection and a private JWT secret:

```dotenv
DATABASE_URL="postgresql://USER:PASSWORD@HOST:5432/DATABASE?sslmode=require"
JWT_SECRET="replace-with-a-random-secret-of-at-least-16-characters"
PORT=5000
JWT_EXPIRES_IN=7d
CORS_ORIGIN=http://localhost:5173
SEED_DEMO_PASSWORD="choose-a-local-demo-password"
```

Use a JWT secret of at least 32 characters in production. Keep real credentials in your local environment; do not commit `.env` files.

### 3. Apply database migrations and generate Prisma Client

From `backend/`:

```bash
npx prisma migrate deploy
npx prisma generate
```

This applies committed migrations without resetting the database. Do not use `prisma migrate reset` on a database with data you need to keep.

### 4. Start the backend

From `backend/`:

```bash
npm run dev
```

The API listens on port 5000 by default.

### 5. Configure and start the frontend

In another terminal:

```bash
cd frontend
cp .env.example .env
npm run dev
```

The Vite development server defaults to `http://localhost:5173`. Set `VITE_API_BASE_URL` in `frontend/.env` if the API uses a different base URL.

For browser geolocation, use HTTPS or localhost. If device location is unavailable, enter farm coordinates manually; a farm address can also be saved without coordinates.

## Optional demo data

From `backend/`, run:

```bash
npm run seed
```

The seed script upserts sample mills, kolhus, and rates. It sets the password of seeded accounts from `SEED_DEMO_PASSWORD` (default: `demo-password`) each time it runs. Use this only with a development database.

## Common commands

### Backend

```bash
npm run dev
npm run build
npm test
npm run seed
```

### Frontend

```bash
npm run dev
npm run build
npm run lint
```

The backend tests cover marketplace flows, decimal calculations, authentication, validation, and authorization. Frontend automated workflow tests are not currently configured.

## API overview

All routes are served under `/api`. Authenticated endpoints require a bearer JWT unless noted.

| Base path | Purpose |
| --- | --- |
| `/auth` | Registration, login, and current-user check |
| `/farmer` | Farmer profile, farm, and crop management |
| `/comparison` | Compare mills and kolhus for a farmer |
| `/mills`, `/kolhus`, `/buyers` | Buyer profiles and rates |
| `/marketplace` | Listings, offers, orders, delivery updates, and order reviews |
| `/slips`, `/payments` | Digital sugarcane slips and payment records |
| `/notifications` | List and mark notifications as read |
| `/analytics/summary` | Role-based dashboard analytics |
| `/insights/price` | Sugarcane price guide |
| `/health` | Health check |

## Current scope and follow-up

- Vehicle and transporter details are currently stored as notes; structured transporter assignment is not yet implemented.
- Delivery scheduling and weighment fields are available, while a complete dispute-resolution workflow is not.
- Price guidance aggregates recent published rates and accepted offers; it does not yet account for regional trends or make AI predictions.
- Some legacy rate, slip, payment, and crop quantity fields still use floating-point types. Marketplace financial fields use Prisma Decimal.

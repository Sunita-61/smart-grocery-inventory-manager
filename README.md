# PantryFlow — Smart Grocery List & Inventory Manager

A modern full-stack grocery, pantry, expiry, and intelligent restocking management application designed for **households, hostels, and small cafés**.

## Tech Stack

- **Frontend:** Next.js 15 (App Router), React 19, TypeScript, Tailwind CSS, Lucide Icons
- **Backend:** NestJS 10, TypeScript, REST API, Passport JWT Authentication, bcryptjs
- **Database:** PostgreSQL 16 (Docker Compose), Prisma ORM
- **Testing:** Jest (unit tests), Playwright (E2E browser tests)

## Project Structure

```text
.
├── backend/
│   ├── prisma/
│   │   ├── migrations/           # Prisma PostgreSQL migrations
│   │   ├── schema.prisma         # 12 relational models + enums
│   │   └── seed.ts               # Demo café dataset seed script
│   ├── src/
│   │   ├── auth/                 # Register, login, JWT strategy
│   │   ├── common/               # Guards, decorators, HouseholdAccessService
│   │   ├── dashboard/            # Aggregated KPIs, alerts & activity
│   │   ├── grocery-lists/        # Lists, entries, smart restock suggestions
│   │   ├── households/           # Workspace creation, invite codes, member roles
│   │   ├── inventory/            # Stock lots, FIFO consumption, expiry calculation
│   │   ├── items/                # Household item catalog & thresholds
│   │   ├── notifications/        # Alert detection & read state
│   │   ├── prisma/               # PrismaService
│   │   ├── recipes/              # Recipe ingredient availability & list sync
│   │   ├── users/                # User profile endpoints
│   │   ├── app.module.ts
│   │   ├── health.controller.ts
│   │   └── main.ts
│   ├── .env.example
│   └── package.json
├── frontend/
│   ├── src/
│   │   ├── app/
│   │   │   ├── alerts/           # Low-stock, expiry & restocking suggestions
│   │   │   ├── dashboard/        # Main KPI & watchlist dashboard
│   │   │   ├── grocery-lists/    # Shopping lists + 1-click pantry sync
│   │   │   ├── households/       # Workspace, invite code & member management
│   │   │   ├── inventory/        # Batch/lot table, filters, add/edit/consume modals
│   │   │   ├── login/            # Sign-in page (+ demo account fill)
│   │   │   ├── recipes/          # Recipe readiness & missing ingredient export
│   │   │   ├── register/         # Registration + optional workspace creation
│   │   │   ├── globals.css
│   │   │   ├── layout.tsx
│   │   │   └── page.tsx          # Landing page
│   │   ├── components/           # AppShell (responsive sidebar) & StatusBadges
│   │   ├── context/              # AuthContext + active workspace state
│   │   ├── lib/                  # Typed REST API client
│   │   └── types/                # Shared TypeScript interfaces
│   ├── tests/                    # Playwright E2E tests
│   ├── .env.example
│   └── package.json
├── docker-compose.yml            # PostgreSQL 16-alpine (port 5434)
├── .env.example
└── README.md
```

## Database Schema (12 Models)

`User`, `Household`, `HouseholdMember`, `Item`, `InventoryLot`, `GroceryList`, `GroceryEntry`, `Recipe`, `RecipeIngredient`, `PriceHistory`, `ConsumptionEvent`, and `Notification` — using `Decimal(12,3)` for quantities and `Decimal(10,2)` for prices.

## Setup & Execution

### 1. Start PostgreSQL

```bash
docker compose up -d postgres
```

### 2. Environment Configuration

Copy `.env.example` values into `backend/.env` and `frontend/.env.local`.

- **Backend (`backend/.env`):** `DATABASE_URL`, `PORT` (`4000`), `JWT_SECRET`, `JWT_EXPIRES_IN`, `CORS_ORIGIN` (`http://localhost:3000`)
- **Frontend (`frontend/.env.local`):** `NEXT_PUBLIC_API_URL` (`http://localhost:4000/api`)

### 3. Backend Setup, Migration, Seed & Run

```bash
cd backend
npm install
npx prisma migrate dev
npm run prisma:seed
npm run build
npm run start:dev
```

- **Backend API URL:** `http://localhost:4000/api`
- **Health Check:** `GET http://localhost:4000/api/health`

### 4. Frontend Setup & Run

```bash
cd frontend
npm install
npm run build
npm run dev
```

- **Frontend URL:** `http://localhost:3000`
- **Demo Account:** `demo@pantryflow.app` / `DemoPass123!`

## Testing

```bash
# Backend unit tests (Jest)
npm --prefix backend test

# Backend build
npm --prefix backend run build

# Frontend build
npm --prefix frontend run build

# Frontend E2E tests (Playwright — with backend & frontend running)
npm --prefix frontend run test:e2e
```

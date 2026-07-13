# AutoRepair Pro - Automotive Repair Shop Management System

A full-stack, production-ready web application for managing an automotive repair shop. Includes a public website, customer portal, and admin dashboard.

## Tech Stack

| Layer | Technologies |
|-------|-------------|
| Frontend | React 19, Vite, TypeScript, Tailwind CSS, React Router, React Query, React Hook Form, Zod, Framer Motion, Recharts |
| Backend | Node.js, Express, TypeScript |
| Database | **SQLite** (local dev) · **PostgreSQL** (production) · Prisma ORM |
| Auth | JWT, bcrypt |
| Other | Multer (uploads), PDFKit (invoices), ExcelJS (reports), Nodemailer (email) |

## Features

- **Public Website** — Home, Services, Quote Request, Appointment Booking, Contact
- **Customer Portal** — Register, login, view appointments/quotes/repairs/invoices, profile management
- **Admin Dashboard** — Stats, charts, customer/vehicle/repair/inventory/invoice/employee management
- **Reports** — Revenue, repairs, inventory, customers, employees (PDF/Excel export)
- **Global Search** — Search across customers, vehicles, repair orders, appointments, invoices
- **Security** — JWT auth, password hashing, rate limiting, helmet, input validation
- **Docker** — Full containerized deployment with PostgreSQL

## Quick Start (Local — SQLite, no Docker)

**Prerequisites:** Node.js 20+ only. No PostgreSQL or Docker required.

1. **Configure environment:**

```bash
cp .env.example backend/.env
```

The default `DATABASE_URL=file:./dev.db` creates `backend/prisma/dev.db` (paths are relative to the Prisma schema folder).

2. **Setup backend:**

```bash
cd backend
npm install
npm run db:setup
npm run dev
```

Or step by step:

```bash
cd backend
npm install
npx prisma db push
npm run db:seed
npm run dev
```

3. **Setup frontend** (new terminal):

```bash
cd frontend
npm install
npm run dev
```

4. Open http://localhost:5173

### One-liner backend workflow

From the `backend` folder:

```bash
npm install && npx prisma db push && npm run db:seed && npm run dev
```

## Production (Docker + PostgreSQL)

For production, the Docker build automatically switches Prisma to PostgreSQL and runs migrations:

```bash
cp .env.example .env
# Set DATABASE_URL to a PostgreSQL connection string in .env for docker-compose
docker compose up --build
```

- Frontend: http://localhost:5173
- Backend API: http://localhost:3001
- PostgreSQL: localhost:5432

The backend Dockerfile replaces `provider = "sqlite"` with `provider = "postgresql"` and runs `prisma migrate deploy`.

## Database Configuration

| Environment | Provider | DATABASE_URL | Setup command |
|-------------|----------|--------------|---------------|
| Local dev | SQLite | `file:./dev.db` | `npm run db:setup` |
| Production | PostgreSQL | `postgresql://user:pass@host:5432/db` | `npx prisma migrate deploy` |

The Prisma schema defaults to **SQLite** in the repo. Photo arrays are stored as JSON so the same schema works on both databases. Search uses case-insensitive matching on PostgreSQL and default matching on SQLite.

## Demo Accounts

| Role | Email | Password |
|------|-------|----------|
| Admin | admin@autorepair.com | admin123 |
| Manager | manager@autorepair.com | admin123 |
| Mechanic | mechanic1@autorepair.com | admin123 |
| Customer | customer1@example.com | admin123 |

## Project Structure

```
auto/
├── backend/
│   ├── prisma/          # Schema (SQLite default), migrations (PostgreSQL), seed
│   ├── src/
│   │   ├── routes/      # API route handlers
│   │   ├── middleware/  # Auth, validation, upload
│   │   └── lib/         # Prisma, auth, email, db helpers
│   └── Dockerfile
├── frontend/
│   ├── src/
│   │   ├── pages/       # Public, admin, portal, auth
│   │   ├── components/  # UI components, layouts
│   │   ├── context/     # Auth context
│   │   └── lib/         # API client
│   └── Dockerfile
├── docker-compose.yml
└── README.md
```

## API Documentation

See [API.md](./API.md) for full endpoint documentation.

## Environment Variables

| Variable | Description | Default (local) |
|----------|-------------|-----------------|
| DATABASE_URL | SQLite or PostgreSQL connection string | `file:./dev.db` |
| JWT_SECRET | JWT signing secret | — |
| JWT_EXPIRES_IN | Token expiration | 7d |
| PORT | Backend port | 3001 |
| FRONTEND_URL | CORS origin | http://localhost:5173 |
| VITE_API_URL | Frontend API base URL | http://localhost:3001/api |
| SMTP_* | Gmail SMTP settings for confirmation emails | — |
| SMTP_USER | Your Gmail address | — |
| SMTP_PASS | Gmail App Password (not your login password) | — |
| EMAIL_FROM | Sender address shown to customers | same as SMTP_USER |
| ADMIN_EMAIL | Shop inbox for new booking/quote alerts | same as SMTP_USER |

### Gmail setup (booking & quote confirmations)

To send confirmation emails to customers when they book or request a quote:

1. Turn on **2-Step Verification** for your Google account
2. Create an **App Password** at [Google App Passwords](https://myaccount.google.com/apppasswords)
3. Add these to `backend/.env`:

```env
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USER=your.email@gmail.com
SMTP_PASS=xxxx xxxx xxxx xxxx
EMAIL_FROM=your.email@gmail.com
ADMIN_EMAIL=your.email@gmail.com
```

4. Restart the backend (`npm run dev`)

Customers receive a confirmation at the email they enter on the booking or quote form.

## Seed Data

The seed script creates:
- 50 customers with user accounts
- 100 vehicles
- 20 repair orders with parts and invoices
- 30 appointments
- 15 quote requests
- 15 inventory parts
- 10 services
+ 35 services
- Admin, manager, 4 mechanics, 1 receptionist

## License

MIT

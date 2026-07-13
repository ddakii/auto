# API Documentation

Base URL: `http://localhost:3001/api`

## Authentication

All protected endpoints require a Bearer token in the `Authorization` header.

### POST /auth/register — Register customer
### POST /auth/login — Login, returns `{ user, token }`
### GET /auth/me — Current user profile
### PUT /auth/profile — Update profile

## Public Endpoints

- GET /services — List services
- GET /services/:slug — Service details
- POST /quotes — Submit quote (multipart for photos)
- POST /appointments — Book appointment
- GET /appointments/available-slots?date=YYYY-MM-DD
- POST /contact — Contact form

## Customer Endpoints

- GET /appointments/my, /quotes/my, /repairs/my, /invoices/my, /vehicles/my
- GET /invoices/:id/pdf — Download PDF

## Admin Endpoints (Staff Auth)

- GET /dashboard/stats, /dashboard/charts/revenue, /dashboard/charts/appointments, /dashboard/charts/repairs
- CRUD /customers, /vehicles, /repairs, /inventory, /invoices, /employees
- GET /appointments, PATCH /appointments/:id/status
- GET /quotes, PATCH /quotes/:id
- GET /search?q=query
- GET /reports/revenue, /reports/repairs, /reports/inventory, /reports/services, /reports/customers, /reports/employees
- Reports support ?format=pdf or ?format=excel

See README.md for demo accounts and setup instructions.

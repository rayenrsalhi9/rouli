# Rouli

Rouli is an electric bike and scooter rental backend for Monastir: customers reserve a vehicle and receive a digital coupon, then pay at the agency.

Features:

- Browse and filter active vehicles, categories, and agencies.
- Register, sign in, and manage a customer profile with JWT authentication.
- Reserve vehicles, receive a coupon, view reservation history and stats, and cancel eligible reservations.
- Manage reservations in Django admin with lifecycle actions.
- Load repeatable demo agencies, vehicles, account, and reservation history.

## Tech stack

- Django 6.1, Django REST Framework, SimpleJWT, django-filter, django-cors-headers, and SQLite.
- Client: React + TypeScript in a separate repository ([client repository](https://github.com/OWNER/REPOSITORY)).

## Quick start

Prerequisites: Python 3.12+ and `make`.

From the repository root:

```sh
make setup
make run
```

The API is at `http://127.0.0.1:8000/`. Demo customer: `demo@rouli.tn` / `Demo-Rouli-2026`. The Django admin is at `http://127.0.0.1:8000/admin/`; create an admin account with `(cd server && .venv/bin/python manage.py createsuperuser)`.

Run the test suite with:

```sh
make test
```

## API overview

All API paths are under `http://127.0.0.1:8000`. Authentication is via `Authorization: Bearer <access-token>` where required.

| Method     | URL                                | Auth required | Purpose                                    |
| ---------- | ---------------------------------- | ------------- | ------------------------------------------ |
| GET        | `/api/`                            | No            | Browse the API route index                 |
| POST       | `/api/auth/register/`              | No            | Register and return user and tokens        |
| POST       | `/api/auth/login/`                 | No            | Sign in and obtain tokens                  |
| POST       | `/api/auth/refresh/`               | No            | Refresh the access token                   |
| POST       | `/api/auth/logout/`                | No            | Blacklist a refresh token                  |
| GET, PATCH | `/api/auth/me/`                    | Yes           | Read or update the current profile         |
| GET        | `/api/me/reservations/`            | Yes           | List the current user's reservations       |
| GET        | `/api/me/coupons/`                 | Yes           | List the user's pending and active coupons |
| GET        | `/api/me/stats/`                   | Yes           | Get completed-ride statistics              |
| GET        | `/api/vehicles/`                   | No            | List active vehicles                       |
| GET        | `/api/vehicles/{slug}/`            | No            | Get vehicle details                        |
| GET        | `/api/vehicles/{slug}/related/`    | No            | Get up to three related vehicles           |
| GET        | `/api/categories/`                 | No            | List categories                            |
| GET        | `/api/categories/{slug}/`          | No            | Get category details                       |
| GET        | `/api/agencies/`                   | No            | List agencies                              |
| GET        | `/api/agencies/{slug}/`            | No            | Get agency details                         |
| POST       | `/api/reservations/`               | Yes           | Create a reservation                       |
| GET        | `/api/reservations/{uuid}/`        | Yes           | Get the current user's reservation         |
| PATCH      | `/api/reservations/{uuid}/cancel/` | Yes           | Cancel an eligible reservation             |

`GET /api/vehicles/` supports `type` (`bike` or `scooter`), `agency` and `category` slugs, `max_price`, `search`, and `ordering` (`price_per_day_dt`, `rating`, `range_km`, or `name`; prefix with `-` for descending). Pagination uses `page`.

## Booking rules

- Reservations last 1–7 days. Equal start and end dates count as one day; the stored end date is exclusive.
- The start date cannot be in the past or more than 90 days ahead.
- Coupons use `RL-MNS-XXXXXX` with six generated characters.
- The API returns `409 Conflict` when no units remain or a reservation cannot be cancelled.
- Cancellation is allowed only while pending.
- Status lifecycle: `pending` → `active` → `completed`, or `pending` → `cancelled`.

## Design decisions

- Availability is computed from reservations; there is no separate stock counter.
- Booking rules live in `server/bookings/services.py`.
- SQLite uses `transaction_mode=IMMEDIATE` to reduce double-booking risk.
- Prices and totals are computed server-side.
- JWT access tokens last 15 minutes; refresh tokens rotate and are blacklisted after rotation.
- Email and username uniqueness are case-insensitive.

## Known limitations

- SQLite and Django's development server are intended for local use; production should use PostgreSQL and Gunicorn.
- Concurrency protection does not have an automated test.
- Tokens are stored client-side; the refresh token is in `localStorage`.
- There is no rate limiting, email verification, password reset, or loyalty-points feature.
- Vehicle images are static paths served by the client.

## Project structure

```text
server/       Django project and API
  accounts/   users and authentication
  agencies/   agency API
  bookings/   reservations and booking rules
  vehicles/   categories, vehicles, and demo seed command
client/       React client (separate repository)
Makefile      local setup, run, test, seed, and reset commands
```

To run the client against this API, configure `VITE_API_URL=http://127.0.0.1:8000/api` in the client environment.

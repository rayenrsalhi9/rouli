# Rouli Client

Rouli is the React client for electric bike and scooter rentals in Monastir. Customers can browse vehicles and agencies, reserve a vehicle, and manage their reservations and profile.

## Stack

- React, TypeScript, Vite, and Tailwind CSS
- Django REST API with JWT authentication ([backend repository](https://github.com/OWNER/rouli) — replace this placeholder with the repository URL)

## Prerequisites

- Node.js 20.19+ or 22.12+
- npm
- The Rouli backend running locally

## Quick start

Start the backend first, then from this directory run:

```sh
npm ci
cp .env.example .env
npm run dev
```

The client runs at `http://localhost:3000`. `VITE_API_URL` in `.env` points it to the backend API; `.env.example` contains the local example. The example demo account is `demo@rouli.tn` / `Demo-Rouli-2026`.

To check the client:

```sh
npm run lint
npm run build
```

## Pages

- `/` — home and vehicle catalogue
- `/vehicules` — all vehicles; `?type=bike` and `?type=scooter` filter by type
- `/vehicules/:bikeId` — vehicle details and booking
- `/agences` and `/agences/:agencyId` — agency list and details
- `/login` and `/register` — authentication
- `/profile`, `/reservations`, and `/reservations/:reservationId` — account and booking pages (authentication required)
- Other paths show the not-found page

## Limitations

- Refresh tokens are kept in `localStorage`.
- There is no offline support.

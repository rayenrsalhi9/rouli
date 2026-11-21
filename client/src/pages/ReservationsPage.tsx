import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight } from 'iconoir-react'
import { Footer } from '../components/Footer'
import { Navbar } from '../components/Navbar'
import { getErrorMessage } from '../lib/api'
import {
  formatReservationDate,
  formatReservationPrice,
  getReservation,
  getSavedReservationIds,
  RESERVATION_STATUS_LABELS,
} from '../lib/reservations'
import type { Reservation } from '../types'

interface SavedReservation {
  id: string
  reservation?: Reservation
  error?: string
}

type ReservationsState =
  | { status: 'loading' }
  | { status: 'empty' }
  | { status: 'error'; message: string }
  | { status: 'loaded'; items: SavedReservation[] }

export function ReservationsPage() {
  const [state, setState] = useState<ReservationsState>({ status: 'loading' })
  const [retry, setRetry] = useState(0)

  useEffect(() => {
    const controller = new AbortController()
    setState({ status: 'loading' })

    const load = async () => {
      try {
        const ids = getSavedReservationIds()
        if (ids.length === 0) {
          setState({ status: 'empty' })
          return
        }
        const items = await Promise.all(
          ids.map(async (id): Promise<SavedReservation> => {
            try {
              return {
                id,
                reservation: await getReservation(id, controller.signal),
              }
            } catch (error) {
              return { id, error: getErrorMessage(error) }
            }
          }),
        )
        if (!controller.signal.aborted) setState({ status: 'loaded', items })
      } catch (error) {
        if (!controller.signal.aborted) {
          setState({ status: 'error', message: getErrorMessage(error) })
        }
      }
    }

    void load()
    return () => controller.abort()
  }, [retry])

  return (
    <div className="flex min-h-screen flex-col bg-surface text-ink">
      <Navbar />
      <main
        id="main"
        tabIndex={-1}
        className="mx-auto w-full max-w-narrow flex-1 px-4 pb-20 pt-nav sm:px-6"
      >
        <header className="py-10 sm:py-14">
          <p className="text-sm font-medium text-brand-ink">Mon compte</p>
          <h1 className="mt-2 break-words font-display text-3xl font-semibold text-neutral-900 sm:text-5xl">
            Mes réservations
          </h1>
          <p className="mt-3 max-w-2xl text-neutral-600">
            Retrouvez vos codes coupon et les détails de chaque réservation.
          </p>
        </header>

        {state.status === 'loading' ? (
          <p role="status" className="rounded-2xl border border-neutral-200 bg-white p-6 text-neutral-600">
            Chargement de vos réservations…
          </p>
        ) : state.status === 'error' ? (
          <section role="alert" className="rounded-2xl border border-red-200 bg-white p-6">
            <p className="text-neutral-800">{state.message}</p>
            <button
              type="button"
              onClick={() => setRetry((value) => value + 1)}
              className="mt-4 min-h-10 rounded-full border border-neutral-200 px-4 text-sm font-semibold text-neutral-800 hover:border-neutral-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-ink"
            >
              Réessayer
            </button>
          </section>
        ) : state.status === 'empty' ? (
          <section className="rounded-2xl border border-neutral-200 bg-white p-6">
            <p className="text-neutral-700">Aucune réservation enregistrée sur cet appareil.</p>
            <Link
              to="/vehicules"
              className="mt-4 inline-flex items-center gap-2 text-sm font-semibold text-brand-ink underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-ink"
            >
              Découvrir les véhicules <ArrowRight aria-hidden="true" className="size-4" />
            </Link>
          </section>
        ) : (
          <div className="space-y-4">
            {state.items.map((item) =>
              item.reservation ? (
                <article
                  key={item.id}
                  className="flex flex-col gap-4 rounded-2xl border border-neutral-200/70 bg-white p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="break-words font-display text-xl font-semibold text-neutral-900">
                        {item.reservation.vehicle.name}
                      </h2>
                      <span className="rounded-full bg-surface px-3 py-1 text-xs font-medium text-neutral-700">
                        {RESERVATION_STATUS_LABELS[item.reservation.status]}
                      </span>
                    </div>
                    <p className="mt-1 text-sm text-neutral-600">
                      {formatReservationDate(item.reservation.start_date)} –{' '}
                      {formatReservationDate(item.reservation.end_date)} (fin exclusive)
                    </p>
                    <p className="mt-2 font-mono text-sm font-semibold tracking-wide text-neutral-900">
                      {item.reservation.code}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center justify-between gap-4 sm:justify-end">
                    <span className="text-sm font-semibold text-neutral-900">
                      {formatReservationPrice(item.reservation.total_dt)}
                    </span>
                    <Link
                      to={`/reservations/${encodeURIComponent(item.reservation.id)}`}
                      aria-label={`Voir la réservation ${item.reservation.code}`}
                      className="inline-flex min-h-10 items-center gap-2 rounded-full border border-neutral-200 px-4 text-sm font-semibold text-neutral-800 hover:border-neutral-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-ink"
                    >
                      Détails <ArrowRight aria-hidden="true" className="size-4" />
                    </Link>
                  </div>
                  {item.error && (
                    <p role="alert" className="text-sm text-red-800">
                      Cette réservation n’a pas pu être chargée : {item.error}
                    </p>
                  )}
                </article>
              ) : (
                <p
                  key={item.id}
                  role="alert"
                  className="rounded-2xl border border-red-200 bg-white p-5 text-sm text-red-800"
                >
                  Réservation {item.id} : {item.error}
                </p>
              ),
            )}
          </div>
        )}
      </main>
      <Footer />
    </div>
  )
}

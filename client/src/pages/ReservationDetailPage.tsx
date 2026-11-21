import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { Footer } from '../components/Footer'
import { Navbar } from '../components/Navbar'
import { ApiError, getErrorMessage } from '../lib/api'
import {
  cancelReservation,
  formatReservationDate,
  formatReservationPrice,
  getReservation,
  RESERVATION_STATUS_LABELS,
} from '../lib/reservations'
import { getImageUrl } from '../lib/vehicles'
import type { Reservation } from '../types'

export function ReservationDetailPage() {
  const { reservationId = '' } = useParams()
  const [reservation, setReservation] = useState<Reservation | null>(null)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [cancelError, setCancelError] = useState('')
  const [cancelling, setCancelling] = useState(false)
  const [retry, setRetry] = useState(0)

  useEffect(() => {
    if (!reservationId) {
      setLoading(false)
      setLoadError('Cette réservation est introuvable.')
      return
    }

    const controller = new AbortController()
    setLoading(true)
    setLoadError('')
    getReservation(reservationId, controller.signal)
      .then((result) => {
        if (!controller.signal.aborted) setReservation(result)
      })
      .catch((error: unknown) => {
        if (!controller.signal.aborted) setLoadError(getErrorMessage(error))
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false)
      })
    return () => controller.abort()
  }, [reservationId, retry])

  const handleCancel = async () => {
    if (!reservation || !window.confirm('Voulez-vous vraiment annuler cette réservation ?')) {
      return
    }
    setCancelling(true)
    setCancelError('')
    try {
      setReservation(await cancelReservation(reservation.id))
    } catch (error) {
      if (error instanceof ApiError && error.status === 409) {
        setCancelError(error.message)
        try {
          setReservation(await getReservation(reservation.id))
        } catch (refreshError) {
          setCancelError(`${error.message} ${getErrorMessage(refreshError)}`)
        }
      } else {
        setCancelError(getErrorMessage(error))
      }
    } finally {
      setCancelling(false)
    }
  }

  return (
    <div className="flex min-h-screen flex-col bg-surface text-ink">
      <Navbar />
      <main
        id="main"
        tabIndex={-1}
        className="mx-auto w-full max-w-narrow flex-1 px-4 pb-20 pt-nav sm:px-6"
      >
        <header className="py-10 sm:py-14">
          <Link
            to="/reservations"
            className="text-sm font-medium text-brand-ink underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-ink"
          >
            Mes réservations
          </Link>
          <h1 className="mt-3 break-words font-display text-3xl font-semibold text-neutral-900 sm:text-5xl">
            Détail de la réservation
          </h1>
        </header>

        {loading ? (
          <p role="status" className="rounded-2xl border border-neutral-200 bg-white p-6 text-neutral-600">
            Chargement de la réservation…
          </p>
        ) : loadError ? (
          <section role="alert" className="rounded-2xl border border-red-200 bg-white p-6">
            <p className="text-neutral-800">{loadError}</p>
            <button
              type="button"
              onClick={() => setRetry((value) => value + 1)}
              className="mt-4 min-h-10 rounded-full border border-neutral-200 px-4 text-sm font-semibold text-neutral-800 hover:border-neutral-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-ink"
            >
              Réessayer
            </button>
          </section>
        ) : reservation ? (
          <article className="overflow-hidden rounded-3xl border border-neutral-200/70 bg-white">
            <div className="grid min-w-0 md:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)]">
              <div className="relative min-h-56 bg-surface-subtle md:min-h-80">
                {reservation.vehicle.image ? (
                  <img
                    src={getImageUrl(reservation.vehicle.image)}
                    alt={reservation.vehicle.name}
                    className="absolute inset-0 h-full w-full object-cover"
                  />
                ) : (
                  <div className="flex min-h-56 items-center justify-center text-sm text-neutral-500">
                    Image non disponible
                  </div>
                )}
              </div>
              <div className="min-w-0 p-5 sm:p-8">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <p className="text-sm font-medium text-brand-ink">Réservation Rouli</p>
                  <span className="rounded-full bg-surface px-3 py-1.5 text-sm font-medium text-neutral-700">
                    {RESERVATION_STATUS_LABELS[reservation.status]}
                  </span>
                </div>
                <h2 className="mt-3 break-words font-display text-2xl font-semibold text-neutral-900">
                  {reservation.vehicle.name}
                </h2>
                <p className="mt-1 text-sm text-neutral-600">{reservation.agency.name}</p>

                <div className="mt-5 rounded-2xl border border-brand/30 bg-surface-brand p-4">
                  <p className="text-sm text-neutral-700">Code coupon</p>
                  <p className="mt-1 break-all font-display text-2xl font-semibold tracking-wide text-neutral-900">
                    {reservation.code}
                  </p>
                </div>

                <dl className="mt-5 grid grid-cols-2 gap-x-4 gap-y-4 text-sm">
                  <div>
                    <dt className="text-neutral-500">Début</dt>
                    <dd className="mt-1 font-medium text-neutral-900">
                      {formatReservationDate(reservation.start_date)}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-neutral-500">Fin (exclusive)</dt>
                    <dd className="mt-1 font-medium text-neutral-900">
                      {formatReservationDate(reservation.end_date)}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-neutral-500">Durée</dt>
                    <dd className="mt-1 font-medium text-neutral-900">
                      {reservation.days} {reservation.days > 1 ? 'jours' : 'jour'}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-neutral-500">Total</dt>
                    <dd className="mt-1 font-medium text-neutral-900">
                      {formatReservationPrice(reservation.total_dt)}
                    </dd>
                  </div>
                </dl>

                <p className="mt-5 rounded-xl bg-surface px-4 py-3 text-sm leading-relaxed text-neutral-700">
                  Le paiement se fait à l’agence au moment du retrait.
                </p>

                {cancelError && (
                  <p role="alert" className="mt-4 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">
                    {cancelError}
                  </p>
                )}

                {reservation.status === 'pending' && (
                  <button
                    type="button"
                    onClick={() => void handleCancel()}
                    disabled={cancelling}
                    className="mt-5 min-h-11 rounded-full border border-red-200 px-5 text-sm font-semibold text-red-800 hover:border-red-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-700 disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {cancelling ? 'Annulation…' : 'Annuler la réservation'}
                  </button>
                )}
              </div>
            </div>
          </article>
        ) : (
          <p role="status" className="rounded-2xl border border-neutral-200 bg-white p-6 text-neutral-600">
            Aucune réservation à afficher.
          </p>
        )}
      </main>
      <Footer />
    </div>
  )
}

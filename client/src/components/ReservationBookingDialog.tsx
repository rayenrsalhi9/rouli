import { useRef, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { Dialog } from './Dialog'
import { ApiError, getErrorMessage } from '../lib/api'
import {
  addDaysToDate,
  createReservation,
  formatReservationDate,
  formatReservationPrice,
  getLocalDateInputValue,
  getReservationDays,
  rememberReservation,
} from '../lib/reservations'
import type { FieldErrors, Reservation, VehicleDetail } from '../types'

interface ReservationBookingDialogProps {
  vehicle: VehicleDetail
  onClose: () => void
}

export function ReservationBookingDialog({
  vehicle,
  onClose,
}: ReservationBookingDialogProps) {
  const startDateRef = useRef<HTMLInputElement>(null)
  const [startDate, setStartDate] = useState(() => getLocalDateInputValue())
  const [endDate, setEndDate] = useState(() =>
    addDaysToDate(getLocalDateInputValue(), 1),
  )
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({})
  const [formError, setFormError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [reservation, setReservation] = useState<Reservation | null>(null)
  const [storageWarning, setStorageWarning] = useState('')
  const [copyMessage, setCopyMessage] = useState('')

  const today = getLocalDateInputValue()
  const lastStartDate = addDaysToDate(today, 90)
  const rangeIsReversed = Boolean(startDate && endDate && endDate < startDate)
  const days =
    startDate && endDate && !rangeIsReversed
      ? getReservationDays(startDate, endDate)
      : null
  const rangeIsTooLong = days !== null && days > 7
  const estimatedTotal =
    days === null ? null : vehicle.price_per_day_dt * days

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setFieldErrors({})
    setFormError('')
    setSubmitting(true)

    try {
      const created = await createReservation({
        vehicle: vehicle.id,
        start_date: startDate,
        end_date: endDate,
      })
      setReservation(created)
      try {
        rememberReservation(created.id)
      } catch (error) {
        setStorageWarning(
          `${getErrorMessage(error)} Vous pouvez toujours consulter cette réservation avec le lien ci-dessous.`,
        )
      }
    } catch (error) {
      if (error instanceof ApiError) {
        setFieldErrors(error.fields)
        if (error.status === 409) {
          setFormError(
            `${error.message} Essayez de choisir d’autres dates.`,
          )
        } else if (
          Object.keys(error.fields).length === 0 ||
          (!error.fields.start_date && !error.fields.end_date)
        ) {
          setFormError(error.message)
        }
      } else {
        setFormError(getErrorMessage(error))
      }
    } finally {
      setSubmitting(false)
    }
  }

  const copyCode = async () => {
    setCopyMessage('')
    if (!navigator.clipboard?.writeText) {
      setCopyMessage('La copie automatique est indisponible. Sélectionnez le code pour le copier.')
      return
    }
    try {
      await navigator.clipboard.writeText(reservation?.code ?? '')
      setCopyMessage('Code copié.')
    } catch (error) {
      setCopyMessage(`Copie impossible : ${getErrorMessage(error)}`)
    }
  }

  return (
    <Dialog
      label={reservation ? 'Confirmation de réservation' : 'Réserver ce véhicule'}
      onClose={onClose}
      initialFocusRef={startDateRef}
    >
      {({ titleId, descriptionId, requestClose }) =>
        reservation ? (
          <section aria-labelledby={titleId}>
            <p className="text-sm font-medium text-brand-ink">Réservation confirmée</p>
            <h2
              id={titleId}
              className="mt-2 break-words font-display text-2xl font-semibold text-neutral-900 sm:text-3xl"
            >
              Votre véhicule vous attend
            </h2>
            <p id={descriptionId} className="mt-2 text-sm text-neutral-600">
              Présentez ce code à l’agence. Le paiement se fait sur place.
            </p>

            <div className="mt-5 rounded-2xl border border-brand/30 bg-surface-brand p-4">
              <p className="text-sm font-medium text-neutral-700">Votre code coupon</p>
              <div className="mt-2 flex flex-wrap items-center gap-3">
                <code className="min-w-0 flex-1 break-all font-display text-2xl font-semibold tracking-wide text-neutral-900 sm:text-3xl">
                  {reservation.code}
                </code>
                <button
                  type="button"
                  onClick={() => void copyCode()}
                  className="min-h-10 rounded-full border border-neutral-300 bg-white px-4 text-sm font-semibold text-neutral-800 hover:border-neutral-500 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-ink"
                >
                  Copier
                </button>
              </div>
              {copyMessage && (
                <p role="status" className="mt-2 text-sm text-neutral-700">
                  {copyMessage}
                </p>
              )}
            </div>

            <dl className="mt-5 grid grid-cols-2 gap-x-4 gap-y-3 text-sm">
              <div>
                <dt className="text-neutral-500">Véhicule</dt>
                <dd className="mt-0.5 font-medium text-neutral-900">{reservation.vehicle.name}</dd>
              </div>
              <div>
                <dt className="text-neutral-500">Agence</dt>
                <dd className="mt-0.5 font-medium text-neutral-900">{reservation.agency.name}</dd>
              </div>
              <div>
                <dt className="text-neutral-500">Début</dt>
                <dd className="mt-0.5 font-medium text-neutral-900">
                  {formatReservationDate(reservation.start_date)}
                </dd>
              </div>
              <div>
                <dt className="text-neutral-500">Fin (exclusive)</dt>
                <dd className="mt-0.5 font-medium text-neutral-900">
                  {formatReservationDate(reservation.end_date)}
                </dd>
              </div>
              <div>
                <dt className="text-neutral-500">Durée</dt>
                <dd className="mt-0.5 font-medium text-neutral-900">
                  {reservation.days} {reservation.days > 1 ? 'jours' : 'jour'}
                </dd>
              </div>
              <div>
                <dt className="text-neutral-500">Total</dt>
                <dd className="mt-0.5 font-medium text-neutral-900">
                  {formatReservationPrice(reservation.total_dt)}
                </dd>
              </div>
            </dl>

            {storageWarning && (
              <p role="alert" className="mt-4 rounded-xl border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-950">
                {storageWarning}
              </p>
            )}

            <div className="mt-6 flex flex-wrap gap-3">
              <Link
                to={`/reservations/${encodeURIComponent(reservation.id)}`}
                onClick={requestClose}
                className="inline-flex min-h-11 items-center justify-center rounded-full bg-brand px-5 text-sm font-bold text-brand-on hover:bg-brand-dark focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-ink"
              >
                Voir ma réservation
              </Link>
              <button
                type="button"
                onClick={requestClose}
                className="min-h-11 rounded-full border border-neutral-200 px-5 text-sm font-semibold text-neutral-700 hover:border-neutral-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-ink"
              >
                Fermer
              </button>
            </div>
          </section>
        ) : (
          <section aria-labelledby={titleId}>
            <p className="text-sm font-medium text-brand-ink">Réservation</p>
            <h2
              id={titleId}
              className="mt-2 break-words font-display text-2xl font-semibold text-neutral-900 sm:text-3xl"
            >
              Réserver {vehicle.name}
            </h2>
            <p id={descriptionId} className="mt-2 text-sm text-neutral-600">
              Choisissez vos dates. Le paiement se fait à l’agence au retrait.
            </p>

            <form onSubmit={handleSubmit} className="mt-6 space-y-4" noValidate>
              <div>
                <label htmlFor="reservation-start-date" className="text-sm font-medium text-neutral-700">
                  Date de début
                </label>
                <input
                  ref={startDateRef}
                  id="reservation-start-date"
                  type="date"
                  value={startDate}
                  min={today}
                  max={lastStartDate}
                  required
                  disabled={submitting}
                  aria-invalid={Boolean(fieldErrors.start_date)}
                  aria-describedby={fieldErrors.start_date ? 'reservation-start-error' : 'reservation-date-limit'}
                  onChange={(event) => {
                    setStartDate(event.target.value)
                    if (endDate && event.target.value && endDate < event.target.value) {
                      setEndDate(event.target.value)
                    }
                    setFieldErrors({})
                    setFormError('')
                  }}
                  className="mt-1 min-h-11 w-full rounded-xl border border-neutral-200 bg-neutral-50 px-3 text-neutral-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-ink disabled:opacity-60"
                />
                {fieldErrors.start_date?.[0] ? (
                  <p id="reservation-start-error" role="alert" className="mt-1 text-xs font-medium text-red-700">
                    {fieldErrors.start_date[0]}
                  </p>
                ) : (
                  <p id="reservation-date-limit" className="mt-1 text-xs text-neutral-500">
                    Réservation possible jusqu’à 90 jours à l’avance.
                  </p>
                )}
              </div>

              <div>
                <label htmlFor="reservation-end-date" className="text-sm font-medium text-neutral-700">
                  Date de fin
                </label>
                <input
                  id="reservation-end-date"
                  type="date"
                  value={endDate}
                  min={startDate || today}
                  required
                  disabled={submitting}
                  aria-invalid={Boolean(fieldErrors.end_date) || rangeIsReversed || rangeIsTooLong}
                  aria-describedby={
                    fieldErrors.end_date
                      ? 'reservation-end-error'
                      : rangeIsReversed
                        ? 'reservation-range-error'
                        : rangeIsTooLong
                          ? 'reservation-length-error'
                          : undefined
                  }
                  onChange={(event) => {
                    setEndDate(event.target.value)
                    setFieldErrors({})
                    setFormError('')
                  }}
                  className="mt-1 min-h-11 w-full rounded-xl border border-neutral-200 bg-neutral-50 px-3 text-neutral-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-ink disabled:opacity-60"
                />
                {fieldErrors.end_date?.[0] ? (
                  <p id="reservation-end-error" role="alert" className="mt-1 text-xs font-medium text-red-700">
                    {fieldErrors.end_date[0]}
                  </p>
                ) : rangeIsReversed ? (
                  <p id="reservation-range-error" role="alert" className="mt-1 text-xs font-medium text-red-700">
                    La date de fin doit être le même jour ou après le début.
                  </p>
                ) : rangeIsTooLong ? (
                  <p id="reservation-length-error" role="alert" className="mt-1 text-xs font-medium text-red-700">
                    La durée maximale est de 7 jours. Choisissez une date de fin plus proche.
                  </p>
                ) : (
                  <p className="mt-1 text-xs text-neutral-500">
                    Le jour de fin est exclusif : le véhicule est libre ce jour-là.
                  </p>
                )}
              </div>

              {days !== null && (
                <div className="flex items-center justify-between gap-4 rounded-2xl bg-surface px-4 py-3">
                  <div>
                    <p className="text-sm text-neutral-600">
                      Estimation · {days} {days > 1 ? 'jours' : 'jour'}
                    </p>
                    <p className="mt-0.5 font-display text-xl font-semibold text-neutral-900">
                      {formatReservationPrice(estimatedTotal ?? 0)}
                    </p>
                  </div>
                  <p className="max-w-36 text-right text-xs leading-relaxed text-neutral-500">
                    Le total définitif sera confirmé après réservation.
                  </p>
                </div>
              )}

              {formError && (
                <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">
                  {formError}
                </p>
              )}

              <div className="flex flex-wrap gap-3 pt-1">
                <button
                  type="submit"
                  disabled={submitting || rangeIsReversed || rangeIsTooLong || !startDate || !endDate}
                  className="inline-flex min-h-11 flex-1 items-center justify-center rounded-full bg-brand px-5 text-sm font-bold text-brand-on hover:bg-brand-dark focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-ink disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {submitting ? 'Réservation…' : 'Confirmer la réservation'}
                </button>
                <button
                  type="button"
                  onClick={requestClose}
                  disabled={submitting}
                  className="min-h-11 rounded-full border border-neutral-200 px-5 text-sm font-semibold text-neutral-700 hover:border-neutral-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-ink disabled:opacity-60"
                >
                  Retour
                </button>
              </div>
            </form>
          </section>
        )
      }
    </Dialog>
  )
}

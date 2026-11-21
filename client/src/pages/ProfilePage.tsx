import { useEffect, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { Footer } from '../components/Footer'
import { FormField } from '../components/FormField'
import { Navbar } from '../components/Navbar'
import { useAuth } from '../context/AuthContext'
import { ApiError, getErrorMessage } from '../lib/api'
import {
  formatReservationDate,
  formatReservationPrice,
  getMyCoupons,
  getMyReservations,
  getMyStats,
  RESERVATION_STATUS_LABELS,
} from '../lib/reservations'
import { getImageUrl } from '../lib/vehicles'
import type {
  FieldErrors,
  Reservation,
  ReservationStats,
  ReservationStatus,
} from '../types'

type ResourceState<T> =
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | { status: 'loaded'; data: T }

function useProfileResource<T>(
  load: (signal: AbortSignal) => Promise<T>,
): { state: ResourceState<T>; retry: () => void } {
  const [state, setState] = useState<ResourceState<T>>({ status: 'loading' })
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    const controller = new AbortController()
    setState({ status: 'loading' })
    void load(controller.signal)
      .then((data) => {
        if (!controller.signal.aborted) setState({ status: 'loaded', data })
      })
      .catch((error: unknown) => {
        if (!controller.signal.aborted) {
          setState({ status: 'error', message: getErrorMessage(error) })
        }
      })
    return () => controller.abort()
  }, [attempt, load])

  return { state, retry: () => setAttempt((value) => value + 1) }
}

const loadStats = (signal: AbortSignal) => getMyStats(signal)
const loadCoupons = (signal: AbortSignal) => getMyCoupons(signal)
const loadReservations = (signal: AbortSignal) => getMyReservations(signal)

const statusStyles: Record<ReservationStatus, string> = {
  pending: 'bg-amber-50 text-amber-900',
  active: 'bg-surface-brand text-brand-ink',
  completed: 'bg-neutral-100 text-neutral-700',
  cancelled: 'bg-red-50 text-red-800',
}

function StatusBadge({ status }: { status: ReservationStatus }) {
  return (
    <span className={`inline-flex rounded-full px-3 py-1 text-xs font-semibold ${statusStyles[status]}`}>
      {RESERVATION_STATUS_LABELS[status]}
    </span>
  )
}

function SectionError({
  message,
  onRetry,
}: {
  message: string
  onRetry: () => void
}) {
  return (
    <div role="alert" className="rounded-2xl border border-red-200 bg-red-50 p-4">
      <p className="text-sm text-red-800">{message}</p>
      <button
        type="button"
        onClick={onRetry}
        className="mt-3 min-h-9 rounded-full border border-red-200 bg-white px-4 text-sm font-semibold text-red-800 hover:border-red-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-ink"
      >
        Réessayer
      </button>
    </div>
  )
}

function ReservationSkeleton({ count }: { count: number }) {
  return (
    <div aria-hidden="true" className="space-y-3">
      {Array.from({ length: count }, (_, index) => (
        <div
          key={index}
          className="h-28 animate-pulse rounded-2xl border border-neutral-200 bg-white"
        />
      ))}
    </div>
  )
}

function ProfileStatSkeletons() {
  return (
    <div aria-label="Chargement des statistiques" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      {Array.from({ length: 4 }, (_, index) => (
        <div
          key={index}
          aria-hidden="true"
          className="h-28 animate-pulse rounded-2xl border border-neutral-200 bg-white"
        />
      ))}
    </div>
  )
}

export const ProfilePage = () => {
  const { user, updateProfile } = useAuth()
  const statsResource = useProfileResource<ReservationStats>(loadStats)
  const couponsResource = useProfileResource<Reservation[]>(loadCoupons)
  const reservationsResource = useProfileResource<Reservation[]>(loadReservations)

  const [username, setUsername] = useState(user?.username ?? '')
  const [phone, setPhone] = useState(user?.phone ?? '')
  const [city, setCity] = useState(user?.city ?? '')
  const [address, setAddress] = useState(user?.address ?? '')
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({})
  const [formError, setFormError] = useState('')
  const [success, setSuccess] = useState('')
  const [saving, setSaving] = useState(false)
  const [copyFeedback, setCopyFeedback] = useState<{
    code: string
    message: string
    isError: boolean
  } | null>(null)

  useEffect(() => {
    if (!user) return
    setUsername(user.username)
    setPhone(user.phone)
    setCity(user.city)
    setAddress(user.address)
  }, [user])

  if (!user) return null

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setFieldErrors({})
    setFormError('')
    setSuccess('')
    setSaving(true)

    try {
      await updateProfile({
        username: username.trim(),
        phone: phone.trim(),
        city: city.trim(),
        address: address.trim(),
      })
      setSuccess('Vos informations ont été mises à jour.')
    } catch (error) {
      if (error instanceof ApiError) {
        setFieldErrors(error.fields)
        if (Object.keys(error.fields).length === 0) setFormError(error.message)
      } else {
        setFormError(getErrorMessage(error))
      }
    } finally {
      setSaving(false)
    }
  }

  const copyCode = async (code: string) => {
    setCopyFeedback(null)
    if (!navigator.clipboard?.writeText) {
      setCopyFeedback({
        code,
        message: 'Copie automatique indisponible. Sélectionnez le code pour le copier.',
        isError: true,
      })
      return
    }
    try {
      await navigator.clipboard.writeText(code)
      setCopyFeedback({ code, message: 'Code copié.', isError: false })
    } catch (error) {
      setCopyFeedback({
        code,
        message: `Copie impossible : ${getErrorMessage(error)}`,
        isError: true,
      })
    }
  }

  const initial = user.username.trim().charAt(0).toLocaleUpperCase('fr-TN') || '?'

  return (
    <div className="flex min-h-screen flex-col bg-surface text-ink">
      <Navbar />
      <main
        id="main"
        tabIndex={-1}
        className="mx-auto w-full max-w-catalog flex-1 space-y-10 px-4 pb-20 pt-nav sm:px-6"
      >
        <header className="flex flex-col gap-5 py-8 sm:flex-row sm:items-center sm:py-10">
          <div
            role="img"
            aria-label={`Avatar de ${user.username}`}
            className="flex size-16 shrink-0 items-center justify-center rounded-full bg-brand text-2xl font-semibold text-brand-on"
          >
            {initial}
          </div>
          <div className="min-w-0">
            <p className="text-sm font-medium text-brand-ink">Mon compte</p>
            <h1 className="mt-1 break-words font-display text-3xl font-semibold text-neutral-900 sm:text-5xl">
              {user.username}
            </h1>
            <p className="mt-2 break-all text-sm text-neutral-600">{user.email}</p>
            <p className="mt-1 text-sm text-neutral-600">
              {user.phone || 'Téléphone non renseigné'}
              {' · '}
              {user.city || 'Ville non renseignée'}
            </p>
          </div>
        </header>

        <section aria-labelledby="profile-stats-title" aria-busy={statsResource.state.status === 'loading'}>
          <h2 id="profile-stats-title" className="mb-4 font-display text-2xl font-semibold text-neutral-900">
            Mon activité
          </h2>
          {statsResource.state.status === 'loading' ? (
            <ProfileStatSkeletons />
          ) : statsResource.state.status === 'error' ? (
            <SectionError message={statsResource.state.message} onRetry={statsResource.retry} />
          ) : (
            <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4">
              {[
                {
                  label: 'Trajets réalisés',
                  value: new Intl.NumberFormat('fr-TN').format(statsResource.state.data.rides),
                },
                {
                  label: 'Jours de location',
                  value: new Intl.NumberFormat('fr-TN').format(statsResource.state.data.total_days),
                },
                {
                  label: 'Total dépensé',
                  value: formatReservationPrice(statsResource.state.data.total_dt),
                },
                {
                  label: 'CO₂ économisé',
                  value: `${new Intl.NumberFormat('fr-TN').format(statsResource.state.data.co2_saved_kg)} kg`,
                },
              ].map(({ label, value }) => (
                <div key={label} className="min-w-0 rounded-2xl border border-neutral-200/70 bg-white p-4 sm:p-5">
                  <dt className="text-sm text-neutral-600">{label}</dt>
                  <dd className="mt-3 break-words font-display text-2xl font-semibold text-neutral-900 sm:text-3xl">
                    {value}
                  </dd>
                </div>
              ))}
            </dl>
          )}
        </section>

        <section aria-labelledby="profile-coupons-title" aria-busy={couponsResource.state.status === 'loading'}>
          <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
            <div>
              <h2 id="profile-coupons-title" className="font-display text-2xl font-semibold text-neutral-900">
                Mes coupons
              </h2>
              <p className="mt-1 text-sm text-neutral-600">
                Retrouvez les codes de vos réservations à venir ou en cours.
              </p>
            </div>
            <Link
              to="/vehicules"
              className="text-sm font-semibold text-brand-ink underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-ink"
            >
              Découvrir les véhicules
            </Link>
          </div>
          {couponsResource.state.status === 'loading' ? (
            <ReservationSkeleton count={2} />
          ) : couponsResource.state.status === 'error' ? (
            <SectionError message={couponsResource.state.message} onRetry={couponsResource.retry} />
          ) : couponsResource.state.data.length === 0 ? (
            <div className="rounded-2xl border border-neutral-200/70 bg-white p-6">
              <p className="text-neutral-700">Vous n’avez aucun coupon actif pour le moment.</p>
              <Link
                to="/vehicules"
                className="mt-3 inline-flex min-h-10 items-center rounded-full bg-brand px-4 text-sm font-semibold text-brand-on hover:bg-brand-dark focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-ink"
              >
                Parcourir le catalogue
              </Link>
            </div>
          ) : (
            <div className="grid min-w-0 gap-4 lg:grid-cols-2">
              {couponsResource.state.data.map((reservation) => (
                <article
                  key={reservation.id}
                  className="min-w-0 overflow-hidden rounded-2xl border border-neutral-200/70 bg-white"
                >
                  <div className="grid min-w-0 grid-cols-[96px_minmax(0,1fr)] sm:grid-cols-[128px_minmax(0,1fr)]">
                    <Link
                      to={`/reservations/${encodeURIComponent(reservation.id)}`}
                      aria-label={`Voir la réservation pour ${reservation.vehicle.name}`}
                      className="relative min-h-full bg-surface-subtle focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-brand-ink"
                    >
                      {reservation.vehicle.image ? (
                        <img
                          src={getImageUrl(reservation.vehicle.image)}
                          alt=""
                          className="absolute inset-0 h-full w-full object-cover"
                        />
                      ) : (
                        <span className="flex h-full items-center justify-center p-2 text-center text-xs text-neutral-500">
                          Image indisponible
                        </span>
                      )}
                    </Link>
                    <div className="min-w-0 p-4 sm:p-5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <h3 className="min-w-0 break-words font-display text-lg font-semibold text-neutral-900">
                          <Link
                            to={`/reservations/${encodeURIComponent(reservation.id)}`}
                            className="rounded focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-ink"
                          >
                            {reservation.vehicle.name}
                          </Link>
                        </h3>
                        <StatusBadge status={reservation.status} />
                      </div>
                      <p className="mt-1 text-sm text-neutral-600">{reservation.agency.name}</p>

                      <div className="mt-4 rounded-xl bg-surface-brand p-3">
                        <p className="text-xs font-medium text-neutral-700">Code coupon</p>
                        <div className="mt-1 flex flex-wrap items-center justify-between gap-2">
                          <code className="min-w-0 break-all font-display text-xl font-semibold tracking-wide text-neutral-900">
                            {reservation.code}
                          </code>
                          <button
                            type="button"
                            onClick={() => void copyCode(reservation.code)}
                            className="min-h-9 rounded-full border border-neutral-300 bg-white px-3 text-xs font-semibold text-neutral-800 hover:border-neutral-500 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-ink"
                          >
                            {copyFeedback?.code === reservation.code && !copyFeedback.isError
                              ? 'Copié'
                              : 'Copier'}
                          </button>
                        </div>
                        {copyFeedback?.code === reservation.code && (
                          <p
                            role={copyFeedback.isError ? 'alert' : 'status'}
                            className={`mt-1 text-xs ${copyFeedback.isError ? 'text-red-800' : 'text-neutral-700'}`}
                          >
                            {copyFeedback.message}
                          </p>
                        )}
                      </div>

                      <dl className="mt-4 grid grid-cols-2 gap-x-3 gap-y-2 text-xs">
                        <div>
                          <dt className="text-neutral-500">Début</dt>
                          <dd className="mt-0.5 font-medium text-neutral-800">
                            {formatReservationDate(reservation.start_date)}
                          </dd>
                        </div>
                        <div>
                          <dt className="text-neutral-500">Fin (exclusive)</dt>
                          <dd className="mt-0.5 font-medium text-neutral-800">
                            {formatReservationDate(reservation.end_date)}
                          </dd>
                        </div>
                        <div>
                          <dt className="text-neutral-500">Durée</dt>
                          <dd className="mt-0.5 font-medium text-neutral-800">
                            {reservation.days} {reservation.days > 1 ? 'jours' : 'jour'}
                          </dd>
                        </div>
                        <div>
                          <dt className="text-neutral-500">Total</dt>
                          <dd className="mt-0.5 font-medium text-neutral-800">
                            {formatReservationPrice(reservation.total_dt)}
                          </dd>
                        </div>
                      </dl>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>

        <section aria-labelledby="profile-history-title" aria-busy={reservationsResource.state.status === 'loading'}>
          <h2 id="profile-history-title" className="mb-4 font-display text-2xl font-semibold text-neutral-900">
            Historique
          </h2>
          {reservationsResource.state.status === 'loading' ? (
            <ReservationSkeleton count={3} />
          ) : reservationsResource.state.status === 'error' ? (
            <SectionError
              message={reservationsResource.state.message}
              onRetry={reservationsResource.retry}
            />
          ) : reservationsResource.state.data.length === 0 ? (
            <p className="rounded-2xl border border-neutral-200/70 bg-white p-6 text-neutral-700">
              Votre historique de réservation est vide.
            </p>
          ) : (
            <ul className="divide-y divide-neutral-100 overflow-hidden rounded-2xl border border-neutral-200/70 bg-white">
              {reservationsResource.state.data.map((reservation) => (
                <li key={reservation.id}>
                  <Link
                    to={`/reservations/${encodeURIComponent(reservation.id)}`}
                    className="flex flex-col gap-3 p-4 hover:bg-surface-subtle focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-brand-ink sm:flex-row sm:items-center sm:justify-between sm:px-5"
                  >
                    <span className="min-w-0">
                      <span className="block break-words font-semibold text-neutral-900">
                        {reservation.vehicle.name}
                      </span>
                      <span className="mt-1 block text-sm text-neutral-600">
                        {formatReservationDate(reservation.start_date)} –{' '}
                        {formatReservationDate(reservation.end_date)} (fin exclusive)
                        {' · '}
                        {reservation.days} {reservation.days > 1 ? 'jours' : 'jour'}
                      </span>
                    </span>
                    <span className="flex shrink-0 flex-wrap items-center gap-3">
                      <StatusBadge status={reservation.status} />
                      <span className="text-sm font-semibold text-neutral-900">
                        {formatReservationPrice(reservation.total_dt)}
                      </span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section aria-labelledby="profile-edit-title">
          <div className="mb-4">
            <h2 id="profile-edit-title" className="font-display text-2xl font-semibold text-neutral-900">
              Modifier mon profil
            </h2>
            <p className="mt-1 text-sm text-neutral-600">
              Mettez à jour vos coordonnées. Votre email de connexion reste inchangé.
            </p>
          </div>
          <form
            onSubmit={handleSubmit}
            className="rounded-3xl border border-neutral-200/70 bg-white p-5 sm:p-7"
            noValidate
          >
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <FormField
                  id="email"
                  label="Email"
                  type="email"
                  value={user.email}
                  readOnly
                  hint="L’email ne peut pas être modifié."
                />
              </div>
              <FormField
                id="username"
                label="Nom d’utilisateur"
                autoComplete="username"
                value={username}
                onChange={setUsername}
                error={fieldErrors.username?.[0]}
                disabled={saving}
              />
              <FormField
                id="phone"
                label="Téléphone"
                type="text"
                autoComplete="tel"
                value={phone}
                onChange={setPhone}
                error={fieldErrors.phone?.[0]}
                disabled={saving}
              />
              <FormField
                id="city"
                label="Ville"
                type="text"
                autoComplete="address-level2"
                value={city}
                onChange={setCity}
                error={fieldErrors.city?.[0]}
                disabled={saving}
              />
              <FormField
                id="address"
                label="Adresse"
                type="text"
                autoComplete="street-address"
                value={address}
                onChange={setAddress}
                error={fieldErrors.address?.[0]}
                disabled={saving}
              />
            </div>

            {formError ? (
              <p
                role="alert"
                className="mt-5 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800"
              >
                {formError}
              </p>
            ) : null}
            {success ? (
              <p
                role="status"
                className="mt-5 rounded-xl border border-brand/30 bg-surface-brand px-3 py-2 text-sm text-brand-ink"
              >
                {success}
              </p>
            ) : null}

            <div className="mt-6 flex flex-wrap items-center gap-3">
              <button
                type="submit"
                disabled={saving}
                className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-brand px-5 text-sm font-bold text-brand-on hover:bg-brand-dark active:scale-[0.99] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-ink disabled:cursor-not-allowed disabled:opacity-60"
              >
                {saving ? 'Enregistrement…' : 'Enregistrer les modifications'}
              </button>
            </div>
          </form>
        </section>
      </main>
      <Footer />
    </div>
  )
}

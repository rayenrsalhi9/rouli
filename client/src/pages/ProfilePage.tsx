import { useEffect, useState, type FormEvent } from 'react'
import { Footer } from '../components/Footer'
import { FormField } from '../components/FormField'
import { Navbar } from '../components/Navbar'
import { useAuth } from '../context/AuthContext'
import { ApiError, getErrorMessage } from '../lib/api'
import type { FieldErrors } from '../types'

export const ProfilePage = () => {
  const { user, updateProfile } = useAuth()

  const [username, setUsername] = useState(user?.username ?? '')
  const [phone, setPhone] = useState(user?.phone ?? '')
  const [city, setCity] = useState(user?.city ?? '')
  const [address, setAddress] = useState(user?.address ?? '')
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({})
  const [formError, setFormError] = useState('')
  const [success, setSuccess] = useState('')
  const [saving, setSaving] = useState(false)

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
          <h1 className="mt-2 font-display text-3xl font-semibold text-neutral-900 sm:text-5xl">
            Mon profil
          </h1>
          <p className="mt-3 max-w-2xl text-neutral-600">
            Mettez à jour vos coordonnées. Votre email de connexion reste inchangé.
          </p>
        </header>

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
      </main>
      <Footer />
    </div>
  )
}

import { useState, type FormEvent } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { motion } from 'motion/react'
import { ArrowRight } from 'iconoir-react'
import { AuthShell, authContainer, authItem } from '../components/AuthShell'
import { FormField } from '../components/FormField'
import { useAuth } from '../context/AuthContext'
import { ApiError, getErrorMessage } from '../lib/api'
import type { FieldErrors } from '../types'

export const RegisterPage = () => {
  const { register } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const from = (location.state as { from?: string } | null)?.from ?? '/'

  const [email, setEmail] = useState('')
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({})
  const [formError, setFormError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setFieldErrors({})
    setFormError('')
    setSubmitting(true)

    try {
      await register({ email: email.trim(), username: username.trim(), password })
      navigate(from, { replace: true })
    } catch (error) {
      if (error instanceof ApiError) {
        setFieldErrors(error.fields)
        if (Object.keys(error.fields).length === 0) setFormError(error.message)
      } else {
        setFormError(getErrorMessage(error))
      }
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <AuthShell>
      <motion.div initial="hidden" animate="visible" variants={authContainer}>
        <motion.div variants={authItem}>
          <p className="text-sm font-medium text-brand-ink">Inscription</p>
          <h1 className="mt-2 font-display text-3xl font-semibold text-neutral-900 sm:text-4xl">
            Créez votre compte Rouli
          </h1>
          <p className="mt-3 text-sm text-neutral-600">
            Quelques informations suffisent pour commencer.
          </p>
        </motion.div>

        <motion.form
          variants={authItem}
          onSubmit={handleSubmit}
          className="mt-8 flex flex-col gap-4"
          noValidate
        >
          <FormField
            id="email"
            label="Email"
            type="email"
            autoComplete="email"
            value={email}
            onChange={setEmail}
            error={fieldErrors.email?.[0]}
            required
            disabled={submitting}
          />
          <FormField
            id="username"
            label="Nom d’utilisateur"
            autoComplete="username"
            value={username}
            onChange={setUsername}
            error={fieldErrors.username?.[0]}
            hint="3 à 30 lettres ou chiffres, sans espaces."
            required
            disabled={submitting}
          />
          <FormField
            id="password"
            label="Mot de passe"
            type="password"
            autoComplete="new-password"
            value={password}
            onChange={setPassword}
            error={fieldErrors.password?.[0]}
            required
            disabled={submitting}
          />

          {formError ? (
            <p
              role="alert"
              className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800"
            >
              {formError}
            </p>
          ) : null}

          <button
            type="submit"
            disabled={submitting}
            className="mt-2 inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-brand px-5 text-sm font-bold text-brand-on hover:bg-brand-dark active:scale-[0.99] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-ink disabled:cursor-not-allowed disabled:opacity-60"
          >
            {submitting ? 'Création…' : 'Créer mon compte'}
            {submitting ? null : <ArrowRight aria-hidden="true" className="size-4" />}
          </button>
        </motion.form>

        <motion.p variants={authItem} className="mt-6 text-sm text-neutral-600">
          Déjà un compte ?{' '}
          <Link
            to="/login"
            state={{ from }}
            className="font-semibold text-brand-ink underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-ink rounded"
          >
            Se connecter
          </Link>
        </motion.p>
      </motion.div>
    </AuthShell>
  )
}

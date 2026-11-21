import type { ChangeEvent } from 'react'

type FieldType = 'text' | 'email' | 'password'

interface FormFieldProps {
  id: string
  label: string
  value: string
  onChange?: (value: string) => void
  type?: FieldType
  autoComplete?: string
  readOnly?: boolean
  error?: string
  hint?: string
  required?: boolean
  disabled?: boolean
}

export const FormField = ({
  id,
  label,
  value,
  onChange,
  type = 'text',
  autoComplete,
  readOnly = false,
  error,
  hint,
  required = false,
  disabled = false,
}: FormFieldProps) => {
  const describedBy = error ? `${id}-error` : hint ? `${id}-hint` : undefined

  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-sm font-medium text-neutral-700">
        {label}
      </label>
      <input
        id={id}
        type={type}
        value={value}
        onChange={
          onChange
            ? (event: ChangeEvent<HTMLInputElement>) => onChange(event.target.value)
            : undefined
        }
        autoComplete={autoComplete}
        readOnly={readOnly}
        required={required}
        disabled={disabled}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy}
        className={`min-h-11 w-full rounded-xl border px-3 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-ink ${
          error ? 'border-red-300' : 'border-neutral-200'
        } ${
          readOnly
            ? 'cursor-not-allowed bg-neutral-100 text-neutral-600'
            : 'bg-neutral-50'
        }`}
      />
      {error ? (
        <p id={`${id}-error`} role="alert" className="text-xs font-medium text-red-700">
          {error}
        </p>
      ) : hint ? (
        <p id={`${id}-hint`} className="text-xs text-neutral-500">
          {hint}
        </p>
      ) : null}
    </div>
  )
}

// Public signup page with role-card selection followed by validated registration form.
import { useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { authApi } from '../../api/auth.js'
import { extractApiError } from '../../api/http.js'
import FormField from '../../components/FormField.jsx'

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

const ROLE_OPTIONS = [
  {
    value: 'BUYER',
    title: 'I am a Buyer',
    description:
      'Post home renovation listings, collect PDF or Excel quotes, review extractions, and confirm the best deal.',
  },
  {
    value: 'DEALER',
    title: 'I am a Dealer',
    description:
      'Browse open renovation listings, upload your quotation documents, and track the status of submitted deals.',
  },
]

function validateForm(values) {
  const errors = {}
  const trimmedName = values.name.trim()
  const trimmedEmail = values.email.trim()
  const trimmedBusiness = values.businessName.trim()

  if (!values.role) {
    errors.role = 'Please select a role'
  }
  if (trimmedName.length < 2 || trimmedName.length > 60) {
    errors.name = 'Name must be between 2 and 60 characters'
  }
  if (!EMAIL_REGEX.test(trimmedEmail)) {
    errors.email = 'Enter a valid email address'
  }
  if (values.role === 'DEALER' && !trimmedBusiness) {
    errors.businessName = 'Business name is required for dealers'
  }
  if (values.password.length < 8 || values.password.length > 64) {
    errors.password = 'Password must be between 8 and 64 characters'
  } else if (!/[A-Za-z]/.test(values.password) || !/[0-9]/.test(values.password)) {
    errors.password = 'Password must contain at least one letter and one number'
  }
  if (values.confirmPassword !== values.password) {
    errors.confirmPassword = 'Passwords do not match'
  }

  return errors
}

export default function Signup() {
  const navigate = useNavigate()
  const [step, setStep] = useState(1)
  const [values, setValues] = useState({
    role: '',
    name: '',
    email: '',
    businessName: '',
    password: '',
    confirmPassword: '',
  })
  const [errors, setErrors] = useState({})
  const [serverError, setServerError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  function handleRoleSelect(role) {
    setValues((prev) => ({ ...prev, role }))
    setErrors((prev) => ({ ...prev, role: undefined }))
    setStep(2)
  }

  function handleChange(event) {
    const { name, value } = event.target
    setValues((prev) => ({ ...prev, [name]: value }))
    setErrors((prev) => ({ ...prev, [name]: undefined }))
    if (serverError) setServerError('')
  }

  async function handleSubmit(event) {
    event.preventDefault()
    setServerError('')

    const nextErrors = validateForm(values)
    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors)
      return
    }

    setSubmitting(true)
    try {
      await authApi.signup({
        name: values.name.trim(),
        email: values.email.trim(),
        password: values.password,
        role: values.role,
        ...(values.role === 'DEALER' ? { businessName: values.businessName.trim() } : {}),
      })
      navigate('/login', {
        replace: true,
        state: { registered: true, email: values.email.trim() },
      })
    } catch (err) {
      const parsed = extractApiError(err, 'Could not create your account. Please try again.')
      setServerError(parsed.message)
      if (Object.keys(parsed.fields).length > 0) {
        setErrors(parsed.fields)
      }
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="mx-auto max-w-2xl px-4 py-12 sm:px-6 sm:py-16">
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
        <div className="mb-6">
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Create your account
          </h1>
          <p className="mt-1.5 text-sm text-slate-600">
            {step === 1
              ? 'Choose how you will use ProcureIQ.'
              : `Signing up as a ${values.role === 'BUYER' ? 'Buyer' : 'Dealer'}.`}
          </p>
        </div>

        {step === 1 ? (
          <div className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              {ROLE_OPTIONS.map((option) => {
                const selected = values.role === option.value
                return (
                  <button
                    key={option.value}
                    type="button"
                    onClick={() => handleRoleSelect(option.value)}
                    className={`rounded-xl border p-5 text-left transition hover:border-indigo-400 hover:bg-indigo-50/40 ${
                      selected
                        ? 'border-indigo-600 bg-indigo-50/60 ring-2 ring-indigo-100'
                        : 'border-slate-200 bg-white'
                    }`}
                  >
                    <span className="inline-flex rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-medium text-indigo-700">
                      {option.value}
                    </span>
                    <h2 className="mt-3 text-base font-semibold text-slate-900">
                      {option.title}
                    </h2>
                    <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
                      {option.description}
                    </p>
                  </button>
                )
              })}
            </div>
            {errors.role && <p className="text-xs font-medium text-red-600">{errors.role}</p>}
          </div>
        ) : (
          <form onSubmit={handleSubmit} noValidate className="space-y-4">
            {serverError && (
              <div
                role="alert"
                className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
              >
                {serverError}
              </div>
            )}

            <FormField
              name="name"
              label="Full name"
              value={values.name}
              onChange={handleChange}
              placeholder="Asha Verma"
              autoComplete="name"
              error={errors.name}
              disabled={submitting}
              required
            />

            <FormField
              name="email"
              label="Email address"
              type="email"
              value={values.email}
              onChange={handleChange}
              placeholder="you@example.com"
              autoComplete="email"
              error={errors.email}
              disabled={submitting}
              required
            />

            {values.role === 'DEALER' && (
              <FormField
                name="businessName"
                label="Business name"
                value={values.businessName}
                onChange={handleChange}
                placeholder="Verma Interiors Pvt. Ltd."
                autoComplete="organization"
                error={errors.businessName}
                disabled={submitting}
                required
              />
            )}

            <FormField
              name="password"
              label="Password"
              type="password"
              value={values.password}
              onChange={handleChange}
              placeholder="At least 8 characters"
              autoComplete="new-password"
              hint="8–64 characters with at least one letter and one number."
              error={errors.password}
              disabled={submitting}
              required
            />

            <FormField
              name="confirmPassword"
              label="Confirm password"
              type="password"
              value={values.confirmPassword}
              onChange={handleChange}
              placeholder="Re-enter your password"
              autoComplete="new-password"
              error={errors.confirmPassword}
              disabled={submitting}
              required
            />

            <div className="flex flex-col-reverse gap-3 pt-2 sm:flex-row sm:justify-between">
              <button
                type="button"
                disabled={submitting}
                onClick={() => setStep(1)}
                className="rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60"
              >
                Back to roles
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="rounded-lg bg-indigo-600 px-6 py-2.5 text-sm font-medium text-white shadow-sm transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {submitting ? 'Creating account...' : 'Create account'}
              </button>
            </div>
          </form>
        )}

        <p className="mt-6 text-center text-sm text-slate-600">
          Already have an account?{' '}
          <Link to="/login" className="font-medium text-indigo-600 hover:text-indigo-700">
            Log in
          </Link>
        </p>
      </div>
    </div>
  )
}

// Public login page authenticating users and redirecting by role.
import { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router'
import { authApi } from '../../api/auth.js'
import { extractApiError } from '../../api/http.js'
import FormField from '../../components/FormField.jsx'
import { useAuth } from '../../context/AuthContext.jsx'

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export default function Login() {
  const navigate = useNavigate()
  const location = useLocation()
  const { signIn } = useAuth()

  const [values, setValues] = useState({
    email: location.state?.email || '',
    password: '',
  })
  const [errors, setErrors] = useState({})
  const [serverError, setServerError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  const justRegistered = Boolean(location.state?.registered)

  function handleChange(event) {
    const { name, value } = event.target
    setValues((prev) => ({ ...prev, [name]: value }))
    setErrors((prev) => ({ ...prev, [name]: undefined }))
    if (serverError) setServerError('')
  }

  async function handleSubmit(event) {
    event.preventDefault()
    setServerError('')

    const nextErrors = {}
    if (!EMAIL_REGEX.test(values.email.trim())) {
      nextErrors.email = 'Enter a valid email address'
    }
    if (!values.password) {
      nextErrors.password = 'Password is required'
    }
    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors)
      return
    }

    setSubmitting(true)
    try {
      const data = await authApi.login({
        email: values.email.trim(),
        password: values.password,
      })
      signIn(data)
      const destination = data.user.role === 'BUYER' ? '/buyer' : '/dealer'
      navigate(destination, { replace: true })
    } catch (err) {
      const parsed = extractApiError(err, 'Invalid email or password')
      setServerError(parsed.message)
      if (Object.keys(parsed.fields).length > 0) {
        setErrors(parsed.fields)
      }
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="mx-auto max-w-md px-4 py-12 sm:px-6 sm:py-16">
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
        <div className="mb-6">
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Log in</h1>
          <p className="mt-1.5 text-sm text-slate-600">
            Sign in to access your ProcureIQ workspace.
          </p>
        </div>

        {justRegistered && (
          <div className="mb-4 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
            Account created successfully. Please log in to continue.
          </div>
        )}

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

          <FormField
            name="password"
            label="Password"
            type="password"
            value={values.password}
            onChange={handleChange}
            placeholder="Enter your password"
            autoComplete="current-password"
            error={errors.password}
            disabled={submitting}
            required
          />

          <button
            type="submit"
            disabled={submitting}
            className="w-full rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-medium text-white shadow-sm transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {submitting ? 'Logging in...' : 'Log in'}
          </button>
        </form>

        <p className="mt-6 text-center text-sm text-slate-600">
          Do not have an account?{' '}
          <Link to="/signup" className="font-medium text-indigo-600 hover:text-indigo-700">
            Sign up
          </Link>
        </p>
      </div>
    </div>
  )
}

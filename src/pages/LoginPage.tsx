import { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { loginSchema, type LoginValues } from '../lib/validation'
import { authCardClasses, authInputClasses, authLabelClasses } from '../lib/auth-form-styles'
import { signIn } from '../services/auth.service'

export function LoginPage() {
  const navigate = useNavigate()
  const location = useLocation()
  const [serverError, setServerError] = useState<string | null>(null)

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginValues>({ resolver: zodResolver(loginSchema) })

  async function onSubmit(values: LoginValues) {
    setServerError(null)
    try {
      await signIn(values.email, values.password)
      const redirectTo = (location.state as { from?: Location })?.from?.pathname ?? '/'
      navigate(redirectTo, { replace: true })
    } catch (error) {
      setServerError(error instanceof Error ? error.message : 'Unable to log in')
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4 dark:bg-slate-950">
      <div className={authCardClasses}>
        <h1 className="mb-1 text-2xl font-semibold text-slate-900 dark:text-slate-100">
          Welcome back
        </h1>
        <p className="mb-6 text-sm text-slate-500 dark:text-slate-400">
          Log in to manage your reminders.
        </p>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
          <div>
            <label htmlFor="email" className={authLabelClasses}>
              Email
            </label>
            <input
              id="email"
              type="email"
              autoComplete="email"
              className={authInputClasses}
              {...register('email')}
            />
            {errors.email && <p className="mt-1 text-sm text-red-600">{errors.email.message}</p>}
          </div>

          <div>
            <label htmlFor="password" className={authLabelClasses}>
              Password
            </label>
            <input
              id="password"
              type="password"
              autoComplete="current-password"
              className={authInputClasses}
              {...register('password')}
            />
            {errors.password && (
              <p className="mt-1 text-sm text-red-600">{errors.password.message}</p>
            )}
          </div>

          {serverError && <p className="text-sm text-red-600">{serverError}</p>}

          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isSubmitting ? 'Logging in...' : 'Log in'}
          </button>
        </form>

        <div className="mt-4 flex justify-between text-sm">
          <Link to="/register" className="text-indigo-600 hover:underline dark:text-indigo-400">
            Create an account
          </Link>
          <Link to="/forgot-password" className="text-slate-500 hover:underline dark:text-slate-400">
            Forgot password?
          </Link>
        </div>
      </div>
    </div>
  )
}

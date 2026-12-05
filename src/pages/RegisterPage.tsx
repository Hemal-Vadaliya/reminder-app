import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { registerSchema, type RegisterValues } from '../lib/validation'
import { authCardClasses, authInputClasses, authLabelClasses } from '../lib/auth-form-styles'
import { signUp } from '../services/auth.service'

export function RegisterPage() {
  const navigate = useNavigate()
  const [serverError, setServerError] = useState<string | null>(null)
  const [success, setSuccess] = useState(false)

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<RegisterValues>({ resolver: zodResolver(registerSchema) })

  async function onSubmit(values: RegisterValues) {
    setServerError(null)
    try {
      const data = await signUp(values.email, values.password, values.resendApiKey)
      if (data.session) {
        navigate('/', { replace: true })
      } else {
        setSuccess(true)
      }
    } catch (error) {
      setServerError(error instanceof Error ? error.message : 'Unable to register')
    }
  }

  if (success) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4 dark:bg-slate-950">
        <div className={`${authCardClasses} text-center`}>
          <h1 className="mb-2 text-xl font-semibold text-slate-900 dark:text-slate-100">
            Check your email
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            We sent a confirmation link to your email address. Verify your account, then log in.
          </p>
          <Link
            to="/login"
            className="mt-4 inline-block text-sm text-indigo-600 hover:underline dark:text-indigo-400"
          >
            Back to login
          </Link>
        </div>
      </div>
    )
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4 dark:bg-slate-950">
      <div className={authCardClasses}>
        <h1 className="mb-1 text-2xl font-semibold text-slate-900 dark:text-slate-100">
          Create an account
        </h1>
        <p className="mb-6 text-sm text-slate-500 dark:text-slate-400">
          Start tracking your reminders.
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
              autoComplete="new-password"
              className={authInputClasses}
              {...register('password')}
            />
            {errors.password && (
              <p className="mt-1 text-sm text-red-600">{errors.password.message}</p>
            )}
          </div>

          <div>
            <label htmlFor="confirmPassword" className={authLabelClasses}>
              Confirm password
            </label>
            <input
              id="confirmPassword"
              type="password"
              autoComplete="new-password"
              className={authInputClasses}
              {...register('confirmPassword')}
            />
            {errors.confirmPassword && (
              <p className="mt-1 text-sm text-red-600">{errors.confirmPassword.message}</p>
            )}
          </div>

          {serverError && <p className="text-sm text-red-600">{serverError}</p>}

          <div>
            <label htmlFor="resendApiKey" className={authLabelClasses}>
              Resend API key <span className="text-slate-400">(optional)</span>
            </label>
            <input
              id="resendApiKey"
              type="text"
              autoComplete="off"
              placeholder="re_..."
              className={authInputClasses}
              {...register('resendApiKey')}
            />
            {errors.resendApiKey && (
              <p className="mt-1 text-sm text-red-600">{errors.resendApiKey.message}</p>
            )}
            <p className="mt-1 text-xs text-slate-400">
              Reminders are emailed through your own{' '}
              <a
                href="https://resend.com/api-keys"
                target="_blank"
                rel="noreferrer"
                className="underline"
              >
                free Resend account
              </a>
              . Without a key, reminder emails can't be sent — you can add one later.
            </p>
          </div>

          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isSubmitting ? 'Creating account...' : 'Create account'}
          </button>
        </form>

        <p className="mt-4 text-center text-sm text-slate-500 dark:text-slate-400">
          Already have an account?{' '}
          <Link to="/login" className="text-indigo-600 hover:underline dark:text-indigo-400">
            Log in
          </Link>
        </p>
      </div>
    </div>
  )
}

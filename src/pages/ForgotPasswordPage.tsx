import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { requestPasswordReset } from '../services/auth.service'
import { authCardClasses, authInputClasses, authLabelClasses } from '../lib/auth-form-styles'

const schema = z.object({
  email: z.string().trim().email('Enter a valid email address'),
})
type Values = z.infer<typeof schema>

export function ForgotPasswordPage() {
  const [sent, setSent] = useState(false)
  const [serverError, setServerError] = useState<string | null>(null)

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<Values>({ resolver: zodResolver(schema) })

  async function onSubmit(values: Values) {
    setServerError(null)
    try {
      await requestPasswordReset(values.email)
      setSent(true)
    } catch (error) {
      setServerError(error instanceof Error ? error.message : 'Unable to send reset email')
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4 dark:bg-slate-950">
      <div className={authCardClasses}>
        <h1 className="mb-1 text-2xl font-semibold text-slate-900 dark:text-slate-100">
          Reset your password
        </h1>
        <p className="mb-6 text-sm text-slate-500 dark:text-slate-400">
          Enter your email and we will send you a reset link.
        </p>

        {sent ? (
          <p className="text-sm text-slate-600 dark:text-slate-400">
            If an account exists for that email, a reset link has been sent.
          </p>
        ) : (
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

            {serverError && <p className="text-sm text-red-600">{serverError}</p>}

            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isSubmitting ? 'Sending...' : 'Send reset link'}
            </button>
          </form>
        )}

        <Link to="/login" className="mt-4 inline-block text-sm text-indigo-600 hover:underline dark:text-indigo-400">
          Back to login
        </Link>
      </div>
    </div>
  )
}

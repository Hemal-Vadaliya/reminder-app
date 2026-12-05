import { Link } from 'react-router-dom'
import { CheckCircle2 } from 'lucide-react'
import { authCardClasses } from '../lib/auth-form-styles'
import { useAuth } from '../contexts/useAuth'

export function VerifiedPage() {
  const { isLoading, session } = useAuth()

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4 dark:bg-slate-950">
      <div className={`${authCardClasses} text-center`}>
        <CheckCircle2 className="mx-auto mb-4 h-12 w-12 text-emerald-500" aria-hidden />
        <h1 className="mb-2 text-xl font-semibold text-slate-900 dark:text-slate-100">
          Email verification successful
        </h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Your Remindly account is now verified.{' '}
          {isLoading ? 'Signing you in...' : session ? 'You are signed in.' : 'You can now log in.'}
        </p>
        <Link
          to="/"
          className="mt-4 inline-block text-sm text-indigo-600 hover:underline dark:text-indigo-400"
        >
          {session ? 'Go to dashboard' : 'Go to login'}
        </Link>
      </div>
    </div>
  )
}

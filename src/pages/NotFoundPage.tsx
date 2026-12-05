import { Link } from 'react-router-dom'

export function NotFoundPage() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-2 bg-slate-50 px-4 text-center dark:bg-slate-950">
      <h1 className="text-3xl font-semibold text-slate-900 dark:text-slate-100">Page not found</h1>
      <p className="text-slate-500 dark:text-slate-400">The page you are looking for does not exist.</p>
      <Link to="/" className="mt-2 text-indigo-600 hover:underline dark:text-indigo-400">
        Back to dashboard
      </Link>
    </div>
  )
}

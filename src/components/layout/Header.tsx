import { Link, useNavigate } from 'react-router-dom'
import { Bell, LogOut, Moon, Plus, Sun } from 'lucide-react'
import { useAuth } from '../../contexts/useAuth'
import { useTheme } from '../../contexts/useTheme'
import { signOut } from '../../services/auth.service'

export function Header({ onCreateReminder }: { onCreateReminder?: () => void }) {
  const { user } = useAuth()
  const { theme, toggleTheme } = useTheme()
  const navigate = useNavigate()

  async function handleLogout() {
    await signOut()
    navigate('/login')
  }

  return (
    <header className="sticky top-0 z-10 border-b border-slate-200 bg-white/80 backdrop-blur dark:border-slate-800 dark:bg-slate-900/80">
      <div className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-4 py-3">
        <Link to="/" className="flex items-center gap-2 font-semibold text-slate-900 dark:text-slate-100">
          <Bell className="h-5 w-5 text-indigo-600 dark:text-indigo-400" aria-hidden />
          <span>Remindly</span>
        </Link>

        <div className="flex items-center gap-3">
          {onCreateReminder && (
            <button
              type="button"
              onClick={onCreateReminder}
              className="flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-2 text-sm font-medium text-white shadow-sm transition hover:bg-indigo-700"
            >
              <Plus className="h-4 w-4" aria-hidden />
              New reminder
            </button>
          )}

          <button
            type="button"
            onClick={toggleTheme}
            aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            className="flex items-center justify-center rounded-lg p-2 text-slate-600 transition hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            {theme === 'dark' ? (
              <Sun className="h-4 w-4" aria-hidden />
            ) : (
              <Moon className="h-4 w-4" aria-hidden />
            )}
          </button>

          {user && (
            <div className="flex items-center gap-2">
              <span className="hidden text-sm text-slate-600 sm:inline dark:text-slate-400">
                {user.email}
              </span>
              <button
                type="button"
                onClick={handleLogout}
                aria-label="Log out"
                className="flex items-center gap-1 rounded-lg px-2 py-2 text-sm text-slate-600 transition hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                <LogOut className="h-4 w-4" aria-hidden />
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  )
}

import { useRef, useState, type RefObject } from 'react'
import { flushSync } from 'react-dom'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { LogOut, KeyRound, Sun, Moon, Lock, Unlock, Menu } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { toast } from 'sonner'
import { cn } from '@/lib/utils'
import { useAuthStore } from '@/stores/auth.store'
import { useThemeStore } from '@/stores/theme.store'
import { usePermission } from '@/hooks/usePermission'
import { useSystemStatus } from '@/hooks/useSystemStatus'
import { setReadOnlyMode } from '@/services/system.service'
import { ReadOnlyConfirmDialog } from './ReadOnlyConfirmDialog'
import { ChangePasswordDialog } from './ChangePasswordDialog'

interface HeaderProps {
  onOpenMenu: () => void
  menuButtonRef: RefObject<HTMLButtonElement | null>
}

export function Header({ onOpenMenu, menuButtonRef }: HeaderProps) {
  const navigate = useNavigate()
  const user = useAuthStore((s) => s.user)
  const logout = useAuthStore((s) => s.logout)
  const { theme, toggleTheme } = useThemeStore()
  const [menuOpen, setMenuOpen] = useState(false)
  const [showReadOnlyConfirm, setShowReadOnlyConfirm] = useState(false)
  const [showChangePassword, setShowChangePassword] = useState(false)
  const menuRef = useRef<HTMLDivElement>(null)

  const canManageSystem = usePermission('system.manage')
  const { data: systemStatus } = useSystemStatus()
  const readOnlyMode = systemStatus?.readOnlyMode ?? false
  const queryClient = useQueryClient()

  const toggleReadOnlyMutation = useMutation({
    mutationFn: setReadOnlyMode,
    // setQueryData local porque el SSE propio puede estar reconectando; el SSE sigue siendo lo que avisa a los DEMÁS clientes.
    onSuccess: (status) => {
      queryClient.setQueryData(['system-status'], status)
      if (status.readOnlyMode) {
        toast.success('Modo de solo lectura activado')
      } else {
        toast.info('Modo de solo lectura desactivado')
      }
    },
    onError: () => {
      toast.error('Error al cambiar el modo de solo lectura')
    },
  })

  const handleReadOnlyToggle = () => {
    if (!readOnlyMode) {
      setShowReadOnlyConfirm(true)
      return
    }
    toggleReadOnlyMutation.mutate(false)
  }

  const handleLogout = () => {
    setMenuOpen(false)
    logout()
    toast.info('Sesión cerrada correctamente')
    navigate('/login', { replace: true })
  }

  const handleClickOutside = (e: MouseEvent) => {
    if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
      setMenuOpen(false)
      document.removeEventListener('mousedown', handleClickOutside)
    }
  }

  const toggleMenu = () => {
    setMenuOpen((prev) => {
      if (!prev) document.addEventListener('mousedown', handleClickOutside)
      return !prev
    })
  }

  const handleThemeToggle = (e: React.MouseEvent<HTMLButtonElement>) => {
    const documentWithViewTransition = document as Document & {
      startViewTransition?: (callback: () => void) => void
    }

    if (typeof documentWithViewTransition.startViewTransition !== 'function') {
      toggleTheme()
      return
    }

    document.documentElement.style.setProperty('--theme-toggle-x', `${e.clientX}px`)
    document.documentElement.style.setProperty('--theme-toggle-y', `${e.clientY}px`)

    documentWithViewTransition.startViewTransition(() => {
      // flushSync fuerza la clase .dark antes de que el navegador capture el snapshot de la transición; sin esto, el wipe anima sobre el tema viejo.
      flushSync(() => toggleTheme())
    })
  }

  return (
    <header className="h-16 bg-surface border-b-2 border-ui-border-medium flex items-center justify-between lg:justify-end gap-2 px-3 sm:px-6 shrink-0">
      <button
        ref={menuButtonRef}
        onClick={onOpenMenu}
        aria-label="Abrir menú"
        className="lg:hidden p-2 text-content-muted hover:text-content hover:bg-surface-hover border-2 border-transparent hover:border-ui-border-medium rounded-md transition-colors"
      >
        <Menu className="w-5 h-5" />
      </button>
      <div className="flex items-center gap-2 min-w-0">
        {/* Theme toggle */}
        <button
          onClick={handleThemeToggle}
          title={theme === 'light' ? 'Cambiar a modo oscuro' : 'Cambiar a modo claro'}
          className="p-2 text-content-muted hover:text-content hover:bg-surface-hover border-2 border-transparent hover:border-ui-border-medium rounded-md transition-colors"
        >
          {theme === 'light' ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
        </button>

        {canManageSystem && (
          <button
            onClick={handleReadOnlyToggle}
            disabled={toggleReadOnlyMutation.isPending}
            title={
              readOnlyMode
                ? 'Desactivar modo de solo lectura'
                : 'Activar modo de solo lectura (cierre contable)'
            }
            className={cn(
              'p-2 rounded-md border-2 transition-colors disabled:opacity-50',
              readOnlyMode
                ? 'text-red-500 hover:text-red-600 hover:bg-red-500/10 border-red-500'
                : 'text-content-muted hover:text-content hover:bg-surface-hover border-transparent hover:border-ui-border-medium',
            )}
          >
            {readOnlyMode ? <Lock className="w-4 h-4" /> : <Unlock className="w-4 h-4" />}
          </button>
        )}

        {/* User dropdown */}
        <div className="relative min-w-0" ref={menuRef}>
          <button
            onClick={toggleMenu}
            className={cn(
              'flex items-center gap-2 sm:gap-3 pl-3 pr-2 py-1.5 max-w-full rounded-md border-2 transition-colors duration-100',
              menuOpen
                ? 'bg-surface-hover border-ui-border-medium'
                : 'border-transparent hover:bg-surface-raised hover:border-ui-border',
            )}
          >
            <div className="text-right min-w-0 max-w-[7rem] sm:max-w-[14rem]">
              <p className="text-sm font-medium text-content leading-tight truncate">
                {user?.name ?? 'Usuario'}
              </p>
              <p className="text-xs text-content-faint truncate">{user?.username}</p>
            </div>
            <div className="w-8 h-8 rounded-md flex items-center justify-center text-white text-sm font-black shrink-0 gradient-user">
              {user?.name?.[0]?.toUpperCase() ?? 'U'}
            </div>
          </button>

          {/* Dropdown */}
          {menuOpen && (
            <div className="absolute right-0 top-full mt-2 w-52 rounded-md border-2 border-ui-border-medium shadow-md bg-surface z-50">
              <div className="px-4 py-3 border-b-2 border-ui-border-medium bg-surface-raised">
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-md flex items-center justify-center text-white text-xs font-black shrink-0 gradient-user">
                    {user?.name?.[0]?.toUpperCase() ?? 'U'}
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-content truncate">{user?.name}</p>
                    <p className="text-xs text-content-faint truncate">{user?.username}</p>
                  </div>
                </div>
              </div>
              <div className="p-1">
                <button
                  onClick={() => {
                    setMenuOpen(false)
                    setShowChangePassword(true)
                  }}
                  className="w-full flex items-center gap-3 px-3 py-2.5 rounded-md text-sm text-content-secondary hover:text-content hover:bg-surface-raised transition-colors"
                >
                  <KeyRound className="w-4 h-4 shrink-0" />
                  <span>Cambiar contraseña</span>
                </button>
                <div className="my-1 border-t border-ui-border" />
                <button
                  onClick={handleLogout}
                  className="w-full flex items-center gap-3 px-3 py-2.5 rounded-md text-sm font-medium text-red-500 hover:text-red-600 hover:bg-red-500/10 transition-colors"
                >
                  <LogOut className="w-4 h-4 shrink-0" />
                  <span>Cerrar sesión</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      <ChangePasswordDialog
        open={showChangePassword}
        onClose={() => setShowChangePassword(false)}
      />

      <ReadOnlyConfirmDialog
        open={showReadOnlyConfirm}
        isPending={toggleReadOnlyMutation.isPending}
        onCancel={() => setShowReadOnlyConfirm(false)}
        onConfirm={() => {
          toggleReadOnlyMutation.mutate(true)
          setShowReadOnlyConfirm(false)
        }}
      />
    </header>
  )
}

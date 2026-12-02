import { useEffect, useState } from 'react'
import { Outlet, useLocation } from 'react-router-dom'
import { X } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Sidebar } from './Sidebar'
import { Header } from './Header'
import { ReadOnlyBanner } from './ReadOnlyBanner'
import { useThemeStore } from '@/stores/theme.store'
import { useSystemStatus } from '@/hooks/useSystemStatus'

export function AppLayout() {
  const theme = useThemeStore((s) => s.theme)
  const { data: systemStatus } = useSystemStatus()
  const location = useLocation()
  const [drawerOpen, setDrawerOpen] = useState(false)

  useEffect(() => {
    // Debe aplicarse síncrono: Header.tsx usa flushSync para que .dark ya esté puesta cuando startViewTransition capture el snapshot.
    document.documentElement.classList.toggle('dark', theme === 'dark')
  }, [theme])

  // Cierra el menú al navegar (también con atrás/adelante del navegador).
  useEffect(() => {
    setDrawerOpen(false)
  }, [location.pathname, location.search])

  useEffect(() => {
    if (!drawerOpen) return
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setDrawerOpen(false)
    }
    document.addEventListener('keydown', handleKeyDown)
    return () => document.removeEventListener('keydown', handleKeyDown)
  }, [drawerOpen])

  return (
    <div className="flex h-screen bg-page overflow-hidden">
      {drawerOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/50 lg:hidden"
          onClick={() => setDrawerOpen(false)}
          aria-hidden="true"
        />
      )}
      {/* Bajo lg el menú es un drawer fuera de pantalla; desde lg es la columna fija de siempre. */}
      <div
        role={drawerOpen ? 'dialog' : undefined}
        aria-modal={drawerOpen ? true : undefined}
        aria-label={drawerOpen ? 'Menú de navegación' : undefined}
        onClick={(event) => {
          if ((event.target as HTMLElement).closest('a')) setDrawerOpen(false)
        }}
        className={cn(
          'fixed inset-y-0 left-0 z-50 max-w-[85vw] transition-[transform,visibility] duration-200 lg:static lg:z-auto lg:max-w-none lg:translate-x-0 lg:visible',
          drawerOpen ? 'translate-x-0' : '-translate-x-full invisible',
        )}
      >
        <Sidebar />
        <button
          onClick={() => setDrawerOpen(false)}
          aria-label="Cerrar menú"
          className="lg:hidden absolute top-3 right-2 p-2 text-content-muted hover:text-content hover:bg-surface-hover border-2 border-transparent hover:border-ui-border-medium rounded-md transition-colors"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
      <div className="flex flex-col flex-1 min-w-0 overflow-hidden">
        <Header onOpenMenu={() => setDrawerOpen(true)} />
        {systemStatus?.readOnlyMode && (
          <ReadOnlyBanner
            activatedBy={systemStatus.activatedBy}
            activatedAt={systemStatus.activatedAt}
          />
        )}
        <main className="flex-1 overflow-y-auto p-3 sm:p-4 lg:p-6">
          <Outlet />
        </main>
      </div>
    </div>
  )
}

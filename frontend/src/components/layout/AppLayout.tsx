import { useEffect, useRef, useState } from 'react'
import { Outlet, useLocation } from 'react-router-dom'
import { X } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Sidebar } from './Sidebar'
import { Header } from './Header'
import { ReadOnlyBanner } from './ReadOnlyBanner'
import { useThemeStore } from '@/stores/theme.store'
import { useSystemStatus } from '@/hooks/useSystemStatus'
import { useFocusTrap } from '@/hooks/useFocusTrap'

export function AppLayout() {
  const theme = useThemeStore((s) => s.theme)
  const { data: systemStatus } = useSystemStatus()
  const location = useLocation()
  const [drawerOpen, setDrawerOpen] = useState(false)
  const drawerRef = useRef<HTMLDivElement>(null)
  const closeButtonRef = useRef<HTMLButtonElement>(null)
  const openButtonRef = useRef<HTMLButtonElement>(null)

  useFocusTrap(drawerOpen, drawerRef, {
    initialFocusRef: closeButtonRef,
    returnFocusRef: openButtonRef,
  })

  // Al pasar a lg el menú es columna fija: se cierra el drawer para no dejar aria-modal.
  useEffect(() => {
    if (typeof window.matchMedia !== 'function') return
    // 1024px = breakpoint lg de Tailwind; cambiar junto con las clases lg: del drawer.
    const query = window.matchMedia('(min-width: 1024px)')
    const handleChange = (mediaEvent: { matches: boolean }) => {
      if (mediaEvent.matches) setDrawerOpen(false)
    }
    // Safari < 14 solo tiene addListener; sin este respaldo el layout entero falla al montar.
    if (typeof query.addEventListener === 'function') {
      query.addEventListener('change', handleChange)
      return () => query.removeEventListener('change', handleChange)
    }
    query.addListener(handleChange)
    return () => query.removeListener(handleChange)
  }, [])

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
        ref={drawerRef}
        role={drawerOpen ? 'dialog' : undefined}
        aria-modal={drawerOpen ? true : undefined}
        aria-label={drawerOpen ? 'Menú de navegación' : undefined}
        onClick={(event) => {
          if ((event.target as HTMLElement).closest('a')) setDrawerOpen(false)
        }}
        className={cn(
          'fixed inset-y-0 left-0 z-50 max-w-[85vw] duration-200 lg:static lg:z-auto lg:max-w-none lg:translate-x-0 lg:visible',
          // Al abrir, visibility cambia sin transición: un elemento aún oculto no puede recibir el foco.
          drawerOpen
            ? 'translate-x-0 transition-[translate]'
            : '-translate-x-full invisible transition-[translate,visibility]',
        )}
      >
        <Sidebar />
        <button
          ref={closeButtonRef}
          onClick={() => setDrawerOpen(false)}
          aria-label="Cerrar menú"
          className="lg:hidden absolute top-3 right-2 p-2 text-content-muted hover:text-content hover:bg-surface-hover border-2 border-transparent hover:border-ui-border-medium rounded-md transition-colors"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
      <div className="flex flex-col flex-1 min-w-0 overflow-hidden">
        <Header onOpenMenu={() => setDrawerOpen(true)} menuButtonRef={openButtonRef} />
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

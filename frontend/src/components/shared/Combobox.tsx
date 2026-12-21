import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { ChevronDown, Loader2, Search, X } from 'lucide-react'
import { cn } from '@/lib/utils'

export interface ComboboxOption {
  id: string
  label: string
  sublabel?: string
}

interface ComboboxProps {
  value: string
  onChange: (id: string, option: ComboboxOption) => void
  options: ComboboxOption[]
  isLoading?: boolean
  placeholder?: string
  // Búsqueda controlada (con debounce contra el servidor). Si se omite, filtra en el cliente.
  searchValue?: string
  onSearchChange?: (v: string) => void
  disabled?: boolean
  error?: string | boolean
  // Solo para filtros: en formularios no se pasa, así nadie deja un campo obligatorio vacío.
  onClear?: () => void
}

// Alto del menú abierto: buscador + lista (max-h-52) + bordes
const MENU_HEIGHT = 270
// Con miles de opciones dibujarlas todas traba la lista; las demás se encuentran buscando
const MAX_VISIBLE_OPTIONS = 100

// Menú con createPortal a document.body para no quedar recortado por overflow:hidden del padre
// Sin soporte de teclado (solo mouse) — por eso el escaneo de código de barras usa BarcodeScanInput aparte
export function Combobox({
  value,
  onChange,
  options,
  isLoading,
  placeholder = 'Selecciona...',
  searchValue: externalSearch,
  onSearchChange,
  disabled,
  error,
  onClear,
}: ComboboxProps) {
  const [open, setOpen] = useState(false)
  const [localSearch, setLocalSearch] = useState('')
  const [dropdownStyle, setDropdownStyle] = useState<React.CSSProperties>({})
  const triggerRef = useRef<HTMLDivElement>(null)
  const dropdownRef = useRef<HTMLDivElement>(null)

  const isControlled = externalSearch !== undefined
  const searchValue = isControlled ? externalSearch : localSearch
  const handleSearch = (v: string) => (isControlled ? onSearchChange?.(v) : setLocalSearch(v))

  const matchingOptions = isControlled
    ? options
    : options.filter(
        (o) => !localSearch || o.label.toLowerCase().includes(localSearch.toLowerCase()),
      )
  const displayedOptions = isControlled
    ? matchingOptions
    : matchingOptions.slice(0, MAX_VISIBLE_OPTIONS)

  const selectedLabel = options.find((o) => o.id === value)?.label ?? ''

  const updatePosition = () => {
    if (!triggerRef.current) return
    const rect = triggerRef.current.getBoundingClientRect()
    const spaceBelow = window.innerHeight - rect.bottom
    // Sin espacio abajo (p. ej. última fila de la tabla) abre hacia arriba para no quedar cortado
    const opensUp = spaceBelow < MENU_HEIGHT && rect.top > spaceBelow
    // Si ningún lado alcanza (ventana muy baja), la lista se achica al espacio disponible
    const maxHeight = Math.min(MENU_HEIGHT, (opensUp ? rect.top : spaceBelow) - 8)
    setDropdownStyle(
      opensUp
        ? {
            bottom: window.innerHeight - rect.top + 4,
            left: rect.left,
            width: rect.width,
            maxHeight,
          }
        : { top: rect.bottom + 4, left: rect.left, width: rect.width, maxHeight },
    )
  }

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (
        triggerRef.current &&
        !triggerRef.current.contains(e.target as Node) &&
        dropdownRef.current &&
        !dropdownRef.current.contains(e.target as Node)
      ) {
        setOpen(false)
      }
    }
    document.addEventListener('mousedown', handler)
    return () => document.removeEventListener('mousedown', handler)
  }, [])

  useEffect(() => {
    if (!open) return
    const handleReposition = () => updatePosition()
    window.addEventListener('scroll', handleReposition, { capture: true, passive: true })
    window.addEventListener('resize', handleReposition)
    return () => {
      window.removeEventListener('scroll', handleReposition, {
        capture: true,
      } as EventListenerOptions)
      window.removeEventListener('resize', handleReposition)
    }
  }, [open])

  return (
    <div ref={triggerRef} className="relative">
      <div
        role="combobox"
        aria-expanded={open}
        onClick={() => {
          if (!disabled) {
            updatePosition()
            setOpen((o) => !o)
          }
        }}
        className={cn(
          'flex items-center justify-between px-3 py-2 text-sm rounded-md border-2 cursor-pointer transition-colors',
          'bg-surface-raised border-ui-border-medium text-content',
          'focus-within:ring-1 focus-within:ring-brand-secondary focus-within:border-brand-secondary',
          error && 'border-red-500',
          disabled && 'opacity-50 cursor-not-allowed',
        )}
      >
        <span className={cn('truncate', !selectedLabel && 'text-content-faint')}>
          {selectedLabel || placeholder}
        </span>
        <div className="flex items-center gap-1 shrink-0">
          {onClear && value && !disabled && (
            <button
              type="button"
              aria-label="Quitar selección"
              title="Quitar selección"
              onClick={(e) => {
                e.stopPropagation()
                onClear()
                handleSearch('')
                setOpen(false)
              }}
              className="p-0.5 rounded text-content-muted hover:text-content hover:bg-surface-hover"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
          <ChevronDown
            className={cn('w-4 h-4 text-content-faint transition-transform', open && 'rotate-180')}
          />
        </div>
      </div>

      {open &&
        !disabled &&
        createPortal(
          <div
            ref={dropdownRef}
            style={{ position: 'fixed', zIndex: 9999, ...dropdownStyle }}
            className="flex flex-col bg-surface border-2 border-ui-border-medium rounded-md shadow-md overflow-hidden"
          >
            <div className="p-2 border-b-2 border-ui-border">
              <div className="relative">
                <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-content-faint" />
                <input
                  autoFocus
                  value={searchValue}
                  onChange={(e) => handleSearch(e.target.value)}
                  placeholder="Buscar..."
                  className="w-full pl-8 pr-3 py-1.5 text-xs bg-surface-raised border-2 border-ui-border rounded-md text-content placeholder:text-content-faint focus:outline-none focus:border-brand-secondary"
                />
              </div>
            </div>
            <div className="max-h-52 min-h-0 overflow-y-auto">
              {isLoading && (
                <div className="flex items-center justify-center py-4">
                  <Loader2 className="w-4 h-4 animate-spin text-content-faint" />
                </div>
              )}
              {!isLoading && displayedOptions.length === 0 && (
                <p className="text-xs text-content-faint text-center py-4">
                  {isControlled && searchValue.length === 0
                    ? 'Escribe para buscar...'
                    : 'Sin resultados'}
                </p>
              )}
              {!isLoading &&
                displayedOptions.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => {
                      onChange(opt.id, opt)
                      setOpen(false)
                      handleSearch('')
                    }}
                    className={cn(
                      'w-full text-left pl-2 pr-3 py-2 text-sm border-l-4 border-transparent transition-colors hover:bg-surface-hover',
                      value === opt.id && 'bg-brand-secondary/15 border-brand-secondary',
                    )}
                  >
                    <p className="font-medium text-xs text-content">{opt.label}</p>
                    {opt.sublabel && <p className="text-xs text-content-faint">{opt.sublabel}</p>}
                  </button>
                ))}
              {!isLoading && matchingOptions.length > displayedOptions.length && (
                <p className="text-xs text-content-faint text-center py-2 border-t border-ui-divide">
                  Mostrando {displayedOptions.length.toLocaleString('es-CO')} de{' '}
                  {matchingOptions.length.toLocaleString('es-CO')} resultados
                </p>
              )}
            </div>
          </div>,
          document.body,
        )}
    </div>
  )
}

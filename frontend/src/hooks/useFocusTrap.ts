import { useEffect, type RefObject } from 'react'

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'

interface FocusTrapOptions {
  initialFocusRef: RefObject<HTMLElement | null>
  returnFocusRef: RefObject<HTMLElement | null>
}

export function useFocusTrap(
  active: boolean,
  containerRef: RefObject<HTMLElement | null>,
  { initialFocusRef, returnFocusRef }: FocusTrapOptions,
) {
  useEffect(() => {
    if (!active) return
    initialFocusRef.current?.focus()

    const handleKeyDown = (keyEvent: KeyboardEvent) => {
      const container = containerRef.current
      if (keyEvent.key !== 'Tab' || !container) return
      const items = Array.from(container.querySelectorAll<HTMLElement>(FOCUSABLE))
      if (items.length === 0) return
      const first = items[0]
      const last = items[items.length - 1]
      const current = document.activeElement
      const isOutside = !container.contains(current)
      if (keyEvent.shiftKey && (current === first || isOutside)) {
        keyEvent.preventDefault()
        last.focus()
      } else if (!keyEvent.shiftKey && (current === last || isOutside)) {
        keyEvent.preventDefault()
        first.focus()
      }
    }
    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('keydown', handleKeyDown)
      returnFocusRef.current?.focus()
    }
  }, [active, containerRef, initialFocusRef, returnFocusRef])
}

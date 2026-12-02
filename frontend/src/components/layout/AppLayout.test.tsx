// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter } from 'react-router-dom'
import { AppLayout } from './AppLayout'

vi.mock('./Sidebar', () => ({
  Sidebar: () => (
    <nav>
      <a href="/uno">Uno</a>
      <a href="/dos">Dos</a>
    </nav>
  ),
}))
vi.mock('@/hooks/useSystemStatus', () => ({ useSystemStatus: () => ({ data: undefined }) }))

type MediaListener = (event: { matches: boolean }) => void
let mediaListeners: MediaListener[] = []

beforeEach(() => {
  mediaListeners = []
  window.matchMedia = ((query: string) => ({
    matches: false,
    media: query,
    addEventListener: (_type: string, listener: MediaListener) => mediaListeners.push(listener),
    removeEventListener: (_type: string, listener: MediaListener) => {
      mediaListeners = mediaListeners.filter((item) => item !== listener)
    },
  })) as unknown as typeof window.matchMedia
})

afterEach(cleanup)

function renderLayout() {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter>
        <AppLayout />
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

describe('AppLayout: menú lateral', () => {
  it('al abrir mueve el foco a "Cerrar menú"', () => {
    renderLayout()
    fireEvent.click(screen.getByLabelText('Abrir menú'))
    expect(document.activeElement).toBe(screen.getByLabelText('Cerrar menú'))
  })

  it('abierto, visibility no entra en la transición (el navegador no enfoca un elemento aún oculto)', () => {
    renderLayout()
    fireEvent.click(screen.getByLabelText('Abrir menú'))
    expect(screen.getByRole('dialog').className).not.toMatch(/transition-\[[^\]]*visibility/)
  })

  it('Escape cierra el menú y devuelve el foco a "Abrir menú"', () => {
    renderLayout()
    fireEvent.click(screen.getByLabelText('Abrir menú'))
    fireEvent.keyDown(document, { key: 'Escape' })
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(document.activeElement).toBe(screen.getByLabelText('Abrir menú'))
  })

  it('Tab desde el último elemento vuelve al primero y Shift+Tab al revés', () => {
    renderLayout()
    fireEvent.click(screen.getByLabelText('Abrir menú'))
    fireEvent.keyDown(document, { key: 'Tab' })
    expect(document.activeElement).toBe(screen.getByText('Uno'))
    fireEvent.keyDown(document, { key: 'Tab', shiftKey: true })
    expect(document.activeElement).toBe(screen.getByLabelText('Cerrar menú'))
  })

  it('al pasar a lg con el menú abierto se cierra solo', () => {
    renderLayout()
    fireEvent.click(screen.getByLabelText('Abrir menú'))
    expect(screen.getByRole('dialog')).toBeTruthy()
    act(() => mediaListeners.forEach((listener) => listener({ matches: true })))
    expect(screen.queryByRole('dialog')).toBeNull()
  })
})

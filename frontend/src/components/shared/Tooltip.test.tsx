// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { Tooltip } from './Tooltip'

afterEach(cleanup)

const renderTooltip = () => {
  render(
    <Tooltip label="Ayuda" content="Texto de ayuda">
      i
    </Tooltip>,
  )
  return screen.getByRole('button', { name: 'Ayuda' })
}

describe('Tooltip', () => {
  it('se abre al tocarlo en pantalla táctil (el foco del toque no lo cierra)', () => {
    const trigger = renderTooltip()
    fireEvent.pointerDown(trigger)
    fireEvent.focus(trigger)
    fireEvent.click(trigger)
    expect(screen.queryByRole('tooltip')).not.toBeNull()
  })

  it('un segundo toque lo cierra', () => {
    const trigger = renderTooltip()
    fireEvent.pointerDown(trigger)
    fireEvent.focus(trigger)
    fireEvent.click(trigger)
    fireEvent.pointerDown(trigger)
    fireEvent.click(trigger)
    expect(screen.queryByRole('tooltip')).toBeNull()
  })

  it('se abre con el teclado al recibir foco', () => {
    const trigger = renderTooltip()
    fireEvent.focus(trigger)
    expect(screen.queryByRole('tooltip')).not.toBeNull()
  })
})

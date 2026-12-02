// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { StatusBadge } from './StatusBadge'

const labels = { open: { label: 'Abierto', className: 'text-green-700' } }

afterEach(cleanup)

describe('StatusBadge', () => {
  it('muestra la etiqueta del estado conocido', () => {
    render(<StatusBadge status="open" labels={labels} />)
    expect(screen.getByText('Abierto')).toBeTruthy()
  })

  it('muestra el estado crudo si no está en las etiquetas', () => {
    render(<StatusBadge status={'raro' as 'open'} labels={labels} />)
    expect(screen.getByText('raro')).toBeTruthy()
  })
})

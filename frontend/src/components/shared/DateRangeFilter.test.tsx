// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { DateRangeFilter } from './DateRangeFilter'

afterEach(cleanup)

describe('DateRangeFilter', () => {
  it('cambiar "Desde" llama onFromChange con el valor nuevo', () => {
    const onFromChange = vi.fn()
    render(<DateRangeFilter from="" to="" onFromChange={onFromChange} onToChange={vi.fn()} />)

    fireEvent.change(screen.getByLabelText('Desde'), { target: { value: '2026-03-01' } })

    expect(onFromChange).toHaveBeenCalledWith('2026-03-01')
  })

  it('cambiar "Hasta" llama onToChange con el valor nuevo', () => {
    const onToChange = vi.fn()
    render(<DateRangeFilter from="" to="" onFromChange={vi.fn()} onToChange={onToChange} />)

    fireEvent.change(screen.getByLabelText('Hasta'), { target: { value: '2026-03-31' } })

    expect(onToChange).toHaveBeenCalledWith('2026-03-31')
  })

  it('"Desde" tiene max igual a Hasta y "Hasta" tiene min igual a Desde', () => {
    render(
      <DateRangeFilter
        from="2026-03-01"
        to="2026-03-31"
        onFromChange={vi.fn()}
        onToChange={vi.fn()}
      />,
    )

    expect(screen.getByLabelText('Desde').getAttribute('max')).toBe('2026-03-31')
    expect(screen.getByLabelText('Hasta').getAttribute('min')).toBe('2026-03-01')
  })

  it('con valores vacíos no pone min ni max', () => {
    render(<DateRangeFilter from="" to="" onFromChange={vi.fn()} onToChange={vi.fn()} />)

    expect(screen.getByLabelText('Desde').hasAttribute('max')).toBe(false)
    expect(screen.getByLabelText('Hasta').hasAttribute('min')).toBe(false)
  })
})

// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { Combobox } from './Combobox'

afterEach(cleanup)

const options = Array.from({ length: 150 }, (_, index) => ({
  id: `brand-${index + 1}`,
  label: `Marca ${String(index + 1).padStart(3, '0')}`,
}))

const openCombobox = () => {
  render(<Combobox value="" onChange={() => {}} options={options} />)
  fireEvent.click(screen.getByRole('combobox'))
}

describe('Combobox con muchas opciones', () => {
  it('dibuja solo las primeras 100 y avisa cuántas hay', () => {
    openCombobox()
    expect(screen.getByText('Marca 100')).toBeTruthy()
    expect(screen.queryByText('Marca 101')).toBeNull()
    expect(screen.getByText('Mostrando 100 de 150 resultados')).toBeTruthy()
  })

  it('la búsqueda recorre todas: encuentra una que no estaba dibujada', () => {
    openCombobox()
    fireEvent.change(screen.getByPlaceholderText('Buscar...'), { target: { value: '150' } })
    expect(screen.getByText('Marca 150')).toBeTruthy()
    expect(screen.queryByText(/Mostrando/)).toBeNull()
  })
})

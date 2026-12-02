// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { TablePagination } from './TablePagination'

afterEach(cleanup)

describe('TablePagination', () => {
  it('elegir una página en el selector móvil llama onPageChange con esa página', () => {
    const onPageChange = vi.fn()
    render(
      <TablePagination
        page={1}
        totalPages={5}
        total={50}
        limit={10}
        onPageChange={onPageChange}
        onLimitChange={vi.fn()}
      />,
    )

    fireEvent.change(screen.getByLabelText('Ir a la página'), { target: { value: '4' } })

    expect(onPageChange).toHaveBeenCalledWith(4)
  })
})

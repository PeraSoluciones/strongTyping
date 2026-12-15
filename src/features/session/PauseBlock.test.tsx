import { act, fireEvent, render, screen } from '@testing-library/react'
import { stretchForDay } from '../../domain/session'
import { PauseBlock } from './PauseBlock'

function dateWithStretchSecondsNot(seconds: number): Date {
  const date = new Date(2026, 0, 1, 9, 0, 0)
  for (let i = 0; i < 20; i += 1) {
    if (stretchForDay(date).seconds !== seconds) {
      return new Date(date.getTime())
    }
    date.setDate(date.getDate() + 1)
  }
  throw new Error('No se encontró una fecha con otro estiramiento')
}

describe('PauseBlock', () => {
  afterEach(() => {
    vi.useRealTimers()
  })

  it('muestra el estiramiento del día con imagen, pasos y su propia cuenta regresiva', () => {
    const date = dateWithStretchSecondsNot(40)
    const stretch = stretchForDay(date)
    vi.useFakeTimers()
    vi.setSystemTime(date)
    const onDone = vi.fn()

    render(<PauseBlock onDone={onDone} />)

    expect(screen.getByRole('heading', { name: stretch.title })).toBeInTheDocument()
    const image = screen.getByRole('img')
    expect(image).toHaveAttribute('src', stretch.image)
    expect(image).toHaveAttribute('alt', `Ilustración: ${stretch.title}`)
    const steps = screen.getAllByRole('listitem')
    expect(steps.map((item) => item.textContent)).toEqual(stretch.steps)

    const bar = screen.getByRole('progressbar', { name: 'Cuenta regresiva de la pausa' })
    expect(bar).toHaveAttribute('aria-valuemax', String(stretch.seconds))
    expect(bar).toHaveAttribute('aria-valuenow', '0')
    expect(screen.getByText(`Quedan ${stretch.seconds} s`)).toBeInTheDocument()

    act(() => {
      vi.advanceTimersByTime(1000)
    })
    expect(bar).toHaveAttribute('aria-valuenow', '1')
    expect(screen.getByText(`Quedan ${stretch.seconds - 1} s`)).toBeInTheDocument()

    act(() => {
      vi.advanceTimersByTime((stretch.seconds - 2) * 1000)
    })
    expect(onDone).not.toHaveBeenCalled()

    act(() => {
      vi.advanceTimersByTime(1000)
    })
    expect(onDone).toHaveBeenCalledTimes(1)
    expect(bar).toHaveAttribute('aria-valuenow', String(stretch.seconds))
    expect(screen.getByText('Quedan 0 s')).toBeInTheDocument()
  })

  it('"Saltar pausa" termina la pausa una sola vez aunque el contador siga', () => {
    const date = dateWithStretchSecondsNot(40)
    const stretch = stretchForDay(date)
    vi.useFakeTimers()
    vi.setSystemTime(date)
    const onDone = vi.fn()

    render(<PauseBlock onDone={onDone} />)
    fireEvent.click(screen.getByRole('button', { name: 'Saltar pausa' }))
    expect(onDone).toHaveBeenCalledTimes(1)

    act(() => {
      vi.advanceTimersByTime(stretch.seconds * 1000)
    })
    expect(onDone).toHaveBeenCalledTimes(1)
  })
})

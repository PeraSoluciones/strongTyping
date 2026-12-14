import { fireEvent, render, screen } from '@testing-library/react'
import App from './App'

describe('App', () => {
  beforeEach(() => {
    localStorage.clear()
    window.location.hash = '#/'
  })

  it('muestra los cuatro enlaces de navegación principal', () => {
    render(<App />)

    expect(screen.getByRole('link', { name: 'Inicio' })).toHaveAttribute('href', '#/')
    expect(screen.getByRole('link', { name: 'Progreso' })).toHaveAttribute('href', '#/progreso')
    expect(screen.getByRole('link', { name: 'Práctica libre' })).toHaveAttribute('href', '#/libre')
    expect(screen.getByRole('link', { name: 'Ajustes' })).toHaveAttribute('href', '#/ajustes')
  })

  it('muestra el botón "Empezar sesión de hoy" en Inicio y navega a /sesion', () => {
    render(<App />)

    const startButton = screen.getByRole('button', { name: 'Empezar sesión de hoy' })
    fireEvent.click(startButton)

    expect(window.location.hash).toBe('#/sesion')
  })

  it('aplica el tema claro por defecto en <html>', () => {
    render(<App />)

    expect(document.documentElement.dataset.theme).toBe('light')
  })
})

import { fireEvent, render, screen } from '@testing-library/react'
import { DEFAULT_SETTINGS, SettingsProvider, useSettings } from './SettingsContext'

function SettingsProbe() {
  const { settings, update, reloadFromStorage } = useSettings()

  return (
    <div>
      <output data-testid="font-size">{settings.fontSize}</output>
      <output data-testid="theme">{settings.theme}</output>
      <output data-testid="layout">{settings.layout}</output>
      <output data-testid="key-sound">{String(settings.keySound)}</output>
      <button type="button" onClick={() => update({ fontSize: 32, theme: 'dark' })}>
        Cambiar ajustes
      </button>
      <button type="button" onClick={reloadFromStorage}>
        Recargar ajustes
      </button>
    </div>
  )
}

describe('SettingsContext', () => {
  beforeEach(() => {
    localStorage.clear()
    document.documentElement.removeAttribute('data-theme')
    document.documentElement.style.removeProperty('--practice-size')
    document.documentElement.style.removeProperty('--font-scale')
  })

  it('expone los ajustes por defecto esperados', () => {
    expect(DEFAULT_SETTINGS).toEqual({
      fontSize: 26,
      theme: 'light',
      showKeyboard: true,
      showHands: true,
      keySound: false,
      layout: 'latam',
    })
  })

  it('parte de los ajustes por defecto y los aplica en <html>', () => {
    render(
      <SettingsProvider>
        <SettingsProbe />
      </SettingsProvider>,
    )

    expect(screen.getByTestId('font-size')).toHaveTextContent('26')
    expect(screen.getByTestId('theme')).toHaveTextContent('light')
    expect(document.documentElement.dataset.theme).toBe('light')
    expect(document.documentElement.style.getPropertyValue('--practice-size')).toBe('26px')
    expect(document.documentElement.style.getPropertyValue('--font-scale')).toBe('1')
  })

  it('guarda los cambios en localStorage y actualiza el documento', () => {
    render(
      <SettingsProvider>
        <SettingsProbe />
      </SettingsProvider>,
    )

    fireEvent.click(screen.getByRole('button', { name: 'Cambiar ajustes' }))

    expect(document.documentElement.dataset.theme).toBe('dark')
    expect(document.documentElement.style.getPropertyValue('--practice-size')).toBe('32px')
    expect(JSON.parse(localStorage.getItem('st.settings') ?? '{}')).toMatchObject({
      fontSize: 32,
      theme: 'dark',
    })
  })

  it('recarga los ajustes desde localStorage al llamar reloadFromStorage', () => {
    render(
      <SettingsProvider>
        <SettingsProbe />
      </SettingsProvider>,
    )
    expect(screen.getByTestId('font-size')).toHaveTextContent('26')

    localStorage.setItem(
      'st.settings',
      JSON.stringify({ ...DEFAULT_SETTINGS, fontSize: 20, theme: 'dark', layout: 'es' }),
    )
    fireEvent.click(screen.getByRole('button', { name: 'Recargar ajustes' }))

    expect(screen.getByTestId('font-size')).toHaveTextContent('20')
    expect(screen.getByTestId('theme')).toHaveTextContent('dark')
    expect(screen.getByTestId('layout')).toHaveTextContent('es')
    expect(document.documentElement.dataset.theme).toBe('dark')
    expect(document.documentElement.style.getPropertyValue('--practice-size')).toBe('20px')
  })

  it('recupera los ajustes guardados y corrige valores inválidos', () => {
    localStorage.setItem(
      'st.settings',
      JSON.stringify({ fontSize: 99, theme: 'oscuro', layout: 'es', keySound: true }),
    )

    render(
      <SettingsProvider>
        <SettingsProbe />
      </SettingsProvider>,
    )

    expect(screen.getByTestId('font-size')).toHaveTextContent('32')
    expect(screen.getByTestId('theme')).toHaveTextContent('light')
    expect(document.documentElement.dataset.theme).toBe('light')
    expect(document.documentElement.style.getPropertyValue('--practice-size')).toBe('32px')
    expect(screen.getByTestId('layout')).toHaveTextContent('es')
    expect(screen.getByTestId('key-sound')).toHaveTextContent('true')
  })
})

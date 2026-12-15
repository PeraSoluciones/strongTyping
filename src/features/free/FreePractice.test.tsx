import { fireEvent, render, screen, within } from '@testing-library/react'
import App from '../../App'
import { clearAll, getStats, listResults, listSessions, saveProfile, type Profile } from '../../data/db'
import { localDay } from '../../domain/progress'

const PROFILE: Profile = {
  createdAt: new Date(2026, 4, 1, 12, 0).toISOString(),
  route: 'tacto',
  stageId: 19,
  difficulty: 3,
  onboarded: true,
}

const FREE_DONE_MESSAGE =
  'Práctica libre completada. Tus pulsaciones cuentan para las estadísticas.'
const CHALLENGE_DONE_MESSAGE = 'Reto cumplido. Queda marcado como hecho hoy.'
const CHALLENGE_FAILED_MESSAGE =
  'Reto no cumplido esta vez. Puedes intentarlo de nuevo cuando quieras.'

function todayKey(): string {
  return localDay(new Date().toISOString())
}

function press(key: string, t?: number): void {
  const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true })
  if (t !== undefined) {
    Object.defineProperty(event, 'timeStamp', { value: t })
  }
  fireEvent(window, event)
}

function currentChar(): string | null {
  const current = document.querySelector('[data-state="current"], [data-state="error"]')
  if (current === null) {
    return null
  }
  return current.textContent ?? ''
}

function typeCurrentText(options: { errorFirst?: boolean } = {}): void {
  if (options.errorFirst === true) {
    press('~')
  }
  for (let i = 0; i < 500; i += 1) {
    const char = currentChar()
    if (char === null) {
      return
    }
    press(char)
  }
  throw new Error('El texto del ejercicio no terminó')
}

async function renderFreePractice(profile: Profile = PROFILE): Promise<void> {
  await saveProfile(profile)
  window.location.hash = '#/libre'
  render(<App />)
  await screen.findByRole('heading', { level: 1, name: 'Práctica libre' })
}

beforeEach(async () => {
  localStorage.clear()
  await clearAll()
  window.location.hash = '#/libre'
  document.documentElement.removeAttribute('data-theme')
  document.documentElement.style.removeProperty('--practice-size')
  document.documentElement.style.removeProperty('--font-scale')
})

describe('FreePractice', () => {
  it('ofrece seis temas más Cualquiera y duraciones de 1, 3 y 5 minutos', async () => {
    await renderFreePractice()

    const themeGroup = screen.getByRole('group', { name: 'Tema' })
    for (const label of [
      'Cualquiera',
      'Refranes',
      'Recetas',
      'Viajes',
      'Salud',
      'Noticias',
      'Hogar',
    ]) {
      expect(within(themeGroup).getByRole('button', { name: label })).toBeInTheDocument()
    }
    expect(within(themeGroup).getByRole('button', { name: 'Cualquiera' })).toHaveAttribute(
      'aria-pressed',
      'true',
    )

    fireEvent.click(within(themeGroup).getByRole('button', { name: 'Recetas' }))
    expect(within(themeGroup).getByRole('button', { name: 'Recetas' })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
    expect(within(themeGroup).getByRole('button', { name: 'Cualquiera' })).toHaveAttribute(
      'aria-pressed',
      'false',
    )

    const durationGroup = screen.getByRole('group', { name: 'Duración' })
    for (const label of ['1 min', '3 min', '5 min']) {
      expect(within(durationGroup).getByRole('button', { name: label })).toBeInTheDocument()
    }
    expect(within(durationGroup).getByRole('button', { name: '1 min' })).toHaveAttribute(
      'aria-pressed',
      'true',
    )

    fireEvent.click(within(durationGroup).getByRole('button', { name: '3 min' }))
    expect(within(durationGroup).getByRole('button', { name: '3 min' })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
  })

  it('muestra los tres retos del día con sus títulos', async () => {
    await renderFreePractice()

    expect(screen.getByRole('heading', { name: 'Retos del día' })).toBeInTheDocument()
    expect(
      screen.getByRole('heading', { name: 'Escribe este refrán sin errores' }),
    ).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Una receta a tu ritmo' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Viaje sin prisa' })).toBeInTheDocument()

    expect(
      screen.getByRole('button', { name: 'Empezar reto: Escribe este refrán sin errores' }),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: 'Empezar reto: Una receta a tu ritmo' }),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: 'Empezar reto: Viaje sin prisa' }),
    ).toBeInTheDocument()
    expect(screen.queryByText('Hecho hoy')).toBeNull()
  })

  it('muestra una nota tranquila en vez de retos cuando aún no conoces todas las letras', async () => {
    await renderFreePractice({ ...PROFILE, route: 'aprender', stageId: 16 })

    expect(screen.getByRole('heading', { name: 'Retos del día' })).toBeInTheDocument()
    expect(
      screen.getByText('Los retos se abren cuando conozcas todas las letras.'),
    ).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Escribe este refrán sin errores' })).toBeNull()
    expect(screen.queryByRole('button', { name: /Empezar reto/ })).toBeNull()
  })

  it('abre los retos del día en la etapa 17', async () => {
    await renderFreePractice({ ...PROFILE, route: 'aprender', stageId: 17 })

    expect(screen.getByRole('heading', { name: 'Escribe este refrán sin errores' })).toBeInTheDocument()
    expect(
      screen.queryByText('Los retos se abren cuando conozcas todas las letras.'),
    ).toBeNull()
  })

  it('terminar una práctica libre añade un Result free, actualiza stats y no crea SessionLog', async () => {
    await renderFreePractice()

    fireEvent.click(screen.getByRole('button', { name: 'Empezar práctica libre' }))
    await screen.findByRole('progressbar', { name: 'Avance del ejercicio' })

    // Teclea hasta el primer espacio con tiempo creciente y luego el espacio al cumplirse el minuto.
    let step = 0
    let char = currentChar()
    expect(char).not.toBeNull()
    while (char !== ' ') {
      press(char as string, 1000 + step * 100)
      step += 1
      char = currentChar()
      if (step > 200) {
        throw new Error('No se encontró un espacio en el texto')
      }
    }
    press(' ', 61_000)

    expect(await screen.findByText(FREE_DONE_MESSAGE)).toBeInTheDocument()
    expect(screen.getByText('Velocidad')).toBeInTheDocument()
    expect(screen.getByText('Precisión')).toBeInTheDocument()
    expect(screen.getByText(/^\d+ PPM$/)).toBeInTheDocument()

    const results = await listResults()
    expect(results).toHaveLength(1)
    expect(results[0]).toMatchObject({ kind: 'free', stageId: 19, errors: 0 })
    expect(await listSessions()).toEqual([])
    expect(Object.keys(await getStats()).length).toBeGreaterThan(0)
  })

  it('completar un reto guarda Result free, no crea SessionLog y deja la marca del día', async () => {
    await renderFreePractice()

    fireEvent.click(
      screen.getByRole('button', { name: 'Empezar reto: Escribe este refrán sin errores' }),
    )
    await screen.findByRole('progressbar', { name: 'Avance del ejercicio' })
    typeCurrentText()

    expect(await screen.findByText(CHALLENGE_DONE_MESSAGE)).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Escribe este refrán sin errores' })).toBeInTheDocument()

    const results = await listResults()
    expect(results).toHaveLength(1)
    expect(results[0]).toMatchObject({ kind: 'free', stageId: 19, errors: 0 })
    expect(await listSessions()).toEqual([])
    expect(Object.keys(await getStats()).length).toBeGreaterThan(0)

    const stored = JSON.parse(
      localStorage.getItem(`st.challenges.${todayKey()}`) ?? '[]',
    ) as string[]
    expect(stored).toHaveLength(1)
    expect(typeof stored[0]).toBe('string')

    fireEvent.click(screen.getByRole('button', { name: 'Volver a elegir' }))
    const card = screen
      .getByRole('heading', { name: 'Escribe este refrán sin errores' })
      .closest('li') as HTMLElement
    expect(within(card).getByText('Hecho hoy')).toBeInTheDocument()
  })

  it('un error en el refrán no marca el reto como cumplido', async () => {
    await renderFreePractice()

    fireEvent.click(
      screen.getByRole('button', { name: 'Empezar reto: Escribe este refrán sin errores' }),
    )
    await screen.findByRole('progressbar', { name: 'Avance del ejercicio' })
    typeCurrentText({ errorFirst: true })

    expect(await screen.findByText(CHALLENGE_FAILED_MESSAGE)).toBeInTheDocument()
    expect(localStorage.getItem(`st.challenges.${todayKey()}`)).toBeNull()

    const results = await listResults()
    expect(results).toHaveLength(1)
    expect(results[0]).toMatchObject({ kind: 'free', errors: 1 })
    expect(await listSessions()).toEqual([])
  })

  it('"Viaje sin prisa" se cumple con 95 % de precisión aunque haya un error', async () => {
    await renderFreePractice()

    fireEvent.click(screen.getByRole('button', { name: 'Empezar reto: Viaje sin prisa' }))
    await screen.findByRole('progressbar', { name: 'Avance del ejercicio' })
    typeCurrentText({ errorFirst: true })

    expect(await screen.findByText(CHALLENGE_DONE_MESSAGE)).toBeInTheDocument()
    const stored = JSON.parse(
      localStorage.getItem(`st.challenges.${todayKey()}`) ?? '[]',
    ) as string[]
    expect(stored).toHaveLength(1)
  })

  it('limita el texto de la práctica libre a las teclas de la etapa actual', async () => {
    await renderFreePractice({ ...PROFILE, route: 'aprender', stageId: 1 })

    fireEvent.click(screen.getByRole('button', { name: 'Empezar práctica libre' }))
    await screen.findByRole('progressbar', { name: 'Avance del ejercicio' })

    const chars = Array.from(document.querySelectorAll('.typing-line__char')).map(
      (element) => element.textContent ?? '',
    )
    expect(chars.length).toBeGreaterThan(0)
    for (const char of chars) {
      expect(['f', 'j', ' ']).toContain(char)
    }
  })
})

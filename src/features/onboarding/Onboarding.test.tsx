import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import App from '../../App'
import { REFERENCE_TEXTS } from '../../content/reference'
import { clearAll, getProfile, listResults } from '../../data/db'

const dbFailures = vi.hoisted(() => ({
  addResult: 0,
  saveProfile: 0,
}))

vi.mock('../../data/db', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../data/db')>()
  return {
    ...actual,
    addResult: async (input: Parameters<typeof actual.addResult>[0]) => {
      if (dbFailures.addResult > 0) {
        dbFailures.addResult -= 1
        throw new Error('fallo simulado')
      }
      return actual.addResult(input)
    },
    saveProfile: async (profile: Parameters<typeof actual.saveProfile>[0]) => {
      if (dbFailures.saveProfile > 0) {
        dbFailures.saveProfile -= 1
        throw new Error('fallo simulado')
      }
      return actual.saveProfile(profile)
    },
  }
})

const PLACEMENT_TEXT = REFERENCE_TEXTS[0] as string
const HONEST_TEXT =
  'Al principio irás más lento. Escribir con dos dedos tiene un techo; al tacto no.'
const N_OK = 'La tecla ñ funciona bien en tu teclado.'
const N_OTHER =
  'Puede que el teclado de tu sistema esté en otro idioma, por ejemplo inglés. Puedes continuar igual.'
const INSTRUCTION = 'Escribe como lo haces normalmente; no importa si miras el teclado.'

function press(key: string, t?: number): void {
  const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true })
  if (t !== undefined) {
    Object.defineProperty(event, 'timeStamp', { value: t })
  }
  fireEvent(window, event)
}

async function renderOnboarding(): Promise<void> {
  window.location.hash = '#/'
  render(<App />)
  await screen.findByText('Paso 1 de 5')
}

function continueStep(): void {
  fireEvent.click(screen.getByRole('button', { name: 'Continuar' }))
}

async function reachPlacementTest(): Promise<void> {
  await renderOnboarding()
  continueStep()
  await screen.findByText('Paso 2 de 5')
  continueStep()
  await screen.findByText('Paso 3 de 5')
  fireEvent.click(screen.getByRole('button', { name: 'Comenzar prueba' }))
}

beforeEach(async () => {
  dbFailures.addResult = 0
  dbFailures.saveProfile = 0
  localStorage.clear()
  await clearAll()
  window.location.hash = '#/'
  document.documentElement.removeAttribute('data-theme')
  document.documentElement.style.removeProperty('--practice-size')
  document.documentElement.style.removeProperty('--font-scale')
})

describe('Onboarding', () => {
  it('completa el flujo, guarda perfil y resultado, y redirige a /', async () => {
    await renderOnboarding()

    expect(screen.getByRole('heading', { name: 'Bienvenido a strongTyping' })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Grande 28 px' }))
    expect(document.documentElement.style.getPropertyValue('--practice-size')).toBe('28px')
    continueStep()

    expect(await screen.findByText('Paso 2 de 5')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Latinoamérica' })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
    fireEvent.click(screen.getByRole('button', { name: 'España' }))
    expect(screen.getByRole('button', { name: 'España' })).toHaveAttribute('aria-pressed', 'true')
    press('ñ')
    expect(await screen.findByText(N_OK)).toBeInTheDocument()
    continueStep()

    expect(await screen.findByText('Paso 3 de 5')).toBeInTheDocument()
    expect(screen.getByText(INSTRUCTION)).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Comenzar prueba' }))
    expect(screen.queryByRole('group', { name: 'Teclado en pantalla' })).toBeNull()
    expect(document.querySelector('svg.hands')).toBeNull()

    press('p', 1000)
    press('o', 2000)
    press('r', 3000)
    press(' ', 61_000)

    expect(await screen.findByText('Paso 4 de 5')).toBeInTheDocument()
    expect(
      screen.getByRole('heading', {
        level: 1,
        name: '¿Escribes con todos los dedos sin mirar el teclado?',
      }),
    ).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Sí' }))

    expect(await screen.findByText('Paso 5 de 5')).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Ruta: Aprender desde cero' })).toBeInTheDocument()
    expect(screen.getByText('1 PPM')).toBeInTheDocument()
    expect(screen.getByText('100 %')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Empezar' }))

    await waitFor(() => {
      expect(window.location.hash).toBe('#/')
    })
    expect(
      await screen.findByRole('button', { name: 'Empezar sesión de hoy' }),
    ).toBeInTheDocument()

    const profile = await getProfile()
    expect(profile).toMatchObject({
      route: 'aprender',
      stageId: 1,
      difficulty: 3,
      onboarded: true,
    })
    expect(Number.isNaN(Date.parse(profile?.createdAt ?? ''))).toBe(false)

    const results = await listResults()
    expect(results).toHaveLength(1)
    expect(results[0]).toMatchObject({
      kind: 'reference',
      stageId: 1,
      wpm: 0.8,
      accuracy: 1,
      chars: 4,
      errors: 0,
    })

    const storedSettings = JSON.parse(localStorage.getItem('st.settings') ?? '{}')
    expect(storedSettings).toMatchObject({ fontSize: 28, layout: 'es' })
  })

  it('muestra las opciones de tamaño de letra con Normal (26 px) preseleccionada y aplica la elegida', async () => {
    await renderOnboarding()

    expect(screen.getByRole('button', { name: 'Normal 26 px' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Grande 28 px' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Muy grande 32 px' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Normal 26 px' })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
    expect(document.documentElement.style.getPropertyValue('--practice-size')).toBe('26px')

    fireEvent.click(screen.getByRole('button', { name: 'Muy grande 32 px' }))
    expect(screen.getByRole('button', { name: 'Muy grande 32 px' })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
    expect(document.documentElement.style.getPropertyValue('--practice-size')).toBe('32px')

    fireEvent.click(screen.getByRole('button', { name: 'Normal 26 px' }))
    expect(document.documentElement.style.getPropertyValue('--practice-size')).toBe('26px')
    expect(screen.getByRole('button', { name: 'Muy grande 32 px' })).toHaveAttribute(
      'aria-pressed',
      'false',
    )
  })

  it('confirma la ñ y sugiere revisar el idioma del sistema con ; o ` sin bloquear el avance', async () => {
    await renderOnboarding()
    continueStep()
    expect(await screen.findByText('Paso 2 de 5')).toBeInTheDocument()
    expect(screen.getByText('Presiona la tecla ñ')).toBeInTheDocument()
    expect(screen.queryByText(N_OK)).toBeNull()

    press('ñ')
    expect(await screen.findByText(N_OK)).toBeInTheDocument()

    press(';')
    expect(await screen.findByText(N_OTHER)).toBeInTheDocument()

    press('ñ')
    expect(await screen.findByText(N_OK)).toBeInTheDocument()

    press('`')
    expect(await screen.findByText(N_OTHER)).toBeInTheDocument()

    continueStep()
    expect(await screen.findByText('Paso 3 de 5')).toBeInTheDocument()
  })

  it('muestra el texto honesto de la ruta acelerada y permite cambiar a solo practicar', async () => {
    await reachPlacementTest()

    const keys = PLACEMENT_TEXT.slice(0, 82)
    for (let i = 0; i < keys.length; i += 1) {
      const last = i === keys.length - 1
      press(keys[i], last ? 61_000 : 1000 + i * 600)
    }

    expect(await screen.findByText('Paso 4 de 5')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'A veces' }))

    expect(await screen.findByText('Paso 5 de 5')).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Ruta: Acelerada' })).toBeInTheDocument()
    expect(screen.getByText(HONEST_TEXT)).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Prefiero solo practicar' }))

    expect(screen.queryByText(HONEST_TEXT)).toBeNull()
    expect(screen.getByRole('heading', { name: 'Ruta: Solo práctica' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Prefiero solo practicar' })).toBeNull()

    fireEvent.click(screen.getByRole('button', { name: 'Empezar' }))

    await waitFor(() => {
      expect(window.location.hash).toBe('#/')
    })

    const profile = await getProfile()
    expect(profile).toMatchObject({
      route: 'tacto',
      stageId: 19,
      difficulty: 3,
      onboarded: true,
    })

    const results = await listResults()
    expect(results).toHaveLength(1)
    expect(results[0]).toMatchObject({
      kind: 'reference',
      stageId: 19,
      accuracy: 1,
      chars: 82,
      errors: 0,
    })
  })

  it('si falla el guardado muestra un mensaje tranquilo y al reintentar no duplica la referencia', async () => {
    await reachPlacementTest()

    press('p', 1000)
    press('o', 2000)
    press('r', 3000)
    press(' ', 61_000)
    await screen.findByText('Paso 4 de 5')
    fireEvent.click(screen.getByRole('button', { name: 'Sí' }))
    await screen.findByText('Paso 5 de 5')

    dbFailures.saveProfile = 1
    fireEvent.click(screen.getByRole('button', { name: 'Empezar' }))

    expect(
      await screen.findByText('No pudimos guardar. Intenta de nuevo.'),
    ).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Empezar' })).toBeEnabled()
    expect(await getProfile()).toBeNull()
    expect(await listResults()).toHaveLength(1)

    fireEvent.click(screen.getByRole('button', { name: 'Empezar' }))
    await waitFor(() => {
      expect(window.location.hash).toBe('#/')
    })

    expect(await getProfile()).toMatchObject({ route: 'aprender', stageId: 1, onboarded: true })
    const results = await listResults()
    expect(results).toHaveLength(1)
    expect(results[0]).toMatchObject({ kind: 'reference', wpm: 0.8, chars: 4 })
  })
})

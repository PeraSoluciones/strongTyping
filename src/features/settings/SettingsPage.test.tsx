import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import App from '../../App'
import {
  addResult,
  clearAll,
  getProfile,
  listResults,
  saveProfile,
  type Profile,
} from '../../data/db'
import { localDay } from '../../domain/progress'

const dbFailures = vi.hoisted(() => ({
  saveProfile: 0,
  clearAll: 0,
  listResults: 0,
}))

vi.mock('../../data/db', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../data/db')>()
  return {
    ...actual,
    saveProfile: async (profile: Parameters<typeof actual.saveProfile>[0]) => {
      if (dbFailures.saveProfile > 0) {
        dbFailures.saveProfile -= 1
        throw new Error('fallo simulado')
      }
      return actual.saveProfile(profile)
    },
    clearAll: async () => {
      if (dbFailures.clearAll > 0) {
        dbFailures.clearAll -= 1
        throw new Error('fallo simulado')
      }
      return actual.clearAll()
    },
    listResults: async () => {
      if (dbFailures.listResults > 0) {
        dbFailures.listResults -= 1
        throw new Error('fallo simulado')
      }
      return actual.listResults()
    },
  }
})

const PROFILE: Profile = {
  createdAt: new Date(2026, 4, 1, 12, 0).toISOString(),
  route: 'tacto',
  stageId: 19,
  difficulty: 3,
  onboarded: true,
}

const CUSTOM_SETTINGS = {
  fontSize: 32,
  theme: 'dark',
  showKeyboard: false,
  showHands: false,
  keySound: true,
  layout: 'es',
}

function todayKey(): string {
  return localDay(new Date().toISOString())
}

function validBackup(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    app: 'strongtyping',
    version: 1,
    exportedAt: new Date(2026, 4, 21, 9, 0).toISOString(),
    profile: { ...PROFILE, route: 'aprender', stageId: 4 },
    stats: {},
    results: [],
    sessions: [],
    settings: CUSTOM_SETTINGS,
    ...overrides,
  }
}

async function renderSettings(profile: Profile = PROFILE) {
  await saveProfile(profile)
  window.location.hash = '#/ajustes'
  const view = render(<App />)
  await screen.findByRole('heading', { level: 1, name: 'Ajustes' })
  return view
}

function fileInput(container: HTMLElement): HTMLInputElement {
  const input = container.querySelector('input[type="file"]')
  if (!(input instanceof HTMLInputElement)) {
    throw new Error('No se encontró el input de archivo')
  }
  return input
}

function chooseFile(input: HTMLInputElement, content: string, name = 'respaldo.json'): void {
  const file = new File([content], name, { type: 'application/json' })
  Object.defineProperty(input, 'files', { value: [file], configurable: true })
  fireEvent.change(input)
}

beforeEach(async () => {
  dbFailures.saveProfile = 0
  dbFailures.clearAll = 0
  dbFailures.listResults = 0
  localStorage.clear()
  await clearAll()
  window.location.hash = '#/ajustes'
  document.documentElement.removeAttribute('data-theme')
  document.documentElement.style.removeProperty('--practice-size')
  document.documentElement.style.removeProperty('--font-scale')
})

describe('SettingsPage', () => {
  it('cambiar el tamaño de letra a 32 actualiza --practice-size a 32px y lo guarda', async () => {
    await renderSettings()

    const group = screen.getByRole('group', { name: 'Tamaño de letra' })
    for (const label of ['20 px', '24 px', '26 px', '28 px', '32 px']) {
      expect(within(group).getByRole('button', { name: label })).toBeInTheDocument()
    }
    expect(within(group).getByRole('button', { name: '26 px' })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
    expect(screen.getByText('Así se verá el texto de práctica.')).toBeInTheDocument()

    fireEvent.click(within(group).getByRole('button', { name: '32 px' }))

    expect(within(group).getByRole('button', { name: '32 px' })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
    expect(document.documentElement.style.getPropertyValue('--practice-size')).toBe('32px')
    expect(JSON.parse(localStorage.getItem('st.settings') ?? '{}')).toMatchObject({ fontSize: 32 })
  })

  it('no usa <select> ni input[type=range]; las opciones son botones con aria-pressed', async () => {
    const view = await renderSettings()

    expect(view.container.querySelector('select')).toBeNull()
    expect(view.container.querySelector('input[type="range"]')).toBeNull()

    const groups = screen.getAllByRole('group')
    expect(groups.length).toBeGreaterThanOrEqual(6)
    for (const group of groups) {
      const buttons = within(group).getAllByRole('button')
      expect(buttons.length).toBeGreaterThan(0)
      for (const button of buttons) {
        expect(button).toHaveAttribute('aria-pressed')
      }
    }
  })

  it('cambia entre tema claro y oscuro', async () => {
    await renderSettings()

    const group = screen.getByRole('group', { name: 'Tema' })
    expect(within(group).getByRole('button', { name: 'Claro' })).toHaveAttribute(
      'aria-pressed',
      'true',
    )

    fireEvent.click(within(group).getByRole('button', { name: 'Oscuro' }))

    expect(within(group).getByRole('button', { name: 'Oscuro' })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
    expect(document.documentElement.dataset.theme).toBe('dark')
    expect(JSON.parse(localStorage.getItem('st.settings') ?? '{}')).toMatchObject({ theme: 'dark' })
  })

  it('permite ocultar teclado y manos, y activar el sonido de tecla', async () => {
    await renderSettings()

    const keyboardGroup = screen.getByRole('group', { name: 'Mostrar teclado en pantalla' })
    const handsGroup = screen.getByRole('group', { name: 'Mostrar manos guía' })
    const soundGroup = screen.getByRole('group', { name: 'Sonido de tecla' })

    expect(within(keyboardGroup).getByRole('button', { name: 'Sí' })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
    expect(within(handsGroup).getByRole('button', { name: 'Sí' })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
    expect(within(soundGroup).getByRole('button', { name: 'No' })).toHaveAttribute(
      'aria-pressed',
      'true',
    )

    fireEvent.click(within(keyboardGroup).getByRole('button', { name: 'No' }))
    fireEvent.click(within(handsGroup).getByRole('button', { name: 'No' }))
    fireEvent.click(within(soundGroup).getByRole('button', { name: 'Sí' }))

    expect(JSON.parse(localStorage.getItem('st.settings') ?? '{}')).toMatchObject({
      showKeyboard: false,
      showHands: false,
      keySound: true,
    })
  })

  it('cambia la distribución del teclado entre Latinoamérica y España', async () => {
    await renderSettings()

    const group = screen.getByRole('group', { name: 'Distribución del teclado' })
    expect(within(group).getByRole('button', { name: 'Latinoamérica' })).toHaveAttribute(
      'aria-pressed',
      'true',
    )

    fireEvent.click(within(group).getByRole('button', { name: 'España' }))

    expect(within(group).getByRole('button', { name: 'España' })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
    expect(JSON.parse(localStorage.getItem('st.settings') ?? '{}')).toMatchObject({ layout: 'es' })
  })

  it('pasar de Solo práctica a Aprender vuelve a la etapa 1 y explica que Tacto salta las lecciones', async () => {
    await renderSettings({ ...PROFILE, route: 'tacto', stageId: 19 })

    expect(screen.getByText(/Solo práctica salta las lecciones/)).toBeInTheDocument()
    const group = screen.getByRole('group', { name: 'Ruta de aprendizaje' })
    expect(within(group).getByRole('button', { name: /Solo práctica/ })).toHaveAttribute(
      'aria-pressed',
      'true',
    )

    fireEvent.click(within(group).getByRole('button', { name: /Aprender desde cero/ }))

    expect(
      await screen.findByText('Ruta guardada. Empiezas en la etapa 1.'),
    ).toBeInTheDocument()
    expect(await getProfile()).toMatchObject({ route: 'aprender', stageId: 1 })
    expect(within(group).getByRole('button', { name: /Aprender desde cero/ })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
  })

  it('pasar de Aprender a Solo práctica activa la etapa 19 (todas las letras)', async () => {
    await renderSettings({ ...PROFILE, route: 'aprender', stageId: 7 })

    const group = screen.getByRole('group', { name: 'Ruta de aprendizaje' })
    fireEvent.click(within(group).getByRole('button', { name: /Solo práctica/ }))

    expect(await screen.findByText('Ruta guardada.')).toBeInTheDocument()
    expect(await getProfile()).toMatchObject({ route: 'tacto', stageId: 19 })
  })

  it('si falla el cambio de ruta muestra un mensaje tranquilo y permite reintentar', async () => {
    await renderSettings({ ...PROFILE, route: 'aprender', stageId: 7 })
    const group = screen.getByRole('group', { name: 'Ruta de aprendizaje' })

    dbFailures.saveProfile = 1
    fireEvent.click(within(group).getByRole('button', { name: /Solo práctica/ }))

    expect(
      await screen.findByText('No pudimos guardar. Intenta de nuevo.'),
    ).toBeInTheDocument()
    expect(await getProfile()).toMatchObject({ route: 'aprender', stageId: 7 })
    expect(within(group).getByRole('button', { name: /Solo práctica/ })).toBeEnabled()

    fireEvent.click(within(group).getByRole('button', { name: /Solo práctica/ }))
    expect(await screen.findByText('Ruta guardada.')).toBeInTheDocument()
    expect(await getProfile()).toMatchObject({ route: 'tacto', stageId: 19 })
  })

  it('descarga los datos como strongtyping-AAAA-MM-DD.json con Blob y revoca la URL', async () => {
    await renderSettings()

    const urlWithBlob = URL as typeof URL & {
      createObjectURL?: (blob: Blob) => string
      revokeObjectURL?: (url: string) => void
    }
    const originalCreate = urlWithBlob.createObjectURL
    const originalRevoke = urlWithBlob.revokeObjectURL
    const createObjectURL = vi.fn((_blob: Blob) => 'blob:respaldo')
    const revokeObjectURL = vi.fn()
    urlWithBlob.createObjectURL = createObjectURL
    urlWithBlob.revokeObjectURL = revokeObjectURL

    let downloadName = ''
    let downloadHref = ''
    const clickSpy = vi
      .spyOn(HTMLAnchorElement.prototype, 'click')
      .mockImplementation(function (this: HTMLAnchorElement) {
        downloadName = this.download
        downloadHref = this.href
      })

    try {
      fireEvent.click(screen.getByRole('button', { name: 'Descargar mis datos' }))

      await waitFor(() => {
        expect(createObjectURL).toHaveBeenCalledTimes(1)
      })
      const blob = createObjectURL.mock.calls[0][0]
      expect(blob.type).toBe('application/json')
      const parsed = JSON.parse(await blob.text()) as Record<string, unknown>
      expect(parsed.app).toBe('strongtyping')
      expect(parsed.profile).toEqual(PROFILE)

      expect(downloadName).toBe(`strongtyping-${todayKey()}.json`)
      expect(downloadHref).toBe('blob:respaldo')
      expect(revokeObjectURL).toHaveBeenCalledWith('blob:respaldo')
      expect(await screen.findByText('Archivo descargado.')).toBeInTheDocument()
    } finally {
      clickSpy.mockRestore()
      if (originalCreate === undefined) {
        Reflect.deleteProperty(urlWithBlob, 'createObjectURL')
      } else {
        urlWithBlob.createObjectURL = originalCreate
      }
      if (originalRevoke === undefined) {
        Reflect.deleteProperty(urlWithBlob, 'revokeObjectURL')
      } else {
        urlWithBlob.revokeObjectURL = originalRevoke
      }
    }
  })

  it('pide confirmación antes de reemplazar los datos al cargar un respaldo y refresca los ajustes', async () => {
    const view = await renderSettings()
    const backup = validBackup()
    const input = fileInput(view.container)
    expect(input.accept).toBe('application/json')

    chooseFile(input, JSON.stringify(backup))

    expect(await screen.findByText(/reemplaza tu perfil/)).toBeInTheDocument()
    expect(await getProfile()).toEqual(PROFILE)

    fireEvent.click(screen.getByRole('button', { name: 'Sí, reemplazar' }))

    expect(
      await screen.findByText(
        'Datos cargados. Tu perfil, tu progreso y tus ajustes se reemplazaron.',
      ),
    ).toBeInTheDocument()
    expect(await getProfile()).toEqual(backup.profile)
    expect(document.documentElement.dataset.theme).toBe('dark')
    expect(document.documentElement.style.getPropertyValue('--practice-size')).toBe('32px')
  })

  it('si falla la recarga tras importar muestra un mensaje tranquilo y permite reintentar', async () => {
    const view = await renderSettings()
    const backup = validBackup()

    chooseFile(fileInput(view.container), JSON.stringify(backup))
    await screen.findByText(/reemplaza tu perfil/)

    dbFailures.listResults = 1
    fireEvent.click(screen.getByRole('button', { name: 'Sí, reemplazar' }))

    expect(
      await screen.findByText('No pudimos guardar. Intenta de nuevo.'),
    ).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Sí, reemplazar' })).toBeEnabled()

    fireEvent.click(screen.getByRole('button', { name: 'Sí, reemplazar' }))
    expect(
      await screen.findByText(
        'Datos cargados. Tu perfil, tu progreso y tus ajustes se reemplazaron.',
      ),
    ).toBeInTheDocument()
    expect(await getProfile()).toEqual(backup.profile)
  })

  it('un respaldo inválido muestra un error amable y no toca los datos existentes', async () => {
    const view = await renderSettings()

    chooseFile(fileInput(view.container), '{bad', 'roto.json')
    fireEvent.click(await screen.findByRole('button', { name: 'Sí, reemplazar' }))

    expect(
      await screen.findByText('El archivo no es un respaldo válido de strongTyping.'),
    ).toBeInTheDocument()
    expect(await getProfile()).toEqual(PROFILE)
  })

  it('"Borrar todo" pide confirmación en dos pasos, borra datos y claves st.* y vuelve a bienvenida', async () => {
    localStorage.setItem(
      'st.settings',
      JSON.stringify({
        fontSize: 32,
        theme: 'dark',
        showKeyboard: true,
        showHands: true,
        keySound: false,
        layout: 'latam',
      }),
    )
    await renderSettings()
    await addResult({
      id: 'r1',
      kind: 'mini',
      at: new Date().toISOString(),
      stageId: 19,
      wpm: 20,
      accuracy: 0.95,
      chars: 100,
      errors: 5,
    })
    localStorage.setItem(`st.challenges.${todayKey()}`, JSON.stringify(['viaje-sin-prisa']))
    localStorage.setItem('st.kbPromptSnoozeUntil', '123')

    fireEvent.click(screen.getByRole('button', { name: 'Borrar todo' }))
    expect(screen.getByText(/Esto borra tu perfil/)).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Cancelar' }))

    expect(screen.queryByText(/Esto borra tu perfil/)).toBeNull()
    expect(await getProfile()).toEqual(PROFILE)

    fireEvent.click(screen.getByRole('button', { name: 'Borrar todo' }))
    fireEvent.click(screen.getByRole('button', { name: 'Sí, borrar todo' }))

    await waitFor(() => {
      expect(window.location.hash).toBe('#/bienvenida')
    })
    expect(await screen.findByText('Paso 1 de 5')).toBeInTheDocument()
    expect(await getProfile()).toBeNull()
    expect(await listResults()).toEqual([])
    expect(document.documentElement.dataset.theme).toBe('light')
    expect(document.documentElement.style.getPropertyValue('--practice-size')).toBe('26px')
    const leftover = Object.keys(localStorage).filter((key) => key.startsWith('st.'))
    expect(leftover).toEqual([])
  })

  it('si falla "Borrar todo" muestra un mensaje tranquilo y permite reintentar', async () => {
    await renderSettings()

    fireEvent.click(screen.getByRole('button', { name: 'Borrar todo' }))
    dbFailures.clearAll = 1
    fireEvent.click(screen.getByRole('button', { name: 'Sí, borrar todo' }))

    expect(
      await screen.findByText('No pudimos guardar. Intenta de nuevo.'),
    ).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Sí, borrar todo' })).toBeEnabled()
    expect(await getProfile()).toEqual(PROFILE)

    fireEvent.click(screen.getByRole('button', { name: 'Sí, borrar todo' }))
    await waitFor(() => {
      expect(window.location.hash).toBe('#/bienvenida')
    })
    expect(await getProfile()).toBeNull()
  })
})

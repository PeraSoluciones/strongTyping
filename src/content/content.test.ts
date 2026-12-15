import { CORPUS, type Theme } from './corpus'
import { REFERENCE_TEXTS } from './reference'
import { STRETCHES } from './stretches'
import abrirManosSvg from './stretches/abrir-manos.svg?raw'
import estirarDedosSvg from './stretches/estirar-dedos.svg?raw'
import flexionarMunecasSvg from './stretches/flexionar-munecas.svg?raw'
import relajarManosSvg from './stretches/relajar-manos.svg?raw'
import rotarMunecasSvg from './stretches/rotar-munecas.svg?raw'
import words from './words.es.json'

const WORD_PATTERN = /^[a-zñáéíóúü]{2,12}$/
const REFERENCE_PATTERN = /^[a-zñáéíóúü ,.]+$/
const THEMES: Theme[] = ['refranes', 'recetas', 'viajes', 'salud', 'noticias', 'hogar']
const STRETCH_SVGS: Record<string, string> = {
  'abrir-manos': abrirManosSvg,
  'estirar-dedos': estirarDedosSvg,
  'flexionar-munecas': flexionarMunecasSvg,
  'relajar-manos': relajarManosSvg,
  'rotar-munecas': rotarMunecasSvg,
}

describe('words.es.json', () => {
  it('contiene al menos 5000 palabras y todas cumplen el patrón permitido', () => {
    expect(words.length).toBeGreaterThanOrEqual(5000)
    for (const entry of words) {
      expect(entry.w).toMatch(WORD_PATTERN)
    }
  })

  it('no tiene palabras duplicadas y cada frecuencia es positiva', () => {
    expect(new Set(words.map((entry) => entry.w)).size).toBe(words.length)
    for (const entry of words) {
      expect(Number.isFinite(entry.f)).toBe(true)
      expect(entry.f).toBeGreaterThan(0)
    }
  })

  it('no incluye palabras extranjeras, errores ortográficos ni vulgarismos', () => {
    const wordSet = new Set(words.map((entry) => entry.w))
    const excluded = [
      'the', 'you', 'john', 'michael', 'hitler', 'batman',
      'aqui', 'asi', 'tambien', 'corazon', 'fué', 'io', 'qu',
      'mierda', 'puta', 'joder',
      'miss', 'man', 'green', 'time', 'home', 'yes', 'ademas', 'hope',
      'tetas', 'teta', 'pene', 'vagina', 'pornografía', 'porno', 'porn', 'sexy', 'sexo',
      'semen', 'orgasmo', 'esperma', 'erección', 'testículos', 'útero', 'senos', 'pezones',
      'sexual', 'sexuales', 'sexualmente', 'desnuda', 'desnudo', 'desnudas', 'desnudos',
      'prostituta', 'prostitutas', 'prostitución', 'burdel', 'ramera',
      'violada', 'violado', 'violar', 'violación', 'violador', 'violó', 'viola',
      'violencia', 'violento', 'violenta', 'violentos',
      'matar', 'mató', 'matado', 'matarme', 'mata', 'maté', 'mataron', 'mataste', 'mataré',
      'matando', 'mato', 'mate', 'matará', 'mataría', 'maten', 'matan', 'matarán', 'matas',
      'matarnos', 'mates', 'matamos', 'matarla', 'matarlo', 'matarlos', 'matarle', 'matara',
      'mataran', 'matanza', 'matarás', 'matarte', 'mátalo', 'mátame', 'matones', 'matón',
      'asesinar', 'asesinato', 'asesinos', 'asesinatos', 'asesinado', 'asesinada', 'asesinados',
      'asesina', 'asesinó', 'asesinaron',
      'suicidio', 'suicidó', 'suicida', 'suicidarse',
      'muerto', 'muerta', 'muertos', 'muertas', 'muerte', 'muertes',
      'morir', 'morirá', 'moriré', 'morirás', 'morirán', 'moriremos', 'moriría', 'morirse',
      'muere', 'muera', 'muero', 'mueren', 'mueres', 'mueras', 'mueran',
      'cadáver', 'cadáveres', 'sangre', 'sangrando', 'sangrado', 'sangrar',
      'herido', 'herida', 'heridos', 'heridas',
      'arma', 'armas', 'bala', 'balas', 'bomba', 'bombas', 'bombardeo', 'explosivo', 'explosivos',
      'disparar', 'disparo', 'disparó', 'dispara', 'disparos', 'dispararon', 'disparado',
      'disparen', 'disparando', 'dispararle', 'dispare', 'disparé', 'disparaste', 'disparan',
      'dispares', 'dispararé', 'dispararme', 'disparas',
      'secuestro', 'secuestrado', 'secuestró', 'secuestrador', 'secuestrada', 'secuestrar',
      'secuestraron', 'tortura', 'masacre', 'homicidio', 'homicidios', 'homicida', 'agresión',
      'paliza', 'envenenado', 'puñetazo',
      'droga', 'drogas', 'drogado', 'drogadicto', 'cocaína', 'coca', 'marihuana', 'heroína',
      'morfina', 'éxtasis', 'caca', 'cago', 'cagado', 'cállate', 'callate',
      'joda', 'jodas', 'jodan', 'jodiendo', 'estupidez', 'estupideces', 'tarado',
    ]
    for (const word of excluded) {
      expect(wordSet.has(word)).toBe(false)
    }
  })

  it('incluye palabras españolas frecuentes con tilde', () => {
    const wordSet = new Set(words.map((entry) => entry.w))
    for (const word of ['aquí', 'también', 'corazón', 'casa', 'año']) {
      expect(wordSet.has(word)).toBe(true)
    }
  })
})

describe('CORPUS', () => {
  it('tiene al menos 20 frases por cada tema', () => {
    for (const theme of THEMES) {
      const phrases = CORPUS.filter((entry) => entry.theme === theme)
      expect(phrases.length).toBeGreaterThanOrEqual(20)
    }
  })

  it('solo usa los temas definidos', () => {
    for (const entry of CORPUS) {
      expect(THEMES).toContain(entry.theme)
    }
  })

  it('cada frase mide entre 40 y 160 caracteres y está bien presentada', () => {
    for (const entry of CORPUS) {
      expect(entry.text.length).toBeGreaterThanOrEqual(40)
      expect(entry.text.length).toBeLessThanOrEqual(160)
      expect(entry.text).toBe(entry.text.trim())
      expect(entry.text).not.toMatch(/\s{2,}/)
    }
  })

  it('no repite frases', () => {
    expect(new Set(CORPUS.map((entry) => entry.text)).size).toBe(CORPUS.length)
  })
})

describe('REFERENCE_TEXTS', () => {
  it('tiene 4 textos de 300 a 350 caracteres', () => {
    expect(REFERENCE_TEXTS).toHaveLength(4)
    for (const text of REFERENCE_TEXTS) {
      expect(text.length).toBeGreaterThanOrEqual(300)
      expect(text.length).toBeLessThanOrEqual(350)
    }
  })

  it('mantiene una diferencia de longitud de 50 caracteres como máximo', () => {
    const lengths = REFERENCE_TEXTS.map((text) => text.length)
    expect(Math.max(...lengths) - Math.min(...lengths)).toBeLessThanOrEqual(50)
  })

  it('usa solo minúsculas, tildes, espacios, comas y puntos', () => {
    for (const text of REFERENCE_TEXTS) {
      expect(text).toMatch(REFERENCE_PATTERN)
    }
  })

  it('no repite textos', () => {
    expect(new Set(REFERENCE_TEXTS).size).toBe(REFERENCE_TEXTS.length)
  })
})

describe('STRETCHES', () => {
  it('define 5 estiramientos con datos completos y duración de 30 a 45 segundos', () => {
    expect(STRETCHES).toHaveLength(5)
    expect(new Set(STRETCHES.map((stretch) => stretch.id)).size).toBe(STRETCHES.length)

    for (const stretch of STRETCHES) {
      expect(stretch.id).toMatch(/^[a-z0-9-]+$/)
      expect(stretch.title.trim().length).toBeGreaterThan(0)
      expect(stretch.steps.length).toBeGreaterThan(0)
      for (const step of stretch.steps) {
        expect(step.trim().length).toBeGreaterThan(0)
      }
      expect(stretch.seconds).toBeGreaterThanOrEqual(30)
      expect(stretch.seconds).toBeLessThanOrEqual(45)
      expect(typeof stretch.image).toBe('string')
      expect(stretch.image.length).toBeGreaterThan(0)
    }
  })

  it('cada estiramiento tiene un SVG de línea con viewBox 200x160 y currentColor', () => {
    for (const stretch of STRETCHES) {
      const svg = STRETCH_SVGS[stretch.id]
      expect(svg).toBeDefined()
      expect(svg).toContain('<svg')
      expect(svg).toContain('viewBox="0 0 200 160"')
      expect(svg).toContain('currentColor')
      expect(svg).toContain('fill="none"')
      expect(svg).not.toMatch(/fill="(?!none\b)/)
    }
  })
})

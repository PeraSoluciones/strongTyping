// Genera src/content/words.es.json a partir de FrequencyWords (es_50k, 2018).
// Se ejecuta una sola vez a mano: `node scripts/build-words.mjs`.
// El JSON resultante se versiona; ni el build ni los tests ejecutan este script.
// Requiere las devDependencies `nspell` y `dictionary-es` (solo build-time).
import { writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import dictionaryEs from 'dictionary-es'
import nspell from 'nspell'

const SOURCE_URL =
  'https://raw.githubusercontent.com/hermitdave/FrequencyWords/master/content/2018/es/es_50k.txt'
const OUTPUT_FILE = fileURLToPath(new URL('../src/content/words.es.json', import.meta.url))
const WORD_PATTERN = /^[a-zñáéíóúü]{2,12}$/
const WORD_LIMIT = 10_000

// Vulgares, insultos y fragmentos que el diccionario acepta como abreviaturas
// pero que no son palabras para ejercicios de mecanografía.
const WORD_STOPLIST = new Set([
  'mierda', 'mierdas',
  'puta', 'putas', 'puto', 'putos', 'putita', 'putito', 'putear', 'puteada', 'putero', 'putona',
  'culo', 'culos', 'culera', 'culero', 'culito',
  'joder', 'jodido', 'jodida', 'jodidos', 'jodidas', 'jódete', 'jodete', 'jodienda',
  'coño', 'coños', 'cabrón', 'cabrona', 'cabrones', 'cabronas', 'cabronazo',
  'carajo', 'polla', 'pollas', 'verga', 'vergas', 'pija', 'pijas', 'pijudo', 'pito', 'pitos',
  'chinga', 'chingar', 'chingada', 'chingado', 'chingadera', 'chingaderas',
  'pendejo', 'pendeja', 'pendejos', 'pendejas', 'pendejada', 'pendejadas',
  'mamada', 'mamadas', 'mamón', 'mamona', 'mamones', 'mamonas',
  'marica', 'maricas', 'maricón', 'maricones', 'zorra', 'zorras', 'perra', 'perras',
  'idiota', 'idiotas', 'imbécil', 'imbéciles', 'estúpido', 'estúpida', 'estúpidos', 'estúpidas',
  'tonto', 'tonta', 'tontos', 'tontas', 'gilipollas', 'gilipolla', 'capullo', 'capulla', 'capullos',
  'hostia', 'hostias', 'ostia', 'ostias', 'follar', 'folla', 'follada', 'follado', 'follador',
  'paja', 'pajas', 'pajero', 'pajera', 'puñeta', 'puñetas', 'puñetero', 'puñetera',
  'maldito', 'maldita', 'malditos', 'malditas', 'bastardo', 'bastarda', 'bastardos', 'bastardas',
  'gonorrea', 'pinche', 'pinches', 'boludo', 'boluda', 'boludos', 'boludas',
  'pelotudo', 'pelotuda', 'pelotudos', 'pelotudas', 'forro', 'forra', 'orto',
  'cornudo', 'cornuda', 'malparido', 'malparida', 'hijueputa', 'hijueputas',
  'pirobo', 'piroba', 'careverga', 'carechimba', 'chocho', 'chocha', 'panocha', 'cuca',
  'cagada', 'cagadas', 'cagar', 'cagón', 'cagona', 'mear', 'meada', 'meadas', 'pedo', 'pedos',
  // Palabras en inglés, sin tilde o sexuales que no encajan con la audiencia 40+.
  'miss', 'man', 'green', 'time', 'home', 'yes', 'ademas', 'hope',
  'tetas', 'teta', 'pene', 'vagina', 'pornografía', 'porno', 'porn', 'sexy', 'sexo',
  'semen', 'orgasmo', 'esperma', 'erección', 'testículos', 'útero', 'senos', 'pezones',
  'sexual', 'sexuales', 'sexualmente', 'desnuda', 'desnudo', 'desnudas', 'desnudos',
  'prostituta', 'prostitutas', 'prostitución', 'burdel', 'ramera',
  // Violencia, muerte y armas.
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
  // Drogas, insultos y vulgarismos que quedaron en la lista.
  'droga', 'drogas', 'drogado', 'drogadicto', 'cocaína', 'coca', 'marihuana', 'heroína',
  'morfina', 'éxtasis', 'caca', 'cago', 'cagado', 'cállate', 'callate',
  'joda', 'jodas', 'jodan', 'jodiendo', 'estupidez', 'estupideces', 'tarado',
  // Errores ortográficos frecuentes que el diccionario acepta como otra palabra válida.
  'tenia', 'victima',
  // Fragmentos y abreviaturas que el diccionario acepta.
  'io', 'ia', 'qu', 'll', 'éi', 'uu',
  'to', 'sr', 'sra', 'srta', 'dr', 'dra', 'in', 'ed', 'km', 'kg', 'cm', 'mm', 'is', 'dí', 'id',
  'ra', 'fu', 'je', 'ta', 'et', 'ss', 'vs', 'www', 'com',
])

const spell = nspell(dictionaryEs)

const response = await fetch(SOURCE_URL)
if (!response.ok) {
  throw new Error(`No se pudo descargar FrequencyWords: ${response.status} ${response.statusText}`)
}

const seen = new Set()
const words = []

for (const line of (await response.text()).split('\n')) {
  const [rawWord, rawFrequency] = line.trim().split(/\s+/)
  if (!rawWord || !rawFrequency) {
    continue
  }

  const word = rawWord.toLowerCase()
  const frequency = Number(rawFrequency)
  if (
    !WORD_PATTERN.test(word) ||
    !Number.isFinite(frequency) ||
    frequency <= 0 ||
    seen.has(word) ||
    WORD_STOPLIST.has(word) ||
    !spell.correct(word)
  ) {
    continue
  }

  seen.add(word)
  words.push({ w: word, f: frequency })
  if (words.length === WORD_LIMIT) {
    break
  }
}

if (words.length < WORD_LIMIT) {
  throw new Error(`Solo se encontraron ${words.length} palabras válidas; se esperaban ${WORD_LIMIT}`)
}

const json = `[\n${words.map((entry) => `  ${JSON.stringify(entry)}`).join(',\n')}\n]\n`
await writeFile(OUTPUT_FILE, json, 'utf8')
console.log(`Escritas ${words.length} palabras en ${OUTPUT_FILE}`)

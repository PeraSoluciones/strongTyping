// Genera src/content/words.es.json a partir de FrequencyWords (es_50k, 2018).
// Se ejecuta una sola vez a mano: `node scripts/build-words.mjs`.
// El JSON resultante se versiona; ni el build ni los tests ejecutan este script.
import { writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'

const SOURCE_URL =
  'https://raw.githubusercontent.com/hermitdave/FrequencyWords/master/content/2018/es/es_50k.txt'
const OUTPUT_FILE = fileURLToPath(new URL('../src/content/words.es.json', import.meta.url))
const WORD_PATTERN = /^[a-zñáéíóúü]{2,12}$/
const WORD_LIMIT = 10_000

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
  if (!WORD_PATTERN.test(word) || !Number.isFinite(frequency) || seen.has(word)) {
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

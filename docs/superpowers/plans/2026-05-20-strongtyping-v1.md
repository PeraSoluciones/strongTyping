# strongTyping v1 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Web app local-first de mecanografía al tacto para personas 40+, con sesión guiada diaria de ~12 min, motor adaptativo y progreso medible.

**Architecture:** SPA React sin servidor. Toda la lógica de dominio (captura, métricas, estadísticas, generador, reglas de progreso) vive en funciones puras en `src/domain/` con tests unitarios; la UI en `src/features/` solo orquesta. Persistencia en IndexedDB vía `idb`; exportar/importar JSON.

**Tech Stack:** Vite (último, plantilla `react-ts`), React 19, TypeScript strict, Vitest + @testing-library/react + jsdom, `idb`, `fake-indexeddb` (tests), `react-router-dom` (HashRouter), `vite-plugin-pwa`, `@fontsource/atkinson-hyperlegible`, `@fontsource-variable/fraunces`. Gráficos en SVG propio (sin librería). Estado global: React Context + hooks.

**Spec:** `docs/superpowers/specs/2026-05-20-strongtyping-design.md`

## Global Constraints

- UI 100 % en español neutro, tuteo, frases cortas. Nada infantil; sin rojo para errores (ámbar), sin cronómetro visible durante ejercicios (solo barra de avance).
- Solo teclado físico, laptop/PC. Si `window.innerWidth < 900` o `matchMedia('(pointer: coarse)')` sin `(any-pointer: fine)`, mostrar aviso "strongTyping está pensado para computador con teclado físico" (no bloquea).
- Validar caracteres con `KeyboardEvent.key`; `KeyboardEvent.code` solo para resaltar el teclado en pantalla.
- Tecla muerta (`key === "Dead"`) y modificadores (Shift, Control, Alt, AltGraph, Meta, CapsLock) nunca cuentan como error.
- PPM = (caracteres correctos / 5) / minutos. Precisión = pulsaciones correctas / pulsaciones totales (los errores cuentan aunque luego se corrijan).
- Desbloqueo / prueba de salto: precisión ≥ 0.92 **y** PPM ≥ `stage.minWpm`.
- Dificultad adaptativa objetivo: precisión 0.90–0.95.
- Tamaño del texto de práctica: 20–32 px (default 26); toda la UI escala con `--font-scale`.
- Paleta clara: fondo `#FAF7F0`, texto `#1C1B19`, acento verde-azulado `oklch(0.52 0.09 195)`, error ámbar `oklch(0.75 0.14 75)`; tema oscuro equivalente. Texto de práctica con contraste ≥ 7:1 (AAA).
- Tipografía: Atkinson Hyperlegible (UI y práctica), Fraunces (títulos y números grandes).
- WCAG 2.2 AA: objetivos clicables ≥ 44 px, todo operable con teclado, foco visible, `prefers-reduced-motion` respetado, nada comunicado solo por color.
- Sin `<select>` ni sliders: usar grupos de botones grandes (radio-button styled).
- Datos 100 % locales; nunca llamadas de red salvo assets propios.
- Distribuciones: `latam` y `es`.

## Review Focus

1. **Pulsaciones durante un error**: el usuario presiona varias teclas equivocadas seguidas; cada una suma un error, el cursor no avanza, y la correcta avanza. → test en Task 3.
2. **Foco perdido / pestaña cambiada a mitad de bloque**: el tiempo no debe seguir corriendo con la pestaña oculta, si no el PPM se hunde. → test en Task 10 (pausa automática con `visibilitychange`).
3. **Importar un JSON corrupto o de otra versión**: no debe borrar los datos existentes; muestra error amable. → test en Task 7.
4. **Cambio de día a medianoche y semanas**: punto del día y racha usan fecha **local**, no UTC; semana empieza lunes. → test en Task 7.
5. **Etapas tempranas sin palabras reales** (solo f, j, espacio): el generador debe producir texto válido (pseudo-palabras) y nunca un string vacío ni caracteres bloqueados. → test en Task 6.

---

## File Structure

```
src/
  main.tsx, App.tsx                 # rutas, providers, aviso de dispositivo
  styles/tokens.css, global.css     # tokens, temas, escala de fuente
  domain/
    layouts.ts       # distribuciones latam/es: code → {base, shift, finger}
    curriculum.ts    # etapas
    capture.ts       # motor de captura (reducer puro)
    metrics.ts       # PPM, precisión
    stats.ts         # stats por tecla/bigrama, debilidad
    generator.ts     # generador de ejercicios + dificultad
    progress.ts      # punto del día, racha, referencia semanal, comparación, logros
    routing.ts       # elección de ruta
    session.ts       # máquina de bloques de sesión
  content/
    words.es.json    # generado por scripts/build-words.mjs
    corpus.ts        # frases temáticas
    reference.ts     # textos de referencia semanal
    stretches.ts     # estiramientos
  data/
    db.ts            # idb: esquema y repositorios
    backup.ts        # exportar/importar
    AppDataContext.tsx
  features/
    practice/  TypingLine.tsx, OnScreenKeyboard.tsx, Hands.tsx, Exercise.tsx
    onboarding/ Onboarding.tsx
    session/   SessionRunner.tsx, PauseBlock.tsx, BlockResult.tsx
    progress/  ProgressPage.tsx, LineChart.tsx, Heatmap.tsx
    free/      FreePractice.tsx
    settings/  SettingsPage.tsx, SettingsContext.tsx
    home/      HomePage.tsx
scripts/build-words.mjs
```

Tests junto al archivo: `x.ts` → `x.test.ts`.

---

### Task 1: Scaffold, tema y layout base

**Files:**
- Create: proyecto Vite `react-ts` en la raíz, `src/styles/tokens.css`, `src/styles/global.css`, `src/App.tsx`, `src/features/settings/SettingsContext.tsx`, `src/features/home/HomePage.tsx`, `src/App.test.tsx`, `vitest` config en `vite.config.ts`

**Interfaces:**
- Produces:
  - `type Settings = { fontSize: number /*20..32*/; theme: 'light'|'dark'; showKeyboard: boolean; showHands: boolean; keySound: boolean; layout: 'latam'|'es' }`
  - `DEFAULT_SETTINGS: Settings = { fontSize: 26, theme: 'light', showKeyboard: true, showHands: true, keySound: false, layout: 'latam' }`
  - `useSettings(): { settings: Settings; update(p: Partial<Settings>): void }` (persistencia en `localStorage` key `st.settings` por ahora; Task 7 no la mueve).
  - Rutas (HashRouter): `/` Inicio, `/sesion`, `/progreso`, `/libre`, `/ajustes`, `/bienvenida`.

- [ ] **Step 1:** `npm create vite@latest . -- --template react-ts`, instalar deps del Tech Stack, configurar Vitest (`environment: 'jsdom'`, `globals: true`, setup con `@testing-library/jest-dom`). Script `npm test` = `vitest run`.
- [ ] **Step 2: Test que falla** `App.test.tsx`: renderiza `<App/>`; espera link de navegación con nombres "Inicio", "Progreso", "Práctica libre", "Ajustes", y botón "Empezar sesión de hoy" en Inicio; `document.documentElement.dataset.theme === 'light'`.
- [ ] **Step 3:** Implementar shell: nav superior con 4 enlaces grandes, `tokens.css` con paleta de Global Constraints, variables `--font-scale` y `--practice-size` (de `settings.fontSize`), `data-theme` en `<html>`. Fuentes importadas vía `@fontsource`.
- [ ] **Step 4:** `npm test` PASS; `npm run build` OK.
- [ ] **Step 5:** Commit `feat: scaffold y tema base`.

---

### Task 2: Distribuciones de teclado y currículo

**Files:** Create `src/domain/layouts.ts`, `src/domain/curriculum.ts`, tests.

**Interfaces:**
- Produces:
  - `type Finger = 'lp'|'lr'|'lm'|'li'|'ri'|'rm'|'rr'|'rp'|'thumb'` (meñique/anular/medio/índice izq/der)
  - `type KeyDef = { code: string; base: string; shift?: string; finger: Finger; row: 0|1|2|3|4 }`
  - `LAYOUTS: Record<'latam'|'es', KeyDef[]>` — filas números, superior, central, inferior, espacio. Sin bloque numérico.
  - `findKeyForChar(layout, ch: string): { key: KeyDef; shift: boolean; dead?: string } | undefined` — para vocales con tilde devuelve la tecla de la vocal y `dead` = code de la tecla de tilde (`latam`: `BracketLeft`; `es`: `Quote`).
  - `type Stage = { id: number; name: string; newChars: string[]; minWpm: number }`
  - `STAGES: Stage[]` y `unlockedChars(stageId: number): Set<string>` (acumulado; incluye `' '` desde la etapa 1).

Etapas (fijas):

| id | newChars | minWpm |
|---|---|---|
| 1 | f j | 8 |
| 2 | d k | 8 |
| 3 | s l | 8 |
| 4 | a ñ | 8 |
| 5 | g h | 8 |
| 6 | r u | 10 |
| 7 | e i | 10 |
| 8 | t y | 10 |
| 9 | w o | 10 |
| 10 | q p | 10 |
| 11 | v m | 12 |
| 12 | c , | 12 |
| 13 | b n | 12 |
| 14 | x . | 12 |
| 15 | z - | 12 |
| 16 | mayúsculas (A–Z, Ñ) | 12 |
| 17 | á é í ó ú ü | 12 |
| 18 | ¿ ? ¡ ! ; : | 12 |
| 19 | 1 2 3 4 5 6 7 8 9 0 | 12 |

- [ ] **Step 1: Tests que fallan:** en ambas distribuciones `ñ` está en code `Semicolon`, fila central, dedo `rp`. `findKeyForChar(LAYOUTS.latam,'á')` → `key.code==='KeyA'`, `dead==='BracketLeft'`; en `es` `dead==='Quote'`. `findKeyForChar(LAYOUTS.es,'A').shift===true`. `unlockedChars(1)` = {f,j,' '}; `unlockedChars(4)` contiene `ñ` y no `g`. `STAGES.length===19`. Cada char de cada etapa tiene `findKeyForChar` definido en ambas distribuciones.
- [ ] **Step 2:** Run, FAIL. **Step 3:** Implementar. **Step 4:** PASS. **Step 5:** Commit `feat: distribuciones y currículo`.

---

### Task 3: Motor de captura

**Files:** Create `src/domain/capture.ts`, `capture.test.ts`.

**Interfaces:**
- Produces:
  - `type KeyInput = { key: string; code: string; t: number }` (t = `event.timeStamp`)
  - `type Keystroke = { expected: string; typed: string; correct: boolean; latencyMs: number; t: number }`
  - `type CaptureState = { text: string; index: number; strokes: Keystroke[]; startedAt: number|null; lastT: number|null; deadAt: number|null; errorAtIndex: boolean; layoutWarning: boolean; done: boolean }`
  - `createCapture(text: string): CaptureState`
  - `applyKey(s: CaptureState, k: KeyInput): CaptureState` (pura)

Reglas: ignorar modificadores y teclas con `key.length > 1` salvo `"Dead"`; `"Dead"` fija `deadAt` si es null y no registra stroke. Tecla imprimible: `latencyMs = t - (lastT ?? t)` (el tiempo del carácter incluye la tecla muerta; `deadAt` solo marca que hay una composición en curso); correcta → avanza `index`, `errorAtIndex=false`; incorrecta → stroke con `correct:false`, `errorAtIndex=true`, índice no avanza. Limpia `deadAt` tras cada imprimible. `startedAt` = t del primer imprimible. `done` cuando `index === text.length`. `layoutWarning=true` si se espera `ñ` y llega `;` o `` ` ``, o se espera vocal con tilde y llega `[` `'` `{`.

- [ ] **Step 1: Tests que fallan:**
  - texto `"fj"`: f@100, j@300 → `done`, 2 strokes correctas, latencia de j = 200.
  - Shift@50 + `"F"`@100 sobre `"F"` → 1 stroke, correcto.
  - texto `"aá"`: `a`@0, `Dead`@100, `á`@180 → 2 strokes correctas, latencia de `á` = 180 (cuenta desde la pulsación anterior, no desde la tecla muerta, porque la tecla muerta es parte del carácter).
  - **Review Focus 1:** `"f"` esperado; `d`,`s`,`f` → 3 strokes, 2 incorrectas, `index===1`.
  - `"ñ"` esperado, llega `";"` → `layoutWarning===true`.
  - Backspace, Tab, Enter ignorados (no stroke).
- [ ] **Step 2:** FAIL. **Step 3:** Implementar. **Step 4:** PASS. **Step 5:** Commit `feat: motor de captura`.

---

### Task 4: Métricas y estadísticas por tecla

**Files:** Create `src/domain/metrics.ts`, `src/domain/stats.ts`, tests.

**Interfaces:**
- Consumes: `Keystroke` (Task 3).
- Produces:
  - `wpm(strokes: Keystroke[], elapsedMs: number): number` — correctos/5 por minuto, redondeo a 1 decimal; `elapsedMs<=0` → 0.
  - `accuracy(strokes: Keystroke[]): number` — 0..1; sin strokes → 1.
  - `summarize(strokes, elapsedMs): { wpm: number; accuracy: number; chars: number; errors: number }`
  - `type KeyStat = { id: string /* "a" o bigrama "ma" */; emaLatency: number; emaError: number; samples: number }`
  - `type StatsMap = Record<string, KeyStat>`
  - `updateStats(map: StatsMap, strokes: Keystroke[]): StatsMap` — EMA α = 0.1 (primer sample inicializa); latencia solo de strokes correctos; bigrama = expected anterior + expected actual, solo si ambos son letras. Ignora latencias > 3000 ms (pausas).
  - `weakness(s: KeyStat, targetLatencyMs: number): number` — monótona creciente en `emaLatency` y `emaError`; keys con `samples < 5` devuelven 1.5 (prioridad a lo poco practicado). Fórmula a criterio del builder.
- [ ] **Step 1: Tests que fallan:** 10 correctos en 12 s → `wpm===10`; 9 correctos + 1 error → `accuracy===0.9`; `updateStats` sobre `"ma"` crea `m`,`a`,`ma`; latencia 5000 no altera `emaLatency`; `weakness` mayor con más error y con más latencia; `samples<5` → 1.5.
- [ ] **Step 2–4:** FAIL → implementar → PASS. **Step 5:** Commit `feat: métricas y stats`.

---

### Task 5: Contenido

**Files:** Create `scripts/build-words.mjs`, `src/content/words.es.json`, `src/content/corpus.ts`, `src/content/reference.ts`, `src/content/stretches.ts`, `src/content/content.test.ts`, `CREDITS.md`.

**Interfaces:**
- Produces:
  - `words.es.json`: `{ w: string; f: number }[]` — top 10 000 de `https://raw.githubusercontent.com/hermitdave/FrequencyWords/master/content/2018/es/es_50k.txt` (CC BY-SA 4.0, citar en `CREDITS.md`), solo `^[a-zñáéíóúü]{2,12}$`, sin duplicados. El script se corre una vez y el JSON se commitea.
  - `type Theme = 'refranes'|'recetas'|'viajes'|'salud'|'noticias'|'hogar'`; `CORPUS: { theme: Theme; text: string }[]` — ≥ 20 frases por tema, 40–160 caracteres, escritas para el proyecto, con mayúsculas, tildes y puntuación normales.
  - `REFERENCE_TEXTS: string[]` — 4 textos equivalentes de 300–350 caracteres, solo minúsculas, tildes y `,.` (sin números ni ¿¡), palabras frecuentes.
  - `STRETCHES: { id: string; title: string; steps: string[]; seconds: number }[]` — 5 ejercicios de manos/muñecas, 30–45 s; SVG simple por ejercicio en `src/content/stretches/` (línea, sin personajes).
- [ ] **Step 1: Tests que fallan:** words ≥ 5000 y todas cumplen la regex; cada tema ≥ 20 frases; longitudes de referencia en rango y diferencia entre la más larga y la más corta ≤ 50; `STRETCHES.length===5`.
- [ ] **Step 2–4.** **Step 5:** Commit `feat: contenido`.

---

### Task 6: Generador de ejercicios y dificultad

**Files:** Create `src/domain/generator.ts`, `generator.test.ts`.

**Interfaces:**
- Consumes: `unlockedChars` (T2), `StatsMap`, `weakness` (T4), `words.es.json`, `CORPUS` (T5).
- Produces:
  - `type Difficulty = 1|2|3|4|5` — controla largo máx. de palabra (`3+difficulty*2`) y cuántas teclas débiles se enfocan (`1 + Math.floor(difficulty/2)`).
  - `adjustDifficulty(d: Difficulty, accuracy: number): Difficulty` — `<0.90` baja 1, `>0.95` sube 1, acotado 1..5.
  - `lessonText(stageId: number, rng: () => number, length = 120): string` — énfasis en `newChars` de la etapa (≥ 40 % de palabras los contienen).
  - `adaptiveText(stageId: number, stats: StatsMap, d: Difficulty, rng, length = 120): string` — palabras reales con solo chars desbloqueados, muestreo ponderado por `weakness` de las teclas que contienen. Si hay < 30 palabras elegibles, completa con pseudo-palabras de 2–5 letras de chars desbloqueados (enfatizando débiles).
  - `realText(stageId, theme: Theme|null, rng, length = 160): string` — frases del corpus; si la etapa no tiene todos los chars, filtra palabras del corpus a las desbloqueadas; si quedan < 10 palabras usa `adaptiveText`.
  - `miniTestText(stageId, rng, length = 200): string` — palabras frecuentes solo de chars desbloqueados (dificultad fija 3), sin pesos de debilidad.
  - Todas: sin espacios dobles, sin espacio inicial/final, longitud ≥ `length*0.8`.
  - `mulberry32(seed: number): () => number` (rng determinista para tests).
- [ ] **Step 1: Tests que fallan:**
  - **Review Focus 5:** `adaptiveText(1, {}, 1, rng)` no vacío y solo contiene `f`,`j`,` `.
  - Para etapas 1..19, todos los generadores solo usan `unlockedChars(stage)`.
  - Con stats donde `ñ` tiene `emaError=0.5`, en etapa 6 la frecuencia de `ñ` en `adaptiveText` es mayor que con stats vacías (mismo seed).
  - `adjustDifficulty(3,0.85)===2`, `(3,0.97)===4`, `(5,0.99)===5`, `(1,0.5)===1`, `(3,0.92)===3`.
- [ ] **Step 2–4.** **Step 5:** Commit `feat: generador adaptativo`.

---

### Task 7: Persistencia, respaldo y reglas de progreso

**Files:** Create `src/data/db.ts`, `src/data/backup.ts`, `src/data/AppDataContext.tsx`, `src/domain/progress.ts`, tests (usar `fake-indexeddb/auto`).

**Interfaces:**
- Consumes: `StatsMap` (T4), `Settings` (T1).
- Produces:
  - `type Route = 'aprender'|'acelerada'|'tacto'`
  - `type Profile = { createdAt: string; route: Route; stageId: number; difficulty: Difficulty; onboarded: boolean }`
  - `type ResultKind = 'reference'|'mini'|'lesson'|'skip'|'adaptive'|'real'|'warmup'|'free'`
  - `type Result = { id: string; kind: ResultKind; at: string /* ISO */; stageId: number; wpm: number; accuracy: number; chars: number; errors: number }`
  - `type SessionLog = { id: string; at: string; completed: boolean }`
  - DB `strongtyping` v1, stores: `profile` (key `'me'`), `stats` (key `'all'` → StatsMap), `results` (keyPath `id`, índice `at`), `sessions` (keyPath `id`).
  - `db.ts`: `getProfile()`, `saveProfile(p)`, `getStats()`, `saveStats(m)`, `addResult(r)`, `listResults()`, `addSession(s)`, `listSessions()`, `clearAll()`.
  - `backup.ts`: `exportData(): Promise<string>` → JSON `{ app: 'strongtyping', version: 1, exportedAt, profile, stats, results, sessions, settings }`; `importData(json: string): Promise<{ ok: true } | { ok: false; error: string }>` — valida forma completa **antes** de escribir; escribe en una sola transacción.
  - `progress.ts` (puras, fechas en hora local):
    - `localDay(iso: string): string` → `YYYY-MM-DD` local.
    - `dailyPoints(results: Result[]): Result[]` — la **primera** `mini` por día local, orden cronológico.
    - `referencePoints(results)` — todas las `reference`, orden cronológico.
    - `streak(sessions: SessionLog[], today: Date): number` — días consecutivos con sesión `completed`, terminando hoy o ayer.
    - `referenceDue(results, today: Date): boolean` — no hay `reference` en la semana local actual (lunes a domingo).
    - `comparison(results, today: Date): { before: Result; now: Result; deltaPct: number } | null` — `now` = última referencia; `before` = la referencia más reciente con ≥ 14 días de antigüedad respecto a `now`, o la primera si no existe; null si < 2 referencias.
    - `achievements(results, sessions, profile): { id: string; title: string; at?: string }[]` — ids fijos: `wpm20`,`wpm30`,`wpm40` (sobre `reference` o `mini`), `streak7`, `row-home` (stageId ≥ 6), `row-top` (≥ 11), `row-bottom` (≥ 16), `all-letters` (≥ 17).
  - `AppDataContext`: expone profile, stats, results, sessions y métodos para mutarlos (recarga desde DB).
- [ ] **Step 1: Tests que fallan:**
  - **Review Focus 4:** con TZ `America/Santiago` (`process.env.TZ` en setup), dos `mini` a las 23:50 y 00:10 locales caen en días distintos; dos `mini` el mismo día → `dailyPoints` toma la primera.
  - `streak`: sesiones completas hoy, ayer, anteayer → 3; solo anteayer → 0; incompletas no cuentan.
  - `referenceDue`: referencia el lunes de esta semana → false; el domingo pasado → true.
  - `comparison`: refs 18 (día 0) y 27 (día 21) → `deltaPct === 50`.
  - **Review Focus 3:** `importData('{bad')` y `importData(JSON con version: 2)` → `ok:false` y los datos previos siguen intactos; export → clearAll → import reproduce todo.
- [ ] **Step 2–4.** **Step 5:** Commit `feat: persistencia y progreso`.

---

### Task 8: Pantalla de práctica

**Files:** Create `src/features/practice/{TypingLine,OnScreenKeyboard,Hands,Exercise}.tsx` + `Exercise.test.tsx`.

**Interfaces:**
- Consumes: `createCapture/applyKey` (T3), `summarize` (T4), `LAYOUTS/findKeyForChar` (T2), `useSettings` (T1).
- Produces:
  - `<Exercise text: string; durationSec?: number; onDone(r: { strokes: Keystroke[]; elapsedMs: number }): void; paused?: boolean />` — escucha `keydown` en `window` (con `preventDefault` para imprimibles, espacio y `'`, evita scroll y atajos del navegador), muestra `TypingLine`, barra de avance (por caracteres si no hay `durationSec`, por tiempo si hay), `OnScreenKeyboard` y `Hands` según ajustes, aviso de distribución si `layoutWarning` ("Parece que tu teclado está en otra distribución. Revisa Ajustes."). Con `durationSec`, el tiempo empieza con el primer imprimible y al cumplirse termina en el siguiente espacio o fin de texto. Si el texto se acaba antes del tiempo, pide más texto vía prop `onNeedMore?(): string`.
  - `TypingLine`: ventana de ~40 caracteres centrada en el cursor, tamaño `--practice-size`; escritos correctos en gris atenuado (contraste ≥ 4.5:1), actual subrayado + fondo acento suave, error actual en ámbar con icono/subrayado ondulado (no solo color). `aria-live="polite"` anuncia solo el carácter esperado al cambiar.
  - `OnScreenKeyboard`: teclas coloreadas por dedo (8 tonos suaves, con letra del dedo en tooltip/leyenda), resalta la siguiente tecla (y Shift o tecla de tilde si aplica).
  - `Hands`: SVG simple de dos manos con el dedo a usar resaltado.
- [ ] **Step 1: Test que falla:** render `<Exercise text="fj" onDone={spy}/>`; `fireEvent.keyDown(window,{key:'d'})` → carácter actual marcado con `data-state="error"`; luego `f`, `j` → `spy` llamado una vez con 3 strokes. Ajuste `showKeyboard:false` oculta el teclado.
- [ ] **Step 2–4.** **Step 5:** Commit `feat: pantalla de práctica`.

---

### Task 9: Onboarding y rutas

**Files:** Create `src/domain/routing.ts` + test, `src/features/onboarding/Onboarding.tsx` + test.

**Interfaces:**
- Consumes: `Exercise` (T8), `REFERENCE_TEXTS` (T5), db/AppData (T7), `summarize` (T4).
- Produces:
  - `type TouchAnswer = 'si'|'aveces'|'no'`
  - `chooseRoute(p: { wpm: number; accuracy: number }, a: TouchAnswer): Route` — `wpm < 15` → `aprender`; `'no'` → `wpm < 20 ? 'aprender' : 'acelerada'`; `'aveces'` → `acelerada`; `'si'` → `wpm >= 30 && accuracy >= 0.9 ? 'tacto' : 'acelerada'`.
  - Flujo `/bienvenida` (se fuerza si `!profile.onboarded`): 1) bienvenida y tamaño de letra (3 botones: Normal 24 / Grande 28 / Muy grande 32); 2) elegir distribución con imagen de ambos teclados y una prueba "presiona la tecla ñ"; 3) prueba de nivel 1 min con `REFERENCE_TEXTS[0]` (se guarda como `Result` `reference`), sin teclado en pantalla, texto "Escribe como lo haces normalmente; no importa si miras el teclado"; 4) pregunta "¿Escribes con todos los dedos sin mirar el teclado?" (Sí / A veces / No, miro el teclado); 5) resultado: PPM, precisión y ruta explicada. Para `acelerada`: texto honesto "Al principio irás más lento. Escribir con dos dedos tiene un techo; al tacto no." con opción "Prefiero solo practicar" que cambia a `tacto`. Etapa inicial: `aprender`/`acelerada` → 1; `tacto` → 19.
- [ ] **Step 1: Tests que fallan:** tabla de `chooseRoute` (`{10,.9},'si'`→aprender; `{35,.95},'no'`→acelerada; `{18,.9},'no'`→aprender; `{35,.95},'si'`→tacto; `{25,.95},'si'`→acelerada). Test de UI: completar el flujo con una prueba simulada termina con `profile.onboarded===true` y redirige a `/`.
- [ ] **Step 2–4.** **Step 5:** Commit `feat: onboarding y rutas`.

---

### Task 10: Sesión guiada

**Files:** Create `src/domain/session.ts` + test, `src/features/session/{SessionRunner,PauseBlock,BlockResult}.tsx` + test.

**Interfaces:**
- Consumes: generadores (T6), `Exercise` (T8), `canUnlock` (abajo), db/AppData/progress (T7), `STRETCHES` (T5), `updateStats` (T4).
- Produces:
  - `type BlockKind = 'reference'|'warmup'|'skip'|'lesson'|'adaptive'|'pause'|'real'|'mini'`
  - `type Block = { kind: BlockKind; seconds: number }`
  - `planSession(p: Profile, opts: { referenceDue: boolean }): Block[]` — base: `warmup 60, lesson 180, adaptive 180, pause 40, real 180, mini 60`. `reference 60` al inicio si `referenceDue`. Ruta `acelerada`: `skip 30` antes de `lesson`. Ruta `tacto`: `lesson` se reemplaza por un segundo `adaptive 180`.
  - `canUnlock(r: { wpm: number; accuracy: number }, stage: Stage): boolean` — Global Constraints.
  - `afterBlock(p: Profile, kind: BlockKind, r: {wpm,accuracy}): { profile: Profile; event?: 'stage-up'|'skipped' }` — `lesson` o `skip` que cumplen `canUnlock` → `stageId+1` (máx. 19); `skip` exitoso → `event:'skipped'` y el runner **reemplaza** el bloque `lesson` siguiente por la lección de la nueva etapa (se permite saltar solo una vez por sesión); `adaptive` actualiza `difficulty` con `adjustDifficulty`.
  - Runner: barra de pasos arriba ("Paso 3 de 6 · Práctica de tus teclas débiles"), pantalla de intro de cada bloque con botón "Comenzar" (Enter), `BlockResult` tras cada bloque (PPM, precisión, mensaje sobrio, botón "Continuar"). Todos los resultados → `addResult`; strokes de todos los bloques salvo `reference` → `updateStats`. `PauseBlock`: estiramiento ilustrado con cuenta regresiva visual suave y botón "Saltar pausa". Al terminar: `addSession({completed:true})`, resumen con punto del día, racha y logros nuevos, mensaje "Por hoy es suficiente. Volver mañana ayuda a fijar lo aprendido." Si ya hubo sesión completa hoy, el botón de Inicio dice "Practicar otra vez" y muestra ese mismo mensaje como sugerencia.
  - Sugerencia de independencia visual: tras un `stage-up` con `settings.showKeyboard===true` y `accuracy ≥ 0.95`, el `BlockResult` ofrece "¿Probamos sin mirar el teclado en pantalla?" (Sí lo oculta; No, gracias no vuelve a preguntar en 7 días).
  - **Review Focus 2:** con `document.visibilityState==='hidden'` el bloque se pausa (prop `paused` del `Exercise`) y el tiempo oculto no cuenta en `elapsedMs`.
- [ ] **Step 1: Tests que fallan:** `planSession` para las 3 rutas con y sin `referenceDue` (kinds en orden exacto); `canUnlock({wpm:8,accuracy:.92},stage1)` true, `({wpm:7.9,...})` false, `({wpm:20,accuracy:.91})` false; `afterBlock` en etapa 19 no pasa a 20. Test UI: simular `visibilitychange` a hidden durante 10 s (fake timers) → `elapsedMs` del resultado excluye esos 10 s.
- [ ] **Step 2–4.** **Step 5:** Commit `feat: sesión guiada`.

---

### Task 11: Página de progreso

**Files:** Create `src/features/progress/{ProgressPage,LineChart,Heatmap}.tsx` + test.

**Interfaces:**
- Consumes: `dailyPoints`, `referencePoints`, `comparison`, `streak`, `achievements` (T7), `StatsMap`, `weakness` (T4), `LAYOUTS` (T2).
- Produces:
  - Cabecera: frase grande en Fraunces con `comparison` ("Hace 3 semanas: 18 PPM · Hoy: 27 PPM (+50 %)"); si null: "Haz tu prueba semanal para ver tu avance."
  - `LineChart` SVG: serie de referencias (línea principal) y serie diaria (puntos tenues) en PPM; precisión en segundo gráfico; líneas verticales punteadas con etiqueta en cambios de `stageId` de la serie diaria. Eje desde 0. `aria-label` con valores.
  - `Heatmap`: teclado de la distribución actual; cada tecla con color en escala verde→ámbar por `weakness` **y** número de latencia media (ms) o "—" sin datos.
  - Racha y lista de logros (obtenidos con fecha, pendientes atenuados).
- [ ] **Step 1: Test que falla:** con 2 referencias (18, 27; 21 días) renderiza el texto "+50 %"; con un `mini` en etapa 1 y otro en etapa 2 hay 1 marcador de cambio de etapa; sin datos muestra el mensaje vacío.
- [ ] **Step 2–4.** **Step 5:** Commit `feat: progreso`.

---

### Task 12: Práctica libre y ajustes

**Files:** Create `src/features/free/FreePractice.tsx`, `src/features/settings/SettingsPage.tsx` + tests.

**Interfaces:**
- Consumes: `realText` (T6), `Exercise` (T8), db/backup (T7), `useSettings` (T1).
- Produces:
  - Práctica libre: elegir tema (6 botones + "Cualquiera") y duración (1/3/5 min). Además, sección "Retos": 3 retos cortos del día elegidos con seed = fecha local (p. ej. "Escribe este refrán sin errores": 1 frase de `refranes`, éxito si `errors===0`; "Una receta a tu ritmo": 1 frase de `recetas`, éxito si `accuracy ≥ 0.95`). Resultado: mensaje sobrio y marca de reto cumplido en el día (no suma puntos). Guarda `Result` `free` y actualiza stats; **no** crea `SessionLog`.
  - Ajustes (grupos de botones, nunca `<select>`/slider): tamaño de letra (20/24/28/32 con vista previa), tema, mostrar teclado, mostrar manos, sonido, distribución, ruta (con explicación de cada una; cambiar a `aprender`/`acelerada` desde `tacto` vuelve a etapa 1), "Descargar mis datos" (export a archivo `strongtyping-AAAA-MM-DD.json`), "Cargar datos" (input file → `importData`, confirmación previa porque reemplaza), "Borrar todo" con confirmación de 2 pasos.
  - Sonido de tecla: click suave vía WebAudio (oscilador corto), sin sonido de error.
- [ ] **Step 1: Tests que fallan:** terminar una práctica libre añade un `Result` `free` y ningún `SessionLog`; cambiar tamaño de letra a 32 actualiza `--practice-size` a `32px`; no hay ningún `<select>` ni `input[type=range]` en Ajustes.
- [ ] **Step 2–4.** **Step 5:** Commit `feat: práctica libre y ajustes`.

---

### Task 13: Inicio, PWA y pulido de accesibilidad

**Files:** Modify `src/features/home/HomePage.tsx`, `vite.config.ts`, `src/App.tsx`; Create `public/` íconos, `e2e`-free checklist `docs/qa-checklist.md`.

**Interfaces:**
- Consumes: todo lo anterior.
- Produces:
  - Inicio: saludo, botón principal grande "Empezar sesión de hoy" (o "Practicar otra vez"), racha, etapa actual con nombre y teclas, mini-sparkline de referencias, aviso "Toca tu prueba semanal" si `referenceDue`.
  - PWA con `vite-plugin-pwa` (`registerType: 'autoUpdate'`, manifest `name: 'strongTyping'`, `lang: 'es'`, `theme_color` = acento), funciona offline.
  - Aviso de dispositivo (Global Constraints).
  - `docs/qa-checklist.md`: verificación manual de tecla muerta, Shift y ñ en Chrome/Edge Windows, Chrome/Safari macOS, Firefox Windows, con ambas distribuciones.
- [ ] **Step 1: Test que falla:** Inicio sin perfil redirige a `/bienvenida`; con sesión completa hoy el botón dice "Practicar otra vez"; con `innerWidth=600` aparece el aviso de dispositivo.
- [ ] **Step 2–4.** Además: `npm run build` y `npx vite preview`; revisar con Lighthouse accesibilidad ≥ 95 (manual, anotar en checklist).
- [ ] **Step 5:** Commit `feat: inicio, PWA y accesibilidad`.

---

## Orden y dependencias

1 → 2 → 3 → 4 → 5 → 6 → 7 → 8 → 9 → 10 → 11 → 12 → 13. Tasks 2–7 son dominio puro (sin UI); 5 puede correr en paralelo con 3–4 si se aísla el worktree.

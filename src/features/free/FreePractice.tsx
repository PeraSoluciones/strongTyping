import { useCallback, useMemo, useRef, useState } from 'react'
import type { Theme } from '../../content/corpus'
import { useAppData } from '../../data/AppDataContext'
import type { Profile } from '../../data/db'
import { mulberry32, realText } from '../../domain/generator'
import { summarize, type MetricsSummary } from '../../domain/metrics'
import { localDay } from '../../domain/progress'
import { updateStats } from '../../domain/stats'
import { Exercise, type ExerciseResult } from '../practice/Exercise'

type DailyChallenge = {
  id: string
  title: string
  description: string
  theme: Theme
  success: (summary: MetricsSummary) => boolean
}

const CHALLENGES: DailyChallenge[] = [
  {
    id: 'refran-sin-errores',
    title: 'Escribe este refrán sin errores',
    description: 'Un refrán corto. Éxito si no hay ningún error.',
    theme: 'refranes',
    success: (summary) => summary.errors === 0,
  },
  {
    id: 'receta-a-tu-ritmo',
    title: 'Una receta a tu ritmo',
    description: 'Una frase de cocina. Éxito con 95 % de precisión o más.',
    theme: 'recetas',
    success: (summary) => summary.accuracy >= 0.95,
  },
  {
    id: 'viaje-sin-prisa',
    title: 'Viaje sin prisa',
    description: 'Una frase de viaje. Éxito con 95 % de precisión o más.',
    theme: 'viajes',
    success: (summary) => summary.accuracy >= 0.95,
  },
]

const THEME_OPTIONS: { id: Theme | null; label: string }[] = [
  { id: null, label: 'Cualquiera' },
  { id: 'refranes', label: 'Refranes' },
  { id: 'recetas', label: 'Recetas' },
  { id: 'viajes', label: 'Viajes' },
  { id: 'salud', label: 'Salud' },
  { id: 'noticias', label: 'Noticias' },
  { id: 'hogar', label: 'Hogar' },
]

const DURATION_OPTIONS = [1, 3, 5] as const
const MINUTE_SECONDS = 60
const FREE_CHALLENGES_MIN_STAGE = 17
const CHALLENGES_LOCKED_NOTE = 'Los retos se abren cuando conozcas todas las letras.'

const FREE_DONE_MESSAGE =
  'Práctica libre completada. Tus pulsaciones cuentan para las estadísticas.'
const CHALLENGE_DONE_MESSAGE = 'Reto cumplido. Queda marcado como hecho hoy.'
const CHALLENGE_FAILED_MESSAGE =
  'Reto no cumplido esta vez. Puedes intentarlo de nuevo cuando quieras.'

type ActiveExercise =
  | { mode: 'free'; stageId: number; durationSec: number; text: string }
  | { mode: 'challenge'; stageId: number; challengeId: string; title: string; text: string }

type Outcome =
  | { mode: 'free'; summary: MetricsSummary }
  | {
      mode: 'challenge'
      title: string
      summary: MetricsSummary
      success: boolean
    }

function challengeStorageKey(dayKey: string): string {
  return `st.challenges.${dayKey}`
}

function readCompletedChallenges(dayKey: string): string[] {
  try {
    const raw = localStorage.getItem(challengeStorageKey(dayKey))
    if (raw === null) {
      return []
    }
    const parsed: unknown = JSON.parse(raw)
    if (!Array.isArray(parsed)) {
      return []
    }
    return parsed.filter((item): item is string => typeof item === 'string')
  } catch {
    return []
  }
}

function writeCompletedChallenges(dayKey: string, ids: string[]): void {
  try {
    localStorage.setItem(challengeStorageKey(dayKey), JSON.stringify(ids))
  } catch {
    // Si el almacenamiento no está disponible, la marca solo vive en esta pantalla.
  }
}

export function FreePractice() {
  const { profile } = useAppData()
  if (profile === null) {
    return null
  }
  return <FreePracticeSession profile={profile} />
}

function FreePracticeSession({ profile }: { profile: Profile }) {
  const { stats, addResult, saveStats } = useAppData()

  const [today] = useState(() => new Date())
  const dayKey = localDay(today.toISOString())
  const daySeed = Number(dayKey.replace(/-/g, ''))

  const [selectedTheme, setSelectedTheme] = useState<Theme | null>(null)
  const [selectedDuration, setSelectedDuration] = useState<number>(DURATION_OPTIONS[0])
  const [completed, setCompleted] = useState<string[]>(() => readCompletedChallenges(dayKey))
  const [active, setActive] = useState<ActiveExercise | null>(null)
  const [outcome, setOutcome] = useState<Outcome | null>(null)

  const rngRef = useRef<(() => number) | null>(null)
  const themeRef = useRef<Theme | null>(null)
  const stageRef = useRef(profile.stageId)

  const challengeTexts = useMemo(() => {
    const rng = mulberry32(daySeed)
    return CHALLENGES.map((challenge) => ({
      id: challenge.id,
      text: realText(profile.stageId, challenge.theme, rng, 1),
    }))
  }, [daySeed, profile.stageId])

  const needMoreFree = useCallback((): string => {
    const rng = rngRef.current
    if (rng === null) {
      return ''
    }
    const chunk = realText(stageRef.current, themeRef.current, rng)
    return chunk.length > 0 ? ` ${chunk}` : ''
  }, [])

  const startFreePractice = () => {
    const stageId = profile.stageId
    const rng = mulberry32(Date.now() & 0xffffffff)
    rngRef.current = rng
    themeRef.current = selectedTheme
    stageRef.current = stageId
    const text = realText(stageId, selectedTheme, rng)
    setOutcome(null)
    setActive({
      mode: 'free',
      stageId,
      durationSec: selectedDuration * MINUTE_SECONDS,
      text,
    })
  }

  const startChallenge = (challengeId: string) => {
    const challenge = CHALLENGES.find((item) => item.id === challengeId)
    const generated = challengeTexts.find((item) => item.id === challengeId)
    if (challenge === undefined || generated === undefined) {
      return
    }
    setOutcome(null)
    setActive({
      mode: 'challenge',
      stageId: profile.stageId,
      challengeId: challenge.id,
      title: challenge.title,
      text: generated.text,
    })
  }

  const markChallengeDone = (challengeId: string) => {
    if (completed.includes(challengeId)) {
      return
    }
    const next = [...completed, challengeId]
    writeCompletedChallenges(dayKey, next)
    setCompleted(next)
  }

  const handleExerciseDone = async (result: ExerciseResult) => {
    if (active === null) {
      return
    }
    const summary = summarize(result.strokes, result.elapsedMs)

    await addResult({
      kind: 'free',
      stageId: active.stageId,
      wpm: summary.wpm,
      accuracy: summary.accuracy,
      chars: summary.chars,
      errors: summary.errors,
    })
    const nextStats = updateStats(stats, result.strokes)
    await saveStats(nextStats)

    if (active.mode === 'challenge') {
      const challenge = CHALLENGES.find((item) => item.id === active.challengeId)
      if (challenge === undefined) {
        setActive(null)
        setOutcome(null)
        return
      }
      const success = challenge.success(summary)
      if (success) {
        markChallengeDone(challenge.id)
      }
      setOutcome({
        mode: 'challenge',
        title: active.title,
        summary,
        success,
      })
      return
    }

    setOutcome({ mode: 'free', summary })
  }

  const retry = () => {
    if (active === null) {
      return
    }
    if (active.mode === 'challenge') {
      startChallenge(active.challengeId)
      return
    }
    startFreePractice()
  }

  const backToSelection = () => {
    setOutcome(null)
    setActive(null)
  }

  if (outcome !== null) {
    const message =
      outcome.mode === 'free'
        ? FREE_DONE_MESSAGE
        : outcome.success
          ? CHALLENGE_DONE_MESSAGE
          : CHALLENGE_FAILED_MESSAGE
    const retryLabel = outcome.mode === 'challenge' ? 'Intentar de nuevo' : 'Practicar otra vez'

    return (
      <section className="free" aria-labelledby="free-title">
        <h1 id="free-title" className="free__title">
          Práctica libre
        </h1>
        <div className="free__result">
          {outcome.mode === 'challenge' && (
            <h2 className="free__subtitle">{outcome.title}</h2>
          )}
          <dl className="free__metrics" aria-label="Resultado de la práctica">
            <div className="free__metric">
              <dt>Velocidad</dt>
              <dd>{Math.round(outcome.summary.wpm)} PPM</dd>
            </div>
            <div className="free__metric">
              <dt>Precisión</dt>
              <dd>{Math.round(outcome.summary.accuracy * 100)} %</dd>
            </div>
          </dl>
          <p className="free__message" role="status">
            {message}
          </p>
          <div className="free__actions">
            <button
              type="button"
              className="button button--primary button--large"
              onClick={retry}
            >
              {retryLabel}
            </button>
            <button type="button" className="button button--large" onClick={backToSelection}>
              Volver a elegir
            </button>
          </div>
        </div>
      </section>
    )
  }

  if (active !== null) {
    return (
      <section className="free" aria-labelledby="free-title">
        <h1 id="free-title" className="free__title">
          Práctica libre
        </h1>
        {active.mode === 'challenge' && <p className="free__lead">{active.title}</p>}
        <Exercise
          text={active.text}
          durationSec={active.mode === 'free' ? active.durationSec : undefined}
          onNeedMore={active.mode === 'free' ? needMoreFree : undefined}
          onDone={(result) => {
            void handleExerciseDone(result)
          }}
        />
      </section>
    )
  }

  return (
    <section className="free" aria-labelledby="free-title">
      <h1 id="free-title" className="free__title">
        Práctica libre
      </h1>
      <p className="free__lead">
        Elige un tema y cuánto tiempo quieres practicar. El texto usa solo las teclas que ya tienes
        desbloqueadas.
      </p>

      <div className="free__section">
        <h2 className="free__section-title">Tema</h2>
        <div className="choice-group choice-group--row" role="group" aria-label="Tema">
          {THEME_OPTIONS.map((option) => {
            const selected = selectedTheme === option.id
            return (
              <button
                key={option.id ?? 'cualquiera'}
                type="button"
                className="choice-button"
                aria-pressed={selected}
                onClick={() => setSelectedTheme(option.id)}
              >
                <span className="choice-button__label">{option.label}</span>
                {selected && (
                  <span className="choice-button__mark" aria-hidden="true">
                    ✓
                  </span>
                )}
              </button>
            )
          })}
        </div>
      </div>

      <div className="free__section">
        <h2 className="free__section-title">Duración</h2>
        <div className="choice-group choice-group--row" role="group" aria-label="Duración">
          {DURATION_OPTIONS.map((minutes) => {
            const selected = selectedDuration === minutes
            return (
              <button
                key={minutes}
                type="button"
                className="choice-button"
                aria-pressed={selected}
                onClick={() => setSelectedDuration(minutes)}
              >
                <span className="choice-button__label">{`${minutes} min`}</span>
                {selected && (
                  <span className="choice-button__mark" aria-hidden="true">
                    ✓
                  </span>
                )}
              </button>
            )
          })}
        </div>
      </div>

      <div className="free__actions">
        <button
          type="button"
          className="button button--primary button--large"
          onClick={startFreePractice}
        >
          Empezar práctica libre
        </button>
      </div>

      <div className="free__section">
        <h2 className="free__section-title">Retos del día</h2>
        {profile.stageId >= FREE_CHALLENGES_MIN_STAGE ? (
          <>
            <p className="free__hint">
              Tres retos cortos para hoy. No suman puntos: solo dejan la marca del día.
            </p>
            <ul className="free__challenges">
              {CHALLENGES.map((challenge) => {
                const done = completed.includes(challenge.id)
                return (
                  <li
                    key={challenge.id}
                    className="challenge"
                    data-done={done ? 'true' : 'false'}
                  >
                    <div className="challenge__body">
                      <h3 className="challenge__title">{challenge.title}</h3>
                      <p className="challenge__description">{challenge.description}</p>
                      {done && (
                        <p className="challenge__done">
                          <span aria-hidden="true">✓</span>
                          <span>Hecho hoy</span>
                        </p>
                      )}
                    </div>
                    <button
                      type="button"
                      className="button"
                      aria-label={`Empezar reto: ${challenge.title}`}
                      onClick={() => startChallenge(challenge.id)}
                    >
                      Empezar reto
                    </button>
                  </li>
                )
              })}
            </ul>
          </>
        ) : (
          <p className="free__hint">{CHALLENGES_LOCKED_NOTE}</p>
        )}
      </div>
    </section>
  )
}

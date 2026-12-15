import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAppData } from '../../data/AppDataContext'
import type { Result, SessionLog } from '../../data/db'
import { STAGES, type Stage } from '../../domain/curriculum'
import { localDay, referenceDue, referencePoints, streak } from '../../domain/progress'

const SESSION_END_MESSAGE = 'Por hoy es suficiente. Volver mañana ayuda a fijar lo aprendido.'
const WEEKLY_DUE_MESSAGE = 'Toca tu prueba semanal'
const WEEKLY_EMPTY_MESSAGE = 'Aún no hay pruebas de referencia.'
const SPARKLINE_WIDTH = 180
const SPARKLINE_HEIGHT = 48
const SPARKLINE_PADDING = 8

function completedSessionToday(sessions: SessionLog[], now: Date): boolean {
  const today = localDay(now.toISOString())
  return sessions.some((session) => session.completed && localDay(session.at) === today)
}

function greetingFor(hour: number): string {
  if (hour >= 5 && hour < 12) {
    return 'Buenos días'
  }
  if (hour >= 12 && hour < 20) {
    return 'Buenas tardes'
  }
  return 'Buenas noches'
}

function stageOf(stageId: number): Stage {
  return STAGES.find((stage) => stage.id === stageId) ?? STAGES[0]
}

function sparklineLabel(values: number[]): string {
  return `Pruebas de referencia semanal: ${values.map((value) => `${Math.round(value)} PPM`).join(', ')}`
}

function ReferenceSparkline({ points }: { points: Result[] }) {
  const values = points.map((point) => point.wpm)
  const min = Math.min(...values)
  const max = Math.max(...values)
  const span = max - min

  const xOf = (index: number): number =>
    points.length === 1
      ? SPARKLINE_WIDTH / 2
      : SPARKLINE_PADDING +
        (index / (points.length - 1)) * (SPARKLINE_WIDTH - SPARKLINE_PADDING * 2)

  const yOf = (value: number): number =>
    span === 0
      ? SPARKLINE_HEIGHT / 2
      : SPARKLINE_HEIGHT -
        SPARKLINE_PADDING -
        ((value - min) / span) * (SPARKLINE_HEIGHT - SPARKLINE_PADDING * 2)

  const coordinates = values.map((value, index) => ({
    x: xOf(index),
    y: yOf(value),
  }))

  return (
    <svg
      className="home__sparkline"
      viewBox={`0 0 ${SPARKLINE_WIDTH} ${SPARKLINE_HEIGHT}`}
      role="img"
      aria-label={sparklineLabel(values)}
      focusable="false"
    >
      {coordinates.length > 1 && (
        <polyline
          className="home__sparkline-line"
          fill="none"
          points={coordinates
            .map(({ x, y }) => `${x.toFixed(1)},${y.toFixed(1)}`)
            .join(' ')}
        />
      )}
      {coordinates.map(({ x, y }, index) => (
        <circle
          key={points[index].id}
          className="home__sparkline-dot"
          cx={x}
          cy={y}
          r={3.5}
        />
      ))}
    </svg>
  )
}

export function HomePage() {
  const navigate = useNavigate()
  const { profile, results, sessions } = useAppData()
  const [now] = useState(() => new Date())

  if (profile === null) {
    return null
  }

  const completedToday = completedSessionToday(sessions, now)
  const streakValue = streak(sessions, now)
  const stage = stageOf(profile.stageId)
  const references = referencePoints(results)
  const weeklyDue = referenceDue(results, now)
  const greeting = greetingFor(now.getHours())

  return (
    <section className="home" aria-labelledby="home-title">
      <header className="home__intro">
        <p className="home__greeting">{greeting}</p>
        <h1 id="home-title" className="home__title">
          Escribe con confianza, a tu ritmo
        </h1>
        <p className="home__lead">
          Sesiones diarias de unos 12 minutos, con ejercicios que se adaptan a cómo escribes.
        </p>
      </header>

      <div className="home__cta">
        <button
          type="button"
          className="button button--primary button--large home__start"
          onClick={() => navigate('/sesion')}
        >
          {completedToday ? 'Practicar otra vez' : 'Empezar sesión de hoy'}
        </button>
        {completedToday && <p className="home__note">{SESSION_END_MESSAGE}</p>}
        {weeklyDue && <p className="home__notice">{WEEKLY_DUE_MESSAGE}</p>}
      </div>

      <dl className="home__stats">
        <div className="home__panel">
          <dt className="home__panel-label">Racha</dt>
          <dd className="home__panel-value">
            <span className="home__number">{streakValue}</span>{' '}
            <span className="home__unit">{streakValue === 1 ? 'día' : 'días'}</span>
          </dd>
        </div>
        <div className="home__panel">
          <dt className="home__panel-label">Etapa actual</dt>
          <dd className="home__stage">
            <span className="home__stage-name">{stage.name}</span>
            <ul className="home__keys" aria-label="Teclas de la etapa">
              {stage.newChars.map((char, index) => (
                <li key={`${char}-${index}`}>
                  <span className="keycap home__keycap">
                    {char === ' ' ? 'espacio' : char}
                  </span>
                </li>
              ))}
            </ul>
          </dd>
        </div>
        <div className="home__panel">
          <dt className="home__panel-label">Prueba semanal (PPM)</dt>
          <dd className="home__sparkline-wrap">
            {references.length > 0 ? (
              <ReferenceSparkline points={references} />
            ) : (
              <p className="home__sparkline-empty">{WEEKLY_EMPTY_MESSAGE}</p>
            )}
          </dd>
        </div>
      </dl>
    </section>
  )
}

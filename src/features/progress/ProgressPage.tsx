import { useState } from 'react'
import { useAppData } from '../../data/AppDataContext'
import type { Result } from '../../data/db'
import { STAGES } from '../../domain/curriculum'
import {
  achievements,
  comparison,
  dailyPoints,
  localDay,
  referencePoints,
  streak,
} from '../../domain/progress'
import { useSettings } from '../settings/SettingsContext'
import { Heatmap } from './Heatmap'
import {
  LineChart,
  type DailyLineChartPoint,
  type LineChartPoint,
} from './LineChart'

type Compared = NonNullable<ReturnType<typeof comparison>>

const DAY_MS = 24 * 60 * 60 * 1000
const EMPTY_COMPARISON_MESSAGE = 'Haz tu prueba semanal para ver tu avance.'
const NEGATIVE_DELTA_NOTE = 'Es normal tener días más lentos.'
const MONTHS = [
  'enero',
  'febrero',
  'marzo',
  'abril',
  'mayo',
  'junio',
  'julio',
  'agosto',
  'septiembre',
  'octubre',
  'noviembre',
  'diciembre',
]

function localDayNumber(iso: string): number {
  const [year, month, day] = localDay(iso).split('-').map(Number)
  return Date.UTC(year, month - 1, day) / DAY_MS
}

function comparisonHeadline(compared: Compared, today: Date): string {
  const days = Math.max(0, localDayNumber(compared.now.at) - localDayNumber(compared.before.at))
  const weeks = Math.floor(days / 7)
  const span =
    weeks >= 1
      ? `${weeks} ${weeks === 1 ? 'semana' : 'semanas'}`
      : `${days} ${days === 1 ? 'día' : 'días'}`
  const beforeWpm = Math.round(compared.before.wpm)
  const nowWpm = Math.round(compared.now.wpm)
  const delta = Math.round(compared.deltaPct)
  const deltaText =
    delta > 0 ? `(+${delta} %)` : delta < 0 ? `(−${Math.abs(delta)} %)` : '(0 %)'
  const latestLabel =
    localDay(compared.now.at) === localDay(today.toISOString()) ? 'Hoy' : 'Última prueba'

  return `Hace ${span}: ${beforeWpm} PPM · ${latestLabel}: ${nowWpm} PPM ${deltaText}`
}

function formatLocalDate(iso: string): string {
  const date = new Date(iso)
  return `${date.getDate()} de ${MONTHS[date.getMonth()]}`
}

function targetLatencyForStage(stageId: number): number {
  const stage = STAGES.find((item) => item.id === stageId) ?? STAGES[0]
  return 60_000 / (stage.minWpm * 5)
}

function toSpeedPoints(results: Result[]): LineChartPoint[] {
  return results.map((result) => ({ at: result.at, value: result.wpm }))
}

function toSpeedDailyPoints(results: Result[]): DailyLineChartPoint[] {
  return results.map((result) => ({ at: result.at, value: result.wpm, stageId: result.stageId }))
}

function toAccuracyPoints(results: Result[]): LineChartPoint[] {
  return results.map((result) => ({ at: result.at, value: result.accuracy * 100 }))
}

function toAccuracyDailyPoints(results: Result[]): DailyLineChartPoint[] {
  return results.map((result) => ({
    at: result.at,
    value: result.accuracy * 100,
    stageId: result.stageId,
  }))
}

function CheckIcon() {
  return (
    <svg className="achievements__icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" strokeWidth="2" />
      <path
        d="M8 12.5l2.6 2.6L16 9.6"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

function LockIcon() {
  return (
    <svg className="achievements__icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <rect
        x="5"
        y="11"
        width="14"
        height="9"
        rx="2"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
      />
      <path
        d="M8 11V8a4 4 0 0 1 8 0v3"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </svg>
  )
}

export function ProgressPage() {
  const { profile, stats, results, sessions } = useAppData()
  const { settings } = useSettings()
  const [today] = useState(() => new Date())

  if (profile === null) {
    return null
  }

  const compared = comparison(results, today)
  const daily = dailyPoints(results)
  const references = referencePoints(results)
  const streakValue = streak(sessions, today)
  const achievementList = achievements(results, sessions, profile)
  const targetLatencyMs = targetLatencyForStage(profile.stageId)
  const delta = compared === null ? 0 : Math.round(compared.deltaPct)

  return (
    <section className="progress" aria-labelledby="progress-title">
      <h1 id="progress-title" className="progress__title">
        Progreso
      </h1>

      {compared !== null ? (
        <div className="progress__comparison">
          <p className="progress__headline">{comparisonHeadline(compared, today)}</p>
          {delta < 0 && <p className="progress__calm">{NEGATIVE_DELTA_NOTE}</p>}
        </div>
      ) : (
        <p className="progress__headline progress__headline--empty">{EMPTY_COMPARISON_MESSAGE}</p>
      )}

      <section className="progress__section" aria-labelledby="progress-speed-title">
        <h2 id="progress-speed-title" className="progress__section-title">
          Velocidad (PPM)
        </h2>
        <LineChart
          title="Velocidad (PPM)"
          unit="PPM"
          references={toSpeedPoints(references)}
          daily={toSpeedDailyPoints(daily)}
          showStageMarkers
        />
      </section>

      <section className="progress__section" aria-labelledby="progress-accuracy-title">
        <h2 id="progress-accuracy-title" className="progress__section-title">
          Precisión (%)
        </h2>
        <LineChart
          title="Precisión (%)"
          unit="%"
          references={toAccuracyPoints(references)}
          daily={toAccuracyDailyPoints(daily)}
          maxY={100}
        />
      </section>

      <section className="progress__section" aria-labelledby="progress-heatmap-title">
        <h2 id="progress-heatmap-title" className="progress__section-title">
          Tus teclas
        </h2>
        <Heatmap layout={settings.layout} stats={stats} targetLatencyMs={targetLatencyMs} />
      </section>

      <section className="progress__section" aria-labelledby="progress-streak-title">
        <h2 id="progress-streak-title" className="progress__section-title">
          Racha
        </h2>
        <dl className="progress__stats">
          <div className="progress__stat">
            <dt>Racha actual</dt>
            <dd>
              <span className="progress__number">{streakValue}</span>{' '}
              <span className="progress__unit">
                {streakValue === 1 ? 'día seguido' : 'días seguidos'}
              </span>
            </dd>
          </div>
        </dl>
      </section>

      <section className="progress__section" aria-labelledby="progress-achievements-title">
        <h2 id="progress-achievements-title" className="progress__section-title">
          Logros
        </h2>
        <ul className="achievements" aria-label="Logros">
          {achievementList.map((achievement) => {
            const earnedAt = achievement.at
            return (
              <li
                key={achievement.id}
                className="achievements__item"
                data-earned={earnedAt !== undefined ? 'true' : 'false'}
              >
                {earnedAt !== undefined ? <CheckIcon /> : <LockIcon />}
                <span className="achievements__title">{achievement.title}</span>
                {earnedAt !== undefined ? (
                  <span className="achievements__date">{formatLocalDate(earnedAt)}</span>
                ) : (
                  <span className="achievements__status">Pendiente</span>
                )}
              </li>
            )
          })}
        </ul>
      </section>
    </section>
  )
}

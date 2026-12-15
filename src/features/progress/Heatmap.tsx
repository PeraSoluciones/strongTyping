import type { CSSProperties } from 'react'
import { LAYOUTS } from '../../domain/layouts'
import { weakness, type StatsMap } from '../../domain/stats'

type HeatmapProps = {
  layout: 'latam' | 'es'
  stats: StatsMap
  targetLatencyMs: number
}

const KEY_ROWS = [0, 1, 2, 3, 4] as const
const MAX_WEAKNESS = 2

function clamp01(value: number): number {
  return Math.min(1, Math.max(0, value))
}

export function Heatmap({ layout, stats, targetLatencyMs }: HeatmapProps) {
  const keys = LAYOUTS[layout]

  return (
    <div className="heatmap" role="group" aria-label="Mapa de calor del teclado">
      <div className="heatmap__rows">
        {KEY_ROWS.map((row) => (
          <div className="heatmap__row" key={row}>
            {keys
              .filter((keyDef) => keyDef.row === row)
              .map((keyDef) => {
                const stat = stats[keyDef.base]
                const isSpace = keyDef.code === 'Space'
                const label = isSpace ? 'espacio' : keyDef.base
                const hasData = stat !== undefined
                const latency = stat !== undefined ? Math.round(stat.emaLatency) : null
                const errorPct = stat !== undefined ? Math.round(stat.emaError * 100) : null
                const accessibleName =
                  latency !== null && errorPct !== null
                    ? `Tecla ${label}: ${latency} ms, ${errorPct} % errores`
                    : `Tecla ${label}: sin datos`
                const heat =
                  stat !== undefined
                    ? clamp01(weakness(stat, targetLatencyMs) / MAX_WEAKNESS)
                    : 0
                const style = hasData
                  ? ({ '--heat': `${Math.round(heat * 100)}%` } as CSSProperties)
                  : undefined

                return (
                  <span
                    key={keyDef.code}
                    className={isSpace ? 'heatmap__key heatmap__key--space' : 'heatmap__key'}
                    role="img"
                    aria-label={accessibleName}
                    title={accessibleName}
                    data-has-data={hasData ? 'true' : 'false'}
                    style={style}
                  >
                    <span className="heatmap__key-char" aria-hidden="true">
                      {isSpace ? 'espacio' : keyDef.base}
                    </span>
                    <span className="heatmap__key-latency" aria-hidden="true">
                      {latency !== null ? latency : '—'}
                    </span>
                  </span>
                )
              })}
          </div>
        ))}
      </div>
      <p className="heatmap__legend">
        <span>Más segura</span>
        <span className="heatmap__scale" aria-hidden="true" />
        <span>Más lenta</span>
        <span className="heatmap__legend-note">— sin datos</span>
      </p>
    </div>
  )
}

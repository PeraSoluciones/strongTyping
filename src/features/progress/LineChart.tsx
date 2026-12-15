export type LineChartPoint = {
  at: string
  value: number
}

export type DailyLineChartPoint = LineChartPoint & {
  stageId: number
}

type LineChartProps = {
  title: string
  unit: string
  references: LineChartPoint[]
  daily: DailyLineChartPoint[]
  maxY?: number
  showStageMarkers?: boolean
}

const WIDTH = 720
const HEIGHT = 260
const PLOT = { left: 48, right: 692, top: 32, bottom: 216 }
const PLOT_WIDTH = PLOT.right - PLOT.left
const PLOT_HEIGHT = PLOT.bottom - PLOT.top
const MARKER_LABEL_ROOM = 72

const SHORT_MONTHS = [
  'ene',
  'feb',
  'mar',
  'abr',
  'may',
  'jun',
  'jul',
  'ago',
  'sept',
  'oct',
  'nov',
  'dic',
]

function nextTenAbove(value: number): number {
  return Math.max(10, (Math.floor(value / 10) + 1) * 10)
}

function formatValue(value: number, unit: string): string {
  const rounded = Math.round(value)
  return unit === '%' ? `${rounded} %` : `${rounded} ${unit}`
}

function shortDate(iso: string): string {
  const date = new Date(iso)
  return `${date.getDate()} ${SHORT_MONTHS[date.getMonth()]}`
}

export function LineChart({
  title,
  unit,
  references,
  daily,
  maxY,
  showStageMarkers = false,
}: LineChartProps) {
  const allPoints: LineChartPoint[] = [...references, ...daily]

  if (allPoints.length === 0) {
    return <p className="line-chart__empty">Aún no hay datos para graficar.</p>
  }

  const timestamps = allPoints.map((point) => Date.parse(point.at))
  const minTime = Math.min(...timestamps)
  const maxTime = Math.max(...timestamps)
  const timeSpan = maxTime - minTime
  const maxValue = Math.max(...allPoints.map((point) => point.value))
  const yMax = maxY ?? nextTenAbove(maxValue)

  const xOf = (at: string): number => {
    if (timeSpan <= 0) {
      return PLOT.left + PLOT_WIDTH / 2
    }
    return PLOT.left + ((Date.parse(at) - minTime) / timeSpan) * PLOT_WIDTH
  }

  const yOf = (value: number): number => {
    const clamped = Math.min(Math.max(value, 0), yMax)
    return PLOT.bottom - (clamped / yMax) * PLOT_HEIGHT
  }

  const yTicks = [0, yMax / 2, yMax]
  const firstPoint = allPoints.reduce((earlier, point) =>
    Date.parse(point.at) <= Date.parse(earlier.at) ? point : earlier,
  )
  const lastPoint = allPoints.reduce((later, point) =>
    Date.parse(point.at) >= Date.parse(later.at) ? point : later,
  )

  const stageChanges = daily
    .map((point, index) => ({ point, index }))
    .filter(({ point, index }) => index > 0 && point.stageId !== daily[index - 1].stageId)

  const referenceLabelPoints =
    references.length <= 1 ? references : [references[0], references[references.length - 1]]
  const referencePolyline =
    references.length >= 2
      ? references.map((point) => `${xOf(point.at)},${yOf(point.value)}`).join(' ')
      : null

  const ariaParts = [title]
  if (references.length > 0) {
    ariaParts.push(
      `Referencias: ${references.map((point) => formatValue(point.value, unit)).join(', ')}`,
    )
  }
  if (daily.length > 0) {
    ariaParts.push(`Día a día: ${daily.map((point) => formatValue(point.value, unit)).join(', ')}`)
  }
  const ariaLabel = ariaParts.join('. ')

  return (
    <svg
      className="line-chart"
      viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
      role="img"
      aria-label={ariaLabel}
      preserveAspectRatio="xMidYMid meet"
    >
      {yTicks.map((tick) => {
        const y = yOf(tick)
        return (
          <g key={`tick-${tick}`}>
            {tick > 0 && (
              <line
                className="line-chart__grid"
                x1={PLOT.left}
                y1={y}
                x2={PLOT.right}
                y2={y}
              />
            )}
            <text
              className="line-chart__tick-label"
              x={PLOT.left - 10}
              y={y}
              textAnchor="end"
              dominantBaseline="middle"
            >
              {Math.round(tick)}
            </text>
          </g>
        )
      })}
      <line
        className="line-chart__axis"
        x1={PLOT.left}
        y1={PLOT.top}
        x2={PLOT.left}
        y2={PLOT.bottom}
      />
      <line
        className="line-chart__axis"
        x1={PLOT.left}
        y1={PLOT.bottom}
        x2={PLOT.right}
        y2={PLOT.bottom}
      />

      {timeSpan > 0 ? (
        <>
          <text
            className="line-chart__tick-label"
            x={PLOT.left}
            y={PLOT.bottom + 20}
            textAnchor="start"
          >
            {shortDate(firstPoint.at)}
          </text>
          <text
            className="line-chart__tick-label"
            x={PLOT.right}
            y={PLOT.bottom + 20}
            textAnchor="end"
          >
            {shortDate(lastPoint.at)}
          </text>
        </>
      ) : (
        <text
          className="line-chart__tick-label"
          x={PLOT.left + PLOT_WIDTH / 2}
          y={PLOT.bottom + 20}
          textAnchor="middle"
        >
          {shortDate(firstPoint.at)}
        </text>
      )}

      {showStageMarkers &&
        stageChanges.map(({ point }) => {
          const x = xOf(point.at)
          const alignEnd = x > PLOT.right - MARKER_LABEL_ROOM
          return (
            <g
              key={`marker-${point.at}-${point.stageId}`}
              className="line-chart__marker"
              data-stage-marker="true"
            >
              <line
                className="line-chart__marker-line"
                x1={x}
                y1={PLOT.top}
                x2={x}
                y2={PLOT.bottom}
              />
              <text
                className="line-chart__marker-label"
                x={alignEnd ? x - 4 : x + 4}
                y={PLOT.top + 14}
                textAnchor={alignEnd ? 'end' : 'start'}
              >
                {`Etapa ${point.stageId}`}
              </text>
            </g>
          )
        })}

      {daily.map((point, index) => (
        <circle
          key={`daily-${point.at}-${index}`}
          className="line-chart__daily-dot"
          cx={xOf(point.at)}
          cy={yOf(point.value)}
          r={3}
        />
      ))}

      {referencePolyline !== null && (
        <polyline className="line-chart__ref-line" points={referencePolyline} />
      )}

      {references.map((point, index) => (
        <circle
          key={`ref-${point.at}-${index}`}
          className="line-chart__ref-dot"
          cx={xOf(point.at)}
          cy={yOf(point.value)}
          r={references.length === 1 ? 5 : 4}
        />
      ))}

      {referenceLabelPoints.map((point, index) => (
        <text
          key={`ref-label-${point.at}-${index}`}
          className="line-chart__ref-label"
          x={xOf(point.at)}
          y={yOf(point.value) - 10}
          textAnchor="middle"
        >
          {formatValue(point.value, unit)}
        </text>
      ))}
    </svg>
  )
}

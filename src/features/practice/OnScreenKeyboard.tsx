import { findKeyForChar, LAYOUTS, type Finger, type KeyDef } from '../../domain/layouts'

const FINGER_NAMES: Record<Finger, string> = {
  lp: 'Meñique izquierdo',
  lr: 'Anular izquierdo',
  lm: 'Medio izquierdo',
  li: 'Índice izquierdo',
  ri: 'Índice derecho',
  rm: 'Medio derecho',
  rr: 'Anular derecho',
  rp: 'Meñique derecho',
  thumb: 'Pulgar',
}

const LEGEND_FINGERS: Finger[] = ['lp', 'lr', 'lm', 'li', 'ri', 'rm', 'rr', 'rp', 'thumb']

const KEY_ROWS = [0, 1, 2, 3] as const

type Highlight = 'next' | 'shift' | 'dead'

type OnScreenKeyboardProps = {
  layout: 'latam' | 'es'
  nextChar?: string
}

type HighlightMap = {
  next?: string
  shift?: 'ShiftLeft' | 'ShiftRight'
  dead?: string
}

// El Shift se pulsa con la mano contraria a la del dedo que teclea.
function shiftOnOppositeHand(finger: Finger): 'ShiftLeft' | 'ShiftRight' {
  if (finger === 'lp' || finger === 'lr' || finger === 'lm' || finger === 'li') {
    return 'ShiftRight'
  }
  return 'ShiftLeft'
}

function highlightsFor(layout: 'latam' | 'es', nextChar?: string): HighlightMap {
  if (nextChar === undefined) {
    return {}
  }

  const keys = LAYOUTS[layout]
  const match = findKeyForChar(keys, nextChar)
  if (match === undefined) {
    return {}
  }

  const highlights: HighlightMap = { next: match.key.code }
  if (match.dead !== undefined) {
    highlights.dead = match.dead
  }

  if (match.shift) {
    highlights.shift = shiftOnOppositeHand(match.key.finger)
  } else if (nextChar === 'ü' && match.dead !== undefined) {
    // findKeyForChar no marca que la diéresis (¨) vive en el Shift de la tecla muerta.
    const deadKey = keys.find((key) => key.code === match.dead)
    highlights.shift = shiftOnOppositeHand(deadKey?.finger ?? match.key.finger)
  }

  return highlights
}

type KeycapProps = {
  code: string
  finger: Finger
  base?: string
  shift?: string
  label?: string
  highlight?: Highlight
  title?: string
  wide?: boolean
  space?: boolean
}

function Keycap({
  code,
  finger,
  base,
  shift,
  label,
  highlight,
  title,
  wide = false,
  space = false,
}: KeycapProps) {
  const classes = ['keycap']
  if (wide) {
    classes.push('keycap--wide')
  }
  if (space) {
    classes.push('keycap--space')
  }

  return (
    <span
      className={classes.join(' ')}
      data-code={code}
      data-finger={finger}
      data-highlight={highlight}
      title={title ?? FINGER_NAMES[finger]}
    >
      {shift !== undefined && (
        <span className="keycap__shift" aria-hidden="true">
          {shift}
        </span>
      )}
      <span className="keycap__base">{label ?? base}</span>
    </span>
  )
}

function LayoutKeycap({ keyDef, highlight }: { keyDef: KeyDef; highlight?: Highlight }) {
  const isSpace = keyDef.code === 'Space'

  return (
    <Keycap
      code={keyDef.code}
      finger={keyDef.finger}
      base={keyDef.base}
      shift={keyDef.shift}
      label={isSpace ? 'espacio' : undefined}
      highlight={highlight}
      space={isSpace}
    />
  )
}

export function OnScreenKeyboard({ layout, nextChar }: OnScreenKeyboardProps) {
  const keys = LAYOUTS[layout]
  const highlights = highlightsFor(layout, nextChar)
  const spaceKey = keys.find((key) => key.code === 'Space')
  const activeMatch = nextChar !== undefined ? findKeyForChar(keys, nextChar) : undefined
  const activeFinger = activeMatch?.key.finger

  const highlightOf = (code: string): Highlight | undefined => {
    if (highlights.next === code) {
      return 'next'
    }
    if (highlights.dead === code) {
      return 'dead'
    }
    if (highlights.shift === code) {
      return 'shift'
    }
    return undefined
  }

  return (
    <div className="keyboard" role="group" aria-label="Teclado en pantalla">
      <div className="keyboard__rows">
        {KEY_ROWS.map((row) => {
          const rowKeys = keys.filter((key) => key.row === row)
          return (
            <div className="keyboard__row" key={row}>
              {row === 3 && (
                <Keycap
                  code="ShiftLeft"
                  finger="lp"
                  label="Mayús"
                  title={`Mayús · ${FINGER_NAMES.lp}`}
                  wide
                  highlight={highlights.shift === 'ShiftLeft' ? 'shift' : undefined}
                />
              )}
              {rowKeys.map((keyDef) => (
                <LayoutKeycap
                  key={keyDef.code}
                  keyDef={keyDef}
                  highlight={highlightOf(keyDef.code)}
                />
              ))}
              {row === 3 && (
                <Keycap
                  code="ShiftRight"
                  finger="rp"
                  label="Mayús"
                  title={`Mayús · ${FINGER_NAMES.rp}`}
                  wide
                  highlight={highlights.shift === 'ShiftRight' ? 'shift' : undefined}
                />
              )}
            </div>
          )
        })}
        <div className="keyboard__row">
          {spaceKey !== undefined && (
            <LayoutKeycap keyDef={spaceKey} highlight={highlightOf(spaceKey.code)} />
          )}
        </div>
      </div>
      <ul className="keyboard__legend" aria-label="Colores por dedo">
        {LEGEND_FINGERS.map((finger) => (
          <li
            key={finger}
            className="keyboard__legend-item"
            data-active={finger === activeFinger ? 'true' : undefined}
          >
            <span className="keyboard__legend-swatch" data-finger={finger} aria-hidden="true" />
            {FINGER_NAMES[finger]}
          </li>
        ))}
      </ul>
    </div>
  )
}

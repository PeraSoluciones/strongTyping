import type { Finger } from '../../domain/layouts'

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

type HandsProps = {
  finger?: Finger
}

type LeftFinger = 'lp' | 'lr' | 'lm' | 'li'

const LEFT_FINGER_SHAPES: { finger: LeftFinger; d: string }[] = [
  { finger: 'lp', d: 'M 46 102 V 74 A 10 10 0 0 1 66 74 V 102 Z' },
  { finger: 'lr', d: 'M 70 102 V 54 A 10 10 0 0 1 90 54 V 102 Z' },
  { finger: 'lm', d: 'M 94 102 V 42 A 10 10 0 0 1 114 42 V 102 Z' },
  { finger: 'li', d: 'M 118 102 V 58 A 10 10 0 0 1 138 58 V 102 Z' },
]

const RIGHT_FINGER_OF: Record<LeftFinger, Finger> = {
  lp: 'rp',
  lr: 'rr',
  lm: 'rm',
  li: 'ri',
}

// Palma y cuatro dedos en un solo trazo; la mano derecha se refleja con transform.
const HAND_OUTLINE =
  'M 46 148 V 74 A 10 10 0 0 1 66 74 V 90 H 70 V 54 A 10 10 0 0 1 90 54 V 90 H 94 V 42 A 10 10 0 0 1 114 42 V 90 H 118 V 58 A 10 10 0 0 1 138 58 V 96 H 146 Q 150 96 150 102 V 148 A 22 22 0 0 1 128 170 H 68 A 22 22 0 0 1 46 148 Z'

const THUMB = {
  x: 139,
  y: 102,
  width: 22,
  height: 54,
  rx: 11,
  transform: 'rotate(32 150 129)',
}

function Hand({ side, finger }: { side: 'left' | 'right'; finger?: Finger }) {
  const activeAttribute = (id: Finger): 'true' | undefined => (finger === id ? 'true' : undefined)

  return (
    <g>
      <rect
        className="hands__shape"
        x={THUMB.x}
        y={THUMB.y}
        width={THUMB.width}
        height={THUMB.height}
        rx={THUMB.rx}
        transform={THUMB.transform}
      />
      <path className="hands__shape" d={HAND_OUTLINE} />
      {LEFT_FINGER_SHAPES.map((shape) => {
        const id = side === 'left' ? shape.finger : RIGHT_FINGER_OF[shape.finger]
        return (
          <path
            key={id}
            className={`hands__finger${finger === id ? ' hands__finger--active' : ''}`}
            d={shape.d}
            data-finger={id}
            data-active={activeAttribute(id)}
          />
        )
      })}
      <rect
        className={`hands__finger${finger === 'thumb' ? ' hands__finger--active' : ''}`}
        x={THUMB.x}
        y={THUMB.y}
        width={THUMB.width}
        height={THUMB.height}
        rx={THUMB.rx}
        transform={THUMB.transform}
        data-finger="thumb"
        data-active={activeAttribute('thumb')}
      />
    </g>
  )
}

export function Hands({ finger }: HandsProps) {
  const label = finger !== undefined ? `Manos guía: ${FINGER_NAMES[finger]}` : 'Manos guía'

  return (
    <svg className="hands" viewBox="0 0 360 190" role="img" aria-label={label}>
      <Hand side="left" finger={finger} />
      <g transform="translate(360 0) scale(-1 1)">
        <Hand side="right" finger={finger} />
      </g>
    </svg>
  )
}

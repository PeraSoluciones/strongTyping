const WINDOW_SIZE = 40
const HALF_WINDOW = WINDOW_SIZE / 2

type TypingLineProps = {
  text: string
  index: number
  error: boolean
}

type CharState = 'done' | 'current' | 'error' | 'pending'

function windowBounds(length: number, index: number): { start: number; end: number } {
  const start = Math.max(0, Math.min(index - HALF_WINDOW, length - WINDOW_SIZE))
  return { start, end: Math.min(length, start + WINDOW_SIZE) }
}

function charState(position: number, index: number, error: boolean): CharState {
  if (position < index) {
    return 'done'
  }
  if (position === index) {
    return error ? 'error' : 'current'
  }
  return 'pending'
}

export function TypingLine({ text, index, error }: TypingLineProps) {
  const { start, end } = windowBounds(text.length, index)
  const expected = index < text.length ? text[index] : ''
  const announcement = expected === ' ' ? 'espacio' : expected

  const chars = []
  for (let position = start; position < end; position += 1) {
    chars.push(
      <span
        key={position}
        className="typing-line__char"
        data-state={charState(position, index, error)}
      >
        {text[position]}
      </span>,
    )
  }

  return (
    <div className="typing-line">
      <p className="typing-line__window">{chars}</p>
      <span className="visually-hidden" role="status" aria-live="polite" aria-atomic="true">
        {announcement}
      </span>
    </div>
  )
}

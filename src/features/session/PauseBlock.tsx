import { useCallback, useEffect, useRef, useState } from 'react'
import { stretchForDay } from '../../domain/session'

type PauseBlockProps = {
  onDone: () => void
}

export function PauseBlock({ onDone }: PauseBlockProps) {
  const [stretch] = useState(() => stretchForDay(new Date()))
  const [remaining, setRemaining] = useState(stretch.seconds)
  const onDoneRef = useRef(onDone)
  const finishedRef = useRef(false)

  useEffect(() => {
    onDoneRef.current = onDone
  }, [onDone])

  const finish = useCallback(() => {
    if (finishedRef.current) {
      return
    }
    finishedRef.current = true
    onDoneRef.current()
  }, [])

  useEffect(() => {
    const intervalId = window.setInterval(() => {
      setRemaining((current) => Math.max(0, current - 1))
    }, 1000)
    return () => window.clearInterval(intervalId)
  }, [])

  useEffect(() => {
    if (remaining === 0) {
      finish()
    }
  }, [remaining, finish])

  const elapsed = stretch.seconds - remaining
  const ratio = Math.round((elapsed / stretch.seconds) * 100)

  return (
    <div className="pause">
      <figure className="pause__figure">
        <img className="pause__image" src={stretch.image} alt={`Ilustración: ${stretch.title}`} />
      </figure>
      <h2 className="pause__title">{stretch.title}</h2>
      <ol className="pause__steps">
        {stretch.steps.map((step) => (
          <li key={step}>{step}</li>
        ))}
      </ol>
      <div className="pause__countdown">
        <div
          className="pause__bar"
          role="progressbar"
          aria-label="Cuenta regresiva de la pausa"
          aria-valuemin={0}
          aria-valuemax={stretch.seconds}
          aria-valuenow={elapsed}
        >
          <div className="pause__bar-fill" style={{ width: `${ratio}%` }} />
        </div>
        <p className="pause__remaining">{`Quedan ${remaining} s`}</p>
      </div>
      <div className="session__actions">
        <button type="button" className="button" onClick={finish}>
          Saltar pausa
        </button>
      </div>
    </div>
  )
}

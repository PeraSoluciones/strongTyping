import { useState } from 'react'
import type { Stage } from '../../domain/curriculum'
import type { MetricsSummary } from '../../domain/metrics'
import type { BlockEvent, TypingBlockKind } from '../../domain/session'
import { useSettings } from '../settings/SettingsContext'

export type BlockResultProps = {
  kind: TypingBlockKind
  summary: MetricsSummary
  event?: BlockEvent
  newStage?: Stage
  onContinue: () => void
}

const KEYBOARD_PROMPT_MIN_ACCURACY = 0.95
const SNOOZE_MS = 7 * 24 * 60 * 60 * 1000
const SNOOZE_KEY = 'st.kbPromptSnoozeUntil'

const COURSE_COMPLETE_TITLE = 'Curso completo'
const COURSE_COMPLETE_MESSAGE =
  'Terminaste el curso. Desde ahora tus sesiones se centran en tus teclas más lentas.'

const MESSAGES: Record<TypingBlockKind, string> = {
  reference: 'Prueba de referencia guardada. Es una foto de dónde estás esta semana.',
  warmup: 'Calentamiento listo. Ya entraste en ritmo.',
  skip: 'La prueba de salto no cambió tu etapa esta vez. Seguimos con la lección.',
  lesson: 'Lección completada.',
  adaptive: 'Práctica de teclas débiles completada.',
  real: 'Texto real completado.',
  mini: 'Mini-prueba guardada.',
}

function messageFor(kind: TypingBlockKind, event?: BlockEvent): string {
  if (event === 'course-complete') {
    return COURSE_COMPLETE_MESSAGE
  }
  if (event === 'skipped') {
    return 'Superaste la prueba de salto.'
  }
  if (event === 'stage-up' && kind === 'lesson') {
    return 'Lección superada.'
  }
  return MESSAGES[kind]
}

function snoozedUntil(): number {
  try {
    const raw = localStorage.getItem(SNOOZE_KEY)
    if (raw === null) {
      return 0
    }
    const value = Number(raw)
    return Number.isFinite(value) ? value : 0
  } catch {
    return 0
  }
}

function writeSnooze(until: number): void {
  try {
    localStorage.setItem(SNOOZE_KEY, String(until))
  } catch {
    // Si el almacenamiento no está disponible, la pregunta solo se oculta en esta pantalla.
  }
}

function isPromptSnoozed(): boolean {
  return snoozedUntil() > Date.now()
}

export function BlockResult({
  kind,
  summary,
  event,
  newStage,
  onContinue,
}: BlockResultProps) {
  const { settings, update } = useSettings()
  const [promptDismissed, setPromptDismissed] = useState(false)
  const [promptSnoozed] = useState(isPromptSnoozed)

  const showKeyboardPrompt =
    event === 'stage-up' &&
    summary.accuracy >= KEYBOARD_PROMPT_MIN_ACCURACY &&
    settings.showKeyboard &&
    !promptDismissed &&
    !promptSnoozed

  const handleHideKeyboard = () => {
    setPromptDismissed(true)
    update({ showKeyboard: false })
  }

  const handleSnooze = () => {
    setPromptDismissed(true)
    writeSnooze(Date.now() + SNOOZE_MS)
  }

  return (
    <div className="block-result">
      <dl className="block-result__metrics" aria-label="Resultado del bloque">
        <div className="block-result__metric">
          <dt>Velocidad</dt>
          <dd>{Math.round(summary.wpm)} PPM</dd>
        </div>
        <div className="block-result__metric">
          <dt>Precisión</dt>
          <dd>{Math.round(summary.accuracy * 100)} %</dd>
        </div>
      </dl>
      {event === 'course-complete' ? (
        <div className="block-result__stage">
          <p className="block-result__stage-name">{COURSE_COMPLETE_TITLE}</p>
          <p className="block-result__message">{COURSE_COMPLETE_MESSAGE}</p>
        </div>
      ) : (
        <p className="block-result__message">{messageFor(kind, event)}</p>
      )}
      {newStage !== undefined && (
        <div className="block-result__stage">
          <p className="block-result__stage-name">{`Nueva etapa: ${newStage.name}`}</p>
          <p className="block-result__keys">{`Teclas nuevas: ${newStage.newChars.join(' ')}`}</p>
        </div>
      )}
      {showKeyboardPrompt && (
        <div className="block-result__prompt">
          <p>¿Probamos sin mirar el teclado en pantalla?</p>
          <div className="block-result__prompt-actions">
            <button type="button" className="button" onClick={handleHideKeyboard}>
              Sí
            </button>
            <button type="button" className="button" onClick={handleSnooze}>
              No, gracias
            </button>
          </div>
        </div>
      )}
      <div className="session__actions">
        <button
          type="button"
          className="button button--primary button--large"
          data-primary="true"
          onClick={onContinue}
        >
          Continuar
        </button>
      </div>
    </div>
  )
}

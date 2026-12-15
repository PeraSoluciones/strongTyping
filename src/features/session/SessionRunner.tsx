import { useCallback, useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { REFERENCE_TEXTS } from '../../content/reference'
import { useAppData } from '../../data/AppDataContext'
import type { Profile, Result, SessionLog } from '../../data/db'
import { STAGES, type Stage } from '../../domain/curriculum'
import { adaptiveText, lessonText, miniTestText, mulberry32, realText } from '../../domain/generator'
import { summarize, type MetricsSummary } from '../../domain/metrics'
import {
  achievements,
  dailyPoints,
  localDay,
  referenceDue,
  streak,
  type Achievement,
} from '../../domain/progress'
import {
  afterBlock,
  planSession,
  type AfterBlockOutcome,
  type BlockEvent,
  type BlockKind,
  type TypingBlockKind,
} from '../../domain/session'
import { updateStats, type StatsMap } from '../../domain/stats'
import { Exercise, type ExerciseResult } from '../practice/Exercise'
import { BlockResult } from './BlockResult'
import { PauseBlock } from './PauseBlock'

const SESSION_END_MESSAGE = 'Por hoy es suficiente. Volver mañana ayuda a fijar lo aprendido.'
const EXIT_PROMPT = '¿Salir? Lo que ya terminaste queda guardado.'
const SAVE_ERROR = 'No pudimos guardar. Intenta de nuevo.'
const REAL_TEXT_MIN_STAGE = 8
const REAL_TEXT_EARLY_INTRO = 'Palabras con las letras que ya conoces.'
const UNLOCK_ACCURACY_PERCENT = 92

const BLOCK_LABELS: Record<BlockKind, string> = {
  reference: 'Prueba de referencia',
  warmup: 'Calentamiento',
  skip: 'Prueba de salto',
  lesson: 'Lección',
  adaptive: 'Práctica de tus teclas débiles',
  pause: 'Pausa',
  real: 'Práctica de texto real',
  mini: 'Mini-prueba',
}

const BLOCK_INTROS: Record<TypingBlockKind, string> = {
  reference: 'Un texto conocido para ver dónde estás esta semana. Es una foto, sin juicio.',
  warmup: 'Un minuto de texto fácil para soltar los dedos y entrar en ritmo.',
  skip: 'Treinta segundos para comprobar si ya puedes pasar a la siguiente etapa.',
  lesson: 'Practica las teclas de tu etapa actual con calma.',
  adaptive: 'Palabras con las teclas que más te cuestan, según tu práctica.',
  real: 'Frases en español para practicar con texto de verdad.',
  mini: 'Un minuto con las teclas de tu etapa para registrar tu avance.',
}

function blockIntro(kind: TypingBlockKind, stageId: number): string {
  if (kind === 'real' && stageId < REAL_TEXT_MIN_STAGE) {
    return REAL_TEXT_EARLY_INTRO
  }
  return BLOCK_INTROS[kind]
}

type ActiveBlock = {
  kind: TypingBlockKind
  stageId: number
  text: string
  onNeedMore: () => string
  isLastTypingBlock: boolean
}

type LastBlockResult = {
  kind: TypingBlockKind
  summary: MetricsSummary
  event?: BlockEvent
  newStage?: Stage
}

type PendingBlockSave = {
  block: ActiveBlock
  summary: MetricsSummary
  strokes: ExerciseResult['strokes']
  outcome: AfterBlockOutcome
  resultSaved: boolean
  statsSaved: boolean
  profileSaved: boolean
  sessionSaved: boolean
}

type SessionSummary = {
  dailyPoint: Result | null
  streak: number
  achievements: Achievement[]
}

type InitialSnapshot = {
  profile: Profile
  stats: StatsMap
  results: Result[]
  sessions: SessionLog[]
}

function stageOf(stageId: number): Stage {
  return STAGES.find((stage) => stage.id === stageId) ?? STAGES[0]
}

function withSeparator(generate: () => string): () => string {
  return () => {
    const chunk = generate()
    return chunk.length > 0 ? ` ${chunk}` : ''
  }
}

function buildBlockContent(
  kind: TypingBlockKind,
  stageId: number,
  profile: Profile,
  stats: StatsMap,
  referenceCount: number,
  rng: () => number,
): Pick<ActiveBlock, 'text' | 'onNeedMore'> {
  switch (kind) {
    case 'reference': {
      const text = REFERENCE_TEXTS[referenceCount % REFERENCE_TEXTS.length] ?? ''
      return { text, onNeedMore: () => '' }
    }
    case 'warmup':
    case 'mini':
      return {
        text: miniTestText(stageId, rng),
        onNeedMore: withSeparator(() => miniTestText(stageId, rng)),
      }
    case 'skip':
    case 'lesson':
      return {
        text: lessonText(stageId, rng),
        onNeedMore: withSeparator(() => lessonText(stageId, rng)),
      }
    case 'adaptive':
      return {
        text: adaptiveText(stageId, stats, profile.difficulty, rng),
        onNeedMore: withSeparator(() => adaptiveText(stageId, stats, profile.difficulty, rng)),
      }
    case 'real':
      return {
        text: realText(stageId, null, rng),
        onNeedMore: withSeparator(() => realText(stageId, null, rng)),
      }
  }
}

function isInteractiveTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) {
    return false
  }
  return target.closest('button, a, input, select, textarea') !== null
}

function isPrimaryTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) {
    return true
  }
  const interactive = target.closest('button, a, input, select, textarea')
  return interactive === null || interactive.getAttribute('data-primary') === 'true'
}

export function SessionRunner() {
  const data = useAppData()

  if (data.profile === null) {
    return null
  }

  return (
    <GuidedSession
      snapshot={{
        profile: data.profile,
        stats: data.stats,
        results: data.results,
        sessions: data.sessions,
      }}
    />
  )
}

function GuidedSession({ snapshot }: { snapshot: InitialSnapshot }) {
  const { addResult, saveStats, saveProfile, addSession } = useAppData()
  const navigate = useNavigate()

  const [blocks] = useState(() =>
    planSession(snapshot.profile, {
      referenceDue: referenceDue(snapshot.results, new Date()),
    }),
  )
  const [rng] = useState(() => mulberry32(Date.now() & 0xffffffff))
  const [stepIndex, setStepIndex] = useState(0)
  const [phase, setPhase] = useState<'intro' | 'exercise' | 'result'>('intro')
  const [activeBlock, setActiveBlock] = useState<ActiveBlock | null>(null)
  const [lastResult, setLastResult] = useState<LastBlockResult | null>(null)
  const [summary, setSummary] = useState<SessionSummary | null>(null)
  const [stageId, setStageId] = useState(snapshot.profile.stageId)
  const [hidden, setHidden] = useState(() => document.visibilityState === 'hidden')
  const [confirmingExit, setConfirmingExit] = useState(false)
  const [saveStatus, setSaveStatus] = useState<'idle' | 'saving' | 'error'>('idle')

  const profileRef = useRef(snapshot.profile)
  const statsRef = useRef(snapshot.stats)
  const resultsRef = useRef(snapshot.results)
  const sessionsRef = useRef(snapshot.sessions)
  const beforeRef = useRef(snapshot)
  const activeBlockRef = useRef<ActiveBlock | null>(null)
  const pendingRef = useRef<PendingBlockSave | null>(null)
  const savingRef = useRef(false)
  const sectionRef = useRef<HTMLElement>(null)
  const enterActionRef = useRef<() => void>(() => {})
  const exitButtonRef = useRef<HTMLButtonElement>(null)
  const cancelExitRef = useRef<HTMLButtonElement>(null)

  const current = blocks[stepIndex]
  const enterActive =
    summary !== null || (current !== undefined && current.kind !== 'pause' && phase !== 'exercise')

  const startBlock = useCallback(() => {
    const block = blocks[stepIndex]
    if (block === undefined || block.kind === 'pause') {
      return
    }
    setConfirmingExit(false)
    const stageId = profileRef.current.stageId
    const referenceCount = resultsRef.current.filter(
      (result) => result.kind === 'reference',
    ).length
    const content = buildBlockContent(
      block.kind,
      stageId,
      profileRef.current,
      statsRef.current,
      referenceCount,
      rng,
    )
    const isLastTypingBlock = blocks
      .slice(stepIndex + 1)
      .every((next) => next.kind === 'pause')
    const active: ActiveBlock = { kind: block.kind, stageId, ...content, isLastTypingBlock }
    activeBlockRef.current = active
    setActiveBlock(active)
    setPhase('exercise')
  }, [blocks, stepIndex, rng])

  const persistPending = useCallback(
    async (pending: PendingBlockSave) => {
      if (savingRef.current) {
        return
      }
      savingRef.current = true
      setSaveStatus('saving')
      try {
        if (!pending.resultSaved) {
          const saved = await addResult({
            kind: pending.block.kind,
            stageId: pending.block.stageId,
            wpm: pending.summary.wpm,
            accuracy: pending.summary.accuracy,
            chars: pending.summary.chars,
            errors: pending.summary.errors,
          })
          pending.resultSaved = true
          resultsRef.current = [...resultsRef.current, saved]
        }
        if (!pending.statsSaved) {
          const nextStats = updateStats(statsRef.current, pending.strokes)
          await saveStats(nextStats)
          statsRef.current = nextStats
          pending.statsSaved = true
        }
        if (!pending.profileSaved) {
          await saveProfile(pending.outcome.profile)
          profileRef.current = pending.outcome.profile
          setStageId(pending.outcome.profile.stageId)
          pending.profileSaved = true
        }
        if (!pending.sessionSaved) {
          const session = await addSession({ completed: true })
          sessionsRef.current = [...sessionsRef.current, session]
          pending.sessionSaved = true
        }

        pendingRef.current = null
        const newStage =
          pending.outcome.event === 'stage-up' || pending.outcome.event === 'skipped'
            ? stageOf(profileRef.current.stageId)
            : undefined
        setLastResult({
          kind: pending.block.kind,
          summary: pending.summary,
          event: pending.outcome.event,
          newStage,
        })
        setSaveStatus('idle')
        setPhase('result')
      } catch {
        setSaveStatus('error')
      } finally {
        savingRef.current = false
      }
    },
    [addResult, addSession, saveProfile, saveStats],
  )

  const handleExerciseDone = useCallback(
    (result: ExerciseResult) => {
      const active = activeBlockRef.current
      if (active === null) {
        return
      }
      activeBlockRef.current = null
      setConfirmingExit(false)

      const blockSummary = summarize(result.strokes, result.elapsedMs)
      const outcome = afterBlock(profileRef.current, active.kind, {
        wpm: blockSummary.wpm,
        accuracy: blockSummary.accuracy,
      })
      const pending: PendingBlockSave = {
        block: active,
        summary: blockSummary,
        strokes: result.strokes,
        outcome,
        resultSaved: false,
        statsSaved: active.kind === 'reference',
        profileSaved: outcome.profile === profileRef.current,
        sessionSaved: !active.isLastTypingBlock,
      }
      pendingRef.current = pending
      void persistPending(pending)
    },
    [persistPending],
  )

  const retrySave = () => {
    const pending = pendingRef.current
    if (pending !== null) {
      void persistPending(pending)
    }
  }

  const finishSession = useCallback(() => {
    setConfirmingExit(false)
    const now = new Date()
    const today = localDay(now.toISOString())
    const dailyPoint =
      dailyPoints(resultsRef.current).find((result) => localDay(result.at) === today) ?? null
    const streakValue = streak(sessionsRef.current, now)
    const before = achievements(
      beforeRef.current.results,
      beforeRef.current.sessions,
      beforeRef.current.profile,
    )
    const after = achievements(resultsRef.current, sessionsRef.current, profileRef.current)
    const newAchievements = after.filter(
      (item) =>
        item.at !== undefined &&
        !before.some((previous) => previous.id === item.id && previous.at !== undefined),
    )

    setSummary({ dailyPoint, streak: streakValue, achievements: newAchievements })
  }, [])

  const advance = useCallback(() => {
    setConfirmingExit(false)
    if (stepIndex + 1 >= blocks.length) {
      finishSession()
      return
    }
    setStepIndex(stepIndex + 1)
    setPhase('intro')
    setLastResult(null)
    setActiveBlock(null)
  }, [blocks.length, finishSession, stepIndex])

  useEffect(() => {
    const handleVisibility = () => setHidden(document.visibilityState === 'hidden')
    document.addEventListener('visibilitychange', handleVisibility)
    return () => document.removeEventListener('visibilitychange', handleVisibility)
  }, [])

  useEffect(() => {
    enterActionRef.current =
      summary !== null ? () => navigate('/') : phase === 'intro' ? startBlock : advance
  }, [advance, navigate, phase, startBlock, summary])

  useEffect(() => {
    if (!enterActive || confirmingExit) {
      return
    }
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Enter' || event.repeat || event.isComposing) {
        return
      }
      if (event.altKey || event.ctrlKey || event.metaKey) {
        return
      }
      if (isInteractiveTarget(event.target) && !isPrimaryTarget(event.target)) {
        return
      }
      event.preventDefault()
      enterActionRef.current()
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [enterActive, confirmingExit])

  useEffect(() => {
    if (confirmingExit) {
      cancelExitRef.current?.focus()
    }
  }, [confirmingExit])

  useEffect(() => {
    if (
      summary === null &&
      saveStatus !== 'error' &&
      (phase === 'exercise' || current?.kind === 'pause')
    ) {
      return
    }
    sectionRef.current?.querySelector<HTMLButtonElement>('[data-primary="true"]')?.focus()
  }, [current?.kind, phase, saveStatus, stepIndex, summary])

  const cancelExit = () => {
    setConfirmingExit(false)
    if (phase === 'exercise') {
      // Durante el ejercicio un botón enfocado bloquea la captura de teclas: devolvemos el foco al documento.
      const active = document.activeElement
      if (active instanceof HTMLElement) {
        active.blur()
      }
      return
    }
    exitButtonRef.current?.focus()
  }

  if (summary !== null) {
    return (
      <section className="session" aria-labelledby="session-title" ref={sectionRef}>
        <h1 id="session-title" className="session__title">
          Sesión completada
        </h1>
        <p className="session-summary__message">{SESSION_END_MESSAGE}</p>
        <dl className="block-result__metrics" aria-label="Resumen de la sesión">
          <div className="block-result__metric">
            <dt>Punto del día</dt>
            <dd>
              {summary.dailyPoint !== null ? `${Math.round(summary.dailyPoint.wpm)} PPM` : '—'}
            </dd>
          </div>
          <div className="block-result__metric">
            <dt>Racha</dt>
            <dd>{`${summary.streak} ${summary.streak === 1 ? 'día' : 'días'}`}</dd>
          </div>
        </dl>
        <div className="session-summary__achievements">
          <h2 className="session-summary__subtitle">Logros nuevos</h2>
          {summary.achievements.length > 0 ? (
            <ul className="session-summary__list">
              {summary.achievements.map((item) => (
                <li key={item.id}>{item.title}</li>
              ))}
            </ul>
          ) : (
            <p className="session__note">Todavía no hay logros nuevos en esta sesión.</p>
          )}
        </div>
        <div className="session__actions">
          <button
            type="button"
            className="button button--primary button--large"
            data-primary="true"
            onClick={() => navigate('/')}
          >
            Volver al inicio
          </button>
        </div>
      </section>
    )
  }

  if (current === undefined) {
    return null
  }

  const label = BLOCK_LABELS[current.kind]
  const currentStage = stageOf(stageId)

  return (
    <section className="session" aria-labelledby="session-title" ref={sectionRef}>
      <div className="session__top">
        <p className="session__step">{`Paso ${stepIndex + 1} de ${blocks.length} · ${label}`}</p>
        <button
          type="button"
          className="button session__exit"
          ref={exitButtonRef}
          aria-expanded={confirmingExit}
          onClick={() => setConfirmingExit(true)}
        >
          Salir de la sesión
        </button>
      </div>
      {confirmingExit && (
        <div
          className="session__confirm"
          role="group"
          aria-label="Confirmar salida de la sesión"
        >
          <p>{EXIT_PROMPT}</p>
          <div className="session__actions">
            <button type="button" className="button" onClick={() => navigate('/')}>
              Sí, salir
            </button>
            <button type="button" className="button" ref={cancelExitRef} onClick={cancelExit}>
              Cancelar
            </button>
          </div>
        </div>
      )}
      <h1 id="session-title" className="session__title">
        {label}
      </h1>
      {current.kind === 'pause' ? (
        <PauseBlock onDone={advance} />
      ) : phase === 'intro' ? (
        <div className="session__intro">
          <p className="session__lead">{blockIntro(current.kind, stageId)}</p>
          {(current.kind === 'lesson' || current.kind === 'skip') && (
            <>
              <p className="session__stage">{`Etapa actual: ${currentStage.name}`}</p>
              <p className="session__keys">{`Teclas de esta etapa: ${currentStage.newChars.join(' ')}`}</p>
              <p className="session__note">
                {`Para pasar de etapa: al menos ${currentStage.minWpm} PPM y ${UNLOCK_ACCURACY_PERCENT} % de precisión.`}
              </p>
            </>
          )}
          <div className="session__actions">
            <button
              type="button"
              className="button button--primary button--large"
              data-primary="true"
              onClick={startBlock}
            >
              Comenzar
            </button>
          </div>
        </div>
      ) : phase === 'exercise' && activeBlock !== null ? (
        saveStatus === 'error' ? (
          <div className="session__save-error">
            <p className="save-error" role="alert">
              {SAVE_ERROR}
            </p>
            <div className="session__actions">
              <button
                type="button"
                className="button button--primary button--large"
                data-primary="true"
                onClick={retrySave}
              >
                Reintentar
              </button>
            </div>
          </div>
        ) : saveStatus === 'saving' ? (
          <p className="session__note" role="status">
            Guardando…
          </p>
        ) : (
          <Exercise
            text={activeBlock.text}
            durationSec={current.seconds}
            paused={hidden || confirmingExit}
            hideKeyboard={current.kind === 'reference'}
            onNeedMore={activeBlock.onNeedMore}
            onDone={(result) => {
              handleExerciseDone(result)
            }}
          />
        )
      ) : phase === 'result' && lastResult !== null ? (
        <BlockResult
          kind={lastResult.kind}
          summary={lastResult.summary}
          event={lastResult.event}
          newStage={lastResult.newStage}
          onContinue={advance}
        />
      ) : null}
    </section>
  )
}

import { STRETCHES, type Stretch } from '../content/stretches'
import type { Profile } from '../data/db'
import { STAGES, type Stage } from './curriculum'
import { adjustDifficulty } from './generator'

export type BlockKind =
  | 'reference'
  | 'warmup'
  | 'skip'
  | 'lesson'
  | 'adaptive'
  | 'pause'
  | 'real'
  | 'mini'

export type TypingBlockKind = Exclude<BlockKind, 'pause'>

export type Block = { kind: BlockKind; seconds: number }

export type BlockEvent = 'stage-up' | 'skipped' | 'course-complete'

export type AfterBlockOutcome = {
  profile: Profile
  event?: BlockEvent
}

const WARMUP_SECONDS = 60
const LESSON_SECONDS = 180
const ADAPTIVE_SECONDS = 180
const PAUSE_SECONDS = 40
const REAL_SECONDS = 180
const MINI_SECONDS = 60
const REFERENCE_SECONDS = 60
const SKIP_SECONDS = 30

const MIN_UNLOCK_ACCURACY = 0.92
const MAX_STAGE_ID = STAGES[STAGES.length - 1].id
const DAY_MS = 24 * 60 * 60 * 1000

function stageOf(stageId: number): Stage {
  return STAGES.find((stage) => stage.id === stageId) ?? STAGES[0]
}

export function planSession(p: Profile, opts: { referenceDue: boolean }): Block[] {
  const blocks: Block[] = []

  if (opts.referenceDue) {
    blocks.push({ kind: 'reference', seconds: REFERENCE_SECONDS })
  }
  blocks.push({ kind: 'warmup', seconds: WARMUP_SECONDS })
  if (p.route === 'acelerada') {
    blocks.push({ kind: 'skip', seconds: SKIP_SECONDS })
    blocks.push({ kind: 'lesson', seconds: LESSON_SECONDS })
  } else if (p.route === 'tacto') {
    blocks.push({ kind: 'adaptive', seconds: ADAPTIVE_SECONDS })
  } else {
    blocks.push({ kind: 'lesson', seconds: LESSON_SECONDS })
  }
  blocks.push({ kind: 'adaptive', seconds: ADAPTIVE_SECONDS })
  blocks.push({ kind: 'pause', seconds: PAUSE_SECONDS })
  blocks.push({ kind: 'real', seconds: REAL_SECONDS })
  blocks.push({ kind: 'mini', seconds: MINI_SECONDS })

  return blocks
}

export function canUnlock(r: { wpm: number; accuracy: number }, stage: Stage): boolean {
  return r.accuracy >= MIN_UNLOCK_ACCURACY && r.wpm >= stage.minWpm
}

export function afterBlock(
  p: Profile,
  kind: BlockKind,
  r: { wpm: number; accuracy: number },
): AfterBlockOutcome {
  if (kind === 'adaptive') {
    const difficulty = adjustDifficulty(p.difficulty, r.accuracy)
    return difficulty === p.difficulty ? { profile: p } : { profile: { ...p, difficulty } }
  }

  if (kind !== 'lesson' && kind !== 'skip') {
    return { profile: p }
  }

  if (!canUnlock(r, stageOf(p.stageId))) {
    return { profile: p }
  }

  const nextStageId = Math.min(p.stageId + 1, MAX_STAGE_ID)
  if (nextStageId === p.stageId) {
    if (p.route === 'tacto') {
      return { profile: p }
    }
    return {
      profile: { ...p, route: 'tacto' },
      event: 'course-complete',
    }
  }

  return {
    profile: { ...p, stageId: nextStageId },
    event: kind === 'skip' ? 'skipped' : 'stage-up',
  }
}

// Rota el estiramiento según la fecha local para que toda la sesión del día use el mismo.
export function stretchForDay(date: Date): Stretch {
  const dayNumber = Math.floor(
    Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / DAY_MS,
  )
  const index = ((dayNumber % STRETCHES.length) + STRETCHES.length) % STRETCHES.length
  return STRETCHES[index]
}

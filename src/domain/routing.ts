import type { Route } from '../data/db'

export type TouchAnswer = 'si' | 'aveces' | 'no'

export type PlacementMetrics = {
  wpm: number
  accuracy: number
}

const LEARNING_MIN_WPM = 15
const ACCELERATED_MIN_WPM = 20
const TOUCH_MIN_WPM = 30
const TOUCH_MIN_ACCURACY = 0.9

export const COURSE_START_STAGE = 1
export const TOUCH_START_STAGE = 19

export function chooseRoute(metrics: PlacementMetrics, answer: TouchAnswer): Route {
  if (metrics.wpm < LEARNING_MIN_WPM) {
    return 'aprender'
  }
  if (answer === 'no') {
    return metrics.wpm < ACCELERATED_MIN_WPM ? 'aprender' : 'acelerada'
  }
  if (answer === 'aveces') {
    return 'acelerada'
  }
  return metrics.wpm >= TOUCH_MIN_WPM && metrics.accuracy >= TOUCH_MIN_ACCURACY
    ? 'tacto'
    : 'acelerada'
}

export function startingStage(route: Route): number {
  return route === 'tacto' ? TOUCH_START_STAGE : COURSE_START_STAGE
}

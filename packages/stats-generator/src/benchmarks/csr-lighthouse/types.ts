import type { InteractionTiming } from '../../types.ts'
import type { InteractionWork } from '../shared/interaction-work.ts'

export interface CSRLighthouseRunResult {
  firstPaint: number | null
  firstContentfulPaint: number | null
  interaction: InteractionTiming | null
  interactionWork: InteractionWork | null
}

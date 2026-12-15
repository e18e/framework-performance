// Overview tile summaries. Every tile metric is lower-is-better.

export interface VersionChange {
  percent: number
  previousVersion: string
}

export interface Rank {
  rank: number
  total: number
}

export type ChangeDirection = 'better' | 'worse' | 'same'

/** Latest vs immediately previous entry (array order = oldest → newest). */
export function getVersionChange(
  data: readonly { name: string; value: number | null | undefined }[],
): VersionChange | null {
  const latest = data.at(-1)?.value
  const previous = data.at(-2)
  if (latest == null || previous?.value == null || previous.value === 0) {
    return null
  }
  return {
    percent: ((latest - previous.value) / previous.value) * 100,
    previousVersion: previous.name,
  }
}

/** Lower value = better. Ties share a rank (1, 1, 3). */
export function getRank(
  name: string,
  entries: readonly { name: string; value: number }[],
): Rank | null {
  const own = entries.find((entry) => entry.name === name)
  if (own == null) return null
  return {
    rank: 1 + entries.filter((entry) => entry.value < own.value).length,
    total: entries.length,
  }
}

export function describeChange(change: VersionChange): {
  direction: ChangeDirection
  percentText: string
} {
  const rounded = Math.round(Math.abs(change.percent))
  if (rounded === 0) return { direction: 'same', percentText: 'No change' }
  return {
    direction: change.percent < 0 ? 'better' : 'worse',
    percentText: `${rounded}%`,
  }
}

export const primaryChartColor = 'var(--ft-chart-primary)'
export const highlightedChartColor = 'var(--ft-chart-highlight)'

const stackPaletteSize = 4

export function withStackColor<T extends { key: string }>(
  segment: T,
  index: number,
) {
  const stackNumber = (index % stackPaletteSize) + 1
  return { ...segment, color: `var(--ft-stack-${stackNumber})` }
}

/** Shared grid, line, and point styling for line charts. */
export function lineChartGrid() {
  return { stroke: 'var(--ft-chart-grid, #d9dee7)', strokeOpacity: 1 }
}

export const lineChartLineStyle = { strokeWidth: 3 }
export const lineChartPointStyle = { r: 4, strokeWidth: 3 }
export const lineChartLatestPointStyle = { ...lineChartPointStyle, r: 6 }

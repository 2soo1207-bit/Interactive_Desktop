export function canvas(width: number, height: number) {
  const element = document.createElement('canvas')
  element.width = Math.round(width)
  element.height = Math.round(height)
  return element.getContext('2d')!
}

export function trace(ctx: CanvasRenderingContext2D, points: readonly number[]) {
  ctx.beginPath()
  ctx.moveTo(points[0], points[1])
  for (let i = 2; i < points.length; i += 2) ctx.lineTo(points[i], points[i + 1])
  ctx.closePath()
}


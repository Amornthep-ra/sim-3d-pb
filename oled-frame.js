// Pixel frames for the NKP_ONE OLED: what SSD1306Wire has sent with display.display().
// A frame is a list of draw operations in 128×64 coordinates that starts with { op: 'clear' }.
const SCALE = 4 // Every OLED canvas in the app is 512×256.
const LINE_HEIGHT = { 10: 13, 16: 19, 24: 28 }

export const isOledFrame = lines => typeof lines?.[0] === 'object'

// The ArialMT fonts in the board package have no glyphs outside Latin-1.
export const oledText = text => String(text).replace(/[^\x00-\xff]/g, '')

export function drawOledFrame(ctx, frame, { ink, paper }) {
  ctx.save()
  ctx.setTransform(SCALE, 0, 0, SCALE, 0, 0)
  ctx.textBaseline = 'alphabetic'
  ctx.lineWidth = 1
  for (const op of frame) {
    // OLEDDISPLAY_COLOR: 0 BLACK, 1 WHITE, 2 INVERSE
    ctx.globalCompositeOperation = op.color === 2 ? 'difference' : 'source-over'
    ctx.fillStyle = ctx.strokeStyle = op.color === 0 ? paper : op.color === 2 ? '#fff' : ink
    const { x, y, w, h } = op
    if (op.op === 'clear') {
      ctx.fillStyle = paper
      ctx.fillRect(0, 0, 128, 64)
    } else if (op.op === 'text') {
      ctx.font = `${op.font}px Arial, "Liberation Sans", sans-serif`
      ctx.textAlign = ['left', 'right', 'center', 'center'][op.align]
      const rows = oledText(op.text).split('\n')
      const top = op.align === 3 ? y - rows.length * LINE_HEIGHT[op.font] / 2 : y
      rows.forEach((row, i) => ctx.fillText(row, x, top + i * LINE_HEIGHT[op.font] + op.font * 0.9))
    } else if (op.op === 'line') {
      ctx.beginPath()
      ctx.moveTo(op.x0 + 0.5, op.y0 + 0.5)
      ctx.lineTo(op.x1 + 0.5, op.y1 + 0.5)
      ctx.stroke()
    } else if (op.op === 'rect') {
      if (op.fill) ctx.fillRect(x, y, w, h)
      else ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1)
    } else if (op.op === 'circle') {
      ctx.beginPath()
      ctx.arc(x + 0.5, y + 0.5, op.r, 0, Math.PI * 2)
      if (op.fill) ctx.fill()
      else ctx.stroke()
    } else if (op.op === 'progress') {
      const r = h / 2
      ctx.beginPath()
      ctx.roundRect(x + 0.5, y + 0.5, w, h, r)
      ctx.stroke()
      ctx.beginPath()
      ctx.roundRect(x + 2, y + 2, 2 * r - 3 + (w - 2 * r) * op.value / 100, h - 3, Math.max(0, r - 2))
      ctx.fill()
    }
  }
  ctx.restore()
}

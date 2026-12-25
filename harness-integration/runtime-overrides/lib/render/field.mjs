// The shot can extend beyond the pet's usual 240 × 260 CSS pixel window.
// Grow symmetrically so that the canvas stays over the same desktop point.
export function fieldLayout(base, workArea, zoom) {
  const center = base.x + base.width / 2
  const left = center - workArea.x
  const right = workArea.x + workArea.width - center
  const unit = 110 * zoom
  const half = Math.min(3.3 * unit, workArea.width / 2 - 2, Math.max(left, right) - 6)
  const wing = Math.max(0, Math.floor(half - base.width / 2))
  return {
    bounds: { ...base, x: base.x - wing, width: base.width + 2 * wing },
    // Artwork faces left. Span is in the player's 512-unit coordinate system.
    view: { dir: left >= right ? 1 : -1, span: ((base.width / 2 + wing) / unit) * 512 },
  }
}

export function createField(win, screen, targetFor) {
  let current = null
  let timer
  function close() {
    clearTimeout(timer)
    if (!current) return
    const { base } = current
    current = null
    if (!win.isDestroyed()) win.setBounds(base)
  }
  function open() {
    if (!current) {
      const [x, y] = win.getPosition()
      // A Windows high-DPI window may report drifted dimensions. Always use the zoom target.
      const base = { x, y, ...targetFor(win) }
      const { workArea } = screen.getDisplayMatching(base)
      const layout = fieldLayout(base, workArea, win.webContents.getZoomFactor() || 1)
      current = { base, view: layout.view }
      try {
        win.setBounds(layout.bounds)
      } catch (err) {
        current = null
        throw err
      }
    }
    clearTimeout(timer)
    // Restore the normal window even if the renderer disappears mid-shot.
    timer = setTimeout(close, 5600)
    return current.view
  }
  return {
    open,
    close,
    get active() {
      return !!current
    },
  }
}

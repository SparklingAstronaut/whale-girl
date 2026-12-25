import { app, ipcMain, screen } from 'electron'
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { runDesktop } from './lib/render/window.mjs'
import { loadConfig } from './lib/src/config.mjs'
import { createField } from './lib/render/field.mjs'
import { PET_BASE, PET_WINDOW, dragBounds, sizeMismatch, windowTargetSize } from './lib/render/bounds.mjs'

const root = import.meta.dirname
const prefsPath = join(root, 'integration.json')
const positionPath = join(root, 'position.json')

// 专属应用名和数据目录：默认的 %APPDATA%\Electron 太通用，别的 Electron 程序可能抢走单实例锁导致桌宠直接退出
app.setName('WhaleGirlDesktop')
app.setPath('userData', join(app.getPath('appData'), 'WhaleGirlDesktop'))

const hostPid = Number(process.env.WHALE_GIRL_HOST_PID)
if (!Number.isSafeInteger(hostPid) || hostPid < 1) throw Error('Harness parent process required')

if (!app.requestSingleInstanceLock()) {
  app.quit()
} else {
  let settings = {}
  let lastReset = 0
  let window = null
  let timer
  let saveTimer
  let quitting = false
  let field = null
  ipcMain.handle('wg:field', (event, open) => {
    if (!window || window.isDestroyed() || event.sender !== window.webContents) return null
    if (open === true) return field.open()
    field.close()
    return null
  })

  const targetFor = (win) => windowTargetSize(win.webContents.getZoomFactor() || 1, PET_WINDOW)

  // 所有定位/改大小都用带显式目标宽高的 setBounds：透明无框窗口在高 DPI Windows 下
  // 反复 setPosition 或 setSize 会累积放大外框（宠物仍居中显示，看起来“宠物小、透明框大”）。
  // 这里永远用 windowTargetSize(zoom) 作为唯一目标，不把可能已漂移的 getSize() 读数当尺寸。
  const applyBounds = (win, pos) => {
    const target = targetFor(win)
    const [aw, ah] = win.getSize()
    const area = screen.getDisplayMatching({ x: pos.x, y: pos.y, width: target.width, height: target.height }).workArea
    const next = dragBounds({ x: pos.x, y: pos.y }, target, {}, { workArea: area })
    if (sizeMismatch({ width: aw, height: ah }, target) || next.x !== pos.x || next.y !== pos.y) {
      win.setBounds(next)
    }
    return next
  }

  const reset = () => {
    field?.close()
    const area = screen.getPrimaryDisplay().workArea
    const target = targetFor(window)
    applyBounds(window, {
      x: area.x + area.width - target.width - 24,
      y: area.y + area.height - target.height - 24,
    })
  }

  function refresh() {
    try { process.kill(hostPid, 0) } catch { app.quit(); return }
    try {
      const next = JSON.parse(readFileSync(prefsPath, 'utf8'))
      if (!next.visible) { app.quit(); return }
      if (window && !window.isDestroyed()) {
        if (next.size !== settings.size) {
          field?.close()
          const zoom = next.size / PET_BASE
          const [x, y] = window.getPosition()
          const [w, h] = window.getSize()
          const target = windowTargetSize(zoom, PET_WINDOW)
          window.webContents.setZoomFactor(zoom)
          // 以旧窗口中心为锚点改变尺寸，再按目标尺寸 setBounds + clamp 回工作区
          applyBounds(window, {
            x: Math.round(x + w / 2 - target.width / 2),
            y: Math.round(y + h / 2 - target.height / 2),
          })
        }
        if (next.resetAt !== lastReset) { lastReset = next.resetAt; reset() }
      }
      settings = next
    } catch {}
  }

  app.on('browser-window-created', (_e, win) => {
    window = win
    field = createField(win, screen, targetFor)
    win.webContents.on('did-start-loading', field.close)
    win.webContents.on('render-process-gone', field.close)
    win.once('closed', field.close)
    win.webContents.on('did-finish-load', () => {
      refresh()
      try {
        const pos = JSON.parse(readFileSync(positionPath, 'utf8'))
        applyBounds(win, pos)
      } catch { reset() }
    })
    win.on('move', () => {
      if (field.active) return
      clearTimeout(saveTimer)
      saveTimer = setTimeout(() => {
        if (!field.active && !win.isDestroyed()) {
          const [x, y] = win.getPosition()
          writeFileSync(positionPath, JSON.stringify({ x, y }))
        }
      }, 200)
    })
  })
  app.on('before-quit', () => {
    if (quitting) return
    quitting = true
    clearInterval(timer)
    clearTimeout(saveTimer)
  })
  process.nextTick(() =>
    runDesktop({ cfg: loadConfig(), log: { info() {}, warn() {}, error: console.error } })
      .then(() => { timer = setInterval(refresh, 1000) })
      .catch((e) => { console.error(e); app.quit() }),
  )
}

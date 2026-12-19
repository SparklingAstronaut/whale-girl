// 桌宠窗口尺寸守卫：Windows 高 DPI 下透明无框窗口反复 setPosition 会累积放大。
// 这组测试锁住目标尺寸公式、显式 setBounds 的移动方式，以及源码不再用 setPosition/setSize 移动窗口。
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import {
  BASE_WINDOW,
  PET_WINDOW,
  dragBounds,
  sizeMismatch,
  windowTargetSize,
} from '../desktop/lib/render/bounds.mjs'

const ROOT = fileURLToPath(new URL('../', import.meta.url))
const read = (rel) => readFileSync(join(ROOT, rel), 'utf8')
const WORK_AREA = { x: 0, y: 0, width: 1536, height: 912 }

test('windowTargetSize: 150 基准与 240×260 集成基准都按 zoom 放大并向上取整', () => {
  assert.deepEqual(BASE_WINDOW, { width: 150, height: 150 })
  assert.deepEqual(PET_WINDOW, { width: 240, height: 260 })
  assert.deepEqual(windowTargetSize(1), { width: 150, height: 150 })
  assert.deepEqual(windowTargetSize(1, PET_WINDOW), { width: 240, height: 260 })
  assert.deepEqual(windowTargetSize(140 / 110, PET_WINDOW), { width: 306, height: 331 })
  assert.deepEqual(windowTargetSize(2, PET_WINDOW), { width: 480, height: 520 })
  assert.deepEqual(windowTargetSize(1.25, BASE_WINDOW), { width: 188, height: 188 })
})

test('windowTargetSize: 非法 zoom / base 回退到安全值', () => {
  assert.deepEqual(windowTargetSize(0, PET_WINDOW), { width: 240, height: 260 })
  assert.deepEqual(windowTargetSize(NaN, PET_WINDOW), { width: 240, height: 260 })
  assert.deepEqual(windowTargetSize(-1, PET_WINDOW), { width: 240, height: 260 })
  assert.deepEqual(windowTargetSize(1, { width: 0, height: -1 }), { width: 150, height: 150 })
})

test('dragBounds: 平移时始终带着显式目标宽高', () => {
  assert.deepEqual(
    dragBounds({ x: 200, y: 200 }, { width: 240, height: 260 }, { dx: 10, dy: -5 }),
    { x: 210, y: 195, width: 240, height: 260 },
  )
  // dx/dy 非数字按 0 处理
  assert.deepEqual(
    dragBounds({ x: 200, y: 200 }, { width: 240, height: 260 }, { dx: 'x', dy: null }),
    { x: 200, y: 200, width: 240, height: 260 },
  )
})

test('dragBounds: 工作区内夹取，但宽高始终保持目标值（漂移不能借机长回来）', () => {
  assert.deepEqual(
    dragBounds({ x: 1400, y: 800 }, { width: 240, height: 260 }, { dx: 100, dy: 100 }, { workArea: WORK_AREA }),
    { x: 1296, y: 652, width: 240, height: 260 },
  )
  // 集成运行时允许透明边距水平伸出工作区（marginX），垂直仍整窗可得
  assert.deepEqual(
    dragBounds({ x: 1400, y: 800 }, { width: 240, height: 260 }, { dx: 100, dy: 100 }, { workArea: WORK_AREA, marginX: 65 }),
    { x: 1361, y: 652, width: 240, height: 260 },
  )
  assert.deepEqual(
    dragBounds({ x: 10, y: 10 }, { width: 240, height: 260 }, { dx: -100, dy: -100 }, { workArea: WORK_AREA, marginX: 65 }),
    { x: -65, y: 0, width: 240, height: 260 },
  )
})

test('sizeMismatch: 超过 2 DIP 公差才判定漂移', () => {
  const target = { width: 240, height: 260 }
  assert.equal(sizeMismatch({ width: 240, height: 260 }, target), false)
  assert.equal(sizeMismatch({ width: 242, height: 262 }, target), false)
  assert.equal(sizeMismatch({ width: 243, height: 260 }, target), true)
  assert.equal(sizeMismatch({ width: 240, height: 263 }, target), true)
  assert.equal(sizeMismatch(null, target), true)
})

test('集成运行时窗口：createWindow 用 240×260；移动/拖拽只走 setBounds + 目标尺寸 + 漂移校正', () => {
  const src = read('harness-integration/runtime-overrides/lib/render/window.mjs')
  assert.match(src, /width:\s*WINDOW_W/)
  assert.match(src, /height:\s*WINDOW_H/)
  assert.match(src, /windowTargetSize\(/)
  assert.match(src, /sizeMismatch\(/)
  assert.match(src, /setBounds\(\{/)
  assert.doesNotMatch(src, /\.setPosition\(/, '透明无框窗口不能再用 setPosition 移动')
  assert.doesNotMatch(src, /\.setSize\(/, '尺寸变化必须带显式目标宽高走 setBounds')
})

test('桌宠入口：复位、恢复位置、改变大小都用 setBounds，不再用 setPosition/setSize', () => {
  const src = read('harness-integration/desktop-entry.mjs')
  assert.match(src, /windowTargetSize\(/)
  assert.match(src, /sizeMismatch\(/)
  assert.match(src, /\.setBounds\(/)
  assert.doesNotMatch(src, /\.setPosition\(/)
  assert.doesNotMatch(src, /\.setSize\(/)
})

test('基础 Electron 桌面壳：拖动使用 setBounds + 目标尺寸，不再 setPosition', () => {
  const src = read('desktop/lib/render/window.mjs')
  assert.match(src, /windowTargetSize\(/)
  assert.match(src, /sizeMismatch\(/)
  assert.match(src, /setBounds\(\{/)
  assert.doesNotMatch(src, /\.setPosition\(/)
})

import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { runInNewContext } from 'node:vm'
import { PET_WINDOW, windowTargetSize } from '../desktop/lib/render/bounds.mjs'
import { createField, fieldLayout } from '../harness-integration/runtime-overrides/lib/render/field.mjs'

test('the field opens into free space, centered even on a secondary display', () => {
  for (const zoom of [80 / 110, 1, 1.25, 140 / 110, 2]) {
    const area = { x: -1536, width: 1536 }
    for (const x of [-1580, -200]) {
      const base = { x, y: 120, ...windowTargetSize(zoom, PET_WINDOW) }
      const { bounds, view } = fieldLayout(base, area, zoom)
      assert.equal(view.dir, x < -768 ? -1 : 1)
      assert.equal(bounds.x + bounds.width / 2, x + base.width / 2)
      assert.equal(bounds.height, base.height)
      assert.ok(bounds.width <= area.width)
      assert.ok(view.span >= 1550)
    }
  }
})

test('repeated shots use the original anchor and restore the computed high-DPI size', () => {
  const changes = []
  const win = {
    webContents: { getZoomFactor: () => 1.25 },
    getPosition: () => [changes.at(-1)?.x ?? 50, 20],
    setBounds: (bounds) => changes.push(bounds),
    isDestroyed: () => false,
  }
  const screen = { getDisplayMatching: () => ({ workArea: { x: 0, width: 1366 } }) }
  const field = createField(win, screen, () => windowTargetSize(1.25, PET_WINDOW))
  const first = field.open()
  assert.equal(field.active, true)
  assert.deepEqual(field.open(), first)
  assert.equal(changes.length, 1)
  field.close()
  field.close()
  assert.equal(field.active, false)
  assert.equal(changes.length, 2)
  assert.deepEqual(changes[1], { x: 50, y: 20, width: 300, height: 325 })
})

const runtime = new URL('../harness-integration/runtime-overrides/render/whale-moods/', import.meta.url)
const script = readFileSync(new URL('player.js', runtime), 'utf8')
function playerFixture({ fail = false } = {}) {
  const stored = new Map()
  const calls = []
  let effect
  const context = new Proxy({}, { get: () => () => {} })
  const canvas = () => ({ width: 220, height: 220, style: {}, getContext: () => context })
  const storage = { getItem: (k) => stored.get(k), setItem: (k, v) => stored.set(k, v) }
  class Image {
    async decode() {
      if (fail) throw Error('missing asset')
      const file = readFileSync(new URL(this.src.split('/').pop(), runtime))
      const format = file.toString('ascii', 12, 16)
      if (format === 'VP8L') {
        const size = file.readUInt32LE(21)
        this.naturalWidth = (size & 0x3fff) + 1
        this.naturalHeight = ((size >>> 14) & 0x3fff) + 1
        return
      }
      assert.equal(format, 'VP8X')
      this.naturalWidth = file.readUIntLE(24, 3) + 1
      this.naturalHeight = file.readUIntLE(27, 3) + 1
    }
  }
  const window = {}
  runInNewContext(script, {
    window,
    Image,
    localStorage: storage,
    console: { warn() {} },
    document: { createElement: canvas, getElementById: () => null },
  })
  const pet = canvas()
  const create = () =>
    window.WhaleMoods.create(
      pet,
      {
        appendChild(el) {
          effect = el
        },
      },
      {
        async field(open) {
          calls.push(open)
          return { dir: calls.length % 4 === 1 ? -1 : 1, span: 1660 }
        },
      },
    )
  return { create, pet, calls, visible: () => effect.style.display === 'block' }
}

test('five moods survive bites, a shot in either direction, and reload', async () => {
  const f = playerFixture()
  const pet = f.create()
  assert.equal(await pet.ready, true)
  for (const label of ['正常营业', '面无表情', '翻白眼', '极度厌世', '灵魂出窍']) {
    assert.equal(pet.label, label)
    for (const action of ['eat', 'play']) {
      pet.play(action, 0)
      await Promise.resolve()
      for (let t = 10; t < 4000; t += 50) {
        assert.ok(pet.tick(t, 'idle', 1))
        assert.equal(pet.label, label)
        assert.ok(f.visible())
        if (action === 'play' && t === 1010) {
          assert.equal(f.pet.style.transform.startsWith('translateX(-'), f.calls.length % 4 === 3)
        }
      }
      pet.tick(4200, 'idle', 1)
      assert.equal(pet.label, label)
      assert.equal(f.visible(), false)
      assert.equal(pet.active, false)
      assert.equal(pet.tick(5100, 'working', 1), false)
    }
    pet.next(5200)
  }
  assert.equal(pet.label, '正常营业')
  pet.next(5300)
  const reloaded = f.create()
  await reloaded.ready
  assert.equal(reloaded.label, '面无表情')
  assert.deepEqual(f.calls, Array(5).fill([true, false]).flat())
})

test('a cancelled shot releases the field and a failed atlas leaves standard rendering available', async () => {
  const f = playerFixture()
  const p = f.create()
  await p.ready
  p.play('play', 0)
  p.tick(1100, 'play', 1)
  p.cancel()
  assert.deepEqual(f.calls, [true, false])
  assert.equal(f.pet.style.transform, '')
  assert.equal(f.visible(), false)
  const missing = playerFixture({ fail: true }).create()
  assert.equal(await missing.ready, false)
  assert.equal(missing.tick(0, 'idle', 1), false)
})

// Five expressions combined with generated poses from local atlases.
// Keep original work/sleep/drag sprites in the companion's regular renderer.
;(() => {
  'use strict'
  const names = ['正常营业', '面无表情', '翻白眼', '极度厌世', '灵魂出窍']
  const pref = 'whale-desktop:mood:v1'
  const duration = { eat: 4110, play: 4020 }
  const heads = [
    [250, 185],
    [234, 185],
    [218, 185],
    [250, 186],
    [235, 186],
    [219, 186],
  ]
  const shot = (c, atlas, i, x = 0, y = 0, scale = 1) =>
    c.drawImage(atlas, (i % 3) * 512, Math.floor(i / 3) * 512, 512, 512, x, y, scale * 512, scale * 512)
  function surface(w = 512, h = 512) {
    const elem = document.createElement('canvas')
    elem.width = w
    elem.height = h
    return elem
  }
  // Feather the boundaries inside the hair, below the eyes and above the mouth.
  // Preserve the actual bite, chewing cheeks, bone and tongue in the eating frames.
  function faceLayer(atlas, mood, biting) {
    const patch = surface(202, 164),
      c = patch.getContext('2d')
    const [sx, sy] = heads[mood]
    c.translate(101, 90)
    shot(c, atlas, mood, -sx, -sy)
    const matte = surface(202, 164),
      m = matte.getContext('2d')
    m.translate(101, 90)
    m.filter = 'blur(2px)'
    m.beginPath()
    m.moveTo(-79, -4)
    m.bezierCurveTo(-80, -64, -54, -72, 0, -72)
    m.bezierCurveTo(54, -72, 80, -64, 79, -4)
    if (biting) {
      m.bezierCurveTo(77, 11, 69, 18, 57, 21)
      m.lineTo(25, 21)
      m.lineTo(14, 16)
      m.lineTo(-14, 16)
      m.lineTo(-25, 21)
      m.lineTo(-58, 21)
      m.bezierCurveTo(-72, 20, -77, 14, -79, -4)
    } else {
      m.bezierCurveTo(77, 26, 54, 46, 0, 46)
      m.bezierCurveTo(-54, 46, -77, 26, -79, -4)
    }
    m.closePath()
    m.fill()
    c.globalCompositeOperation = 'destination-in'
    c.drawImage(matte, -101, -90)
    return patch
  }
  // Anchors in each 418px cell: eye midpoint, width ratio, tilt and ground point.
  const poses = {
    patter: [
      [185, 197, 0.923, -2, 393],
      [162, 207, 0.915, -8, 387],
      [170, 237, 0.917, -3, 390],
      [185, 166, 0.921, -4, 355],
      [156, 188, 0.916, -9, 362],
      [162, 162, 0.906, -3, 346],
      [182, 215, 0.913, -4, 376],
      [165, 194, 0.917, -4, 374],
      [155, 195, 0.912, -6, 374],
    ],
    boop: [
      [190, 192, 0.933, 0, 394],
      [186, 225, 0.926, 0, 391],
      [179, 209, 0.929, -1, 394],
      [187, 191, 0.925, 11, 392],
      [174, 200, 0.921, 9, 392],
      [170, 198, 0.924, 11, 392],
      [195, 191, 0.927, 13, 391],
      [190, 200, 0.923, 9, 391],
      [184, 199, 0.929, 0, 391],
    ],
    sit: [
      [203, 171, 0.944, 0, 402],
      [203, 171, 0.946, 0, 402],
      [193, 190, 0.94, 5, 402],
      [204, 170, 0.936, 0, 402],
      [198, 146, 0.95, 1, 402],
      [201, 167, 0.938, 2, 402],
      [206, 188, 0.94, 0, 401],
      [206, 170, 0.95, -1, 401],
      [206, 173, 0.94, 0, 401],
    ],
  }
  const blinkBites = [2, 4, 6, 8]
  function compose(art, state, i, mood) {
    const view = surface(418, 418),
      c = view.getContext('2d')
    c.drawImage(art[state], (i % 3) * 418, Math.floor(i / 3) * 418, 418, 418, 0, 0, 418, 418)
    // Let her close her eyes in delight, then reveal the chosen expression again.
    if (mood && !(state === 'sit' && blinkBites.includes(i))) {
      const [x, y, k, angle] = poses[state][i]
      c.translate(x, y)
      c.rotate((angle * Math.PI) / 180)
      c.scale(k, k)
      c.drawImage(faceLayer(art.idle, mood, state === 'sit'), -101, -90)
    }
    return view
  }
  const clamp = (x) => Math.max(0, Math.min(x, 1))
  const phase = (t, a, b) => clamp((t - a) / (b - a))
  function smooth(t, a, b) {
    const u = phase(t, a, b)
    return u * u * (3 - 2 * u)
  }
  const select = (list, t) => list.find(([stop]) => t < stop)?.[1] ?? 0
  // Anticipate, sit, cradle, nibble, savor, chew, lick and pat her tummy.
  const meal = [
    [490, 0],
    [750, 1],
    [990, 2],
    [1210, 3],
    [1440, 4],
    [1690, 3],
    [1930, 4],
    [2200, 5],
    [2520, 6],
    [3170, 7],
    [3930, 8],
    [4200, 8],
  ]
  const stride = [1, 2, 3, 4, 5, 6, 7, 8]
  function runPose(t) {
    if (t < 120) return ['boop', 0, 0]
    if (t < 210) return ['patter', 0, 0]
    if (t < 1290 || (t >= 2660 && t < 3740)) {
      const local = t < 1290 ? t - 210 : t - 2660
      const step = local / 67.5
      const frame = stride[Math.floor(step) % 8]
      // A little spring on each step, with weight settling on the contact poses.
      const lift = 21 * Math.pow(Math.sin((Math.PI * (step - 1.4)) / 4), 2)
      return ['patter', frame, lift]
    }
    const f = select(
      [
        [1370, 0],
        [1490, 1],
        [1550, 2],
        [1610, 3],
        [1650, 4],
        [1730, 5],
        [1900, 6],
        [2000, 7],
        [2080, 1],
        [2160, 0],
        [2570, 8],
        [2660, 0],
        [3860, 0],
        [4100, 8],
      ],
      t,
    )
    const hop = Math.sin(Math.PI * phase(t, 2140, 2460))
    return ['boop', f, 34 * hop + 13 * Math.sin(Math.PI * phase(t, 1650, 1940))]
  }
  function distance(t) {
    if (t < 1290) return 558 * phase(t, 165, 1290) ** 1.13
    if (t < 1650) return 558 - 17 * smooth(t, 1290, 1460) + 58 * smooth(t, 1460, 1650)
    if (t < 2620) return 599 + 20 * smooth(t, 1650, 1870)
    const u = phase(t, 2620, 3820)
    return 619 * (1 - u + Math.sin(2 * Math.PI * u) * 0.082)
  }
  function trajectory(t) {
    if (t < 1650) {
      const u = phase(t, 180, 1650)
      const d = 161 + 633 * u + 21 * Math.sin(4 * Math.PI * u) * (1 - u)
      const bounce = 21 * Math.abs(Math.sin(3 * Math.PI * u)) * (1 - u)
      return [d, 454 - bounce, -(d - 161) / 47]
    }
    if (t < 2040) {
      const u = phase(t, 1650, 2040)
      return [794 + 509 * u, 454 - 183 * u - 4 * 76 * u * (1 - u), -633 / 47 - 10 * u]
    }
    const u = phase(t, 2040, 2470),
      v = phase(t, 2470, 2720)
    return [
      1303 + 38 * Math.sin(Math.PI * phase(t, 2040, 2190)) - 54 * u - 21 * v,
      271 + 161 * u * u - 4 * 24 * v * (1 - v),
      -633 / 47 - 10 + 2 * u + v,
    ]
  }
  // Spring-loaded goal net. The curved grid deflects at the point of contact.
  function net(g, t) {
    const ms = Math.max(0, t - 2040)
    const wave = 80 * Math.exp(-ms / 185) * Math.sin(ms / 49)
    function mesh(u, v) {
      const sag = wave * Math.sin(v * Math.PI) * Math.sin(u * Math.PI)
      return [1474 - 229 * u + 52 * v + sag, 179 + 36 * u + (262 + 15 * u) * v]
    }
    function line(pts, w, color, fill) {
      g.beginPath()
      g.moveTo(...pts[0])
      for (const p of pts.slice(1)) g.lineTo(...p)
      if (fill) {
        g.closePath()
        g.fillStyle = fill
        g.fill()
      }
      g.lineJoin = 'round'
      g.lineCap = 'round'
      g.strokeStyle = color
      g.lineWidth = w
      g.stroke()
    }
    const pale = '#e8f8ff',
      navy = '#203356'
    const back = [mesh(0, 0), mesh(1, 0), mesh(1, 1), mesh(0, 1)]
    const front = [
      [1391, 173],
      [1099, 208],
      [1099, 501],
    ]
    const roof = [[1391, 173], ...back.slice(0, 2), [1099, 208]]
    const side = [[1099, 208], back[1], back[2], [1099, 501]]
    line(back, 6, navy, 'rgba(78,142,198,.27)')
    line(roof, 6, navy, 'rgba(171,214,250,.52)')
    line(side, 6, navy, 'rgba(74,139,201,.33)')
    const strings = []
    for (let i = 0; i <= 7; i++) {
      const q = i / 7
      strings.push(Array.from({ length: 15 }, (_, j) => mesh(q, j / 14)))
      strings.push(Array.from({ length: 15 }, (_, j) => mesh(j / 14, q)))
      strings.push([mesh(1, q), [1099, 208 + 293 * q]])
      strings.push([
        [1099 + 146 * q, 208 + 7 * q],
        [1099 + 198 * q, 501 - 9 * q],
      ])
      strings.push([mesh(q, 0), [1391 - 292 * q, 173 + 35 * q]])
    }
    for (const [w, color] of [
      [5.6, 'rgba(33,66,114,.62)'],
      [2.6, '#e0f5ff'],
    ]) {
      for (const l of strings) line(l, w, color)
    }
    for (const l of [[[1391, 173], [1391, 438], back[3]], [back[3], back[2], [1099, 501]], front]) {
      line(l, 21, navy)
      line(l, 13, pale)
      line(l, 4, '#ffffff')
    }
  }
  function heart(c, x, y, size, color, spin) {
    c.save()
    c.translate(x, y)
    c.rotate(spin)
    c.scale(size / 50, size / 50)
    c.beginPath()
    c.moveTo(0, 22)
    c.bezierCurveTo(-5, 18, -27, 5, -25, -10)
    c.bezierCurveTo(-23, -25, -7, -25, 0, -14)
    c.bezierCurveTo(7, -25, 23, -25, 25, -10)
    c.bezierCurveTo(27, 5, 5, 18, 0, 22)
    c.closePath()
    c.fillStyle = color
    c.lineWidth = 4
    c.strokeStyle = '#fffbfe'
    c.stroke()
    c.fill()
    c.fillStyle = 'rgba(255,255,255,.95)'
    c.beginPath()
    c.ellipse(-13, -12, 5.6, 3.8, -0.52, 0, Math.PI * 2)
    c.fill()
    c.restore()
  }
  function floatingHearts(c, t) {
    // Emit at alternating sides. Rise in skipping arcs without crossing her face.
    for (let i = 0; i < 21; i++) {
      const u = (t - 150 - i * 174) / 1040
      if (u < 0 || u > 1) continue
      const side = i % 2 ? 1 : -1
      const x = side * (202 + 76 * u + 21 * Math.sin(u * 6.28 + i * 1.7) + (i % 3) * 12)
      const y = 389 - 278 * u - 49 * Math.abs(Math.sin(2.5 * Math.PI * u)) - (i % 3) * 20
      const pop = Math.min(1, u * 6) + 0.19 * Math.sin(u * 13)
      c.globalAlpha = smooth(u, 0, 0.12) * (1 - smooth(u, 0.72, 1)) * (1 - smooth(t, 3760, 4050))
      heart(
        c,
        x,
        y,
        (39 + ((i * 13) % 36)) * pop,
        ['#ff628c', '#ff94b9', '#ff7793', '#ff487d'][i % 4],
        side * (0.15 + 0.21 * Math.sin(u * 7)),
      )
    }
    c.globalAlpha = 1
  }
  async function load() {
    const pairs = await Promise.all(
      ['idle', 'ball', 'sit', 'patter', 'boop'].map(async (key) => {
        const img = new Image()
        img.src = './whale-moods/' + key + '.webp'
        await img.decode()
        const [w, h] = key === 'idle' ? [1536, 1024] : key === 'ball' ? [312, 320] : [1254, 1254]
        if (img.naturalWidth !== w || img.naturalHeight !== h) throw Error('Sheet: ' + key)
        return [key, img]
      }),
    )
    return Object.fromEntries(pairs)
  }
  function create(canvas, effects, bridge) {
    const c = canvas.getContext('2d')
    const extra = surface()
    const bubble = document.getElementById('bubble')
    extra.style.cssText =
      'position:absolute;top:0;left:-280%;width:660%;height:100%;pointer-events:none;image-rendering:auto;display:none;filter:drop-shadow(0 2px 2px rgba(0,0,0,.16))'
    effects.appendChild(extra)
    const bc = extra.getContext('2d')
    let art,
      mood = 0,
      action = null,
      start = 0,
      showUntil = 0,
      last = '',
      blink = 0,
      lastSize = 0
    let field = null,
      sequence = 0,
      offset = 0,
      shutEyes
    const cache = new Map()
    try {
      const n = Number(localStorage.getItem(pref))
      if (Number.isInteger(n) && names[n]) mood = n
    } catch {}
    const ready = load()
      .then((a) => {
        art = a
        return true
      })
      .catch((err) => {
        console.warn('[whale-moods] Using original sheets.', err)
        return false
      })
    function sprite(state, f, which) {
      const key = [state, f, which].join(':')
      if (!cache.has(key)) {
        if (cache.size >= 32) cache.delete(cache.keys().next().value)
        cache.set(key, compose(art, state, f, which))
      }
      return cache.get(key)
    }
    function move(x) {
      offset = x
      canvas.style.transform = x ? 'translateX(' + (x / 512) * 100 + '%)' : ''
      if (bubble) bubble.style.marginLeft = x ? (x / 512) * 110 + 'px' : ''
    }
    function draw(state, t, dir, which = mood, closed = false, span = 1660) {
      if (!art) return
      const size = canvas.width
      if (size !== lastSize) {
        extra.width = Math.round(size * 6.6)
        extra.height = size
        lastSize = size
      }
      const key = [size, state, which, dir, closed, Math.floor(t / (state === 'idle' ? 100 : 12))].join('/')
      if (last === key) return
      last = key
      c.setTransform(1, 0, 0, 1, 0, 0)
      c.clearRect(0, 0, size, size)
      c.save()
      c.scale(size / 512, size / 512)
      c.imageSmoothingQuality = 'high'
      const mirror = state === 'play' && t >= 2640 && t < 3820 ? -dir : dir
      if (mirror < 0) {
        c.translate(512, 0)
        c.scale(-1, 1)
      }
      extra.style.display = state === 'idle' ? 'none' : 'block'
      if (state === 'idle') {
        if (offset) move(0)
        const breath = 2.1 * Math.sin((t * Math.PI) / 1740)
        const [sx] = heads[which]
        shot(c, art.idle, which, 218 - sx * 0.979, 504 - 463 * 0.979 + breath, 0.979)
        if (closed) {
          if (!shutEyes) shutEyes = faceLayer(art.idle, 5, true)
          c.drawImage(
            shutEyes,
            218 - 101 * 0.979,
            504 + (heads[which][1] - 90 - 463) * 0.979 + breath,
            202 * 0.979,
            164 * 0.979,
          )
        }
      } else {
        bc.setTransform(1, 0, 0, 1, 0, 0)
        bc.clearRect(0, 0, extra.width, extra.height)
        bc.save()
        bc.translate(extra.width / 2, 0)
        bc.scale(size / 512, size / 512)
        bc.imageSmoothingQuality = 'high'
        if (state === 'eat') {
          if (offset) move(0)
          if (t < 140 || t >= 3930) {
            const f = t < 70 || t >= 4020 ? 0 : 1
            const k = 1.157
            c.drawImage(sprite('boop', f, which), 227 - 190 * k, 502 - poses.boop[f][4] * k, 418 * k, 418 * k)
          } else {
            const f = select(meal, t)
            const settle = phase(t, 140, 425)
            const swallow = (t > 770 && t < 1940) || (t > 2260 && t < 3380)
            const lift =
              (1 - settle) ** 2 * 38 +
              Math.sin(Math.PI * settle) * -6 +
              (swallow ? 5 * Math.sin(((t - 780) * Math.PI) / 135) : 1.8 * Math.sin(t / 130))
            const sway = swallow ? 4 * Math.sin(((t - 780) * Math.PI) / 265) : 0
            const k = 1.018
            c.drawImage(
              sprite('sit', f, which),
              234 - 203 * k + sway,
              501 - poses.sit[f][4] * k - lift,
              418 * k,
              418 * k,
            )
          }
          floatingHearts(bc, t)
        } else {
          const scale = Math.min(1, span / 1610)
          const [type, f, lift] = runPose(t)
          const anchor = poses[type][f][4]
          const k = type === 'patter' ? 1.18 : 1.157
          const x = -dir * distance(t) * scale
          move(x)
          c.drawImage(sprite(type, f, which), 256 - 212 * k, 501 - anchor * k - lift, 418 * k, 418 * k)
          // Keep the ball on the same baseline as the shoes. The net flexes on impact.
          bc.scale(-dir, 1)
          bc.globalAlpha = smooth(t, 0, 190) * (1 - smooth(t, 2510, 2910))
          if (t < 2910) {
            bc.save()
            bc.translate(0, 501)
            bc.scale(scale, Math.min(1, 0.66 + scale * 0.34))
            bc.translate(0, -501)
            net(bc, t)
            bc.restore()
            const [d, y, a] = trajectory(t)
            const u = phase(t, 1650, 2050)
            const radius = 48 - 6 * u
            bc.translate(d * scale + (1 - scale) * 185 * (1 - u), y + (1 - scale) * 65 * u)
            bc.rotate(-a)
            bc.drawImage(art.ball, -radius, -radius, radius * 2, radius * 2)
          }
        }
        bc.restore()
      }
      c.restore()
    }
    function close() {
      if (field && bridge?.field) bridge.field(false).catch(() => {})
      field = null
      if (offset) move(0)
    }
    function hide() {
      extra.style.display = 'none'
      last = ''
      close()
    }
    function next(now) {
      mood = (mood + 1) % names.length
      try {
        localStorage.setItem(pref, String(mood))
      } catch {}
      showUntil = now + 3600
      last = ''
      return names[mood]
    }
    function play(name, now) {
      const id = ++sequence
      if (name !== 'play') close()
      action = name
      start = now
      showUntil = now + duration[name] + 700
      last = ''
      if (name === 'play') {
        field = { dir: 1, span: 530 }
        if (bridge?.field)
          bridge
            .field(true)
            .then((view) => {
              if (sequence === id && field && view) {
                field = view
                last = ''
              }
            })
            .catch(() => {})
      }
    }
    function cancel() {
      ++sequence
      action = null
      showUntil = 0
      hide()
    }
    function tick(now, engine, dir) {
      if (!art) return false
      if (action && now - start >= duration[action]) {
        action = null
        close()
      }
      if (action) draw(action, Math.max(0, now - start), field?.dir ?? dir, mood, false, field?.span)
      else if (engine === 'idle' || (engine === 'joy' && mood !== 0) || now < showUntil) {
        if (!blink || now > blink + 135) blink = now + 3500 + Math.random() * 3600
        draw('idle', now, dir, mood, now >= blink && mood !== 4)
      } else return false
      return true
    }
    return {
      ready,
      tick,
      next,
      play,
      hide,
      cancel,
      get available() {
        return !!art
      },
      get label() {
        return names[mood]
      },
      get active() {
        return !!action
      },
      get running() {
        return action === 'play'
      },
    }
  }
  window.WhaleMoods = { create }
})()

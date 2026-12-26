// Skin module: star (星轨夜航 v3「深空星图穹顶」)
(() => {
  'use strict'
  window.MK_SKINS = window.MK_SKINS || {}

  let stage = null
  let innerDepth = null
  let tiltFrame = 0
  let tiltEvent = null
  let tiltBound = false
  let curCtx = null

  function createStarfield(canvas, state, ctx) {
    const g = canvas.getContext('2d')
    if (!g) return { draw() {}, start() {}, stop() {}, resize() {}, destroy() {} }
    let w = 0, h = 0, dpr = 1, stars = [], raf = 0, lastTs = 0
    const colors = ['238,244,255', '184,224,255', '214,226,255', '255,240,214']

    function build() {
      const rect = canvas.getBoundingClientRect()
      w = Math.max(1, Math.round(rect.width))
      h = Math.max(1, Math.round(rect.height))
      dpr = Math.min(window.devicePixelRatio || 1, 2)
      canvas.width = Math.round(w * dpr)
      canvas.height = Math.round(h * dpr)
      g.setTransform(dpr, 0, 0, dpr, 0, 0)
      const area = w * h
      const density = dpr > 1.5 ? 1.15 : 1
      let count = Math.round(Math.min(165, Math.max(48, (area / 7200) * density)))
      if (ctx.mobileScreen.matches || !ctx.finePointer.matches) count = Math.max(28, Math.round(count * 0.5))
      let seed = 139961
      const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296 }
      stars = Array.from({ length: count }, () => ({
        x: rnd() * w,
        y: Math.pow(rnd(), 1.25) * h * 0.72,
        r: 0.55 + Math.pow(rnd(), 2.2) * 1.25,
        base: 0.32 + rnd() * 0.52,
        amp: 0.16 + rnd() * 0.28,
        speed: 0.7 + rnd() * 1.4,
        phase: rnd() * Math.PI * 2,
        col: colors[Math.floor(rnd() * colors.length)]
      }))
    }

    function draw(timeSec) {
      g.clearRect(0, 0, w, h)
      for (let i = 0; i < stars.length; i++) {
        const s = stars[i]
        const a = Math.max(0.08, Math.min(1, s.base + Math.sin(timeSec * s.speed + s.phase) * s.amp))
        g.fillStyle = `rgba(${s.col},${a.toFixed(3)})`
        g.beginPath()
        g.arc(s.x, s.y, s.r, 0, Math.PI * 2)
        g.fill()
      }
    }

    function loop(ts) {
      raf = 0
      if (!state.visible || document.hidden || state.dead) return
      if (ts - lastTs >= 38) {
        lastTs = ts
        draw(ts * 0.001)
      }
      raf = requestAnimationFrame(loop)
    }

    function start() {
      if (ctx.reduceMotion.matches || ctx.lowEnd || ctx.isTouch) { draw(1.2); return }
      if (!raf && state.visible && !document.hidden && !state.dead) raf = requestAnimationFrame(loop)
    }
    function stop() {
      if (raf) { cancelAnimationFrame(raf); raf = 0 }
    }
    function resize() {
      const nextW = Math.max(1, Math.round(canvas.getBoundingClientRect().width))
      // Ignore mobile browser URL bar vertical-only resizes during scroll
      if (w > 0 && Math.abs(nextW - w) <= 2) return
      build()
      draw(lastTs ? lastTs * 0.001 : 1.2)
    }
    function destroy() {
      stop()
      canvas.width = 0
      canvas.height = 0
      stars = []
    }

    build()
    draw(1.2)
    return { draw, start, stop, resize, destroy }
  }

  function applyTilt() {
    tiltFrame = 0
    const plate = tiltEvent?.target.closest?.('#recent-posts .recent-post-item')
    if (!plate) return
    const box = plate.getBoundingClientRect()
    const nx = (tiltEvent.clientX - box.left) / box.width
    const ny = (tiltEvent.clientY - box.top) / box.height
    plate.style.setProperty('--rx', ((nx - 0.5) * 5).toFixed(2))
    plate.style.setProperty('--ry', ((0.5 - ny) * 4).toFixed(2))
    plate.style.setProperty('--mx', (nx * 100).toFixed(1) + '%')
    plate.style.setProperty('--my', (ny * 100).toFixed(1) + '%')
  }
  function onPlateMove(event) {
    if (!curCtx || !curCtx.finePointer.matches || curCtx.reduceMotion.matches || curCtx.lowEnd) return
    tiltEvent = event
    if (!tiltFrame) tiltFrame = requestAnimationFrame(applyTilt)
  }
  function onPlateOut(event) {
    const plate = event.target.closest?.('#recent-posts .recent-post-item')
    if (!plate || plate.contains(event.relatedTarget)) return
    for (const name of ['--rx', '--ry', '--mx', '--my']) plate.style.removeProperty(name)
  }

  function bindTilt(on) {
    if (on && !tiltBound) {
      document.addEventListener('pointermove', onPlateMove, { passive: true })
      document.addEventListener('pointerout', onPlateOut, { passive: true })
      tiltBound = true
    } else if (!on && tiltBound) {
      document.removeEventListener('pointermove', onPlateMove)
      document.removeEventListener('pointerout', onPlateOut)
      if (tiltFrame) { cancelAnimationFrame(tiltFrame); tiltFrame = 0 }
      document.querySelectorAll('#recent-posts .recent-post-item').forEach(p => {
        for (const n of ['--rx', '--ry', '--mx', '--my']) p.style.removeProperty(n)
      })
      tiltBound = false
    }
  }

  window.MK_SKINS.star = {
    mount(ctx) {
      this.unmount()
      curCtx = ctx
      const { header, skin, layer, decoded, reduceMotion, finePointer, mobileScreen, isTouch, lowEnd } = ctx
      if (!isTouch) bindTilt(true)
      if (!header) return

      const fx = layer('mk-hero-fx', '<div class="mk-cam"><div class="mk-far"></div></div>')
      const far = fx.querySelector('.mk-far')
      far.style.backgroundImage = header.style.backgroundImage
      header.prepend(fx)

      if (!header.classList.contains('full_page')) {
        header.classList.add('mk-inner-staged')
        innerDepth = { header, height: Math.max(1, header.offsetHeight), lastSy: '', onResize: null }
        if (!reduceMotion.matches && !isTouch) {
          innerDepth.onResize = () => { innerDepth.height = Math.max(1, header.offsetHeight) }
          window.addEventListener('resize', innerDepth.onResize, { passive: true })
        }
        return
      }

      const art = skin.hero
      const useSm = mobileScreen.matches
      header.style.backgroundImage = `url("${useSm && art.fallbackSm ? art.fallbackSm : art.fallback}")`

      const cam = fx.firstChild
      cam.insertAdjacentHTML('beforeend',
        '<canvas class="mk-stars"></canvas>' +
        '<div class="mk-dawn"></div>' +
        (reduceMotion.matches || isTouch ? '' : '<span class="mk-meteor"></span>'))

      const front = layer('mk-hero-front',
        (art.subject ? '<div class="mk-cam-front"><div class="mk-subject"></div></div>' : '') +
        (isTouch ? '' :
          '<span class="mk-dust d1"><i></i></span>' +
          '<span class="mk-dust d2"><i></i></span>' +
          '<span class="mk-dust d3"><i></i></span>' +
          '<span class="mk-dust d4"><i></i></span>') +
        '<div class="mk-horizon"></div>')
      header.append(front)

      const ready = []
      const skyUrl = useSm && art.skySm ? art.skySm : art.sky
      const subjUrl = useSm && art.subjectSm ? art.subjectSm : art.subject
      if (skyUrl && subjUrl) {
        far.style.backgroundImage = `url("${skyUrl}")`
        front.querySelector('.mk-subject').style.backgroundImage = `url("${subjUrl}")`
        ready.push(decoded(skyUrl), decoded(subjUrl))
      }

      const state = {
        header, tx: 0, ty: 0, x: 0, y: 0, raf: 0, visible: true, dead: false,
        height: Math.max(1, header.offsetHeight),
        lastHy: '',
        scrolls: !reduceMotion.matches && !lowEnd && !isTouch
      }
      if (isTouch) {
        header.classList.add('mk-mobile-loading')
        Promise.race([Promise.all(ready), new Promise(resolve => setTimeout(resolve, 1500))])
          .then(() => {
            if (state.dead) return
            header.classList.remove('mk-mobile-loading')
            header.classList.add('mk-staged', 'mk-go')
          })
      } else {
        header.classList.add('mk-staged')
        Promise.race([Promise.all(ready), new Promise(resolve => setTimeout(resolve, 1200))])
          .then(() => { if (!state.dead) header.classList.add('mk-go') })
      }

      state.stars = createStarfield(cam.querySelector('.mk-stars'), state, ctx)
      state.stars.start()

      state.onVis = () => {
        if (document.hidden) state.stars.stop()
        else if (state.visible) state.stars.start()
      }
      document.addEventListener('visibilitychange', state.onVis)

      state.onResize = () => {
        state.height = Math.max(1, header.offsetHeight)
        state.stars.resize()
      }
      window.addEventListener('resize', state.onResize, { passive: true })

      state.io = new IntersectionObserver(([entry]) => {
        state.visible = entry.isIntersecting
        header.classList.toggle('mk-offscreen', !entry.isIntersecting)
        if (entry.isIntersecting) state.stars.start()
        else state.stars.stop()
      })
      state.io.observe(header)

      if (finePointer.matches && !reduceMotion.matches && !lowEnd) {
        const tick = () => {
          state.x += (state.tx - state.x) * 0.08
          state.y += (state.ty - state.y) * 0.08
          header.style.setProperty('--px', state.x.toFixed(4))
          header.style.setProperty('--py', state.y.toFixed(4))
          const settled = Math.abs(state.tx - state.x) < 0.001 && Math.abs(state.ty - state.y) < 0.001
          state.raf = settled ? 0 : requestAnimationFrame(tick)
        }
        state.onMove = event => {
          if (!state.visible) return
          state.tx = Math.max(-1, Math.min(1, event.clientX / innerWidth * 2 - 1))
          state.ty = Math.max(-1, Math.min(1, event.clientY / innerHeight * 2 - 1))
          if (!state.raf) state.raf = requestAnimationFrame(tick)
        }
        state.onLeave = () => {
          state.tx = 0; state.ty = 0
          if (!state.raf) state.raf = requestAnimationFrame(tick)
        }
        window.addEventListener('pointermove', state.onMove, { passive: true })
        document.documentElement.addEventListener('pointerleave', state.onLeave)
      }
      stage = state
    },

    onScroll() {
      if (stage && stage.scrolls) {
        const hy = Math.min(1, Math.max(0, scrollY / stage.height)).toFixed(3)
        if (hy !== stage.lastHy) {
          stage.lastHy = hy
          stage.header.style.setProperty('--hy', hy)
        }
      }
      if (innerDepth && innerDepth.onResize) {
        const sy = Math.min(1, Math.max(0, scrollY / innerDepth.height)).toFixed(3)
        if (sy !== innerDepth.lastSy) {
          innerDepth.lastSy = sy
          innerDepth.header.style.setProperty('--sy', sy)
        }
      }
    },

    unmount() {
      bindTilt(false)
      if (innerDepth) {
        if (innerDepth.onResize) window.removeEventListener('resize', innerDepth.onResize)
        innerDepth.header.classList.remove('mk-inner-staged')
        innerDepth.header.style.removeProperty('--sy')
        innerDepth.header.querySelectorAll('.mk-hero-fx, .mk-hero-front').forEach(n => n.remove())
        innerDepth = null
      }
      if (stage) {
        stage.dead = true
        cancelAnimationFrame(stage.raf)
        stage.stars?.destroy()
        stage.io.disconnect()
        document.removeEventListener('visibilitychange', stage.onVis)
        window.removeEventListener('resize', stage.onResize)
        if (stage.onMove) {
          window.removeEventListener('pointermove', stage.onMove)
          document.documentElement.removeEventListener('pointerleave', stage.onLeave)
        }
        const h = stage.header
        h.classList.remove('mk-staged', 'mk-go', 'mk-offscreen', 'mk-mobile-loading')
        for (const p of ['--px', '--py', '--hy', '--sy']) h.style.removeProperty(p)
        h.querySelectorAll('.mk-hero-fx, .mk-hero-front').forEach(n => n.remove())
        stage = null
      }
    }
  }
})()

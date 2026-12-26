// Skin module: sky (晴空玻璃 v3「悬空玻璃天穹」)
(() => {
  'use strict'
  window.MK_SKINS = window.MK_SKINS || {}

  const SHORE = '<svg class="mk-shore" viewBox="0 0 1440 96" preserveAspectRatio="none" aria-hidden="true">' +
    '<path fill="currentColor" d="M0 52 C 180 30 340 70 540 52 S 900 26 1100 46 S 1340 64 1440 44 V96 H0Z"/>' +
    '<path fill="currentColor" d="M0 70 C 220 56 400 84 620 70 S 980 52 1200 66 S 1380 78 1440 66 V96 H0Z"/></svg>'

  let stage = null
  let innerDepth = null
  let rippleSvg = null
  let tiltFrame = 0
  let tiltEvent = null
  let tiltBound = false
  let curCtx = null

  function ensureRippleSvg() {
    if (rippleSvg) return
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
    svg.setAttribute('aria-hidden', 'true')
    svg.setAttribute('width', '0')
    svg.setAttribute('height', '0')
    svg.style.position = 'absolute'
    svg.innerHTML = '<filter id="mk-ripple" x="-5%" y="-20%" width="110%" height="140%">' +
      '<feTurbulence type="fractalNoise" baseFrequency="0.0015 0.11" numOctaves="1" seed="8" result="n">' +
      '<animate attributeName="baseFrequency" dur="10s" values="0.0015 0.11;0.0015 0.13;0.0015 0.11" repeatCount="indefinite"/>' +
      '</feTurbulence><feDisplacementMap in="SourceGraphic" in2="n" scale="9" xChannelSelector="R" yChannelSelector="A"/></filter>'
    document.body.append(svg)
    rippleSvg = svg
    rippleSvg.pauseAnimations()
  }

  function rippleMotion(on) {
    if (!rippleSvg || !curCtx) return
    if (on && !curCtx.reduceMotion.matches && !curCtx.lowEnd) rippleSvg.unpauseAnimations()
    else rippleSvg.pauseAnimations()
  }

  function applyTilt() {
    tiltFrame = 0
    const cover = tiltEvent?.target.closest?.('#recent-posts .post_cover')
    if (!cover) return
    const box = cover.getBoundingClientRect()
    const nx = (tiltEvent.clientX - box.left) / box.width
    const ny = (tiltEvent.clientY - box.top) / box.height
    cover.style.setProperty('--rx', ((nx - 0.5) * 8).toFixed(2))
    cover.style.setProperty('--ry', ((0.5 - ny) * 6).toFixed(2))
    cover.style.setProperty('--mx', (nx * 100).toFixed(1) + '%')
    cover.style.setProperty('--my', (ny * 100).toFixed(1) + '%')
  }
  function onCoverMove(event) {
    if (!curCtx || !curCtx.finePointer.matches || curCtx.reduceMotion.matches) return
    tiltEvent = event
    if (!tiltFrame) tiltFrame = requestAnimationFrame(applyTilt)
  }
  function onCoverOut(event) {
    const cover = event.target.closest?.('#recent-posts .post_cover')
    if (!cover || cover.contains(event.relatedTarget)) return
    for (const name of ['--rx', '--ry', '--mx', '--my']) cover.style.removeProperty(name)
  }

  function bindTilt(on) {
    if (on && !tiltBound) {
      document.addEventListener('pointermove', onCoverMove, { passive: true })
      document.addEventListener('pointerout', onCoverOut, { passive: true })
      tiltBound = true
    } else if (!on && tiltBound) {
      document.removeEventListener('pointermove', onCoverMove)
      document.removeEventListener('pointerout', onCoverOut)
      if (tiltFrame) { cancelAnimationFrame(tiltFrame); tiltFrame = 0 }
      document.querySelectorAll('#recent-posts .post_cover').forEach(c => {
        for (const n of ['--rx', '--ry', '--mx', '--my']) c.style.removeProperty(n)
      })
      tiltBound = false
    }
  }

  window.MK_SKINS.sky = {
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

      if (!isTouch) {
        ensureRippleSvg()
        fx.firstChild.insertAdjacentHTML('beforeend', '<div class="mk-dusk"></div><div class="mk-caustics"><i></i><i></i></div>')
        const title = header.querySelector('#site-title')
        if (title) {
          const reflection = document.createElement('div')
          reflection.className = 'mk-reflection'
          reflection.textContent = title.textContent
          fx.firstChild.append(reflection)
        }
      } else {
        fx.firstChild.insertAdjacentHTML('beforeend', '<div class="mk-dusk"></div>')
      }

      const front = layer('mk-hero-front',
        (art.subject ? '<div class="mk-cam-front"><div class="mk-subject"></div></div>' : '') +
        SHORE + (isTouch ? '' : '<span class="mk-bokeh b2"></span><span class="mk-bokeh b3"></span>'))
      header.append(front)

      const ready = []
      const skyUrl = useSm && art.skySm ? art.skySm : art.sky
      const subjUrl = useSm && art.subjectSm ? art.subjectSm : art.subject
      if (skyUrl && subjUrl) {
        far.style.backgroundImage = `url("${skyUrl}")`
        front.querySelector('.mk-subject').style.backgroundImage = `url("${subjUrl}")`
        ready.push(decoded(skyUrl), decoded(subjUrl))
      } else {
        far.style.backgroundImage = `url("${useSm && art.fallbackSm ? art.fallbackSm : art.fallback}")`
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

      state.onResize = () => { state.height = Math.max(1, header.offsetHeight) }
      window.addEventListener('resize', state.onResize, { passive: true })

      state.io = new IntersectionObserver(([entry]) => {
        state.visible = entry.isIntersecting
        header.classList.toggle('mk-offscreen', !entry.isIntersecting)
        rippleMotion(entry.isIntersecting)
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
      rippleMotion(false)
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
        stage.io.disconnect()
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

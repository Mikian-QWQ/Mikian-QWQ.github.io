// Skin module: paper (手账水彩 v3「立体纸艺绘本」)
(() => {
  'use strict'
  window.MK_SKINS = window.MK_SKINS || {}

  let stage = null
  let innerDepth = null
  let paperReady = false

  function rasterizePaperTile(cssVar, baseFill, alpha, lightColor, azimuth, elevation, surfaceScale) {
    const pad = 16
    const full = 256 + pad * 2
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${full}" height="${full}" viewBox="0 0 ${full} ${full}">` +
      `<filter id="p" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB">` +
      `<feTurbulence type="fractalNoise" baseFrequency="0.22" numOctaves="3" seed="17" stitchTiles="stitch" result="n"/>` +
      `<feDiffuseLighting in="n" lighting-color="${lightColor}" surfaceScale="${surfaceScale}" diffuseConstant="1.05">` +
      `<feDistantLight azimuth="${azimuth}" elevation="${elevation}"/>` +
      `</feDiffuseLighting></filter>` +
      `<rect width="${full}" height="${full}" filter="url(#p)"/></svg>`
    const img = new Image()
    img.onload = () => {
      try {
        const canvas = document.createElement('canvas')
        canvas.width = 256
        canvas.height = 256
        const g = canvas.getContext('2d')
        if (!g) return
        g.fillStyle = baseFill
        g.fillRect(0, 0, 256, 256)
        g.globalAlpha = alpha
        g.drawImage(img, pad, pad, 256, 256, 0, 0, 256, 256)
        canvas.toBlob(blob => {
          const url = blob ? URL.createObjectURL(blob) : canvas.toDataURL('image/png')
          document.documentElement.style.setProperty(cssVar, `url("${url}")`)
        }, 'image/png')
      } catch {}
    }
    img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg)
  }

  function ensurePaperTextures() {
    if (paperReady) return
    paperReady = true
    rasterizePaperTile('--mk-paper-tex-light', '#FFFFFF', 0.26, '#F4F9FC', 225, 68, 0.42)
    rasterizePaperTile('--mk-paper-tex-dark', '#808080', 0.18, '#E6DFD4', 315, 62, 0.36)
  }

  window.MK_SKINS.paper = {
    mount(ctx) {
      this.unmount()
      ensurePaperTextures()
      const { header, skin, layer, decoded, reduceMotion, finePointer, isTouch, lowEnd } = ctx
      if (!header) return

      if (!header.classList.contains('full_page')) {
        const fx = layer('mk-hero-fx', '<div class="mk-far"></div>')
        fx.firstChild.style.backgroundImage = header.style.backgroundImage
        header.prepend(fx)
        header.classList.add('mk-inner-staged')
        innerDepth = { header, height: Math.max(1, header.offsetHeight), lastSy: '', onResize: null }
        if (!reduceMotion.matches && !isTouch) {
          innerDepth.onResize = () => { innerDepth.height = Math.max(1, header.offsetHeight) }
          window.addEventListener('resize', innerDepth.onResize, { passive: true })
        }
        return
      }

      const art = skin.hero
      header.style.backgroundImage = `url("${art.fallback}")`

      const fx = layer('mk-hero-fx',
        '<div class="mk-book-stage"><div class="mk-book-rig">' +
          '<div class="mk-base-page"></div>' +
          '<div class="mk-sheet-bg"><div class="mk-hinge"><div class="mk-art"></div><div class="mk-bleed"></div><div class="mk-grain"></div></div></div>' +
          (art.subject ? '<div class="mk-sheet-subject"><div class="mk-hinge"><div class="mk-subject-art"></div></div></div>' : '') +
          '<div class="mk-lamp"></div>' +
        '</div></div>')
      header.prepend(fx)

      const front = layer('mk-hero-front',
        '<div class="mk-book-stage-front"><div class="mk-book-rig">' +
          '<span class="mk-bubble-chip c1"><i class="mk-hinge"></i></span>' +
          '<span class="mk-bubble-chip c2"><i class="mk-hinge"></i></span>' +
        '</div></div>')
      header.append(front)

      const bgEl = fx.querySelector('.mk-sheet-bg .mk-art')
      const ready = []
      if (art.bg && art.subject) {
        bgEl.style.backgroundImage = `url("${art.bg}")`
        fx.querySelector('.mk-subject-art').style.backgroundImage = `url("${art.subject}")`
        ready.push(decoded(art.bg), decoded(art.subject))
      } else {
        bgEl.style.backgroundImage = `url("${art.fallback}")`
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

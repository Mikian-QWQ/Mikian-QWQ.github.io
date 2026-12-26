// Skin module: rhine (莱茵生命 v2「白昼影棚雕塑 / 极夜封锁」)
// Lazily loads /js/skins/rhine-stage.js (240-fin high-contrast ∞ sculpture + DEFORM magnetic ripple + hold-to-morph unwind).
(() => {
  'use strict'
  window.MK_SKINS = window.MK_SKINS || {}

  const SECTORS = [
    { id: 'CMPT.CTRL', label: '刷题记录', u: 0.08, href: '/categories/刷题记录/' },
    { id: 'ORIG.ART', label: '算法竞赛', u: 0.19, href: '/categories/算法竞赛/' },
    { id: 'STRU.BIO', label: '算法笔记', u: 0.42, href: '/categories/算法笔记/' },
    { id: 'ENG.SEC', label: 'Java与课程', u: 0.62, href: '/categories/Java与课程/' },
    { id: 'SCI.INV', label: '随笔', u: 0.85, href: '/categories/随笔/' }
  ]

  const HOLD_MS = 1000
  const MOVE_TOLERANCE = 16
  const RING_RADIUS = 45
  const RING_CIRC = 2 * Math.PI * RING_RADIUS
  const HALF_ARC = RING_CIRC / 2
  const PULSE_FIRST_MS = 320
  const PULSE_MIN_MS = 170
  const ROLLBACK_MS = 180

  let stage = null
  let innerDepth = null
  let stageLoadPromise = null
  let tiltFrame = 0
  let tiltEvent = null
  let tiltBound = false
  let curCtx = null

  function loadRhineStageModule() {
    if (window.MK_RHINE_STAGE) return Promise.resolve(window.MK_RHINE_STAGE)
    if (stageLoadPromise) return stageLoadPromise
    stageLoadPromise = new Promise((resolve, reject) => {
      const s = document.createElement('script')
      s.src = '/js/skins/rhine-stage.js'
      s.async = true
      s.onload = () => {
        if (window.MK_RHINE_STAGE) resolve(window.MK_RHINE_STAGE)
        else reject(new Error('MK_RHINE_STAGE not registered'))
      }
      s.onerror = err => {
        stageLoadPromise = null
        reject(err)
      }
      document.head.appendChild(s)
    })
    return stageLoadPromise
  }

  function applyTilt() {
    tiltFrame = 0
    const plate = tiltEvent?.target.closest?.('#recent-posts .recent-post-item')
    if (!plate) return
    const box = plate.getBoundingClientRect()
    const nx = (tiltEvent.clientX - box.left) / box.width
    const ny = (tiltEvent.clientY - box.top) / box.height
    plate.style.setProperty('--rx', ((nx - 0.5) * 4.5).toFixed(2))
    plate.style.setProperty('--ry', ((0.5 - ny) * 3.5).toFixed(2))
  }

  function onPlateMove(event) {
    if (!curCtx || !curCtx.finePointer.matches || curCtx.reduceMotion.matches || curCtx.lowEnd) return
    tiltEvent = event
    if (!tiltFrame) tiltFrame = requestAnimationFrame(applyTilt)
  }

  function onPlateOut(event) {
    const plate = event.target.closest?.('#recent-posts .recent-post-item')
    if (!plate || plate.contains(event.relatedTarget)) return
    plate.style.removeProperty('--rx')
    plate.style.removeProperty('--ry')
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
        p.style.removeProperty('--rx')
        p.style.removeProperty('--ry')
      })
      tiltBound = false
    }
  }

  window.MK_SKINS.rhine = {
    mount(ctx) {
      this.unmount()
      curCtx = ctx
      const { header, layer, reduceMotion, finePointer, mobileScreen, isTouch, lowEnd } = ctx
      if (!isTouch) bindTilt(true)
      if (!header) return

      // Post & inner page headers: preserve each post's cover image with zero ghosting & zero grid overlap
      if (!header.classList.contains('full_page')) {
        const fx = layer('mk-hero-fx', '<div class="mk-cam"><div class="mk-far"></div></div>')
        const far = fx.querySelector('.mk-far')
        far.style.backgroundImage = header.style.backgroundImage
        header.prepend(fx)
        header.classList.add('mk-inner-staged')
        innerDepth = { header, height: Math.max(1, header.offsetHeight), lastSy: '', onResize: null }
        if (!reduceMotion.matches && !isTouch) {
          innerDepth.onResize = () => { innerDepth.height = Math.max(1, header.offsetHeight) }
          window.addEventListener('resize', innerDepth.onResize, { passive: true })
        }
        return
      }

      const guidesSvg =
        '<svg class="mk-rhine-guides" viewBox="0 0 1200 570" preserveAspectRatio="xMidYMid meet" aria-hidden="true">' +
          '<g stroke="currentColor" stroke-width="1" fill="none" opacity="0.13">' +
            '<line x1="600" y1="22" x2="600" y2="548" stroke-dasharray="2 6" />' +
            '<line x1="72" y1="285" x2="1128" y2="285" stroke-dasharray="2 6" />' +
            '<circle cx="385" cy="285" r="215" stroke-dasharray="3 9" />' +
            '<circle cx="815" cy="285" r="215" stroke-dasharray="3 9" />' +
            '<path d="M96 42 h14 M103 35 v14 M1090 42 h14 M1097 35 v14 M96 528 h14 M103 521 v14 M1090 528 h14 M1097 521 v14" opacity="0.7" />' +
          '</g>' +
        '</svg>'

      const fx = layer(
        'mk-hero-fx',
        '<div class="mk-rhine-cyc"></div>' +
        '<div class="mk-rhine-cyc-dark"></div>' +
        guidesSvg +
        '<div class="mk-rhine-spine"></div>' +
        '<div class="mk-rhine-rail"></div>' +
        '<div class="mk-rhine-canvas"></div>' +
        '<div class="mk-rhine-hud">' +
          '<svg class="mk-rhine-svg" aria-hidden="true">' +
            '<polyline class="mk-rh-sec-line" fill="none" stroke="var(--ink)" stroke-opacity="0.46" stroke-width="1" />' +
            '<circle class="mk-rh-sec-ring" r="6" fill="none" stroke="var(--rhine-orange)" stroke-opacity="0.78" stroke-width="1" />' +
            '<circle class="mk-rh-sec-dot" r="2.5" fill="var(--rhine-orange)" />' +
            '<polyline class="mk-rh-lo-line" fill="none" stroke="var(--ink)" stroke-opacity="0.34" stroke-width="1" />' +
            '<circle class="mk-rh-lo-ring" r="5" fill="none" stroke="var(--ink)" stroke-opacity="0.42" stroke-width="1" />' +
            '<circle class="mk-rh-lo-dot" r="2" fill="var(--rhine-sig)" />' +
          '</svg>' +
          '<div class="mk-rhine-tag is-upper"><b class="mk-rh-sec-code">ORIG.ART // 算法竞赛</b><small class="mk-rh-sec-sub">240-FIN GERONO · HOLD CENTER 1S FOR DNA</small></div>' +
          '<div class="mk-rhine-tag is-lower"><b>GENOME PORTAL // STANDBY</b><small>MOVE POINTER TO RIPPLE · CLICK TO PULSE</small></div>' +
        '</div>' +
        '<div class="mk-rhine-vignette"></div>'
      )
      header.prepend(fx)

      const sectorButtons = SECTORS.map((s, idx) =>
        `<a class="mk-rhine-sector-chip${idx === 1 ? ' is-active' : ''}" href="${s.href}" data-sector-idx="${idx}" data-sector-u="${s.u}">` +
          `<span class="mk-rh-chip-code">${s.id}</span>` +
          `<span class="mk-rh-chip-name">${s.label}</span>` +
        '</a>'
      ).join('')

      const front = layer(
        'mk-hero-front',
        '<div class="mk-rhine-cut" aria-hidden="true"></div>' +
        '<div class="mk-rhine-center-anchor">' +
          '<button type="button" id="rhine-rotate-hit" class="mk-rhine-hold-hit" aria-label="长按 1 秒解旋进入 Rhine OS DNA 双螺旋基因档案">' +
            '<svg id="rhine-hold-ring" class="mk-rhine-hold-ring" viewBox="0 0 94 94" aria-hidden="true">' +
              `<circle class="mk-hold-track" cx="47" cy="47" r="${RING_RADIUS}" fill="none" />` +
              `<circle class="mk-hold-sweep mk-hold-cw" cx="47" cy="47" r="${RING_RADIUS}" fill="none" stroke-dasharray="${HALF_ARC.toFixed(2)} ${RING_CIRC.toFixed(2)}" stroke-dashoffset="${HALF_ARC.toFixed(2)}" transform="rotate(-90 47 47)" />` +
              `<circle class="mk-hold-sweep mk-hold-ccw" cx="47" cy="47" r="${RING_RADIUS}" fill="none" stroke-dasharray="${HALF_ARC.toFixed(2)} ${RING_CIRC.toFixed(2)}" stroke-dashoffset="${HALF_ARC.toFixed(2)}" transform="translate(94 0) scale(-1 1) rotate(-90 47 47)" />` +
            '</svg>' +
            '<span class="mk-rhine-pill">' +
              '<span class="mk-rhine-pill-row"><i></i><span class="mk-rhine-pill-text">RHINE LAB.LLC.</span></span>' +
              '<span class="mk-rhine-hold-hint">HOLD 1S -> DNA</span>' +
              '<span class="mk-rhine-pill-bar"></span>' +
            '</span>' +
          '</button>' +
        '</div>' +
        `<nav class="mk-rhine-sectors" aria-label="莱茵五科归档索引">${sectorButtons}</nav>` +
        '<a class="mk-rhine-os-entry" href="/rhine-os/?theme=light" aria-label="进入 Rhine Lab Archive OS 全屏三维终端">' +
          '<span class="mk-rhine-os-dot" aria-hidden="true"></span>' +
          '<span class="mk-rhine-os-copy">' +
            '<span class="mk-rhine-os-kicker">RHINE LAB // PORTAL</span>' +
            '<span class="mk-rhine-os-label">ENTER ARCHIVE OS <span class="mk-rhine-os-cn">// 全屏三维终端</span></span>' +
          '</span>' +
          '<span class="mk-rhine-os-arrow" aria-hidden="true">-&gt;</span>' +
        '</a>'
      )
      front.removeAttribute('aria-hidden')
      header.append(front)
      header.classList.add('mk-staged', 'mk-go')

      const osEntry = front.querySelector('.mk-rhine-os-entry')
      const getCurrentMode = () => (document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light')
      const syncEntryHref = () => {
        if (!osEntry) return
        osEntry.setAttribute('href', `/rhine-os/?theme=${getCurrentMode()}&v=3`)
      }
      syncEntryHref()

      const canvasHost = fx.querySelector('.mk-rhine-canvas')
      const upTag = fx.querySelector('.mk-rhine-tag.is-upper')
      const upCode = fx.querySelector('.mk-rh-sec-code')
      const loTag = fx.querySelector('.mk-rhine-tag.is-lower')
      const secLine = fx.querySelector('.mk-rh-sec-line')
      const secRing = fx.querySelector('.mk-rh-sec-ring')
      const secDot = fx.querySelector('.mk-rh-sec-dot')
      const loLine = fx.querySelector('.mk-rh-lo-line')
      const loRing = fx.querySelector('.mk-rh-lo-ring')
      const loDot = fx.querySelector('.mk-rh-lo-dot')

      const centerAnchor = front.querySelector('.mk-rhine-center-anchor')
      const holdHit = front.querySelector('#rhine-rotate-hit')
      const holdRing = front.querySelector('#rhine-hold-ring')
      const holdSweeps = front.querySelectorAll('.mk-hold-sweep')
      const holdBar = front.querySelector('.mk-rhine-pill-bar')
      const pillText = front.querySelector('.mk-rhine-pill-text')
      const sectorNav = front.querySelector('.mk-rhine-sectors')

      const state = {
        header,
        dead: false,
        visible: true,
        height: Math.max(1, header.offsetHeight),
        lastHy: '',
        gl: null,
        scrolls: !reduceMotion.matches && !lowEnd && !isTouch,
        holdPress: null,
        holdRollbackFrame: 0,
        unwindFrame: 0,
        navTimer: 0,
        ro: null
      }

      const setArc = progress => {
        const p = Math.min(1, Math.max(0, progress))
        const off = (HALF_ARC * (1 - p)).toFixed(2)
        holdSweeps.forEach(el => { el.style.strokeDashoffset = off })
        if (holdBar) holdBar.style.transform = `scaleX(${p.toFixed(4)})`
      }

      const clearPreviewUnwind = fromProgress => {
        cancelAnimationFrame(state.unwindFrame)
        state.unwindFrame = 0
        if (!fromProgress || reduceMotion.matches || document.hidden) {
          state.gl?.setPreviewUnwind(0)
          return
        }
        const t0 = performance.now()
        const step = now => {
          if (state.dead) return
          const p = Math.min(1, Math.max(0, (now - t0) / ROLLBACK_MS))
          state.gl?.setPreviewUnwind(fromProgress * Math.pow(1 - p, 3))
          if (p < 1) state.unwindFrame = requestAnimationFrame(step)
        }
        state.unwindFrame = requestAnimationFrame(step)
      }

      const rollbackRing = progress => {
        cancelAnimationFrame(state.holdRollbackFrame)
        state.holdRollbackFrame = 0
        if (!holdRing || reduceMotion.matches || progress <= 0.001) {
          setArc(0)
          holdRing?.removeAttribute('data-active')
          if (pillText) pillText.textContent = 'RHINE LAB.LLC.'
          return
        }
        const t0 = performance.now()
        const step = now => {
          if (state.dead) return
          const p = Math.min(1, Math.max(0, (now - t0) / ROLLBACK_MS))
          const eased = 1 - Math.pow(1 - p, 2)
          setArc(progress * (1 - eased))
          if (p < 1) {
            state.holdRollbackFrame = requestAnimationFrame(step)
          } else {
            setArc(0)
            holdRing.removeAttribute('data-active')
            if (pillText) pillText.textContent = 'RHINE LAB.LLC.'
          }
        }
        state.holdRollbackFrame = requestAnimationFrame(step)
      }

      const cancelHold = () => {
        if (!state.holdPress) return
        const { frame, progress, completed } = state.holdPress
        cancelAnimationFrame(frame)
        state.holdPress = null
        holdHit?.classList.remove('is-holding')
        if (!completed) {
          clearPreviewUnwind(progress)
          rollbackRing(progress)
        }
      }

      const completeHold = () => {
        if (!state.holdPress || state.holdPress.completed) return
        state.holdPress.completed = true
        holdHit?.classList.remove('is-holding')
        holdHit?.classList.add('is-launching')
        if (pillText) pillText.textContent = 'GENOME // OPEN'
        state.gl?.setPreviewUnwind(1)
        state.gl?.triggerPulse(Math.PI * 0.5, 1.25)
        state.gl?.triggerPulse(Math.PI * 1.5, 1.25)
        const targetUrl = `/rhine-os/?theme=${getCurrentMode()}&form=dna&v=3`
        state.navTimer = window.setTimeout(() => {
          if (!state.dead) {
            state.gl?.dispose()
            state.gl = null
            window.location.assign(targetUrl)
          }
        }, reduceMotion.matches ? 40 : 340)
      }

      const tickHold = now => {
        const press = state.holdPress
        if (!press || state.dead) return
        const progress = Math.min(1, (now - press.startedAt) / HOLD_MS)
        press.progress = progress
        if (!press.reduced) {
          setArc(progress)
          state.gl?.setPreviewUnwind(progress * 0.85)
          if (now >= press.nextPulse) {
            state.gl?.triggerPulse(undefined, 0.72 + progress * 0.45)
            press.nextPulse = now + (PULSE_FIRST_MS - (PULSE_FIRST_MS - PULSE_MIN_MS) * progress)
          }
        }
        if (progress < 1) {
          press.frame = requestAnimationFrame(tickHold)
          return
        }
        completeHold()
      }

      state.onHoldDown = event => {
        if (event.button !== 0 || !event.isPrimary || state.holdPress || state.navTimer) return
        event.stopPropagation()
        try { holdHit.setPointerCapture(event.pointerId) } catch {}
        cancelAnimationFrame(state.holdRollbackFrame)
        state.holdRollbackFrame = 0
        clearPreviewUnwind(0)
        const startedAt = performance.now()
        const reduced = reduceMotion.matches
        state.holdPress = {
          id: event.pointerId,
          x: event.clientX,
          y: event.clientY,
          startedAt,
          progress: 0,
          frame: 0,
          reduced,
          completed: false,
          nextPulse: startedAt + PULSE_FIRST_MS
        }
        holdHit.classList.add('is-holding')
        if (pillText) pillText.textContent = 'GENOME'
        if (!reduced) {
          setArc(0)
          holdRing?.setAttribute('data-active', '')
        }
        state.holdPress.frame = requestAnimationFrame(tickHold)
      }

      state.onHoldMove = event => {
        const press = state.holdPress
        if (!press || press.id !== event.pointerId) return
        if (Math.hypot(event.clientX - press.x, event.clientY - press.y) > MOVE_TOLERANCE) {
          cancelHold()
        }
      }

      state.onHoldEnd = event => {
        const press = state.holdPress
        if (!press || press.id !== event.pointerId) return
        if (
          event.type === 'pointerup' &&
          performance.now() - press.startedAt >= HOLD_MS &&
          Math.hypot(event.clientX - press.x, event.clientY - press.y) <= MOVE_TOLERANCE
        ) {
          completeHold()
        } else {
          cancelHold()
        }
      }

      state.onHoldContext = event => event.preventDefault()
      state.onWindowBlur = () => cancelHold()

      if (holdHit) {
        holdHit.addEventListener('pointerdown', state.onHoldDown)
        holdHit.addEventListener('pointermove', state.onHoldMove)
        holdHit.addEventListener('pointerup', state.onHoldEnd)
        holdHit.addEventListener('pointercancel', state.onHoldEnd)
        holdHit.addEventListener('lostpointercapture', state.onHoldEnd)
        holdHit.addEventListener('contextmenu', state.onHoldContext)
      }
      window.addEventListener('blur', state.onWindowBlur)

      // Size center hold disc cleanly (min 126px so pill never crowds ring)
      if (typeof ResizeObserver !== 'undefined' && holdHit) {
        state.ro = new ResizeObserver(([entry]) => {
          const cr = entry.contentRect
          const d = Math.max(126, Math.min(168, Math.min(cr.width, cr.height) * 0.22))
          holdHit.style.setProperty('--rhine-hold-diameter', `${d.toFixed(0)}px`)
        })
        state.ro.observe(header)
      }

      // Sector navigation hover -> move 6-fin orange cluster & snap SVG elbow callout
      state.onSectorOver = event => {
        const chip = event.target.closest('.mk-rhine-sector-chip')
        if (!chip) return
        const idx = Number(chip.dataset.sectorIdx)
        const sec = SECTORS[idx]
        if (!sec) return
        sectorNav.querySelectorAll('.mk-rhine-sector-chip').forEach((el, i) => {
          el.classList.toggle('is-active', i === idx)
        })
        if (upCode) upCode.textContent = `${sec.id} // ${sec.label}`
        state.gl?.setActiveSectorU(sec.u)
        state.gl?.triggerPulse(sec.u * Math.PI * 2, 0.7)
      }
      sectorNav?.addEventListener('pointerover', state.onSectorOver)
      sectorNav?.addEventListener('focusin', state.onSectorOver)

      const updateHudProjection = proj => {
        if (state.dead) return
        if (centerAnchor && proj.center.visible) {
          centerAnchor.style.transform = `translate3d(${proj.center.x.toFixed(1)}px, ${proj.center.y.toFixed(1)}px, 0) translate(-50%, -50%)`
        }
        const showLines = header.offsetWidth >= 900
        if (!showLines) {
          if (secLine) secLine.setAttribute('points', '')
          if (loLine) loLine.setAttribute('points', '')
          return
        }
        const hRect = header.getBoundingClientRect()
        if (upTag && secLine && secRing && secDot && proj.sector.visible) {
          const r = upTag.getBoundingClientRect()
          const sx = r.right - hRect.left
          const ex = r.left - hRect.left + 14
          const ey = r.bottom - hRect.top + 6
          secLine.setAttribute('points', `${sx.toFixed(1)},${ey.toFixed(1)} ${ex.toFixed(1)},${ey.toFixed(1)} ${proj.sector.x.toFixed(1)},${proj.sector.y.toFixed(1)}`)
          secRing.setAttribute('cx', proj.sector.x.toFixed(1))
          secRing.setAttribute('cy', proj.sector.y.toFixed(1))
          secDot.setAttribute('cx', proj.sector.x.toFixed(1))
          secDot.setAttribute('cy', proj.sector.y.toFixed(1))
        }
        if (loTag && loLine && loRing && loDot && proj.lower.visible) {
          const r = loTag.getBoundingClientRect()
          const sx = r.left - hRect.left - 8
          const ey = r.top - hRect.top + 8
          const ex = Math.min(sx - 20, proj.lower.x + 28)
          loLine.setAttribute('points', `${sx.toFixed(1)},${ey.toFixed(1)} ${ex.toFixed(1)},${ey.toFixed(1)} ${proj.lower.x.toFixed(1)},${proj.lower.y.toFixed(1)}`)
          loRing.setAttribute('cx', proj.lower.x.toFixed(1))
          loRing.setAttribute('cy', proj.lower.y.toFixed(1))
          loDot.setAttribute('cx', proj.lower.x.toFixed(1))
          loDot.setAttribute('cy', proj.lower.y.toFixed(1))
        }
      }

      loadRhineStageModule()
        .then(mod => {
          if (state.dead) return
          const isDark = getCurrentMode() === 'dark'
          state.gl = mod.create(canvasHost, {
            dark: isDark,
            reducedMotion: reduceMotion.matches,
            mobile: mobileScreen.matches,
            lowEnd,
            onFrame: updateHudProjection
          })
          state.gl.setActiveSectorU(SECTORS[1].u)
          state.gl.setPaused(!state.visible || document.hidden)
          state.gl.triggerPulse(Math.PI * 0.5, 0.85)
        })
        .catch(() => {
          // Graceful CSS cyclorama fallback if WebGL is unavailable
        })

      state.themeObserver = new MutationObserver(() => {
        syncEntryHref()
        if (!state.gl) return
        const isDark = getCurrentMode() === 'dark'
        state.gl.setDark(isDark)
        state.gl.triggerPulse(undefined, 0.95)
      })
      state.themeObserver.observe(document.documentElement, {
        attributes: true,
        attributeFilter: ['data-theme']
      })

      state.osEntry = osEntry
      state.onEntryClick = event => {
        syncEntryHref()
        if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return
        event.preventDefault()
        event.stopPropagation()
        state.gl?.dispose()
        state.gl = null
        window.location.assign(osEntry.getAttribute('href') || '/rhine-os/')
      }
      osEntry?.addEventListener('click', state.onEntryClick)

      state.onVis = () => {
        if (document.hidden) cancelHold()
        state.gl?.setPaused(document.hidden || !state.visible)
      }
      document.addEventListener('visibilitychange', state.onVis)

      state.onResize = () => {
        state.height = Math.max(1, header.offsetHeight)
        state.gl?.resize()
      }
      window.addEventListener('resize', state.onResize, { passive: true })

      state.io = new IntersectionObserver(([entry]) => {
        state.visible = entry.isIntersecting
        header.classList.toggle('mk-offscreen', !entry.isIntersecting)
        state.gl?.setPaused(!entry.isIntersecting || document.hidden)
      })
      state.io.observe(header)

      // Click anywhere on open Hero stage to inject bidirectional pulse waves
      state.onHeaderClick = event => {
        if (event.target.closest('a, button, #nav, #mk-skin-panel')) return
        state.gl?.triggerPulse(undefined, 1.0)
        if (isTouch) state.gl?.triggerPulse(Math.PI * 1.25, 0.85)
      }
      header.addEventListener('click', state.onHeaderClick)

      if (finePointer.matches && !reduceMotion.matches && !lowEnd) {
        state.onMove = event => {
          if (!state.visible || !state.gl) return
          const nx = Math.max(-0.5, Math.min(0.5, event.clientX / innerWidth - 0.5))
          const ny = Math.max(-0.5, Math.min(0.5, event.clientY / innerHeight - 0.5))
          state.gl.setPointer(nx, ny)
          state.gl.setPointerScreen(event.clientX, event.clientY)
        }
        state.onLeave = () => {
          state.gl?.setPointer(0, 0)
          state.gl?.setPointerScreen(null, null)
        }
        window.addEventListener('pointermove', state.onMove, { passive: true })
        document.documentElement.addEventListener('pointerleave', state.onLeave)
      }

      state.holdHit = holdHit
      state.sectorNav = sectorNav
      stage = state
    },

    onScroll() {
      if (stage && stage.scrolls) {
        const hy = Math.min(1, Math.max(0, scrollY / stage.height)).toFixed(3)
        if (hy !== stage.lastHy) {
          stage.lastHy = hy
          stage.header.style.setProperty('--hy', hy)
          stage.gl?.setScrollProgress(Number(hy))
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
        if (stage.holdPress) {
          cancelAnimationFrame(stage.holdPress.frame)
          stage.holdPress = null
        }
        cancelAnimationFrame(stage.holdRollbackFrame)
        cancelAnimationFrame(stage.unwindFrame)
        clearTimeout(stage.navTimer)
        stage.ro?.disconnect()
        stage.themeObserver?.disconnect()
        stage.io?.disconnect()
        document.removeEventListener('visibilitychange', stage.onVis)
        window.removeEventListener('resize', stage.onResize)
        window.removeEventListener('blur', stage.onWindowBlur)
        stage.header.removeEventListener('click', stage.onHeaderClick)
        if (stage.holdHit) {
          stage.holdHit.removeEventListener('pointerdown', stage.onHoldDown)
          stage.holdHit.removeEventListener('pointermove', stage.onHoldMove)
          stage.holdHit.removeEventListener('pointerup', stage.onHoldEnd)
          stage.holdHit.removeEventListener('pointercancel', stage.onHoldEnd)
          stage.holdHit.removeEventListener('lostpointercapture', stage.onHoldEnd)
          stage.holdHit.removeEventListener('contextmenu', stage.onHoldContext)
        }
        if (stage.sectorNav) {
          stage.sectorNav.removeEventListener('pointerover', stage.onSectorOver)
          stage.sectorNav.removeEventListener('focusin', stage.onSectorOver)
        }
        if (stage.osEntry && stage.onEntryClick) {
          stage.osEntry.removeEventListener('click', stage.onEntryClick)
        }
        if (stage.onMove) {
          window.removeEventListener('pointermove', stage.onMove)
          document.documentElement.removeEventListener('pointerleave', stage.onLeave)
        }
        stage.gl?.dispose()
        stage.gl = null
        const h = stage.header
        h.classList.remove('mk-staged', 'mk-go', 'mk-offscreen')
        h.style.removeProperty('--hy')
        h.querySelectorAll('.mk-hero-fx, .mk-hero-front').forEach(n => n.remove())
        stage = null
      }
    }
  }
})()

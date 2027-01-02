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
  const DIVE_MS = 620
  const IRIS_START_MS = 380
  const IRIS_SEAL_MS = 560
  const NAV_FALLBACK_MS = 30000
  const NAV_SIGNAL_TIMEOUT_MS = 60000
  const OS_VERSION = 4

  let stage = null
  let innerDepth = null
  let stageLoadPromise = null
  let prefetchStarted = false
  let tiltFrame = 0
  let tiltEvent = null
  let tiltBound = false
  let curCtx = null

  function loadRhineStageModule() {
    if (window.MK_RHINE_STAGE) return Promise.resolve(window.MK_RHINE_STAGE)
    if (stageLoadPromise) return stageLoadPromise
    stageLoadPromise = new Promise((resolve, reject) => {
      const s = document.createElement('script')
      // 首页舞台更新时递增版本号，避免 GitHub Pages 继续使用旧缓存。
      s.src = '/js/skins/rhine-stage.js?v=6'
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

  function buildOsUrl(mode, dna = false, ring = false) {
    return `/rhine-os/?theme=${mode}${dna ? '&form=dna' : ''}${ring ? '&via=ring' : ''}&v=${OS_VERSION}`
  }

  async function prefetchOsOnce(state) {
    if (prefetchStarted || navigator.connection?.saveData) return
    prefetchStarted = true
    try {
      if (!document.createElement('link').relList.supports('prefetch')) return
      state.prefetch = new AbortController()
      const response = await fetch('/rhine-os/index.html', { signal: state.prefetch.signal })
      if (!response.ok) return
      const doc = new DOMParser().parseFromString(await response.text(), 'text/html')
      if (state.dead || state.phase === 'suspended') return
      const seen = new Set(Array.from(document.querySelectorAll('link[rel="prefetch"]'), el => el.href))
      const entries = doc.querySelectorAll('script[type="module"][src], link[rel="modulepreload"][href], link[rel="stylesheet"][href]')
      for (const el of entries) {
        const url = new URL(el.getAttribute('src') || el.getAttribute('href'), response.url)
        if (url.origin !== location.origin || seen.has(url.href)) continue
        const link = document.createElement('link')
        link.rel = 'prefetch'
        link.href = url.href
        if (el.hasAttribute('crossorigin')) link.setAttribute('crossorigin', el.getAttribute('crossorigin'))
        document.head.appendChild(link)
        state.prefetchLinks.push(link)
        seen.add(url.href)
      }
    } catch {
      // Resource hints are optional and must never delay entry.
    }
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
        osEntry.setAttribute('href', buildOsUrl(getCurrentMode()))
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
        motionQuery: reduceMotion,
        phase: 'idle',
        stageGeneration: 0,
        switchPending: false,
        prefetch: null,
        prefetchLinks: [],
        ringEntry: false,
        iris: null,
        sealed: false,
        diveMs: 0,
        diveStartedAt: 0,
        launchMode: '',
        navFrame: 0,
        launchWidth: 0,
        hasHole: false,
        scrolls: !reduceMotion.matches && !lowEnd && !isTouch,
        holdPress: null,
        holdRollbackFrame: 0,
        unwindFrame: 0,
        navTimer: 0,
        unwatchNavigation: null,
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

      const releasePress = () => {
        const press = state.holdPress
        if (!press) return
        const { frame, id } = press
        cancelAnimationFrame(frame)
        state.holdPress = null
        if (holdHit?.hasPointerCapture(id)) holdHit.releasePointerCapture(id)
        holdHit?.classList.remove('is-holding')
      }

      const cancelHold = () => {
        if (state.phase !== 'holding') return
        const { progress, reduced } = state.holdPress
        state.phase = 'idle'
        releasePress()
        clearPreviewUnwind(reduced ? 0 : progress * 0.85)
        rollbackRing(document.hidden || reduced ? 0 : progress)
      }

      const clearNavigation = () => {
        clearTimeout(state.navTimer)
        state.navTimer = 0
        state.unwatchNavigation?.()
        state.unwatchNavigation = null
      }

      const resetEntryState = () => {
        const resume = state.phase === 'navigating' && state.sealed && !state.dead
        releasePress()
        clearNavigation()
        cancelAnimationFrame(state.navFrame)
        cancelAnimationFrame(state.unwindFrame)
        cancelAnimationFrame(state.holdRollbackFrame)
        state.navFrame = state.unwindFrame = state.holdRollbackFrame = 0
        state.iris?.remove()
        state.iris = null
        state.ringEntry = state.sealed = state.hasHole = false
        state.phase = 'idle'
        state.diveMs = 0
        state.gl?.setDive?.(0)
        state.gl?.setPreviewUnwind(0)
        if (resume) state.gl?.setPaused(!state.visible || document.hidden)
        header.classList.remove('mk-rhine-diving')
        holdHit?.classList.remove('is-launching', 'is-holding')
        holdRing?.removeAttribute('data-active')
        setArc(0)
        if (pillText) pillText.textContent = 'RHINE LAB.LLC.'
      }
      state.resetEntryState = resetEntryState

      const abortLaunch = () => {
        if (state.phase === 'holding') cancelHold()
        else if (state.phase === 'diving') resetEntryState()
      }
      state.abortLaunch = abortLaunch

      // Stopping a pending document can leave this page active without pagehide.
      // Only the matching signal identifies the attempt; navigateerror may be stale.
      const watchNavigation = url => {
        const navigation = window.navigation
        const target = new URL(url, location.href).href
        let signal
        const onCancel = () => {
          if (state.unwatchNavigation === unwatch) resetEntryState()
        }
        const onNavigate = event => {
          if (state.unwatchNavigation !== unwatch || event.destination?.url !== target || !event.signal?.addEventListener) return
          navigation.removeEventListener('navigate', onNavigate)
          signal = event.signal
          if (signal.aborted) return onCancel()
          signal.addEventListener('abort', onCancel, { once: true })
          // Allow slow documents more time, but even a valid signal can stay silent
          // after a dropped request or HTTP 204.
          clearTimeout(state.navTimer)
          state.navTimer = window.setTimeout(onCancel, NAV_SIGNAL_TIMEOUT_MS)
        }
        const unwatch = () => {
          navigation?.removeEventListener?.('navigate', onNavigate)
          signal?.removeEventListener('abort', onCancel)
        }
        state.unwatchNavigation = unwatch
        state.navTimer = window.setTimeout(onCancel, NAV_FALLBACK_MS)
        navigation?.addEventListener?.('navigate', onNavigate)
      }

      const commitNavigation = url => {
        if (state.dead || state.phase !== 'diving') return
        if (state.switchPending || document.hidden || getCurrentMode() !== state.launchMode) {
          resetEntryState()
          return
        }
        clearTimeout(state.navTimer)
        state.phase = 'navigating'
        // Keep the canvas for pagehide, but don't render behind an opaque cover on slow networks.
        if (state.sealed) state.gl?.setPaused(true)
        watchNavigation(url)
        try {
          window.location.assign(url)
        } catch {
          resetEntryState()
        }
      }

      const createIris = () => {
        const iris = document.createElement('div')
        iris.className = 'mk-rhine-iris'
        iris.setAttribute('aria-hidden', 'true')
        const ring = document.createElement('span')
        iris.appendChild(ring)
        document.body.appendChild(iris)
        if (!CSS.supports('background-image', 'radial-gradient(circle at 1px 1px, transparent 1px, black 2px)')) {
          iris.classList.add('is-fade-fallback')
        }
        // Measure the CSS 50vw / 50svh anchor once. Height-only resizes must not move it.
        const rect = ring.getBoundingClientRect()
        state.centerX = rect.left + rect.width / 2
        state.centerY = rect.top + rect.height / 2
        state.iris = iris
      }

      const sealIris = () => {
        if (state.sealed) return
        if (!state.iris) createIris()
        state.iris.classList.add('is-sealed')
        state.sealed = true
        // Give the browser a paint opportunity even if a long frame skipped the closing interval.
        state.navFrame = requestAnimationFrame(() => {
          state.navFrame = 0
          if (state.diveMs >= DIVE_MS) commitNavigation(buildOsUrl(state.launchMode, true, true))
        })
      }

      const finishDive = () => {
        if (state.phase !== 'diving') return
        state.diveMs = DIVE_MS
        sealIris()
        if (!state.navFrame) commitNavigation(buildOsUrl(state.launchMode, true, true))
      }

      const advanceDive = now => {
        if (state.phase !== 'diving' || !state.ringEntry) return
        state.diveMs = Math.max(0, now - state.diveStartedAt)
        state.gl.setDive(Math.min(1, state.diveMs / DIVE_MS))
      }

      const updateIris = proj => {
        if (state.diveMs >= DIVE_MS) return finishDive()
        if (proj.nearRisk || state.diveMs >= IRIS_SEAL_MS) return sealIris()
        if (state.sealed || state.diveMs < IRIS_START_MS) return
        if (!state.iris) createIris()
        if (proj.hole.visible) {
          const rect = canvasHost.getBoundingClientRect()
          state.holeX = rect.left + proj.hole.x * rect.width / proj.viewportWidth
          state.holeY = rect.top + proj.hole.y * rect.height / proj.viewportHeight
          state.hasHole = true
        }
        const t = (state.diveMs - IRIS_START_MS) / (IRIS_SEAL_MS - IRIS_START_MS)
        const q = t * t * (3 - 2 * t)
        const x = state.hasHole ? state.holeX * (1 - q) + state.centerX * q : state.centerX
        const y = state.hasHole ? state.holeY * (1 - q) + state.centerY * q : state.centerY
        const radius = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y)) + 2
        const style = state.iris.style
        style.setProperty('--iris-x', x + 'px')
        style.setProperty('--iris-y', y + 'px')
        style.setProperty('--iris-radius', radius * (1 - q) + 'px')
        style.setProperty('--iris-progress', q)
      }

      const enterDirectly = () => {
        state.ringEntry = false
        state.navTimer = window.setTimeout(() => commitNavigation(buildOsUrl(state.launchMode, true)), 40)
      }

      const completeHold = () => {
        if (state.phase !== 'holding') return
        state.phase = 'diving'
        state.launchMode = getCurrentMode()
        releasePress()
        holdHit?.classList.add('is-launching')
        if (pillText) pillText.textContent = 'GENOME // OPEN'
        if (reduceMotion.matches) return enterDirectly()
        setArc(1)
        state.gl?.setPreviewUnwind(1)
        state.gl?.triggerPulse(Math.PI * 0.5, 1.25)
        state.gl?.triggerPulse(Math.PI * 1.5, 1.25)
        if (!state.gl?.setDive) return enterDirectly()
        state.ringEntry = true
        state.diveStartedAt = performance.now()
        state.launchWidth = innerWidth
        header.classList.add('mk-rhine-diving')
        state.gl.setPointerScreen(null, null)
        state.navTimer = window.setTimeout(finishDive, 1000)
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
        if (event.button !== 0 || !event.isPrimary || state.phase !== 'idle' || state.switchPending) return
        state.phase = 'holding'
        prefetchOsOnce(state)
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
      state.onWindowBlur = abortLaunch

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
        if (state.phase === 'diving' && state.ringEntry) {
          updateIris(proj)
          return
        }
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

      const disposeStage = () => {
        state.stageGeneration++
        state.gl?.dispose()
        state.gl = null
        canvasHost.replaceChildren()
      }
      state.disposeStage = disposeStage

      const createStage = async () => {
        const generation = ++state.stageGeneration
        const onStageError = () => {
          if (generation !== state.stageGeneration) return
          if (state.phase === 'diving' && state.ringEntry) finishDive()
          disposeStage()
        }
        try {
          const mod = await loadRhineStageModule()
          if (state.dead || generation !== state.stageGeneration || !canvasHost.isConnected) return
          state.gl = mod.create(canvasHost, {
            dark: getCurrentMode() === 'dark',
            reducedMotion: reduceMotion.matches,
            mobile: mobileScreen.matches,
            lowEnd,
            onBeforeFrame: advanceDive,
            onStageError,
            onFrame: updateHudProjection
          })
          state.gl.setActiveSectorU(SECTORS[1].u)
          if (state.scrolls) state.gl.setScrollProgress(Math.min(1, Math.max(0, scrollY / state.height)))
          state.gl.setPaused(!state.visible || document.hidden)
          state.gl.triggerPulse(Math.PI * 0.5, 0.85)
        } catch {
          onStageError()
        }
      }
      createStage()

      state.themeObserver = new MutationObserver(() => {
        syncEntryHref()
        if (state.phase === 'diving' && state.launchMode !== getCurrentMode()) abortLaunch()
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
        if (state.phase === 'navigating') return
        resetEntryState()
        state.phase = 'diving'
        state.launchMode = getCurrentMode()
        commitNavigation(osEntry.getAttribute('href') || '/rhine-os/')
      }
      osEntry?.addEventListener('click', state.onEntryClick)

      const syncStagePause = () => {
        const covered = state.phase === 'navigating' && state.sealed
        state.gl?.setPaused(document.hidden || !state.visible || covered)
      }
      state.onVis = () => {
        if (document.hidden) abortLaunch()
        syncStagePause()
      }
      document.addEventListener('visibilitychange', state.onVis)

      state.onResize = () => {
        if (state.phase === 'diving' && state.ringEntry && Math.abs(innerWidth - state.launchWidth) > 2) abortLaunch()
        state.height = Math.max(1, header.offsetHeight)
        state.gl?.resize()
      }
      window.addEventListener('resize', state.onResize, { passive: true })

      state.onPageHide = () => {
        if (state.phase === 'navigating') clearNavigation()
        else resetEntryState()
        state.phase = 'suspended'
        state.prefetch?.abort()
        disposeStage()
      }
      state.onPageShow = event => {
        if (!event.persisted || state.dead || state.phase !== 'suspended' || !header.isConnected) return
        resetEntryState()
        syncEntryHref()
        state.height = Math.max(1, header.offsetHeight)
        const rect = header.getBoundingClientRect()
        state.visible = rect.bottom > 0 && rect.top < innerHeight
        header.classList.toggle('mk-offscreen', !state.visible)
        createStage()
      }
      state.onMotionChange = () => {
        state.scrolls = !reduceMotion.matches && !lowEnd && !isTouch
        if (state.phase === 'suspended' || state.phase === 'navigating') return
        if (state.phase === 'diving' && reduceMotion.matches) {
          resetEntryState()
          state.phase = 'diving'
          enterDirectly()
          return
        }
        resetEntryState()
        disposeStage()
        createStage()
      }
      window.addEventListener('pagehide', state.onPageHide)
      window.addEventListener('pageshow', state.onPageShow)
      reduceMotion.addEventListener('change', state.onMotionChange)

      state.io = new IntersectionObserver(([entry]) => {
        state.visible = entry.isIntersecting
        if (!state.visible) abortLaunch()
        header.classList.toggle('mk-offscreen', !entry.isIntersecting)
        syncStagePause()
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
          if (!state.visible || !state.gl || state.phase === 'diving') return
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

    onBeforeSkinSwitch() {
      if (!stage) return
      stage.switchPending = true
      stage.abortLaunch()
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
        stage.resetEntryState()
        stage.prefetch?.abort()
        stage.prefetchLinks.forEach(link => link.remove())
        window.removeEventListener('pagehide', stage.onPageHide)
        window.removeEventListener('pageshow', stage.onPageShow)
        stage.motionQuery.removeEventListener('change', stage.onMotionChange)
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
        stage.disposeStage()
        const h = stage.header
        h.classList.remove('mk-staged', 'mk-go', 'mk-offscreen')
        h.style.removeProperty('--hy')
        h.querySelectorAll('.mk-hero-fx, .mk-hero-front').forEach(n => n.remove())
        stage = null
      }
    }
  }
})()

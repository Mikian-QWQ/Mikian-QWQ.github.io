(() => {
  'use strict'

  // Butterfly's PJAX cleanup runs `typed && typed.destroy()` even when typed is off.
  if (!('typed' in window)) window.typed = null

  const find = selector => document.querySelector(selector)
  const each = (selector, fn) => document.querySelectorAll(selector).forEach(fn)
  const progress = document.createElement('div')
  progress.id = 'mk-progress'
  progress.setAttribute('aria-hidden', 'true')
  let frame = 0

  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)')
  const finePointer = matchMedia('(pointer: fine)')
  const mobileScreen = matchMedia('(max-width: 768px)')
  const lowEnd = (navigator.hardwareConcurrency || 8) <= 4

  const SKIN_LIST = window.MK_SKIN_LIST || []
  const DEFAULT_SKIN = window.MK_DEFAULT_SKIN || (SKIN_LIST[0]?.id ?? 'sky')
  let activeSkinId = document.documentElement.dataset.skin || DEFAULT_SKIN
  let activeModule = null
  let panel = null
  let openScrollY = 0
  let switchSeq = 0
  let syncingTheme = false

  function getSkin(id) {
    return SKIN_LIST.find(s => s.id === id) || SKIN_LIST[0]
  }

  function loadModeMap() {
    try { return JSON.parse(localStorage.getItem('mk-skin-modes') || '{}') || {} } catch { return {} }
  }

  function saveSkinMode(skinId, mode) {
    try {
      const map = loadModeMap()
      map[skinId] = mode
      localStorage.setItem('mk-skin-modes', JSON.stringify(map))
    } catch {}
  }

  function getSkinMode(skin) {
    const map = loadModeMap()
    const saved = map[skin.id]
    if (saved === 'light' || saved === 'dark') return saved
    return skin.defaultMode || 'light'
  }

  function layer(className, html = '') {
    const node = document.createElement('div')
    node.className = className
    node.setAttribute('aria-hidden', 'true')
    node.innerHTML = html
    return node
  }

  function decoded(url) {
    const img = new Image()
    img.src = url
    return img.decode().catch(() => {})
  }

  function ensureFonts(skin) {
    ;(skin.fonts || []).forEach(href => {
      if (document.querySelector(`link[href="${href}"]`)) return
      const l = document.createElement('link')
      l.rel = 'stylesheet'
      l.href = href
      document.head.appendChild(l)
    })
  }

  function applyThemeMode(mode, persist = true) {
    const skin = getSkin(activeSkinId)
    syncingTheme = true
    document.documentElement.dataset.theme = mode
    const meta = find('meta[name="theme-color"]')
    const col = skin?.themeColor?.[mode]
    if (meta && col) meta.setAttribute('content', col)
    try { window.btf?.saveToLocal?.set('theme', mode, 2) } catch {}
    if (persist && skin) saveSkinMode(skin.id, mode)
    syncingTheme = false
    updateModeButtons()
  }

  function detectInnerBannerKey() {
    const p = location.pathname.replace(/\/+$/, '') || '/'
    if (p === '/about') return 'about'
    if (p === '/archives' || p.startsWith('/archives/')) return 'archives'
    if (p === '/categories' || p.startsWith('/categories/')) return 'categories'
    if (p === '/tags' || p.startsWith('/tags/')) return 'tags'
    if (p === '/link') return 'link'
    return null
  }

  function syncPageContent(skin) {
    // Homepage subtitle
    const sub = find('#page-header.full_page #subtitle')
    if (sub && skin.subtitle) sub.textContent = skin.subtitle

    // Standard inner page banners
    const header = find('#page-header:not(.full_page)')
    const key = detectInnerBannerKey()
    if (header && key && skin.banners?.[key] && !header.classList.contains('not-top-img')) {
      header.style.backgroundImage = `url("${skin.banners[key]}")`
    }

    // 404 postcard / scene
    if (find('.type-404') && skin.error404) {
      const img = find('.type-404 .error-content .error-img img')
      const sub404 = find('.type-404 .error-content .error-info .error_subtitle')
      if (img && skin.error404.img) img.src = skin.error404.img
      if (sub404 && skin.error404.subtitle) sub404.textContent = skin.error404.subtitle
    }
  }

  function buildCtx(skin) {
    return {
      header: find('#page-header'),
      skin,
      reduceMotion,
      finePointer,
      mobileScreen,
      isTouch: mobileScreen.matches || !finePointer.matches,
      lowEnd,
      layer,
      decoded
    }
  }

  function mountActiveSkin() {
    const skin = getSkin(activeSkinId)
    if (!skin) return
    activeSkinId = skin.id
    document.documentElement.dataset.skin = skin.id
    ensureFonts(skin)
    syncPageContent(skin)
    const mod = window.MK_SKINS?.[skin.id]
    if (activeModule && activeModule !== mod) activeModule.unmount()
    activeModule = mod || null
    activeModule?.mount(buildCtx(skin))
    updateSwitcherUI()
  }

  function swapStylesheet(href) {
    const current = find('#mk-skin-css')
    if (current && current.getAttribute('href') === href) return Promise.resolve()
    return new Promise(resolve => {
      const next = document.createElement('link')
      next.rel = 'stylesheet'
      next.href = href
      let done = false
      const finish = () => {
        if (done) return
        done = true
        if (current) current.remove()
        next.id = 'mk-skin-css'
        resolve()
      }
      const timer = setTimeout(finish, 600)
      next.addEventListener('load', () => { clearTimeout(timer); finish() }, { once: true })
      next.addEventListener('error', () => { clearTimeout(timer); finish() }, { once: true })
      if (current) current.after(next)
      else document.head.appendChild(next)
    })
  }

  async function switchSkin(targetId, fromKeyboard = false) {
    const skin = getSkin(targetId)
    if (!skin) return
    if (skin.id === activeSkinId) {
      closePanel(fromKeyboard)
      return
    }
    const seq = ++switchSeq
    activeModule?.onBeforeSkinSwitch?.()
    ensureFonts(skin)
    await swapStylesheet(skin.css)
    if (seq !== switchSeq) return

    activeModule?.unmount()
    activeModule = null
    activeSkinId = skin.id
    document.documentElement.dataset.skin = skin.id
    try { localStorage.setItem('mk-skin', skin.id) } catch {}

    // Switch to this skin's remembered or signature default day/night mode
    applyThemeMode(getSkinMode(skin), false)
    syncPageContent(skin)

    const mod = window.MK_SKINS?.[skin.id]
    activeModule = mod || null
    activeModule?.mount(buildCtx(skin))
    updateSwitcherUI()
    onScroll()
    closePanel(fromKeyboard)
  }

  /* ---- Adaptive Navbar Switcher UI ------------------------------------- */
  function createPanel() {
    if (panel) return panel
    const el = document.createElement('div')
    el.id = 'mk-skin-panel'
    el.setAttribute('role', 'menu')
    el.setAttribute('aria-label', '选择站点主题')
    el.innerHTML =
      '<div class="mk-sw-head"><span>主题风格</span></div>' +
      '<div class="mk-sw-list">' +
      SKIN_LIST.map(s =>
        `<button type="button" class="mk-sw-item" role="menuitemradio" data-skin-id="${s.id}" aria-checked="false">` +
          `<span class="mk-sw-chip" style="background:${s.swatch}" aria-hidden="true"></span>` +
          `<span class="mk-sw-text"><span class="mk-sw-name">${s.name}</span><span class="mk-sw-desc">${s.tagline}</span></span>` +
          `<span class="mk-sw-mark" aria-hidden="true"></span>` +
        `</button>`
      ).join('') +
      '</div>' +
      '<div class="mk-sw-mode" role="group" aria-label="切换时段">' +
        '<button type="button" data-mode="light" aria-pressed="false"></button>' +
        '<button type="button" data-mode="dark" aria-pressed="false"></button>' +
      '</div>'

    el.addEventListener('click', event => {
      const item = event.target.closest('.mk-sw-item')
      if (item) {
        switchSkin(item.dataset.skinId, event.detail === 0)
        return
      }
      const modeBtn = event.target.closest('.mk-sw-mode button')
      if (modeBtn) {
        const nextMode = modeBtn.dataset.mode
        if (nextMode === 'dark' || nextMode === 'light') {
          applyThemeMode(nextMode, true)
        }
      }
    })

    document.body.append(el)
    panel = el
    return el
  }

  function installNavButton() {
    const menus = find('#nav #menus')
    if (!menus || find('#mk-skin-btn')) return
    const wrap = document.createElement('div')
    wrap.id = 'mk-skin-wrap'
    wrap.innerHTML =
      '<button type="button" id="mk-skin-btn" aria-haspopup="menu" aria-expanded="false" aria-controls="mk-skin-panel" aria-label="切换主题">' +
        '<span class="mk-sw-bead" aria-hidden="true"></span>' +
        '<span class="mk-sw-label"></span>' +
        '<svg class="mk-sw-caret" viewBox="0 0 10 10" fill="none" stroke="currentColor" stroke-width="1.35" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 3.6 L5 6.6 L8 3.6"/></svg>' +
      '</button>'
    menus.append(wrap)
    wrap.firstChild.addEventListener('click', event => {
      event.stopPropagation()
      togglePanel()
    })
  }

  function updateModeButtons() {
    if (!panel) return
    const skin = getSkin(activeSkinId)
    const curMode = document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light'
    const labels = skin?.modeLabels || { light: '浅色', dark: '深色' }
    const lightBtn = panel.querySelector('.mk-sw-mode button[data-mode="light"]')
    const darkBtn = panel.querySelector('.mk-sw-mode button[data-mode="dark"]')
    // Put each skin's signature default mode first (e.g. star shows 深夜 first, then 拂晓)
    const box = panel.querySelector('.mk-sw-mode')
    if (skin?.defaultMode === 'dark' && box && darkBtn && lightBtn) {
      box.prepend(darkBtn)
    } else if (box && lightBtn && darkBtn) {
      box.prepend(lightBtn)
    }
    if (lightBtn) {
      lightBtn.textContent = labels.light || '浅色'
      lightBtn.setAttribute('aria-pressed', String(curMode === 'light'))
    }
    if (darkBtn) {
      darkBtn.textContent = labels.dark || '深色'
      darkBtn.setAttribute('aria-pressed', String(curMode === 'dark'))
    }
  }

  function updateSwitcherUI() {
    const skin = getSkin(activeSkinId)
    const btn = find('#mk-skin-btn')
    if (btn && skin) {
      const shortName = skin.shortName || skin.name
      btn.querySelector('.mk-sw-label').textContent = shortName
      btn.setAttribute('aria-label', `${shortName}, switch theme (current: ${skin.name})`)
    }
    if (panel) {
      panel.querySelectorAll('.mk-sw-item').forEach(el => {
        el.setAttribute('aria-checked', String(el.dataset.skinId === activeSkinId))
      })
      updateModeButtons()
    }
  }

  function openPanel() {
    const p = createPanel()
    updateSwitcherUI()
    openScrollY = window.scrollY
    p.classList.add('open')
    find('#mk-skin-btn')?.setAttribute('aria-expanded', 'true')
  }

  function closePanel(restoreFocus = false) {
    if (!panel || !panel.classList.contains('open')) return
    panel.classList.remove('open')
    const btn = find('#mk-skin-btn')
    btn?.setAttribute('aria-expanded', 'false')
    if (restoreFocus) btn?.focus()
  }

  function togglePanel() {
    if (panel?.classList.contains('open')) closePanel()
    else openPanel()
  }

  /* ---- Shared Engineering (identical behavioral guardrails to A/B/C) --- */
  function syncTop() {
    if (window.scrollY <= 56) {
      find('#page-header')?.classList.remove('nav-fixed', 'nav-visible')
    }
  }

  let lastActiveTocHref = ''

  function syncActiveTocIntoView() {
    const tocContent = find('#body-wrap.post #aside-content .sticky_layout[data-mk-dock="toc"] #card-toc .toc-content')
    if (!tocContent) return
    const active = tocContent.querySelector('.toc-link.active')
    if (!active) return
    const href = active.getAttribute('href') || active.textContent || ''
    if (href === lastActiveTocHref) return
    lastActiveTocHref = href
    const cRect = tocContent.getBoundingClientRect()
    const aRect = active.getBoundingClientRect()
    if (aRect.top < cRect.top + 28 || aRect.bottom > cRect.bottom - 28) {
      const target = active.offsetTop - tocContent.clientHeight * 0.42
      tocContent.scrollTo({ top: Math.max(0, target), behavior: 'smooth' })
    }
  }

  function setupPostStickyDock() {
    lastActiveTocHref = ''
    const sticky = find('#body-wrap.post #aside-content .sticky_layout')
    if (!sticky) return
    const toc = sticky.querySelector('#card-toc')
    const extras = [...sticky.children].filter(el => el !== toc && !el.classList.contains('mk-toc-tabs'))
    if (!toc || extras.length === 0) {
      delete sticky.dataset.mkDock
      sticky.querySelector('.mk-toc-tabs')?.remove()
      return
    }
    sticky.dataset.mkDock = 'toc'
    if (sticky.querySelector('.mk-toc-tabs')) return

    const hasSeries = extras.some(el => el.classList.contains('card-post-series') || el.classList.contains('card-series'))
    const extraLabel = hasSeries ? '系列 · 推荐' : '相关文章'
    const tabs = document.createElement('div')
    tabs.className = 'mk-toc-tabs'
    tabs.setAttribute('role', 'tablist')
    tabs.setAttribute('aria-label', '侧边栏视图切换')
    tabs.innerHTML =
      '<button type="button" role="tab" data-dock-tab="toc" aria-selected="true">目录</button>' +
      `<button type="button" role="tab" data-dock-tab="extra" aria-selected="false">${extraLabel}</button>`

    tabs.addEventListener('click', event => {
      const btn = event.target.closest('button[data-dock-tab]')
      if (!btn) return
      const next = btn.dataset.dockTab
      if (next !== 'toc' && next !== 'extra') return
      sticky.dataset.mkDock = next
      tabs.querySelectorAll('button[data-dock-tab]').forEach(b => {
        b.setAttribute('aria-selected', String(b.dataset.dockTab === next))
      })
      if (next === 'extra') sticky.scrollTop = 0
    })

    sticky.prepend(tabs)
  }

  function updateProgress() {
    frame = 0
    syncTop()
    const range = document.documentElement.scrollHeight - innerHeight
    const ratio = range > 0 ? Math.min(1, Math.max(0, scrollY / range)) : 0
    progress.style.transform = 'scaleX(' + ratio + ')'
    if (panel?.classList.contains('open')) {
      const hd = find('#page-header')
      const navHidden = hd?.classList.contains('nav-fixed') && !hd.classList.contains('nav-visible')
      if (navHidden || Math.abs(scrollY - openScrollY) > 120) closePanel()
    }
    syncActiveTocIntoView()
    activeModule?.onScroll?.()
  }

  function onScroll() {
    syncTop()
    if (!frame) frame = requestAnimationFrame(updateProgress)
  }

  function control(selector, label) {
    each(selector, element => {
      element.setAttribute('role', 'button')
      element.setAttribute('aria-label', label)
      element.tabIndex = 0
      element.dataset.mkControl = ''
    })
  }

  function preparePage() {
    installNavButton()
    createPanel()
    mountActiveSkin()
    setupPostStickyDock()
    find('#content-inner').tabIndex = -1
    control('#search-button .search', '搜索文章')
    control('#toggle-menu', '打开导航菜单')
    control('.search-close-button', '关闭搜索')
    control('.highlight-tools .copy-button', '复制代码')
    control('.highlight-tools .expand', '折叠或展开代码')
    control('.code-expand-btn', '切换完整代码')
    control('#scroll-down', '浏览文章')
    find('.local-search-input input')?.setAttribute('aria-label', '搜索文章')
    each('#pagination a.extend.next', el => el.setAttribute('aria-label', 'Next page'))
    each('#pagination a.extend.prev', el => el.setAttribute('aria-label', 'Previous page'))
    each('#rightside button[title], a.social-icon[title]', el => {
      el.setAttribute('aria-label', el.title)
    })
    each('.menus_item a, #blog-info a', link => {
      if (link.pathname === location.pathname) link.setAttribute('aria-current', 'page')
      else link.removeAttribute('aria-current')
    })
    each('.article-title .sticky', el => {
      el.className = 'sticky'
      el.textContent = '置顶'
    })
    each('.flink-item-icon img, .post_cover img, #aside-content img', img => {
      img.loading = 'lazy'
      img.decoding = 'async'
    })
    each('.flink-item-icon img', img => {
      img.width = img.height = 56
      img.alt = ''
    })
    each('.highlight-tools .expand', el => {
      el.setAttribute('aria-expanded', !el.parentElement.classList.contains('closed'))
    })
    each('.code-expand-btn', el => el.setAttribute('aria-expanded', el.classList.contains('expand-done')))
    const info = find('.type-404 .error-content .error-info')
    if (info && !info.querySelector('a')) {
      const home = document.createElement('a')
      home.href = '/'
      home.textContent = '返回首页'
      info.append(home)
    }
    busuanziFallback()
    onScroll()
  }

  function busuanziFallback() {
    window.setTimeout(() => {
      each('#busuanzi_value_site_uv, #busuanzi_value_site_pv, #busuanzi_value_page_pv', element => {
        if (element.querySelector('.fa-spinner')) element.textContent = '—'
      })
    }, 4000)
  }

  function onKey(event) {
    const el = event.target
    if (event.key === 'Escape' && panel?.classList.contains('open')) {
      closePanel(true)
      return
    }
    if (panel?.classList.contains('open') && (event.key === 'ArrowDown' || event.key === 'ArrowUp')) {
      const items = [...panel.querySelectorAll('.mk-sw-item')]
      const idx = items.indexOf(document.activeElement)
      if (idx !== -1 || document.activeElement === find('#mk-skin-btn')) {
        event.preventDefault()
        const next = idx === -1
          ? (event.key === 'ArrowDown' ? 0 : items.length - 1)
          : (idx + (event.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length
        items[next]?.focus()
      }
      return
    }
    if (event.key === 'Escape' && find('#sidebar-menus.open')) {
      find('#menu-mask').click()
      find('#toggle-menu')?.focus()
    } else if (event.key === 'Escape' && el.closest('#local-search')) {
      find('#search-button .search')?.focus()
    } else if ((event.key === 'Enter' || event.key === ' ') && el.matches('[data-mk-control]')) {
      event.preventDefault()
      el.click()
    }
  }

  function onAction(event) {
    const el = event.target
    if (panel?.classList.contains('open') && !el.closest('#mk-skin-panel, #mk-skin-btn')) {
      closePanel()
    }
    if (el.closest('#toggle-menu')) find('#sidebar-menus.open a')?.focus()
    if (el.closest('.search-close-button, #search-mask')) find('#search-button .search')?.focus()
    if (el.closest('.highlight-tools .expand')) {
      el.setAttribute('aria-expanded', !el.parentElement.classList.contains('closed'))
    }
    const expand = el.closest('.code-expand-btn')
    if (expand) expand.setAttribute('aria-expanded', expand.classList.contains('expand-done'))
  }

  // Keep per-skin dark/light memory synced when Butterfly's own #darkmode button is clicked.
  const themeObserver = new MutationObserver(() => {
    if (syncingTheme) return
    const cur = document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light'
    saveSkinMode(activeSkinId, cur)
    const skin = getSkin(activeSkinId)
    const meta = find('meta[name="theme-color"]')
    const col = skin?.themeColor?.[cur]
    if (meta && col) meta.setAttribute('content', col)
    updateModeButtons()
  })

  // Public helper for debugging / future extensions
  window.mkTheme = {
    switch: switchSkin,
    mode: m => (m === 'dark' || m === 'light') && applyThemeMode(m, true),
    list: () => SKIN_LIST.map(s => s.id),
    current: () => activeSkinId
  }

  document.addEventListener('DOMContentLoaded', () => {
    const skip = document.createElement('a')
    skip.href = '#content-inner'
    skip.className = 'mk-skip'
    skip.textContent = '跳到正文'
    document.body.prepend(skip, progress)
    themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] })
    document.addEventListener('keydown', onKey)
    document.addEventListener('click', onAction)
    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', onScroll, { passive: true })
    document.addEventListener('pjax:send', () => {
      cancelAnimationFrame(frame)
      frame = 0
      closePanel()
      activeModule?.unmount()
      if (find('#sidebar-menus.open')) find('#menu-mask').click()
    })
    document.addEventListener('pjax:complete', () => queueMicrotask(preparePage))
    preparePage()
  }, { once: true })
})()

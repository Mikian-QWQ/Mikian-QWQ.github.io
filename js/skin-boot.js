// Synchronous head boot: locks saved skin + per-skin light/dark mode before first paint (zero FOUC).
(() => {
  'use strict'
  const DEFAULT_SKIN = 'sky'
  const DEFAULT_MODES = { sky: 'light', star: 'dark', paper: 'light', rhine: 'light' }
  const THEME_COLORS = {
    sky: { light: '#F6FAFD', dark: '#13222F' },
    star: { light: '#F3F5FC', dark: '#121830' },
    paper: { light: '#F9FBFA', dark: '#1E2833' },
    rhine: { light: '#E7E5E1', dark: '#0B0B0C' }
  }
  const FONTS = {
    star: ['https://unpkg.com/@fontsource/noto-serif-sc@5.2.5/500.css'],
    paper: ['https://unpkg.com/lxgw-wenkai-screen-webfont@1.1.0/style.css'],
    rhine: [
      'https://unpkg.com/@fontsource/montserrat@5.1.1/400.css',
      'https://unpkg.com/@fontsource/montserrat@5.1.1/700.css',
      'https://unpkg.com/@fontsource/montserrat@5.1.1/800.css'
    ]
  }

  let skin = DEFAULT_SKIN
  let modes = {}
  try {
    const saved = localStorage.getItem('mk-skin')
    if (saved && /^[a-z0-9_-]{1,24}$/i.test(saved)) skin = saved
    modes = JSON.parse(localStorage.getItem('mk-skin-modes') || '{}') || {}
  } catch {}

  const mode = modes[skin] === 'dark' || modes[skin] === 'light'
    ? modes[skin]
    : (DEFAULT_MODES[skin] || 'light')

  const root = document.documentElement
  root.dataset.skin = skin
  root.dataset.theme = mode

  const meta = document.querySelector('meta[name="theme-color"]')
  const color = THEME_COLORS[skin]?.[mode]
  if (meta && color) meta.setAttribute('content', color)

  try { window.btf?.saveToLocal?.set('theme', mode, 2) } catch {}

  if (skin !== DEFAULT_SKIN) {
    const link = document.getElementById('mk-skin-css')
    if (link) {
      root.classList.add('mk-skin-booting')
      const reveal = () => root.classList.remove('mk-skin-booting')
      const timer = setTimeout(reveal, 650)
      link.addEventListener('load', () => { clearTimeout(timer); reveal() }, { once: true })
      link.addEventListener('error', () => { clearTimeout(timer); reveal() }, { once: true })
      link.href = `/css/skins/${skin}.css`
    }
  }

  // Kick off skin display font download early if needed
  const fonts = FONTS[skin]
  if (fonts) {
    fonts.forEach(href => {
      if (document.querySelector(`link[href="${href}"]`)) return
      const l = document.createElement('link')
      l.rel = 'stylesheet'
      l.href = href
      document.head.appendChild(l)
    })
  }
})()

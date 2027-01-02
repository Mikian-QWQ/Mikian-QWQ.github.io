/* Declarative Theme Registry for Demo D
 *
 * Adding a future theme (e.g. "sakura"):
 *   1. Add /css/skins/sakura.css (Tokens + Identity + optional --sw-* switcher vars)
 *   2. Add /js/skins/sakura.js   (registers window.MK_SKINS.sakura = { mount, unmount, onScroll })
 *   3. Include <script defer src="/js/skins/sakura.js"></script> in _config.butterfly.yml
 *   4. Append one manifest object to window.MK_SKIN_LIST below.
 */
(() => {
  'use strict'

  window.MK_SKINS = window.MK_SKINS || {}
  window.MK_DEFAULT_SKIN = 'sky'

  window.MK_SKIN_LIST = [
    {
      id: 'sky',
      name: '晴空玻璃',
      shortName: '晴空',
      tagline: '悬空玻璃天穹 · 正午 / 黄昏',
      css: '/css/skins/sky.css',
      swatch: 'linear-gradient(135deg, #F6FAFD 0%, #9FD8FF 52%, #163A57 100%)',
      defaultMode: 'light',
      modeLabels: { light: '正午', dark: '黄昏' },
      themeColor: { light: '#F6FAFD', dark: '#13222F' },
      fonts: [],
      subtitle: '记录算法、代码与沿途风景。',
      hero: {
        fallback: '/img/145089401_p0_master1200.jpg',
        fallbackSm: '/img/145089401_p0_1200.jpg',
        sky: '/img/145089401_bg.jpg',
        subject: '/img/145089401_subject.png',
        skySm: '/img/145089401_bg_1200.jpg',
        subjectSm: '/img/145089401_subject_1200.png'
      },
      error404: {
        img: '/img/129206493_p0_master1200.jpg',
        subtitle: '找不到这一页了。'
      },
      banners: {
        about: '/img/129206493_p0_master1200.jpg',
        archives: '/img/137103134_p0_master1200.jpg',
        categories: '/img/130449885_p1_master1200.jpg',
        tags: '/img/44873217_p0_master1200.jpg',
        link: '/img/48889436_p0_master1200.jpg'
      }
    },
    {
      id: 'star',
      name: '星轨夜航',
      shortName: '星轨',
      tagline: '深空星图穹顶 · 深夜 / 拂晓',
      css: '/css/skins/star.css',
      swatch: 'linear-gradient(135deg, #121830 0%, #3E4E8C 55%, #8FD0FF 100%)',
      defaultMode: 'dark',
      modeLabels: { dark: '深夜', light: '拂晓' },
      themeColor: { light: '#F3F5FC', dark: '#121830' },
      fonts: [
        'https://unpkg.com/@fontsource/noto-serif-sc@5.2.5/500.css'
      ],
      subtitle: '写下每一次思考的轨迹。',
      hero: {
        fallback: '/img/139961146_p0_2400.jpg',
        fallbackSm: '/img/139961146_p0_1200.jpg',
        sky: '/img/139961146_bg.jpg',
        subject: '/img/139961146_subject.png',
        skySm: '/img/139961146_bg_1200.jpg',
        subjectSm: '/img/139961146_subject_1200.png'
      },
      error404: {
        img: '/img/39759178_p0_master1200.jpg',
        subtitle: '找不到这一页了。'
      },
      banners: {
        about: '/img/48319254_p0_master1200.jpg',
        archives: '/img/151090277_p0_master1200.jpg',
        categories: '/img/152069551_p0_master1200.jpg',
        tags: '/img/48889436_p0_master1200.jpg',
        link: '/img/44873217_p0_master1200.jpg'
      }
    },
    {
      id: 'paper',
      name: '手账水彩',
      shortName: '手账',
      tagline: '立体纸艺绘本 · 日光 / 夜灯',
      css: '/css/skins/paper.css',
      swatch: 'linear-gradient(135deg, #F9FBFA 0%, #BCE5FA 58%, #E8B4BE 100%)',
      defaultMode: 'light',
      modeLabels: { light: '冷白日光', dark: '夜灯书桌' },
      themeColor: { light: '#F9FBFA', dark: '#1E2833' },
      fonts: [
        'https://unpkg.com/lxgw-wenkai-screen-webfont@1.1.0/style.css'
      ],
      subtitle: '收集题解，也收集沿途的风景。',
      hero: {
        fallback: '/img/42947917_p0_master1200.jpg',
        bg: '/img/42947917_bg.jpg',
        subject: '/img/42947917_subject.png'
      },
      error404: {
        img: '/img/152689964_p0_master1200.jpg',
        subtitle: '这一页还没写。'
      },
      banners: {
        about: '/img/153193040_p0_master1200.jpg',
        archives: '/img/129206493_p0_master1200.jpg',
        categories: '/img/153193040_p0_master1200.jpg',
        tags: '/img/152689964_p0_master1200.jpg',
        link: '/img/133535742_p0_master1200.jpg'
      }
    },
    {
      id: 'rhine',
      name: '莱茵生命',
      shortName: '莱茵',
      tagline: '摄影棚无影墙 · 白昼 / 极夜',
      css: '/css/skins/rhine.css',
      swatch: 'linear-gradient(135deg, #E7E5E1 0%, #B9E432 48%, #111214 54%, #FF7B00 100%)',
      defaultMode: 'light',
      modeLabels: { light: '白昼影棚', dark: '极夜封锁' },
      themeColor: { light: '#E7E5E1', dark: '#0B0B0C' },
      fonts: [
        'https://unpkg.com/@fontsource/montserrat@5.1.1/400.css',
        'https://unpkg.com/@fontsource/montserrat@5.1.1/700.css',
        'https://unpkg.com/@fontsource/montserrat@5.1.1/800.css'
      ],
      subtitle: '欢迎访问莱茵生命内部资料档案。时代正等着你来改变。',
      error404: {
        img: '/img/139961146_p0_2400.jpg',
        subtitle: 'ACCESS DENIED // TARGET SPECIMEN NOT FOUND.'
      },
      banners: {
        about: '/img/129206493_p0_master1200.jpg',
        archives: '/img/137103134_p0_master1200.jpg',
        categories: '/img/130449885_p1_master1200.jpg',
        tags: '/img/44873217_p0_master1200.jpg',
        link: '/img/48889436_p0_master1200.jpg'
      }
    }
  ]
})()

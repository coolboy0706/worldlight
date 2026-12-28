// 皮肤：只换外观，功能不变。扩展页面和网页上的卡片共用这一份定义。
// 颜色顺序：页面底色、卡片、浅底、文字、次要文字、线条、强调色、强调色上的文字
(() => {
  const KEYS = ['page', 'card', 'soft', 'fg', 'sub', 'line', 'accent', 'on'];
  const colors = (list) => Object.fromEntries(list.split(' ').map((v, i) => [KEYS[i], v]));

  const SKINS = {
    default: { name: '经典', note: '靛蓝，清爽', preview: colors('#f4f6fa #ffffff #f8f9fc #20283a #6b7689 #e7ebf2 #5265c7 #ffffff'), previewDark: colors('#171b24 #202633 #252d3b #edf1fa #9aa6ba #303a4b #9ba9ff #171b24') },

    // 纸质词典：象牙纸、墨色、词条红，衬线字和细线，不用阴影
    paper: {
      name: '辞书', note: '像翻纸质词典',
      light: colors('#ebe8de #fbfaf4 #f2efe5 #23262d #66645b #d3cebd #9e2b25 #fffaf2'),
      dark: colors('#161513 #1f1e1b #282723 #ebe6da #a8a293 #3d3a33 #e58a7c #2a0f0b'),
      tones: ['#9e2b25', '#1f4e79', '#4b6b3a', '#8a5a12', '#6b3a6e', '#2f6266'],
      darkTones: ['#e58a7c', '#86b4e0', '#a9c795', '#d9ae66', '#c79bc9', '#86c2c4'],
      font: 'Georgia, "Iowan Old Style", "Songti SC", "STSong", "Noto Serif CJK SC", serif',
      css: `
        .card, .panel, .stat, .stat-card, .word-card, .word-detail, .menu-list, .explain, .review-button, .brand-mark { border-radius: 3px; box-shadow: none; }
        .button, .button-link, button.tab, .toolbar button, .actions button, .detail-ops button, footer button, .segments, .segments button, .send, .compose, .skin, select, input:not([type=checkbox]) { border-radius: 2px !important; }
        .page-head { padding-bottom: 14px; border-bottom: 3px double var(--line); }
        h1, .word-title, .detail-head h2, .answer-head h2, .title, .brand-copy b { font-family: Georgia, "Songti SC", "STSong", serif; letter-spacing: 0; }
        .word-card { background: var(--card); border-color: var(--line); border-top: 4px double var(--tone); }
        .word-card::before { display: none; }
        .word-card:hover { transform: translateY(-2px); box-shadow: 0 3px 0 var(--line); }
        .quiz, .detail-hero { background: var(--card); }
        .word-sound { border-radius: 2px; }
        .card:not(.ask) .head { border-bottom: 3px double var(--line); }
        .bar { border-radius: 3px; background: #23262d; }
        .bar button { border-radius: 2px; font-family: "Songti SC", "STSong", serif; }
        .bar button:hover { background: #9e2b25; }
      `,
    },

    // 松林：低饱和的绿，圆润，词卡是叶片形状
    forest: {
      name: '松林', note: '护眼的松绿',
      light: colors('#e2ece3 #f7faf6 #ecf3ec #1d2b22 #52675a #c9d9cb #2b6b4a #ffffff'),
      dark: colors('#0f1813 #17241c #1e2e24 #e0ebe3 #96ae9e #2b4033 #7fd0a0 #0b2416'),
      tones: ['#2b6b4a', '#1f6f73', '#5c6b22', '#7d5f28', '#3f6b8a', '#8a5240'],
      darkTones: ['#7fd0a0', '#72cccf', '#bccd72', '#dcb876', '#8fc0e0', '#e2a08c'],
      font: 'ui-rounded, "SF Pro Rounded", system-ui, "PingFang SC", "Microsoft YaHei", sans-serif',
      css: `
        .card, .panel, .stat, .stat-card, .explain, .review-button { border-radius: 20px; }
        .word-detail { border-radius: 28px 10px 28px 10px; }
        .word-card { border-radius: 30px 8px 30px 8px; background: color-mix(in srgb, var(--tone) 10%, var(--card)); }
        .word-card::before { top: auto; bottom: 0; left: auto; right: 24px; border-radius: 4px 4px 0 0; }
        .word-card:hover { border-radius: 8px 30px 8px 30px; }
        .button, .button-link, .toolbar button, .actions button, .detail-ops button, footer button, .segments, .segments button, input:not([type=checkbox]), select, .skin { border-radius: 12px !important; }
        .card:not(.ask) { border-radius: 22px 8px 22px 8px; }
        .bar { border-radius: 14px; background: #1f3a2b; }
        .bar button { border-radius: 11px; }
        .bar button:hover { background: #2f7a54; }
      `,
    },

    // 汽水：柠黄配钴蓝，粗描边和硬投影
    pop: {
      name: '汽水', note: '撞色，有活力',
      light: colors('#fff0a8 #ffffff #fff9dc #15151c #4d4d5c #15151c #2340d6 #ffffff'),
      dark: colors('#17172b #232340 #2d2d50 #f7f5ff #bcb8d8 #e9e6ff #ffd23f #17172b'),
      tones: ['#2340d6', '#c92d18', '#007a51', '#a35600', '#c2187a', '#6a2fd0'],
      darkTones: ['#7c96ff', '#ff7a66', '#3fe0a5', '#ffd23f', '#ff77c0', '#b794ff'],
      font: '"Avenir Next", "Trebuchet MS", system-ui, "PingFang SC", "Microsoft YaHei", sans-serif',
      css: `
        .card, .panel, .stat, .stat-card, .word-card, .word-detail, .menu-list, .review-button, .brand-mark { border: 2px solid var(--line); border-radius: 10px; box-shadow: 4px 4px 0 var(--line); }
        .explain, input:not([type=checkbox]), select, .segments, .compose { border: 2px solid var(--line); border-radius: 8px; }
        .button, .button-link, .toolbar button, .actions button, .detail-ops button, footer button, .send, .skin { border: 2px solid var(--line); border-radius: 8px !important; box-shadow: 2px 2px 0 var(--line); font-weight: 750; }
        .button:active, .button-link:active, .toolbar button:active, .actions button:active, footer button:active { transform: translate(2px, 2px); box-shadow: none; }
        .detail-ops button.danger { border-color: transparent; box-shadow: none; }
        h1, .word-title, .detail-head h2, .answer-head h2, .stat dd, .stat-card b { font-weight: 850; }
        .word-card { background: color-mix(in srgb, var(--tone) 16%, var(--card)); }
        .word-card::before { left: 0; width: 100%; height: 8px; border-radius: 0; border-bottom: 2px solid var(--line); }
        .word-card:hover { transform: translate(-2px, -2px); border-color: var(--line); box-shadow: 7px 7px 0 var(--line); }
        .word-card:hover::before { width: 100%; }
        .word-sound { border: 2px solid var(--line); }
        .quiz { border-top: 10px solid var(--tone, var(--accent)); background: var(--card); }
        .detail-hero { background: color-mix(in srgb, var(--tone) 18%, var(--card)); border-bottom: 2px solid var(--line); }
        .quiz .grade button { border: 2px solid var(--line); box-shadow: 3px 3px 0 var(--line); }
        .card:not(.ask) { border: 2px solid var(--line); }
        .bar { border: 2px solid #15151c; border-radius: 9px; background: #ffd23f; box-shadow: 3px 3px 0 #15151c; }
        .bar button { color: #15151c; font-weight: 750; }
        .bar button:hover { background: #2340d6; color: #fff; }
      `,
    },

    // 樱粉：柔和的粉，大圆角和胶囊按钮
    sakura: {
      name: '樱粉', note: '柔和的浅粉',
      light: colors('#fceaef #fffafb #fdf0f4 #3f2832 #86596b #f1d2dc #b93a66 #ffffff'),
      dark: colors('#201720 #2b1f2a #362734 #f7e7ee #c29cad #493442 #f49dbb #3a1022'),
      tones: ['#b93a66', '#8a4bb0', '#ae4560', '#5b64b8', '#a23f79', '#a34f30'],
      darkTones: ['#f49dbb', '#cfa3ee', '#ffa9ae', '#a9b2f5', '#eda0d0', '#f3b08f'],
      font: 'ui-rounded, "SF Pro Rounded", system-ui, "PingFang SC", "Microsoft YaHei", sans-serif',
      css: `
        .card, .panel, .stat, .stat-card, .word-card, .word-detail, .menu-list, .explain, .review-button { border-radius: 24px; }
        .card, .panel, .stat, .stat-card { box-shadow: 0 10px 28px color-mix(in srgb, var(--accent) 12%, transparent); }
        .button, .button-link, button.tab, .toolbar button, .actions button, .detail-ops button, footer button, .segments, .segments button, .toolbar input, .send, .skin { border-radius: 999px !important; }
        .word-card { background: radial-gradient(130px 110px at 100% 0, color-mix(in srgb, var(--tone) 26%, transparent), transparent), var(--card); border-color: var(--line); }
        .word-card::before { top: 12px; left: 20px; width: 6px; height: 6px; border-radius: 50%; }
        .word-card:hover::before { width: 22px; border-radius: 4px; }
        .word-card .context { border-left: 0; padding: 7px 10px; border-radius: 12px; background: color-mix(in srgb, var(--tone) 9%, transparent); }
        .quiz { border-radius: 30px; }
        .card:not(.ask) { border-radius: 24px; padding-left: 18px; padding-right: 18px; }
        .card:not(.ask) .head { margin-left: -18px; margin-right: -18px; padding-left: 18px; padding-right: 18px; }
        .bar { border-radius: 999px; background: #5a2f41; }
        .bar button { border-radius: 999px; padding: 7px 13px; }
        .bar button:hover { background: #b93a66; }
      `,
    },
  };

  const skinOf = (id) => (Object.hasOwn(SKINS, id) ? id : 'default');

  // scope: 'page' 是扩展自己的页面，'shadow' 是网页里的工具条和卡片
  function skinCss(id, scope) {
    const skin = SKINS[skinOf(id)];
    if (!skin.light) return ''; // 经典皮肤就是原样
    const shadow = scope === 'shadow';
    const tokens = (c, tones) => (shadow
      ? `--bg:${c.card}; --fg:${c.fg}; --sub:${c.sub}; --line:${c.line}; --accent:${c.accent}; --hover:${c.soft};`
      : `--bg:${c.page}; --card:${c.card}; --card-soft:${c.soft}; --fg:${c.fg}; --sub:${c.sub}; --line:${c.line}; --accent:${c.accent};
         --accent-strong:${c.accent}; --accent-soft:color-mix(in srgb, ${c.accent} 14%, ${c.card}); --on-accent:${c.on};
         --track:color-mix(in srgb, ${c.sub} 35%, ${c.card}); ${tones.map((t, i) => `--t${i + 1}:${t};`).join(' ')}`);
    const root = shadow ? ':host' : `:root[data-skin="${skinOf(id)}"]`;
    const vars = shadow ? '.card' : '&';
    const extra = shadow
      ? `.card { font-family: ${skin.font}; } .send, .send:hover, .q { color: ${skin.light.on}; }
         .card .explain { border: 0; border-top: 1px solid var(--line); border-radius: 0; box-shadow: none; }`
      : `body { font-family: ${skin.font}; background: var(--bg); }
         button.primary, .button.primary, .button-link.primary, footer .primary, .word-sound:hover { color: var(--on-accent); }`;
    const dark = shadow
      ? `.card { ${tokens(skin.dark, skin.darkTones)} } .send, .send:hover, .q { color: ${skin.dark.on}; }`
      : `& { ${tokens(skin.dark, skin.darkTones)} }`;
    return `${root} { ${vars} { ${tokens(skin.light, skin.tones)} } ${extra} ${skin.css} }
      @media (prefers-color-scheme: dark) { ${root} { ${dark} } }`;
  }

  globalThis.WL_SKINS = SKINS;
  globalThis.WL_skinOf = skinOf;
  globalThis.WL_skinCss = skinCss;

  // 扩展自己的页面：载入时套用，设置一改就跟着换
  if (!globalThis.chrome?.runtime?.id || !location.href.startsWith(chrome.runtime.getURL(''))) return;
  const style = document.createElement('style');
  const apply = (id) => {
    const skin = skinOf(id);
    document.documentElement.dataset.skin = skin;
    style.textContent = skinCss(skin, 'page');
    try { localStorage.setItem('wl-skin', skin); } catch {}
  };
  let cached = 'default';
  try { cached = localStorage.getItem('wl-skin') || cached; } catch {}
  apply(cached); // 先用上次的，避免闪一下默认样式
  document.head.append(style);
  chrome.storage.local.get('settings').then(({ settings }) => apply(settings?.skin));
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area === 'local' && changes.settings) apply(changes.settings.newValue?.skin);
  });
})();

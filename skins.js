// 皮肤：只换外观，功能不变。扩展页面和网页上的卡片共用这一份定义。
// 颜色顺序：页面底色、卡片、浅底、文字、次要文字、线条、强调色、强调色上的文字
(() => {
  const KEYS = ['page', 'card', 'soft', 'fg', 'sub', 'line', 'accent', 'on'];
  const colors = (list) => Object.fromEntries(list.split(' ').map((v, i) => [KEYS[i], v]));

  const SKINS = {
    default: {
      name:'经典', note:'蔚蓝海岸 · 白帆',
      light:colors('#edf3fa #ffffff #eff5fc #142f54 #49637e #c9d9e9 #1f5299 #ffffff'),
      dark:colors('#0c172c #152844 #1e3554 #eef6ff #b5c9e0 #314e70 #a7ccff #0e223d'),
      tones:['#21519a','#147172','#99521b','#ac4a42','#41688f','#715594'],
      darkTones:['#a7ccff','#81ddce','#ffbc83','#ffa498','#b2caee','#cdbbf2'],
      font:'"Avenir Next", "PingFang SC", "Microsoft YaHei", sans-serif',
      css:`
        .bar {background:#103366;align-items:center;box-shadow:0 5px 18px #09275038;border-radius:10px;padding:4px}
        .bar::before,.card .head::before {content:"";flex:none;width:15px;height:15px;margin:0 6px;clip-path:polygon(52% 0,52% 75%,0 75%,52% 0,64% 13%,100% 75%,64% 75%,64% 13%,52% 0,0 86%,100% 86%,80% 100%,18% 100%,0 86%);background:linear-gradient(#fff 75%,#ff9673 75%)}
        .card .head::before {background:var(--accent);margin:6px 0}
        .bar button:hover {background:#dbeaff;color:#113363}
        .card {border-radius:13px;box-shadow:0 12px 26px #0b24522e}
        .card .head {border-bottom:1px solid var(--line);padding-bottom:9px;margin-bottom:8px}
        .card .title {font-weight:750;letter-spacing:-.02em}
      `,
    },
    paper: {
      name:'辞书',note:'旧馆灯影 · 藏书',
      light:colors('#f1e8d6 #fffaf0 #f7efde #38251e #705748 #d7c7aa #812f29 #fff9e9'),
      dark:colors('#211915 #30241f #3b2b22 #fff2d9 #d5bfa6 #584334 #f1b67b #371b11'),
      tones:['#873126','#345c78','#4d633b','#91630e','#75516a','#356760'],
      darkTones:['#e58a7c','#91b7d3','#a9c795','#dfbd72','#c8a1bc','#89c8c1'],
      font:'Georgia,"Iowan Old Style","Songti SC","STSong","Noto Serif CJK SC",serif',
      css:`
        .card {border-radius:4px;box-shadow:0 5px 20px #26140233}
        .card .head {border-bottom:3px double var(--line);padding-bottom:8px;margin-bottom:8px}
        .card .title {color:var(--accent);font-size:21px}
        .card .send,.card .compose,.card .q {border-radius:4px}
        .bar {background:#442322;border:1px solid #d2aa74;align-items:center;border-radius:4px;font-family:Georgia,"Songti SC",serif}
        .bar::before {content:"◆";font-size:10px;color:#f7cc89;padding:0 5px}
        .bar button {border-radius:2px;color:#fff4df}
        .bar button:hover {background:#f4dfba;color:#4a241c}
      `,
    },
  };
  SKINS.nature = {
    name: '自然', note: '松间鹤影 · 山湖',
    light: colors('#eff1e7 #fffef6 #f1f4ea #153b35 #50695d #ccd9c8 #176150 #ffffff'),
    dark: colors('#0d211f #152e29 #1e3931 #f0f2e4 #afc8b9 #36534b #a9dbb9 #10332a'),
    tones: ['#246552','#3c666d','#946024','#984b36','#53632b','#7c5162'],
    darkTones: ['#a7d69c','#91c7c4','#e5c37a','#e6a9a0','#bdce8d','#c8aaca'],
    font: '"Avenir Next", "PingFang SC", "Microsoft YaHei", sans-serif',
    css: `
      .bar {background:#103a34; border:1px solid #779889; border-radius:14px 4px; padding:4px; align-items:center;box-shadow:0 5px 16px #0b261a33}
      .bar::before,.card .head::before {content:"";flex:none;width:14px;height:9px;border-radius:100% 0;background:#b7d8a6;transform:rotate(-12deg);margin:0 6px}
      .bar button:hover {background:#d8edcf;color:#15332d}
      .card {border-radius:19px 6px;box-shadow:0 10px 28px #10261e29}
      .card .title {font-family:Georgia,"Songti SC",serif;font-size:20px}
      .card .head::before {margin:10px 0 0;background:var(--accent)}
      .card .head {border-bottom:1px solid var(--line);padding-bottom:8px;margin-bottom:8px}
      .card .q,.card .send {border-radius:12px 3px}
    `,
  };
  SKINS.space = {
    name: '太空', note: '近地轨道 · 日出',
    light: colors('#e9eff2 #ffffff #f2f7f9 #102334 #4e6474 #cedbe2 #006979 #ffffff'),
    dark: colors('#080f18 #101d2a #162738 #eef6fd #a7bed0 #293d50 #76e1e9 #06232e'),
    tones: ['#006979','#315d99','#995225','#357363','#704a95','#a13e53'],
    darkTones: ['#76e1e9','#94bcff','#ffbe82','#94e4c7','#c3b0ff','#ffacb2'],
    font: '"Avenir Next", "PingFang SC", "Microsoft YaHei", system-ui, sans-serif',
    css: `
      .bar { --orbit-mark:#ffb370; padding:4px; align-items:center; border:1px solid #406076; border-radius:12px; background:#0b1926; box-shadow:0 6px 18px #00152640; }
      .bar::before, .card .head::before { content:""; flex:none; width:15px; height:6px; border-radius:50%; border:1px solid currentColor; transform:rotate(-28deg); background:radial-gradient(circle, var(--orbit-mark,#ffab66) 0 3px,transparent 3.5px); }
      .bar::before { color:#8de6ee; margin:0 6px; }
      .bar button { color:#edf8ff; font-weight:550; padding:8px 11px; border-radius:8px; }
      .bar button:hover { background:#77e3ee; color:#09202a; }
      .card .head::before { color:var(--accent); margin:10px 1px 0 0; }
      .card.ask .head::before { margin-top:0; }
      .card .title { font-weight:700; letter-spacing:.01em; }
      .card .head { padding-bottom:9px; border-bottom:1px solid var(--line); margin-bottom:8px; }
      .card.ask .head { padding-bottom:9px; }
      .card.ask .q, .card .send { border-radius:12px 12px 3px 12px; }
      .card .icon:hover { color:var(--accent); }
    `,
  };
  SKINS.cute = {
    name:'萌物', note:'毛绒书友 · 草莓',
    light:colors('#fff4eb #fffdfa #ffede3 #512d27 #80584d #efcfba #a43851 #ffffff'),
    dark:colors('#281b21 #39272c #483236 #ffece1 #e0bfb4 #64454a #ffa4ac #401521'),
    tones:['#a43851','#935326','#287065','#70609a','#a14674','#496a8b'],
    darkTones:['#f5a9c2','#edc18e','#a5d6b5','#c2bbfb','#eeadc5','#a2cbe0'],
    font:'ui-rounded,"SF Pro Rounded","Avenir Next","PingFang SC",sans-serif',
    css:`
      .bar {background:#552d32;border-radius:28px;align-items:center; padding:4px 6px;box-shadow:0 3px 0 #29131644}
      .bar::before,.card .head::before {content:"";width:10px;height:8px;border-radius:55% 55% 40% 40%;background:#ffb396;box-shadow:-5px -5px 0 -3px #ffb396,0 -7px 0 -3px #ffb396,5px -5px 0 -3px #ffb396;flex:none;margin:5px 7px 0}
      .bar button {border-radius:24px;font-weight:600}
      .bar button:hover {background:#ffd3bd;color:#50222c}
      .card {border-radius:21px; border:2px solid var(--line);box-shadow:0 4px 0 var(--line),0 12px 26px #512d2720}
      .card .head::before {margin:13px 3px 0}
      .card .title {font-weight:800;font-size:19px}
      .card .q,.card .send {border-radius:16px 16px 5px 16px}
      .card .icon {border-radius:50%}
    `,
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
(() => {
  const lang = WL_LANGS.en;
  const DEFAULTS = { enabled: true, highlightStyle: 'underline', color: 'amber', disabledSites: [] };
  const NO_SCAN = 'script,style,noscript,textarea,input,select,[contenteditable]:not([contenteditable="false"])';

  let settings = DEFAULTS;
  let words = {};
  let host, card, seq = 0, toolbarRange = null;
  let selectionStart = null;
  let scanTimer, clickTimer;
  let highlighted = []; // 页面上画了高亮的位置，单击时用来找词
  let highlightPatternKey = '';
  let highlightPattern = null;

  // 链接、按钮这些本来就能点的地方，单击留给网页自己处理
  const NO_CLICK = 'a,button,input,textarea,select,option,label,summary,video,audio,canvas,[contenteditable]:not([contenteditable="false"]),[role="button"],[role="link"],[role="menuitem"],[role="tab"],[onclick]';

  const active = () => settings.enabled && !settings.disabledSites.includes(location.hostname);

  async function send(msg) {
    try {
      const res = await chrome.runtime.sendMessage(msg);
      if (!res?.ok) throw new Error(res?.error || '插件没有响应');
      return res.data;
    } catch (e) {
      if (/context invalidated/i.test(e.message)) throw new Error('插件已更新，请刷新本页');
      throw e;
    }
  }

  // 流式请求；返回停止函数（断开连接后后台会中止请求）
  function stream(msg, { onText, onDone, onError }) {
    let port;
    let over = false;
    try { port = chrome.runtime.connect({ name: 'wl-stream' }); } catch {
      onError(new Error('插件已更新，请刷新本页'));
      return () => {};
    }
    const finish = () => { over = true; port.disconnect(); };
    port.onMessage.addListener((m) => {
      if (over) return;
      if (m.error) { finish(); onError(new Error(m.error)); }
      else if (m.done) { finish(); onDone(m.text); }
      else if (m.text) onText(m.text);
    });
    port.onDisconnect.addListener(() => { if (!over) { over = true; onError(new Error('连接中断，请重试')); } });
    port.postMessage(msg);
    return () => { if (!over) finish(); };
  }

  // ---------- 取词 ----------
  function sentenceOf(range) {
    const el = range.startContainer.nodeType === 1 ? range.startContainer : range.startContainer.parentElement;
    if (!el) return '';

    // 优先使用真实段落，避免最近的布局 div 把旁边的工具栏也一起当成正文。
    const semanticBlock = el.closest('p,li,td,th,h1,h2,h3,h4,h5,h6,blockquote,figcaption');
    const block = semanticBlock || el.closest('div') || el;
    const skipText = [
      'script', 'style', 'noscript', 'button', ...(!semanticBlock ? ['a'] : []),
      'input', 'textarea', 'select', 'option', 'label', 'summary',
      '[role="button"]', '[role="link"]', '[role="menuitem"]', '[role="tab"]',
      '[aria-hidden="true"]', '[hidden]', '[contenteditable]:not([contenteditable="false"])',
    ].join(',');
    const walker = document.createTreeWalker(block, NodeFilter.SHOW_TEXT, {
      acceptNode(node) {
        return node.parentElement?.closest(skipText) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT;
      },
    });
    let text = '';
    let offset = -1;
    while (walker.nextNode()) {
      const node = walker.currentNode;
      if (node === range.startContainer) offset = text.length + range.startOffset;
      text += node.data;
    }
    if (offset < 0 || !text.trim()) return '';
    for (const s of new Intl.Segmenter('en', { granularity: 'sentence' }).segment(text)) {
      if (offset >= s.index && offset < s.index + s.segment.length) {
        return s.segment.replace(/\s+/g, ' ').trim().slice(0, 400);
      }
    }
    return '';
  }

  // 像密钥、令牌的长串：不弹按钮，也不随原句发出。只能识别常见样式，不保证全部认出
  const SECRET = /(?:sk|pk|rk)-[\w-]{12,}|gh[pousr]_\w{20,}|AKIA[0-9A-Z]{16}|eyJ[\w-]+\.[\w-]+\.[\w-]*|(?=[\w+/=-]*\d)(?=[\w+/=-]*[A-Za-z])[\w+/=-]{24,}/g;
  const redact = (s) => s.replace(SECRET, '[已隐藏]');

  // ---------- 卡片 ----------
  const CSS_TEXT = `
    :host { all: initial; }
    .card { --bg:#fff; --fg:#1c1c1e; --sub:#6b7280; --line:#e5e7eb; --accent:#4f46e5; --hover:#f3f4f6;
      position: absolute; box-sizing: border-box; width: 360px; max-width: calc(100vw - 16px); max-height: min(480px, 75vh); overflow: auto;
      background: var(--bg); color: var(--fg); border: 1px solid var(--line); border-radius: 14px; padding: 12px 14px;
      box-shadow: 0 12px 34px rgba(0,0,0,.16); font: 14px/1.6 system-ui, -apple-system, "PingFang SC", "Microsoft YaHei", sans-serif; text-align: left;
      overscroll-behavior: contain; scrollbar-width: thin; scrollbar-color: color-mix(in srgb, var(--sub) 34%, transparent) transparent; }
    .card::-webkit-scrollbar { width: 7px; height: 7px; }
    .card::-webkit-scrollbar-track { background: transparent; }
    .card::-webkit-scrollbar-thumb { border: 2px solid transparent; border-radius: 999px; background: color-mix(in srgb, var(--sub) 34%, transparent); background-clip: padding-box; }
    .card::-webkit-scrollbar-thumb:hover { background: color-mix(in srgb, var(--sub) 58%, transparent); background-clip: padding-box; }
    @media (prefers-color-scheme: dark) { .card { --bg:#1f2023; --fg:#ececee; --sub:#9ca3af; --line:#35363b; --accent:#a5b4fc; --hover:#2b2c31; } }
    .head { display: flex; align-items: flex-start; gap: 8px; position: sticky; top: -12px; z-index: 1; margin: -12px -14px 0; padding: 12px 14px 4px; background: var(--bg); }
    .title { flex: 1; font-weight: 600; font-size: 18px; word-break: break-word; }
    .title.long { font-size: 14px; font-weight: 400; color: var(--sub); }
    .tools { display: flex; gap: 2px; }
    .card.wide { width: 460px; }
    button { all: unset; cursor: pointer; border-radius: 6px; color: var(--sub); }
    button:hover { background: var(--hover); color: var(--fg); }
    button:focus-visible { outline: 2px solid var(--accent); }
    .icon { width: 26px; height: 26px; display: grid; place-items: center; }
    .icon.on { color: #f59e0b; }
    svg { width: 16px; height: 16px; fill: none; stroke: currentColor; stroke-width: 1.8; stroke-linecap: round; stroke-linejoin: round; }
    .icon.on svg { fill: currentColor; }
    .phonetic { color: var(--sub); font-size: 13px; }
    .trans { margin-top: 4px; font-size: 16px; white-space: pre-wrap; }
    .dict { margin-top: 4px; color: var(--sub); font-size: 13px; white-space: pre-wrap; }
    .tabs { display: flex; gap: 4px; margin: 6px 0 4px; }
    .tab { padding: 0 9px; font-size: 13px; line-height: 22px; border: 1px solid var(--line); }
    .tab[aria-pressed="true"] { color: var(--accent); border-color: var(--accent); }
    .explain { margin-top: 8px; padding-top: 8px; border-top: 1px solid var(--line); white-space: pre-wrap; font-size: 14px; }
    .section { margin-top: 8px; color: var(--accent); font-weight: 600; font-size: 13px; }
    .foot { display: flex; justify-content: space-between; align-items: center; margin-top: 8px; padding-top: 6px; border-top: 1px solid var(--line); font-size: 13px; color: var(--sub); }
    .link { padding: 2px 8px; color: var(--accent); }
    .link:hover { color: var(--accent); }
    .link:disabled { opacity: .58; cursor: wait; }
    .error { color: #dc2626; font-size: 14px; }
    .md { font-size: 14px; overflow-wrap: anywhere; }
    .md p { margin: 6px 0; white-space: pre-wrap; }
    .md h4 { margin: 10px 0 4px; font-size: 15px; }
    .md .li { display: flex; gap: 6px; margin: 3px 0; }
    .md .li.sub { margin-left: 18px; }
    .md .dot { flex: none; color: var(--sub); }
    .md code { padding: 0 4px; border-radius: 4px; background: var(--hover); font-size: 13px; }
    .md pre { margin: 6px 0; padding: 8px; border-radius: 8px; background: var(--hover); font-size: 13px; white-space: pre-wrap; }
    .card.ask { position: fixed; right: 16px; bottom: 16px; width: 400px; height: min(540px, calc(100vh - 32px)); max-height: none; overflow: hidden; display: flex; flex-direction: column; gap: 8px; }
    .ask .head { position: static; margin: 0; padding: 0; align-items: center; }
    .ask .title { font-size: 16px; }
    .quote { flex: none; max-height: 66px; overflow: auto; padding: 4px 10px; border-left: 3px solid var(--accent); border-radius: 4px; background: var(--hover); color: var(--sub); font-size: 13px; }
    .chat { flex: 1; min-height: 0; overflow: auto; overscroll-behavior: contain; scrollbar-width: thin; }
    .q { width: fit-content; max-width: 85%; margin: 8px 0 6px auto; padding: 6px 10px; border-radius: 12px 12px 4px 12px; background: var(--accent); color: var(--bg); font-size: 14px; white-space: pre-wrap; overflow-wrap: anywhere; }
    .compose { flex: none; display: flex; align-items: flex-end; gap: 6px; padding: 6px; border: 1px solid var(--line); border-radius: 12px; }
    .compose:focus-within { border-color: var(--accent); }
    textarea { flex: 1; resize: none; border: 0; outline: 0; margin: 0; padding: 3px 4px; max-height: 96px; background: transparent; color: var(--fg); font: inherit; }
    .send { padding: 3px 12px; background: var(--accent); color: var(--bg); font-size: 14px; }
    .send:hover { background: var(--accent); color: var(--bg); opacity: .9; }
    .note { flex: none; color: var(--sub); font-size: 12px; }
  `;

  const ICONS = {
    speak: '<svg viewBox="0 0 24 24"><path d="M11 5 6 9H3v6h3l5 4zM15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13"/></svg>',
    star: '<svg viewBox="0 0 24 24"><path d="m12 3 2.8 5.7 6.2.9-4.5 4.4 1.1 6.2L12 17.3l-5.6 2.9 1.1-6.2L3 9.6l6.2-.9z"/></svg>',
    close: '<svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6 6 18"/></svg>',
  };

  function el(tag, cls, text) {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text !== undefined) node.textContent = text;
    return node;
  }

  function iconButton(icon, label, onClick) {
    const b = el('button', 'icon');
    b.innerHTML = ICONS[icon]; // 固定的内置图标
    b.title = label;
    b.setAttribute('aria-label', label);
    b.addEventListener('click', onClick);
    return b;
  }

  // 当前卡片上正在进行的请求
  let stopTranslate = () => {};
  let stopExplain = () => {};

  function close() {
    stopTranslate();
    stopExplain();
    stopTranslate = stopExplain = () => {};
    seq++;
    toolbarRange = null;
    host?.remove();
    host = card = null;
  }

  // 卡片变高时：在单词上方的保持底边不动，下方的保持顶边不动，避免从鼠标下跑开
  function grow(rect, change) {
    const above = card.getBoundingClientRect().bottom <= rect.top + 1;
    const bottom = card.offsetTop + card.offsetHeight;
    change();
    if (above) card.style.top = `${Math.max(scrollY + 8, bottom - card.offsetHeight)}px`;
  }

  function place(rect) {
    const width = card.offsetWidth;
    const left = Math.max(8, Math.min(rect.left, document.documentElement.clientWidth - width - 8));
    const below = innerHeight - rect.bottom;
    const height = card.offsetHeight;
    const top = below < height + 12 && rect.top > height + 12 ? rect.top - height - 8 : rect.bottom + 8;
    card.style.left = `${left + scrollX}px`;
    card.style.top = `${top + scrollY}px`;
  }

  function open(text, range, action) {
    close();
    const id = ++seq;
    const key = lang.normalize(text);
    const rect = range.getBoundingClientRect();
    const context = redact(sentenceOf(range));
    const saved = words[key];
    const preferred = !settings.engine || settings.engine === 'bili' ? 'dict' : settings.engine;
    let result = saved && action !== 'dict' ? { translation: saved.translation, phonetic: saved.phonetic || '', dict: [], source: '生词本' } : null;

    host = document.createElement('worldlight-card');
    host.style.cssText = 'position:absolute;top:0;left:0;z-index:2147483647;';
    const root = host.attachShadow({ mode: 'open' });
    root.append(el('style', '', CSS_TEXT), el('style', '', WL_skinCss(settings.skin, 'shadow')));
    card = el('div', 'card');
    card.setAttribute('role', 'dialog');
    card.setAttribute('aria-label', '翻译卡片');

    const head = el('div', 'head');
    const title = el('div', text.length > 40 ? 'title long' : 'title', text);
    const tools = el('div', 'tools');
    const body = el('div');
    const extra = el('div');
    const foot = el('div', 'foot');
    const source = el('span');
    const tabs = el('div', 'tabs');
    let request = 0;

    const fail = (target, e) => target.replaceChildren(el('div', 'error', e.message));

    const star = iconButton('star', '收藏', async () => {
      try {
        if (words[key]) {
          await send({ type: 'remove', key });
          delete words[key];
        } else {
          // 只看了解释时，用解释里的“这里的意思”当释义
          const meaning = result?.short || result?.translation || aiData?.answer.match(/【这里的意思】\s*([^\n【]+)/)?.[1];
          if (!meaning) return;
          const entry = { text, translation: brief(meaning), phonetic: result?.phonetic || '', context, url: location.href, ...(aiData && { ai: aiData }) };
          await send({ type: 'save', key, entry });
          words[key] = { ...entry, status: 'learning' };
        }
        syncStar();
        scheduleScan();
      } catch (e) { fail(extra, e); }
    });
    const syncStar = () => {
      star.classList.toggle('on', !!words[key]);
      star.setAttribute('aria-pressed', String(!!words[key]));
    };
    syncStar();

    tools.append(
      iconButton('speak', '发音', () => send({ type: 'speak', text }).catch((e) => fail(extra, e))),
      star,
      iconButton('close', '关闭', close),
    );
    head.append(title, tools);

    // AI 解释必须与当前句子匹配；同一个单词在不同句子里不能复用旧语境。
    const cachedAi = saved?.ai || null;
    const aiContextMatches = !!cachedAi && (cachedAi.context || '') === context;
    let aiData = aiContextMatches ? cachedAi : null;
    const hasStaleAi = !!cachedAi && !aiContextMatches;
    let explainRequest = 0;
    const showAi = () => {
      extra.replaceChildren(WL_explanation(aiData.answer));
    };
    if (hasStaleAi) {
      extra.replaceChildren(el('div', 'dict', '当前句子与上次解释的语境不同，旧解释已隐藏。请按本句重新解释。'));
    }
    const ai = el('button', 'link', aiData ? '重新解释本句' : hasStaleAi ? '按本句重新解释' : 'AI 语境解释');
    let explaining = false;
    const idle = (label = '重新解释本句') => { explaining = false; ai.textContent = label; };
    const explainNow = () => {
      const turn = ++explainRequest;
      const current = () => id === seq && turn === explainRequest;
      explaining = true;
      ai.textContent = '停止';
      extra.replaceChildren(el('div', 'explain', '正在结合当前句子解释…'));
      // 长词条下面的解释滚到看得见的位置
      card.scrollTop = Math.max(0, extra.offsetTop - head.offsetHeight);
      stopExplain = stream({ type: 'explain', text, context }, {
        onText: (answer) => { if (current()) grow(rect, () => extra.replaceChildren(WL_explanation(answer))); },
        onDone: async (answer) => {
          if (!current()) return;
          idle();
          aiData = { answer, context };
          grow(rect, showAi);
          if (!words[key]) return;
          try {
            await send({ type: 'setAi', key, ai: aiData });
            if (words[key]) words[key].ai = aiData;
          } catch (e) { fail(extra, e); }
        },
        onError: (e) => { if (current()) { idle(); extra.append(el('div', 'error', e.message)); } },
      });
    };
    ai.addEventListener('click', () => {
      if (!explaining) return explainNow();
      stopExplain();
      explainRequest++;
      idle();
      extra.append(el('div', 'dict', '已停止'));
    });
    foot.append(source, ai);

    // 切换翻译引擎
    const engineButtons = [...(settings.hasDict ? [['dict', '词典']] : []), ['ms', '微软'], ['google', 'Google'], ['ai', 'AI']].map(([engine, label]) => {
      const b = el('button', 'tab', label);
      b.addEventListener('click', () => translateWith(engine));
      b.dataset.engine = engine;
      return b;
    });
    const select = (engine) => engineButtons.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.engine === engine)));
    tabs.append(...engineButtons);
    // engine 不传时由后台自动选择：单词查词典，查不到和整句用微软、Google
    const translateWith = (engine, reposition = false) => {
      stopTranslate();
      const turn = ++request;
      const current = () => id === seq && turn === request;
      select(engine);
      result = null;
      source.textContent = '';
      body.replaceChildren(el('div', 'trans', '翻译中…'));
      const show = (data) => {
        result = data;
        if (data.engine) select(data.engine);
        render(reposition);
      };
      const failed = (e) => { fail(body, e); if (reposition) place(rect); };
      if (engine === 'ai') {
        const live = el('div', 'trans');
        stopTranslate = stream({ type: 'translate', text }, {
          onText: (part) => {
            if (!current()) return;
            live.textContent = part;
            if (!live.isConnected) body.replaceChildren(live);
            source.textContent = 'AI 生成中…';
          },
          onDone: (translation) => { if (current()) show({ translation, phonetic: '', dict: [], source: 'AI' }); },
          onError: (e) => { if (current()) { source.textContent = ''; failed(e); } },
        });
        return;
      }
      send({ type: 'translate', text, engine }).then(
        (data) => { if (current()) show(data); },
        (e) => { if (current()) failed(e); },
      );
    };
    if (saved?.status === 'learning') {
      const done = el('button', 'link', '已掌握');
      done.addEventListener('click', async () => {
        await send({ type: 'setStatus', key, status: 'mastered' });
        words[key].status = 'mastered';
        close();
        scheduleScan();
      });
      foot.insertBefore(done, ai);
    }

    card.append(head, tabs, body, extra, foot);
    root.append(card);
    document.documentElement.append(host);

    const render = (reposition = true) => {
      body.replaceChildren();
      if (result.phonetic) body.append(el('div', 'phonetic', `/${result.phonetic}/`));
      card.classList.toggle('wide', !!result.html);
      if (result.html) {
        body.append(WL_dictView(result.html, result.css, {
          speak: (voice, word) => send({ type: 'speak', text: word || text, voice }).catch((e) => fail(extra, e)),
          open: (word) => open(word, range, 'dict'),
        }));
      } else body.append(el('div', 'trans', result.translation));
      if (result.dict.length) body.append(el('div', 'dict', result.dict.join('\n')));
      source.textContent = result.source;
      if (reposition) place(rect);
    };

    if (aiData) showAi();
    if (result) return render();
    place(rect);
    const engine = action === 'dict' ? 'dict' : preferred === 'dict' ? undefined : preferred;
    translateWith(engine, true);
  }

  const brief = (s) => s.replace(/\s+/g, ' ').trim().slice(0, 80);

  // 直接高亮：按默认方式取释义后收藏，原句只存本机
  async function highlight(text, range) {
    const key = lang.normalize(text);
    const context = redact(sentenceOf(range));
    if (Object.hasOwn(words,key)) { getSelection().removeAllRanges(); return; }
    const result = await send({ type: 'translate', text });
    const entry = { text, translation: brief(result.short || result.translation), phonetic: result.phonetic, context, url: location.href };
    await send({ type: 'save', key, entry });
    words = (await chrome.storage.local.get('words')).words || {};
    getSelection().removeAllRanges();
    scheduleScan();
  }

  // ---------- 提问对话（固定在右下角，点网页别处不关闭） ----------
  let asking = null;

  function closeAsk() {
    if (!asking) return;
    const { node, finish } = asking;
    asking = null;
    finish();
    node.remove();
  }

  function openAsk(text, range) {
    close();
    closeAsk();
    const context = redact(sentenceOf(range));
    const chat = { id: Date.now(), quote: redact(text), context, url: location.href, turns: [] };
    let stop = null;
    let pending = null; // 正在回答中的一轮

    const node = document.createElement('worldlight-card');
    node.style.cssText = 'position:fixed;top:0;left:0;z-index:2147483647;';
    const root = node.attachShadow({ mode: 'open' });
    root.append(el('style', '', CSS_TEXT), el('style', '', WL_skinCss(settings.skin, 'shadow')));
    const panel = el('div', 'card ask');
    panel.setAttribute('role', 'dialog');
    panel.setAttribute('aria-label', '提问');
    const head = el('div', 'head');
    head.append(el('div', 'title', '提问'), iconButton('close', '关闭并保存', closeAsk));
    const log = el('div', 'chat');
    const form = el('div', 'compose');
    const input = el('textarea');
    input.rows = 1;
    input.placeholder = '想问什么？回车发送，Shift+回车换行';
    const button = el('button', 'send', '发送');
    form.append(input, button);
    const note = el('div', 'note', settings.obsidianOn
      ? '关闭后自动存入 Obsidian 同步目录下的「对话」'
      : 'Obsidian 同步未开启，对话暂时只存在浏览器里');
    panel.append(head, el('div', 'quote', chat.quote), log, form, note);
    root.append(panel);
    document.documentElement.append(node);

    const fit = () => { input.style.height = 'auto'; input.style.height = `${input.scrollHeight}px`; };
    const atBottom = () => log.scrollHeight - log.scrollTop - log.clientHeight < 40;
    const paint = (target, answer) => {
      const follow = atBottom();
      target.replaceChildren(WL_markdown(answer));
      if (follow) log.scrollTop = log.scrollHeight;
    };
    const settle = () => {
      stop = pending = null;
      button.textContent = '发送';
    };
    const keep = (question, answer) => {
      chat.turns.push({ q: question, a: answer });
      send({ type: 'stashChat', chat }).catch((e) => { note.textContent = e.message; });
    };
    // 中途停止或关闭时，已经生成的部分也保留
    const interrupt = () => {
      if (!stop) return;
      stop();
      const { question, partial, out } = pending;
      if (partial) keep(question, `${partial}\n\n（未完成）`);
      else if (out.isConnected) out.replaceChildren(el('div', 'note', '已停止'));
      settle();
    };
    const ask = () => {
      const question = redact(input.value.trim());
      if (!question || stop) return;
      input.value = '';
      fit();
      const out = el('div');
      out.append(el('div', 'note', '正在思考…'));
      log.append(el('div', 'q', question), out);
      log.scrollTop = log.scrollHeight;
      button.textContent = '停止';
      const turn = pending = { question, partial: '', out };
      stop = () => {};
      const cancel = stream({ type: 'chat', quote: chat.quote, context, turns: chat.turns, question }, {
        onText: (part) => { turn.partial = part; paint(out, part); },
        onDone: (answer) => { paint(out, answer); keep(question, answer); settle(); },
        onError: (e) => {
          out.append(el('div', 'error', e.message));
          if (turn.partial) keep(question, `${turn.partial}\n\n（未完成）`);
          else input.value ||= question;
          fit();
          settle();
        },
      });
      if (pending === turn) stop = cancel;
    };
    button.addEventListener('click', () => (stop ? interrupt() : ask()));
    input.addEventListener('input', fit);
    input.addEventListener('keydown', (e) => {
      // 输入法选字时的回车不发送
      if (e.key === 'Enter' && !e.shiftKey && !e.isComposing && e.keyCode !== 229) {
        e.preventDefault();
        ask();
      }
    });
    // 打字时不触发网页自己的快捷键
    for (const type of ['keydown', 'keyup', 'keypress']) node.addEventListener(type, (e) => e.stopPropagation());

    asking = {
      node,
      finish() {
        interrupt();
        if (chat.turns.length) send({ type: 'saveChat', chat }).catch((e) => console.warn(e.message));
      },
    };
    input.focus();
  }

  // 先只显示一个小工具条，点了才把内容发出去
  function offer(text, range) {
    if (redact(text) !== text) return close();
    close();
    toolbarRange = range;
    host = document.createElement('worldlight-card');
    host.style.cssText = 'position:absolute;top:0;left:0;z-index:2147483647;';
    const root = host.attachShadow({ mode: 'open' });
    root.append(el('style', '', `
      :host { all: initial; }
      .bar { position: absolute; display: flex; gap: 2px; padding: 3px; white-space: nowrap; border-radius: 10px;
        background: #27272f; box-shadow: 0 4px 16px rgba(0,0,0,.28); font: 13px/1 system-ui, "PingFang SC", "Microsoft YaHei", sans-serif; }
      button { all: unset; cursor: pointer; color: #f4f4f8; padding: 7px 10px; border-radius: 7px; }
      button:hover { background: #4f46e5; }
      button:focus-visible { outline: 2px solid #a5b4fc; }
    `), el('style', '', WL_skinCss(settings.skin, 'shadow')));
    const bar = el('div', 'bar');
    const add = (label, onClick) => {
      const b = el('button', '', label);
      b.addEventListener('click', onClick);
      bar.append(b);
      return b;
    };
    bar.addEventListener('mousedown', (e) => e.preventDefault()); // 保留选区
    add('翻译', () => open(text, range, 'translate'));
    add('提问', () => openAsk(text, range));
    // 整句不适合做生词，只给短内容高亮
    if (text.length <= 60) {
      const mark = add('高亮', async () => {
        mark.textContent = '处理中…';
        try {
          await highlight(text, range);
          if (bar.isConnected) close();
        } catch (e) {
          mark.textContent = '失败，重试';
          mark.title = e.message;
        }
      });
    }
    root.append(bar);
    document.documentElement.append(host);
    const rects = range.getClientRects();
    const end = rects[rects.length - 1] || range.getBoundingClientRect();
    const top = end.bottom + 44 > innerHeight ? end.top - bar.offsetHeight - 6 : end.bottom + 6;
    bar.style.left = `${Math.max(8, Math.min(end.left, document.documentElement.clientWidth - bar.offsetWidth - 8)) + scrollX}px`;
    bar.style.top = `${top + scrollY}px`;
  }

  // ---------- 事件 ----------
  const inCard = (e) => {
    const path = e.composedPath();
    return (!!host && path.includes(host)) || (!!asking && path.includes(asking.node));
  };

  document.addEventListener('mousedown', (e) => {
    selectionStart = null;
    clearTimeout(clickTimer);
    if (!e.isTrusted || inCard(e)) return;
    if (host) close();
    if (e.button === 0 && active() && !(e.target instanceof Element && e.target.closest(NO_SCAN))) {
      selectionStart = { x: e.clientX, y: e.clientY };
    }
  }, true);

  // 拖选文本或双击选中单词
  document.addEventListener('mouseup', (e) => {
    if (!e.isTrusted || e.button !== 0) return;
    const start = selectionStart;
    selectionStart = null;
    if (!start || (e.detail < 2 && e.clientX === start.x && e.clientY === start.y) || inCard(e) || !active()) return;
    if (e.target instanceof Element && e.target.closest(NO_SCAN)) return;
    setTimeout(() => {
      const sel = getSelection();
      if (!active() || !sel?.rangeCount || sel.isCollapsed) return;
      const range = sel.getRangeAt(0);
      if (![...range.getClientRects()].some((r) => r.width > 0 && r.height > 0)) return;
      const text = sel.toString().replace(/\s+/g, ' ').trim().replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, '');
      if (!text || text.length > 1500 || !lang.isTarget(text)) return;
      offer(text, range.cloneRange());
    }, 10);
  }, true);

  // 单击高亮的生词：只显示本机存的释义，不发任何请求
  document.addEventListener('click', (e) => {
    if (!e.isTrusted || e.button !== 0 || e.detail !== 1 || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
    const target = e.target;
    if (inCard(e) || !active() || !(target instanceof Element) || !getSelection().isCollapsed) return;
    if (target.closest(NO_CLICK) || getComputedStyle(target).cursor === 'pointer') return;
    const { clientX: x, clientY: y } = e;
    const hit = highlighted.find((range) => target.contains(range.startContainer)
      && [...range.getClientRects()].some((r) => x >= r.left && x <= r.right && y >= r.top && y <= r.bottom));
    if (!hit) return;
    // 稍等一下，让双击仍然走选词工具栏
    clickTimer = setTimeout(() => {
      const text = hit.toString().replace(/\s+/g, ' ').trim();
      if (active() && words[lang.normalize(text)]) open(text, hit);
    }, 220);
  }, true);

  document.addEventListener('selectionchange', () => {
    if (!toolbarRange) return;
    const selection = getSelection();
    if (!selection?.rangeCount || selection.isCollapsed) return close();
    const live = selection.getRangeAt(0);
    if (live.compareBoundaryPoints(Range.START_TO_START, toolbarRange) !== 0 ||
        live.compareBoundaryPoints(Range.END_TO_END, toolbarRange) !== 0) close();
  });

  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') close(); }, true);

  addEventListener('pagehide', closeAsk);

  // ---------- 高亮（不改动网页结构） ----------
  const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

  function getHighlightPattern() {
    const learning = Object.keys(words).filter((k) => words[k].status === 'learning').sort((a, b) => b.length - a.length);
    const key = learning.join('\u0000');
    if (key === highlightPatternKey) return highlightPattern;
    highlightPatternKey = key;
    highlightPattern = learning.length ? new RegExp(
      `(?<![\\p{L}\\p{N}])(?:${learning.map((k) => escapeRe(k).replace(/'/g, "['’]").replace(/ /g, '\\s+')).join('|')})(?![\\p{L}\\p{N}])`, 'giu',
    ) : null;
    return highlightPattern;
  }

  function scan() {
    if (!globalThis.CSS?.highlights) return;
    CSS.highlights.delete('worldlight');
    const ranges = [];
    highlighted = ranges;
    if (!active() || !document.body) return;
    const pattern = getHighlightPattern();
    if (!pattern) return;
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    let node;
    while (ranges.length < 3000 && (node = walker.nextNode())) {
      if (!node.parentElement || node.parentElement.closest(NO_SCAN)) continue;
      for (const m of node.data.matchAll(pattern)) {
        const range = new Range();
        range.setStart(node, m.index);
        range.setEnd(node, m.index + m[0].length);
        ranges.push(range);
        if (ranges.length === 3000) break;
      }
    }
    if (ranges.length) CSS.highlights.set('worldlight', new Highlight(...ranges));
  }

  function scheduleScan() {
    if (scanTimer) return;
    scanTimer = setTimeout(() => { scanTimer = null; scan(); }, 500);
  }

  function apply() {
    document.documentElement.dataset.wlStyle = settings.highlightStyle;
    document.documentElement.dataset.wlColor = settings.color;
    if (!active()) { close(); closeAsk(); }
    scan();
  }

  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== 'local') return;
    if (changes.words) {
      words = changes.words.newValue || {};
      highlightPatternKey = '';
      highlightPattern = null;
    }
    if (changes.settings) settings = { ...DEFAULTS, ...changes.settings.newValue, obsidianOn: changes.settings.newValue?.obsidian === 'on' };
    if (changes.settings) apply(); else if (changes.words) scheduleScan();
  });

  chrome.storage.local.get(['settings', 'words']).then((data) => {
    settings = { ...DEFAULTS, ...data.settings, obsidianOn: data.settings?.obsidian === 'on' };
    words = data.words || {};
    apply();
    new MutationObserver((list) => {
      if (list.some((m) => m.target !== document.documentElement)) scheduleScan();
    }).observe(document.documentElement, { childList: true, subtree: true, characterData: true });
  });
})();

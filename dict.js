// 本地词典的排版显示：释义 HTML 过滤后放进独立的 Shadow DOM，套用你导入的 CSS。
// 词典自带脚本一律不执行；常见的折叠、发音、跳转在这里实现。
(() => {
  const BLOCKED = new Set('script,style,link,meta,base,iframe,frame,object,embed,form,input,textarea,select,button,img,picture,audio,video,source,track,template,noscript,svg,math'.split(','));
  const URL_ATTRS = new Set(['href', 'src', 'srcset', 'action', 'formaction', 'poster', 'background', 'ping', 'is', 'autofocus']);
  const ACTS = /toggle_active|toggle_hide/;

  function copy(from, to) {
    for (const node of from.childNodes) {
      if (node.nodeType === Node.TEXT_NODE) { to.append(node.data); continue; }
      if (node.nodeType !== Node.ELEMENT_NODE || node.namespaceURI !== 'http://www.w3.org/1999/xhtml' || BLOCKED.has(node.localName)) continue;
      let out;
      try { out = document.createElement(node.localName); } catch { out = document.createElement('span'); }
      for (const { name, value } of node.attributes) {
        if (name.startsWith('on') || URL_ATTRS.has(name) || !/^[a-z][\w-]*$/.test(name)) continue;
        if (name === 'style' && /url|@|\\|image/i.test(value)) continue;
        out.setAttribute(name, value);
      }
      const act = node.getAttribute('onclick')?.match(ACTS)?.[0];
      if (act) out.dataset.wlAct = act;
      const href = node.getAttribute('href') || '';
      if (href.startsWith('entry://#')) out.dataset.wlAnchor = href.slice(9);
      else if (href.startsWith('entry://')) out.dataset.wlEntry = href.slice(8).split('#')[0];
      if (href.startsWith('sound://')) out.dataset.wlSound = href;
      copy(node, out);
      to.append(out);
    }
  }

  // 去掉会联网的引用，让针对整页的规则只作用于词典区域
  const cleanCss = (css) => css
    .replace(/\/\*[^]*?\*\//g, '')
    .replace(/@import[^;]*;/gi, '')
    .replace(/url\(\s*(?!['"]?data:)[^)]*\)/gi, 'none')
    .replace(/image-set\(/gi, 'none(')
    .replace(/(^|[{},])(\s*)(?:html|body|:root)(?![\w-])/g, '$1$2.wl-root')
    .replace(/(\d*\.?\d+)rem\b/g, (_, n) => `${n * 14}px`);

  globalThis.WL_dictView = (html, css, { speak, open }) => {
    const host = document.createElement('div');
    const shadow = host.attachShadow({ mode: 'open' });
    const style = document.createElement('style');
    const cambridge = WL_cambridge.match(html);
    style.textContent = cambridge ? WL_cambridge.css : `${cleanCss(css || '')}
      .wl-root { display: block; margin: 0; padding: 8px 10px; border-radius: 8px; background: #fff; color: #222; text-align: left;
        font: 14px/1.7 system-ui, "PingFang SC", "Microsoft YaHei", sans-serif; overflow-wrap: anywhere; }
      .wl-root .entry, .wl-root .top-container, .wl-root .top-g, .wl-root .webtop { margin-left: 0 !important; margin-right: 0 !important; }
      .wl-root [data-wl-entry], .wl-root [data-wl-act], .wl-root .audio_play_button, .wl-root [data-wl-sound] { cursor: pointer; }`;
    const root = document.createElement('div');
    root.className = cambridge ? 'wl-root cam' : 'wl-root';
    copy(new DOMParser().parseFromString(html, 'text/html').body, root);
    for (const [selector, flag] of [['.phons_br', ' 🇬🇧'], ['.phons_n_am', ' 🇺🇸']]) {
      root.querySelectorAll(selector).forEach((n) => n.prepend(flag));
    }
    if (cambridge) WL_cambridge.arrange(root);
    // 目录跳转只滚动卡片，不滚动网页
    const jump = (name) => {
      const card = host.closest('.card, .word-detail');
      if (!card) return;
      const target = [...root.querySelectorAll('[name]')].find((n) => n.getAttribute('name') === name);
      let at = target?.nextElementSibling;
      while (at && !at.getBoundingClientRect().height) at = at.nextElementSibling;
      const top = card.querySelector('.head')?.offsetHeight || 0;
      card.scrollTop = at ? card.scrollTop + at.getBoundingClientRect().top - card.getBoundingClientRect().top - top - 4 : 0;
    };
    root.addEventListener('click', (e) => {
      const hit = (selector) => e.target.closest(selector);
      const sound = hit('.audio_play_button, [data-wl-sound]');
      if (sound) {
        const source = sound.closest('[data-wl-sound]') || sound;
        const id = `${sound.className} ${source.dataset.wlSound || ''}`;
        const voice = /pron-uk|_gb_|uk_pron/i.test(id) ? 'en-GB-SoniaNeural' : /us_pron/i.test(id) ? 'en-US-AriaNeural' : undefined;
        // 标题形如 “reluctantly: listen to …”，读按钮对应的那个词
        return speak(voice, source.title?.match(/^(.+?):\s*listen/i)?.[1]);
      }
      const entry = hit('[data-wl-entry]');
      if (entry?.dataset.wlEntry) return open(entry.dataset.wlEntry);
      const anchor = hit('[data-wl-anchor]');
      if (anchor) return jump(anchor.dataset.wlAnchor);
      const act = hit('[data-wl-act]');
      if (act) return void (act.dataset.wlAct === 'toggle_active' ? act.parentElement : act).classList.toggle(act.dataset.wlAct === 'toggle_active' ? 'is-active' : 'hide');
      hit('.unbox .box_title, .unbox pnc.heading, .unbox > .heading')?.closest('.unbox').classList.toggle('is-active');
    });
    shadow.append(style, root);
    return host;
  };
})();

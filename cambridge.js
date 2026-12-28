// 剑桥英汉（CESCD 这类结构）专用排版：按词典的标签结构重排，颜色跟随卡片的明暗主题。
(() => {
  const CSS = `
    .cam { font: 14px/1.6 system-ui, -apple-system, "PingFang SC", "Microsoft YaHei", sans-serif; color: var(--fg); text-align: left; overflow-wrap: anywhere; }
    .cam a { color: inherit; text-decoration: none; }
    .cam [data-wl-entry], .cam [data-wl-anchor], .cam [data-wl-sound], .cam .heading, .cam .more { cursor: pointer; }
    .cam a.query:hover, .cam .xr_ref a:hover, .cam .Ref a:hover, .cam .hw_sublist:hover { color: var(--accent); text-decoration: underline; }
    .cam p { margin: 0; }
    .cam br, .cam .samp_dot, .cam .pron-info .region, .cam .hw_subnumb, .cam .wl-hide { display: none; }

    .di { margin-top: 10px; padding-top: 10px; border-top: 1px solid var(--line); counter-reset: sense; }
    .cam .di.first { margin-top: 4px; border-top: 0; padding-top: 0; }
    .di-head, .runon-head { display: flex; flex-wrap: wrap; align-items: center; gap: 4px 8px; }
    .di-info, .runon-info { display: contents; }
    .di-title, .hw_list { margin: 0; font-size: 20px; font-weight: 700; }
    .pos { padding: 0 8px; border-radius: 99px; background: var(--accent); color: var(--bg); font-size: 13px; font-weight: 600; }
    .guide { font-size: 13px; color: var(--sub); }
    .di-info > .trans { font-size: 14px; color: var(--sub); }
    .prons { flex-basis: 100%; display: flex; flex-wrap: wrap; align-items: center; gap: 6px; }
    .pron-info a { display: inline-flex; padding: 0 9px; border: 1px solid var(--line); border-radius: 99px; font-size: 13px; color: var(--sub); }
    .pron-info a:hover { color: var(--accent); border-color: var(--accent); }
    .pron-info.uk a::after { content: "英 🔊"; }
    .pron-info.us a::after { content: "美 🔊"; }
    .audio_play_button { display: none; }
    .pron { color: var(--sub); font-size: 14px; }
    .irreg-infls { flex-basis: 100%; font-size: 13px; color: var(--sub); }
    .irreg-infls a { color: var(--fg); font-weight: 600; }
    .irreg-infls .lab { background: none; padding: 0; }

    .def-block { margin-top: 12px; }
    .def-block.sense { position: relative; padding-left: 24px; counter-increment: sense; }
    .def-block.sense::before { content: counter(sense); position: absolute; left: 0; top: 2px; width: 17px; height: 17px; border-radius: 50%;
      background: var(--hover); color: var(--accent); font-size: 12px; font-weight: 700; line-height: 17px; text-align: center; }
    .zh { display: block; font-size: 16px; font-weight: 600; }
    .def { display: block; font-weight: 400; font-size: 14px; color: var(--sub); }
    .gram, .lab { display: inline-block; margin-right: 4px; padding: 0 5px; border-radius: 4px; background: var(--hover); color: var(--sub); font-size: 12px; font-weight: 500; line-height: 17px; }
    .lab .lab { margin: 0; padding: 0; }
    .examp { margin-top: 6px; padding-left: 10px; border-left: 2px solid var(--line); }
    .examp .eg { display: block; }
    .examp .trans { display: block; font-size: 13.5px; color: var(--sub); }
    .eg .b { color: var(--accent); font-weight: 600; }
    .gloss { color: var(--sub); font-size: 13px; }
    .obj { font-style: italic; }
    .more { display: inline-block; margin-top: 4px; padding-left: 12px; font-size: 13px; color: var(--accent); }
    .entry-xref { display: block; margin-top: 4px; font-size: 13px; color: var(--sub); }
    .entry-xref a { color: var(--accent); }

    .phrase-block { margin-top: 12px; padding: 8px 10px; border-radius: 8px; background: var(--hover); }
    .phrase-block .phrase-title { display: block; font-weight: 700; }
    .phrase-block .def-block, .phrase-block .runon { margin-top: 4px; padding-left: 0; }
    .phrase-block .gram, .phrase-block .lab { background: var(--bg); }
    .phrase-block .def-block.sense::before { content: none; }
    div.runon:not(.def-block):has(> .runon-head) { margin-top: 12px; }
    .runon-title { font-weight: 700; font-size: 16px; }
    .runon-title .w { color: var(--fg); }

    .collapse, .unbox, .res-g { display: block; }
    .unbox { margin: 6px 0; }
    .heading { display: inline-block; padding: 0 10px; border: 1px solid var(--line); border-radius: 99px; font-size: 13px; color: var(--accent); }
    .heading::after { content: " ▾"; }
    .is-active > .heading::after { content: " ▴"; }
    .unbox > .body { display: none; margin-top: 6px; }
    .unbox.is-active > .body { display: flex; flex-wrap: wrap; gap: 4px; }
    .unbox .body br { display: none; }
    .xr_ref a, .body > a { display: inline-block; padding: 0 8px; border-radius: 6px; background: var(--hover); font-size: 13px; }
    .pos1 .pos1 { padding: 0; }
    .hw_subword { margin-top: 4px; }
  `;

  // 语法和语体标签换成中文，一眼能看懂
  const LABELS = { C: '可数', U: '不可数', S: '单数', T: '及物', I: '不及物', L: '系动词', plural: '复数', 'C usually plural': '可数·常用复数',
    informal: '非正式', 'very informal': '很不正式', formal: '正式', mainly: '主要', disapproving: '贬义', approving: '褒义', old: '旧', 'old-fashioned': '过时',
    literary: '书面', slang: '俚语', offensive: '冒犯语', specialized: '术语', humorous: '幽默', UK: '英', US: '美', 'See also': '另见', Compare: '比较', Synonym: '同义', Opposite: '反义',
    'present participle': '现在分词', 'past tense': '过去式', 'past participle': '过去分词', comparative: '比较级', superlative: '最高级' };
  const SHOWN = 2; // 每个义项默认显示的例句数

  const el = (cls, text) => {
    const node = document.createElement('span');
    node.className = cls;
    if (text) node.textContent = text;
    return node;
  };

  globalThis.WL_cambridge = {
    css: CSS,
    match: (html) => /class="def-block/.test(html) && /cdo-section-title-hw|english_chinese/.test(html),
    arrange(root) {
      root.querySelector('.di')?.classList.add('first');
      root.querySelectorAll('.gram, .lab').forEach((node) => {
        // 只换文字节点，保留里面的结构
        const walker = document.createTreeWalker(node, NodeFilter.SHOW_TEXT);
        for (let t = walker.nextNode(); t; t = walker.nextNode()) {
          const key = t.data.trim();
          if (LABELS[key]) t.data = t.data.replace(key, LABELS[key]);
          else if (node.classList.contains('gram')) t.data = t.data.replace(/[[\]]/g, '').replace(/\b[CUSTIL]\b/g, (k) => LABELS[k]).replace(/\bor\b/g, '/').replace(/usually plural/g, '常用复数');
        }
      });
      root.querySelectorAll('.pos, .pos1').forEach((pos) => {
        const walker = document.createTreeWalker(pos, NodeFilter.SHOW_TEXT);
        const texts = [];
        for (let t = walker.nextNode(); t; t = walker.nextNode()) texts.push(t);
        texts.forEach((t) => { t.data = t.data.replace(/\b[CUSTIL]\b(?![.'’])/g, (k, at, all) => (/[[\],]|^\s*[CUSTIL]\s*$/.test(all) ? LABELS[k] : k)).replace(/usually plural/g, '常用复数').replace(/\s+or\s+/g, '/').replace(/\[\s*/g, '· ').replace(/\s*\]/g, ''); });
      });
      // “noun (INVOLVEMENT)” 拆成词性和义群提示
      root.querySelectorAll('.di-info .pos').forEach((pos) => {
        const m = pos.textContent.match(/^(.*?)\s*\((.+)\)\s*$/);
        if (!m) return;
        pos.textContent = m[1];
        pos.closest('.posgram').append(' ', el('guide', m[2].toLowerCase()));
      });
      // 发音按钮和音标单独成行
      root.querySelectorAll('.di-info, .runon-info').forEach((info) => {
        const parts = info.querySelectorAll(':scope > .pron-info, :scope > .pron');
        if (!parts.length) return;
        const row = el('prons');
        const inflections = info.querySelector(':scope > .irreg-infls');
        row.append(...parts);
        info.insertBefore(row, inflections);
      });
      // 中文释义放到英文释义前面
      root.querySelectorAll('.def-block, .runon').forEach((block) => {
        const zh = block.querySelector(':scope > .def-body > .trans');
        const head = block.querySelector(':scope > .def-head');
        if (zh) { zh.className = 'zh'; (head || zh.parentNode).before(zh); }
        if (head && block.querySelector('.def')) block.classList.add('def-block', 'sense');
      });
      root.querySelectorAll('.def-body').forEach((body) => {
        const rest = [...body.querySelectorAll(':scope > .examp')].slice(SHOWN);
        if (!rest.length) return;
        rest.forEach((n) => n.classList.add('wl-hide'));
        const label = `还有 ${rest.length} 个例句`;
        const more = el('more', label);
        more.addEventListener('click', () => {
          const open = rest[0].classList.contains('wl-hide');
          rest.forEach((n) => n.classList.toggle('wl-hide', !open));
          more.textContent = open ? '收起例句' : label;
        });
        body.append(more);
      });
      const names = { Contents: '目录', 'Related Phrases/Idioms': '相关短语 / 习语', 'Related Phrasal Verbs': '相关短语动词' };
      root.querySelectorAll('.unbox > .heading').forEach((h) => { h.textContent = names[h.textContent.trim()] || h.textContent; });
    },
  };
})();

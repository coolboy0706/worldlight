// AI 解释按【栏目】排版，网页卡片和复习页共用。只用 textContent，不解析 HTML
globalThis.WL_explanation = (answer) => {
  const make = (cls, text) => {
    const n = document.createElement('div');
    n.className = cls;
    if (text !== undefined) n.textContent = text;
    return n;
  };
  const box = make('explain');
  for (const line of answer.replace(/\*\*|`|^#+\s*/gm, '').split('\n')) {
    const m = line.trim().match(/^【(.+?)】\s*(.*)$/);
    if (m) box.append(make('section', m[1]));
    const rest = m ? m[2] : line.trim();
    if (rest) box.append(make('', rest));
  }
  return box;
};

// 回答里常见的 Markdown：标题、列表、加粗、代码。全部用 textContent，不解析 HTML
globalThis.WL_markdown = (text) => {
  const make = (tag, cls, content) => {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (content !== undefined) n.textContent = content;
    return n;
  };
  const inline = (node, line) => {
    line.split(/(\*\*[^*]+\*\*|`[^`]+`)/).forEach((part) => {
      if (/^\*\*.+\*\*$/.test(part)) node.append(make('b', '', part.slice(2, -2)));
      else if (/^`.+`$/.test(part)) node.append(make('code', '', part.slice(1, -1)));
      else if (part) node.append(part);
    });
    return node;
  };
  const box = make('div', 'md');
  let code = null;
  for (const line of text.split('\n')) {
    if (/^\s*```/.test(line)) { code = code ? null : box.appendChild(make('pre')); continue; }
    if (code) { code.append(`${line}\n`); continue; }
    if (!line.trim()) continue;
    const heading = line.match(/^#{1,6}\s+(.*)$/);
    const item = line.match(/^(\s*)(?:[-*•]|(\d+)[.、)])\s+(.*)$/);
    if (heading) box.append(inline(make('h4'), heading[1]));
    else if (item) {
      const row = make('div', item[1].length > 1 ? 'li sub' : 'li');
      row.append(make('span', 'dot', item[2] ? `${item[2]}.` : '•'), inline(make('span'), item[3]));
      box.append(row);
    } else box.append(inline(make('p'), line));
  }
  return box;
};

// 每个词固定一种颜色（生词本和复习页一致），方便靠颜色联想
globalThis.WL_tone = (key) => {
  const tones = ['#6366f1', '#0ea5e9', '#10b981', '#f59e0b', '#ec4899', '#8b5cf6'];
  return tones[([...key].reduce((n, c) => Math.imul(n ^ c.codePointAt(0), 16777619) >>> 0, 2166136261) >>> 8) % tones.length];
};
globalThis.WL_speakerIcon = () => {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('aria-hidden', 'true');
  const path = document.createElementNS(ns, 'path');
  path.setAttribute('d', 'M4 9.5h3.5L12 5.5v13l-4.5-4H4zM15.5 9a4.2 4.2 0 0 1 0 6M18 6.5a8 8 0 0 1 0 11');
  svg.append(path);
  return svg;
};

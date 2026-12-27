import { parseBackup } from './srs.js';

const $ = (id) => document.getElementById(id);
let words = {};

const el = (tag, cls, text) => {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text !== undefined) n.textContent = text;
  return n;
};
const button = (text, onClick) => { const b = el('button', '', text); b.onclick = onClick; return b; };

function render() {
  const q = $('search').value.trim().toLowerCase();
  const filter = $('filter').value;
  const items = Object.entries(words)
    .filter(([k, w]) => {
      if (!w || typeof w !== 'object') return false;
      const translation = typeof w.translation === 'string' ? w.translation : '';
      return (filter === 'all' || w.status === filter) && (!q || String(k).toLowerCase().includes(q) || translation.toLowerCase().includes(q));
    })
    .sort((a, b) => (Number(b[1]?.addedAt) || 0) - (Number(a[1]?.addedAt) || 0));

  $('list').replaceChildren(...items.map(([key, w]) => {
    const item = el('div', 'word');
    const head = el('div', 'word-head');
    head.append(el('strong', '', w.text || key), el('span', 'word-translation', w.translation || '暂无释义'));
    const status = el('span', `word-status ${w.status === 'mastered' ? 'mastered' : 'learning'}`, w.status === 'mastered' ? '已掌握' : '学习中');
    head.append(status);
    const ops = el('div', 'ops');
    const learning = w.status === 'learning';
    ops.append(
      button('发音', () => chrome.runtime.sendMessage({ type: 'speak', text: w.text })),
      button(learning ? '标为已掌握' : '重新学习', () => chrome.runtime.sendMessage({ type: 'setStatus', key, status: learning ? 'mastered' : 'learning' })),
      button('删除', () => chrome.runtime.sendMessage({ type: 'remove', key })),
    );
    if (/^https?:/.test(w.url)) {
      const a = el('a', 'hint', '来源网页');
      a.href = w.url;
      a.target = '_blank';
      ops.append(a);
    }
    item.append(head, el('div', 'context', w.context || ''));
    if (w.ai && typeof w.ai.answer === 'string') {
      const details = el('details');
      details.append(el('summary', 'hint', 'AI 解释'), WL_explanation(w.ai.answer));
      item.append(details);
    }
    item.append(ops);
    return item;
  }));
  if (!items.length) $('list').append(el('p', 'hint', '这里还没有单词。打开英文网页，单击单词后点星标即可收藏。'));
}

$('export').onclick = () => {
  // 以 = + - @ 开头的内容前加引号，避免被表格软件当成公式
  const cell = (v = '') => `"${String(v).replace(/^([=+\-@])/, "'$1").replace(/"/g, '""')}"`;
  const rows = [['单词', '释义', '原句', '来源', '状态'], ...Object.values(words).map((w) => [w.text, w.translation, w.context, w.url, w.status])];
  const blob = new Blob(['\ufeff' + rows.map((r) => r.map(cell).join(',')).join('\r\n')], { type: 'text/csv' });
  const a = el('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'wordlight.csv';
  a.click();
};
const download = (blob, name) => {
  const a = el('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
};
// 备份只含生词本，不含 API Key
$('backup').onclick = () => download(new Blob([JSON.stringify({ app: 'wordlight', words })], { type: 'application/json' }),
  `wordlight-备份-${new Date().toLocaleDateString('sv')}.json`);
$('restore').onclick = () => $('file').click();
$('file').onchange = async (e) => {
  const file = e.target.files[0];
  e.target.value = '';
  if (!file) return;
  try {
    const incoming = parseBackup(await file.text());
    const added = Object.keys(incoming).filter((k) => !Object.hasOwn(words, k)).length;
    const res = await chrome.runtime.sendMessage({ type: 'importWords', words: incoming });
    if (!res.ok) throw new Error(res.error);
    $('status').textContent = `已恢复 ${added} 个词，已有的词保持不变`;
  } catch (err) { $('status').textContent = err.message; }
};

$('search').oninput = render;
$('filter').onchange = render;
chrome.storage.onChanged.addListener((c) => { if (c.words) { words = c.words.newValue || {}; render(); } });
chrome.storage.local.get('words').then((d) => { words = d.words || {}; render(); });

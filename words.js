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

const speak = (text) => chrome.runtime.sendMessage({ type: 'speak', text });
const statusTag = (w) => el('span', `word-status ${w.status === 'mastered' ? 'mastered' : 'learning'}`, w.status === 'mastered' ? '已掌握' : '学习中');
const dialog = $('detail');
let openKey = null;

// 原句里把目标词标出来
function sentence(w) {
  const box = el('p', 'detail-context');
  const escaped = String(w.text || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const parts = escaped ? w.context.split(new RegExp(`(?<![\\p{L}\\p{N}])(${escaped})(?![\\p{L}\\p{N}])`, 'iu')) : [w.context];
  parts.forEach((part, i) => box.append(i % 2 ? el('mark', '', part) : part));
  return box;
}

function card(key, w) {
  const item = el('article', 'word-card');
  item.dataset.key = key;
  const open = el('button', 'word-open');
  open.type = 'button';
  open.setAttribute('aria-label', `查看 ${w.text || key} 的详情`);
  open.onclick = () => show(key, item);
  const sound = button('🔊', () => speak(w.text || key));
  sound.className = 'word-sound';
  sound.setAttribute('aria-label', `朗读 ${w.text || key}`);
  const foot = el('div', 'word-foot');
  foot.append(statusTag(w));
  if (w.ai && typeof w.ai.answer === 'string') foot.append(el('span', 'word-ai', 'AI 解释'));
  item.append(open, sound, el('strong', 'word-title', w.text || key), el('p', 'word-translation', w.translation || '暂无释义'),
    el('p', 'context', w.context || ''), foot);
  return item;
}

function fillDetail() {
  const key = openKey;
  const w = words[key];
  const close = button('×', () => dialog.close());
  close.className = 'detail-close';
  close.setAttribute('aria-label', '关闭');
  const head = el('div', 'detail-head');
  head.append(el('h2', '', w.text || key), statusTag(w));
  const body = el('div', 'detail-body');
  body.append(close, head);
  if (w.phonetic) body.append(el('div', 'detail-phonetic', w.phonetic));
  body.append(el('div', 'detail-translation', w.translation || '暂无释义'));

  const listen = el('div', 'detail-listen');
  listen.append(button('🔊 读单词', () => speak(w.text || key)));
  if (w.context) listen.append(button('读整句', () => speak(w.context)));
  body.append(listen);

  if (w.context) body.append(el('div', 'detail-label', '原句'), sentence(w));
  if (w.ai && typeof w.ai.answer === 'string') body.append(el('div', 'detail-label', 'AI 解释'), WL_explanation(w.ai.answer));
  if (w.addedAt) body.append(el('p', 'hint', `收藏于 ${new Date(w.addedAt).toLocaleDateString('zh-CN')}`));

  const learning = w.status === 'learning';
  const ops = el('div', 'detail-ops');
  const toggle = button(learning ? '标为已掌握' : '重新学习', () => chrome.runtime.sendMessage({ type: 'setStatus', key, status: learning ? 'mastered' : 'learning' }));
  toggle.className = 'primary';
  const remove = button('删除', () => chrome.runtime.sendMessage({ type: 'remove', key }));
  remove.className = 'danger';
  ops.append(toggle);
  if (/^https?:/.test(w.url)) {
    const a = el('a', 'button-link', '来源网页');
    a.href = w.url;
    a.target = '_blank';
    ops.append(a);
  }
  ops.append(remove);
  body.append(ops);
  dialog.setAttribute('aria-label', w.text || key);
  dialog.replaceChildren(body);
}

// 从被点的词卡位置放大到中间
function show(key, from) {
  openKey = key;
  fillDetail();
  dialog.showModal();
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const a = from.getBoundingClientRect();
  const b = dialog.getBoundingClientRect();
  const dx = a.left + a.width / 2 - (b.left + b.width / 2);
  const dy = a.top + a.height / 2 - (b.top + b.height / 2);
  dialog.animate([{ transform: `translate(${dx}px, ${dy}px) scale(${a.width / b.width})`, opacity: .2 }, { transform: 'none', opacity: 1 }],
    { duration: 220, easing: 'cubic-bezier(.2,.8,.2,1)' });
}

// 点遮罩关闭
dialog.onclick = (e) => { if (e.target === dialog) dialog.close(); };
dialog.onclose = () => {
  const item = [...$('list').children].find((n) => n.dataset.key === openKey);
  openKey = null;
  item?.querySelector('.word-open').focus({ preventScroll: true });
};

function render() {
  const q = $('search').value.trim().toLowerCase();
  const filter = $('filter').value;
  const all = Object.entries(words).filter(([, w]) => w && typeof w === 'object');
  const items = all
    .filter(([k, w]) => {
      const translation = typeof w.translation === 'string' ? w.translation : '';
      return (filter === 'all' || w.status === filter) && (!q || String(k).toLowerCase().includes(q) || translation.toLowerCase().includes(q));
    })
    .sort((a, b) => (Number(b[1].addedAt) || 0) - (Number(a[1].addedAt) || 0));

  $('count').textContent = items.length === all.length ? `共 ${all.length} 个单词` : `显示 ${items.length} 个 · 共 ${all.length} 个`;
  $('list').replaceChildren(...items.map(([key, w]) => card(key, w)));
  if (!items.length) $('list').append(el('p', 'word-empty', all.length ? '没有符合条件的单词。' : '这里还没有单词。打开英文网页，单击单词后点星标即可收藏。'));
  if (openKey !== null) {
    if (words[openKey]) fillDetail();
    else dialog.close();
  }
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

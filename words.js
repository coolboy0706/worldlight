import { sentenceTranslation } from './context.js';
import { storyId, generateStory } from './story.js';
import { dayKey, dueAt, isDue, parseBackup, parseBackupLog, parseCsv, tally, toCsv, total } from './srs.js';

import { levelOf } from './levels.js';
const $ = (id) => document.getElementById(id);
let words = {};
let filter = 'learning';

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
let view = null; // 当前详情里的词典和 AI 区块，生词本刷新时原样保留，不重复查询

const settingsLink = () => {
  const a = el('a', 'detail-link', '去设置 →');
  a.href = 'options.html';
  return a;
};

// 本地词典释义，只在本机查
function dictSection(text) {
  if (text.length > 40 || text.split(/\s+/).length > 4) return null; // 整句不查词典
  const box = el('section', 'detail-dict');
  const label = el('div', 'detail-label', '词典释义');
  const content = el('div');
  box.append(label, content);
  let turn = 0;
  const load = async (word) => {
    const mine = ++turn;
    content.replaceChildren(el('p', 'hint', '正在查词典…'));
    let res;
    try { res = await chrome.runtime.sendMessage({ type: 'translate', text: word, engine: 'dict' }); }
    catch (e) { res = { ok: false, error: e.message }; }
    if (mine !== turn) return;
    const back = word === text ? [] : [button(`← 返回 ${text}`, () => load(text))];
    if (!res.ok) {
      label.textContent = '词典释义';
      content.replaceChildren(...back, el('p', 'hint', res.error));
      if (/导入/.test(res.error)) content.append(settingsLink());
      return;
    }
    label.textContent = `词典释义 · ${res.data.source}`;
    content.replaceChildren(...back, WL_dictView(res.data.html, res.data.css, {
      speak: (voice, other) => chrome.runtime.sendMessage({ type: 'speak', text: other || word, voice }),
      open: load,
    }));
  };
  load(text);
  return box;
}

// 结合原句的 AI 解释：保存过就直接显示，没有就生成一次并存进生词本
function aiSection(key, w) {
  const text = w.text || key;
  const context = w.context || '';
  const box = el('section', 'detail-ai');
  const content = el('div');
  box.append(el('div', 'detail-label', context ? 'AI 解释 · 结合这句话' : 'AI 解释'), content);
  let port = null;
  const stop = () => { port?.disconnect(); port = null; };
  const showText = (answer) => content.replaceChildren(WL_explanation(answer));
  const fail = (message) => {
    stop();
    content.append(el('p', 'detail-error', message), button('重试', generate));
    if (/设置/.test(message)) content.append(settingsLink());
  };
  function generate() {
    stop();
    content.replaceChildren(el('p', 'hint', '正在结合原句解释…'));
    const mine = port = chrome.runtime.connect({ name: 'wl-stream' });
    mine.onMessage.addListener(async (m) => {
      if (port !== mine) return;
      if (m.error) return fail(m.error);
      if (m.text) showText(m.text);
      if (!m.done) return;
      stop();
      const res = await chrome.runtime.sendMessage({ type: 'setAi', key, ai: { answer: m.text, context } });
      if (!res.ok) content.append(el('p', 'detail-error', `没能保存解释：${res.error}`));
    });
    mine.onDisconnect.addListener(() => { if (port === mine) { port = null; fail('连接中断'); } });
    mine.postMessage({ type: 'explain', text, context });
  }
  // 别的句子里生成的解释不能套在这句原句下面
  const saved = typeof w.ai?.answer === 'string' && (w.ai.context ?? context) === context;
  if (saved) showText(w.ai.answer);
  else generate();
  return { box, stop };
}

// 没存音标的词，从 AI 解释里取
const phoneticOf = (w) => (w.phonetic ? `/${w.phonetic.replace(/^\/|\/$/g, '')}/` : w.ai?.answer?.match(/【词性】\s*(\/[^/\n]+\/)/)?.[1] || '');

// 原句里把目标词标出来
function sentence(w, cls = 'detail-context') {
  const box = el('p', cls);
  const escaped = String(w.text || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const parts = escaped ? w.context.split(new RegExp(`(?<![\\p{L}\\p{N}])(${escaped})(?![\\p{L}\\p{N}])`, 'iu')) : [w.context];
  parts.forEach((part, i) => box.append(i % 2 ? el('mark', '', part) : part));
  return box;
}

function card(key, w) {
  const item = el('article', 'word-card');
  item.dataset.key = key;
  item.style.setProperty('--tone', WL_tone(key));
  const open = el('button', 'word-open');
  open.type = 'button';
  open.setAttribute('aria-label', `查看 ${w.text || key} 的详情`);
  open.onclick = () => show(key, item);
  const sound = button('', () => speak(w.text || key));
  sound.className = 'word-sound';
  sound.setAttribute('aria-label', `朗读 ${w.text || key}`);
  sound.append(WL_speakerIcon());

  const foot = el('div', 'word-foot');
  foot.append(statusTag(w));
  const meta = el('span', 'word-meta');
  const {level,estimated} = levelOf(w.text || key);
  const badge = el('span','word-level',level);
  badge.dataset.band = level[0];
  badge.title = `词汇难度 ${level} · ${estimated ? '学习参考估级' : '词表参考'}`;
  badge.setAttribute('aria-label',badge.title);
  meta.append(badge);
  const reviews = total(tally(w.stats));
  if (reviews) meta.append(el('span', '', `复习 ${reviews} 次`));
  if (w.addedAt) meta.append(el('span', '', new Date(w.addedAt).toLocaleDateString('zh-CN', { month: 'numeric', day: 'numeric' })));
  foot.append(meta);

  const title = el('strong', 'word-title');
  title.append(el('span', '', w.text || key));
  open.title = w.text || key;
  const src = storySource(key,w);
  if (src) {
    const art = el('img', 'card-story');
    art.alt = '';
    art.draggable = false;
    art.src = src;
    item.append(art);
  }
  item.append(open, sound, title);
  const phonetic = phoneticOf(w);
  if (phonetic) item.append(el('span', 'word-phonetic', phonetic));
  item.append(el('p', 'word-translation', w.translation || '暂无释义'));
  if (w.context) item.append(sentence(w, 'context'));
  item.append(foot);
  return item;
}

const stories = new Map([
  ['serendipity', '读者翻旧书，意外发现夹着的藏宝图'],
  ['flooded', '游戏手柄和应用图标多到把人淹没'],
  ['censorship', '审查员把文字涂黑，旁边的人惊讶地捂住嘴'],
  ['tease', '故事讲到一半，听众急着追问下文'],
  ['resistance', '双臂交叉，拒绝对方递来的文件'],
  ['monopoly', '大公司门前排长队，小店无人光顾'],
]);

const pictures = new Map();
const pendingStories = new Set();
const storyErrors = new Map();
function storySource(key,w) {
  const name = key.toLowerCase();
  return pictures.get(storyId(key,w)) || (stories.has(name) ? `stories/${name}.webp` : '');
}
function addStory(hero, key) {
  const src = storySource(key,words[key]);
  if (!src) return;
  const description = src.startsWith('data:') ? `${key} 的关联图` : stories.get(key.toLowerCase());
  const image = el('img');
  image.alt = description;
  image.src = src;
  const art = button('', () => {
    const zoom = el('dialog', 'story-zoom');
    zoom.setAttribute('aria-label', description + '，点击或按 Esc 关闭');
    zoom.append(image.cloneNode());
    zoom.onclick = () => zoom.close();
    zoom.onclose = () => zoom.remove();
    document.body.append(zoom);
    zoom.showModal();
  });
  art.className = 'story-art';
  art.setAttribute('aria-label', '放大插画：' + description);
  art.append(image);
  hero.classList.add('with-story');
  hero.append(art);
}

function translationRow(key,w) {
  const row=el('p','detail-context sentence-zh');
  row.setAttribute('aria-live','polite');
  async function load() {
    row.replaceChildren('正在翻译原句…');
    try {
      const {before,focus,after}=await sentenceTranslation(key,w);
      row.replaceChildren(before,el('mark','',focus),after);
    } catch (e) {
      row.replaceChildren('译文：'+e.message+' ',button('重试',load));
      if(e.message.includes('设置')) row.append(settingsLink());
    }
  }
  load();
  return row;
}

function fillDetail() {
  const key = openKey;
  const w = words[key];
  const close = button('×', () => dialog.close());
  close.className = 'detail-close';
  close.setAttribute('aria-label', '关闭');
  if (view && (view.key!==key || view.context!==w.context)) { view.ai.stop(); view=null; }
  view ||= { key, context:w.context, dict:dictSection(w.text || key), ai:aiSection(key,w), zh:w.context ? translationRow(key,w) : null };
  const head = el('div', 'detail-head');
  head.append(el('h2', '', w.text || key), statusTag(w));
  const body = el('div', 'detail-body');
  const hero = el('div', 'detail-hero');
  hero.append(head);
  const phonetic = phoneticOf(w);
  if (phonetic) hero.append(el('div', 'detail-phonetic', phonetic));
  hero.append(el('div', 'detail-translation', w.translation || '暂无释义'));
  body.append(close, hero);

  const listen = el('div', 'detail-listen');
  listen.append(button('🔊 读单词', () => speak(w.text || key)));
  if (w.context) listen.append(button('读整句', () => speak(w.context)));
  const id = storyId(key,w);
  const busy = pendingStories.has(id);
  const make = button(busy ? '生成中…' : '生成关联图', async () => {
    if (pendingStories.has(id)) return;
    pendingStories.add(id);
    storyErrors.delete(id);
    fillDetail();
    try {
      pictures.set(id, await generateStory(key,w));
    } catch (error) { storyErrors.set(id,error.message); }
    finally { pendingStories.delete(id); render(); }
  });
  make.className = 'make-story';
  make.disabled = busy;
  make.title = '先由 AI 解释接口结合原句构思，再将场景描述交给生图接口。成功后替换旧图，可能产生费用';
  listen.append(make);
  hero.append(listen);
  if (busy || storyErrors.has(id)) {
    const note = el('p',busy ? 'hint' : 'detail-error',busy ? '可关闭词卡，请保留生词本页面' : storyErrors.get(id));
    note.setAttribute('role','status');
    if (!busy) {
      const link = el('a','detail-link','生图设置');
      link.href = 'options.html#storySettings'; link.target = '_blank'; note.append(link);
    }
    hero.append(note);
  }
  addStory(hero, key);

  if (w.context) body.append(el('div', 'detail-label', '原句'), sentence(w), view.zh);
  body.append(view.ai.box);
  if (view.dict) body.append(view.dict);
  const t = tally(w.stats);
  const facts = [
    w.addedAt && `收藏于 ${new Date(w.addedAt).toLocaleDateString('zh-CN')}`,
    total(t) && `复习 ${total(t)} 次（认识 ${t.good} · 模糊 ${t.hard} · 忘了 ${t.again}）`,
    w.status === 'learning' && w.addedAt && (isDue(w) ? '今天该复习' : `下次复习 ${new Date(dueAt(w)).toLocaleDateString('zh-CN')}`),
  ];
  body.append(el('p', 'hint', facts.filter(Boolean).join(' · ')));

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
  dialog.style.setProperty('--tone', WL_tone(key));
  dialog.setAttribute('aria-label', w.text || key);
  dialog.replaceChildren(body);
}

// 从被点的词卡位置放大到中间
function show(key, from) {
  openKey = key;
  fillDetail();
  dialog.showModal();
  dialog.scrollTop = 0;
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
  view?.ai.stop();
  view = null;
  item?.querySelector('.word-open').focus({ preventScroll: true });
};

function renderWordWall(all) {
  const wall = $('wordWall');
  const items = all.slice().sort((a, b) => (Number(b[1].addedAt) || 0) - (Number(a[1].addedAt) || 0)).slice(0, 48);
  const signature = JSON.stringify(items.map(([key, w]) => [key, w.text, w.translation]));
  if (wall.dataset.signature === signature) return;
  wall.dataset.signature = signature;
  wall.hidden = items.length === 0;
  wall.replaceChildren();
  for (let col = 0; col < Math.min(4, items.length); col++) {
    const column = el('div', `word-wall-column word-wall-column-${col + 1}`);
    const track = el('div', 'word-wall-track');
    const sourceLane = items.filter((_, i) => i % 4 === col);
    const lane = Array.from({ length: Math.max(14, sourceLane.length) }, (_, i) => sourceLane[i % sourceLane.length]);
    for (let cycle = 0; cycle < 2; cycle++) {
      const group = el('div', 'word-wall-cycle');
      group.setAttribute('aria-hidden', 'true');
      for (const [key, w] of lane) {
        const pair = el('div', 'word-wall-pair');
        pair.append(el('b', '', w.text || key), el('span', '', w.translation || '暂无释义'));
        group.append(pair);
      }
      track.append(group);
    }
    column.append(track);
    wall.append(column);
  }
}

// 用皮肤原始字号测量实际字宽；同批读写，卡片变宽时可恢复原字号。
function fitTitles(titles) {
  const spans = Array.from(titles, t => t.firstElementChild);
  for (const s of spans) { s.style.fontSize = ''; s.style.transform = ''; }
  const sizes = spans.map(s => {
    const width = s.parentElement.clientWidth - 2;
    if (width <= 0 || s.offsetWidth <= width) return null;
    return {width, size: Math.max(11, Math.floor(parseFloat(getComputedStyle(s).fontSize)*width/s.offsetWidth*10)/10)};
  });
  sizes.forEach((m,i)=>{if(m) spans[i].style.fontSize = `${m.size}px`;});
  // 超长短语在浏览器限制最小字号时仍完整显示，详情和悬停保留原文。
  const scales = sizes.map((m,i)=>m && m.width/spans[i].offsetWidth);
  scales.forEach((scale,i)=>{if(scale && scale<1) spans[i].style.transform=`scale(${scale})`;});
}
const titleObserver = new ResizeObserver(entries=>fitTitles(entries.map(e=>e.target).filter(t=>t.isConnected)));
const refit = () => fitTitles($('list').querySelectorAll('.word-title'));
new MutationObserver(refit).observe(document.documentElement,{attributes:true,attributeFilter:['data-skin']});
document.fonts.addEventListener('loadingdone',refit);

function render() {
  const q = $('search').value.trim().toLowerCase();
  const all = Object.entries(words).filter(([, w]) => w && typeof w === 'object');
  for (const b of $('filter').children) {
    b.querySelector('em').textContent = all.filter(([, w]) => b.dataset.value === 'all' || w.status === b.dataset.value).length;
  }
  const due = all.filter(([, w]) => isDue(w)).length;
  $('start').textContent = due ? `开始复习 · ${due}` : '开始复习';
  const items = all
    .filter(([k, w]) => {
      const translation = typeof w.translation === 'string' ? w.translation : '';
      return (filter === 'all' || w.status === filter) && (!q || String(k).toLowerCase().includes(q) || translation.toLowerCase().includes(q));
    })
    .sort((a, b) => (Number(b[1].addedAt) || 0) - (Number(a[1].addedAt) || 0));

  $('count').textContent = items.length === all.length ? `共 ${all.length} 个单词` : `显示 ${items.length} 个 · 共 ${all.length} 个`;
  renderWordWall(all);
  titleObserver.disconnect();
  $('list').replaceChildren(...items.map(([key, w]) => card(key, w)));
  for(const title of $('list').querySelectorAll('.word-title')) titleObserver.observe(title);
  if (!items.length) $('list').append(el('p', 'word-empty', all.length ? '没有符合条件的单词。' : '这里还没有单词。打开英文网页，划选单词，点翻译后再点星标即可收藏。'));
  if (openKey !== null) {
    if (words[openKey]) fillDetail();
    else dialog.close();
  }
}

const download = (content, type, name) => {
  const a = el('a');
  a.href = URL.createObjectURL(new Blob([content], { type }));
  a.download = name;
  a.click();
};
const fileName = (ext) => `worldlight-备份-${dayKey(Date.now())}.${ext}`;

const menu = (open) => {
  $('backupMenu').hidden = !open;
  $('backup').setAttribute('aria-expanded', String(open));
};
$('backup').onclick = () => menu($('backupMenu').hidden);
document.addEventListener('click', (e) => { if (!e.target.closest('.menu')) menu(false); });
document.addEventListener('keydown', (e) => {
  if (e.key !== 'Escape' || $('backupMenu').hidden) return;
  menu(false);
  $('backup').focus();
});
// 备份只含生词本和复习记录，不含 API Key
$('exportJson').onclick = async () => {
  menu(false);
  const { reviewLog = {} } = await chrome.storage.local.get('reviewLog');
  download(JSON.stringify({ app: 'worldlight', words, reviewLog }), 'application/json', fileName('json'));
};
$('exportCsv').onclick = () => {
  menu(false);
  download(toCsv(words), 'text/csv', fileName('csv'));
};
$('import').onclick = () => $('file').click();
$('file').onchange = async (e) => {
  const file = e.target.files[0];
  e.target.value = '';
  if (!file) return;
  try {
    const bytes = await file.arrayBuffer();
    let text;
    // 有些表格软件把 CSV 存成 GBK
    try { text = new TextDecoder('utf-8', { fatal: true }).decode(bytes); } catch { text = new TextDecoder('gb18030').decode(bytes); }
    const csv = /\.csv$/i.test(file.name);
    const incoming = csv ? parseCsv(text, WL_LANGS.en.normalize) : parseBackup(text);
    const added = Object.keys(incoming).filter((k) => !Object.hasOwn(words, k)).length;
    const skipped = Object.keys(incoming).length - added;
    const res = await chrome.runtime.sendMessage({ type: 'importWords', words: incoming, ...(!csv && { reviewLog: parseBackupLog(text) }) });
    if (!res.ok) throw new Error(res.error);
    $('status').textContent = `已导入 ${added} 个词${skipped ? `，${skipped} 个已经有了，保持原样` : ''}`;
  } catch (err) { $('status').textContent = err.message; }
};

for (const b of $('filter').children) {
  b.onclick = () => {
    filter = b.dataset.value;
    for (const other of $('filter').children) other.setAttribute('aria-pressed', String(other === b));
    render();
  };
}
$('search').oninput = render;
// 只加载新词条的缓存；复习、搜索和 AI 解释更新不重新读取整本图片。
const loadedStories = new Set();
async function loadWords(next) {
  words = next;
  const ids = Object.entries(next).filter(([,w])=>w).map(([k,w])=>storyId(k,w)).filter(id=>!loadedStories.has(id));
  render();
  if (!ids.length) return;
  const cached = await chrome.storage.local.get(ids);
  if (words !== next) return;
  for (const id of ids) {
    if (!loadedStories.has(id) && cached[id]?.startsWith?.('data:image/webp;base64,')) pictures.set(id,cached[id]);
    loadedStories.add(id);
  }
  if (Object.keys(cached).length) render();
}
chrome.storage.onChanged.addListener((changes, area) => {
  if (area !== 'local') return;
  let changed=false;
  for (const [id,change] of Object.entries(changes)) {
    if (!id.startsWith('story:')) continue;
    if (change.newValue?.startsWith?.('data:image/webp;base64,')) {
      pictures.set(id,change.newValue);
      loadedStories.add(id);
    } else pictures.delete(id);
    changed=true;
  }
  if (changes.words) {
    const next = changes.words.newValue || {};
    const removed = Object.entries(changes.words.oldValue || {}).filter(([key,w])=>w && (!next[key] || storyId(key,w)!==storyId(key,next[key]))).map(([key,w])=>storyId(key,w));
    for (const id of removed) { pictures.delete(id); loadedStories.delete(id); storyErrors.delete(id); }
    if (removed.length) chrome.storage.local.remove(removed);
    loadWords(next);
  } else if (changed) render();
});
chrome.storage.local.get('words').then(d=>loadWords(d.words || {}));

// 通过 Obsidian 社区插件 Local REST API 写笔记：生词都写进一个「单词本.md」
import { dueAt } from './srs.js';

const START = '<!-- worldlight:start -->';
const END = '<!-- worldlight:end -->';
const LEGACY_NAME = 'word' + 'light';
export const DEFAULT_OBSIDIAN_FOLDER = 'worldlight';
export function obsidianFolder(value) {
  const parts = (value || '').split('/').map((s) => s.trim()).filter((s) => s && !s.startsWith('.'));
  return parts.map((s) => s.toLowerCase() === LEGACY_NAME ? DEFAULT_OBSIDIAN_FOLDER : s).join('/') || DEFAULT_OBSIDIAN_FOLDER;
}

const fileName = (key) => key.replace(/[\\/:*?"<>|#^[\]\u0000-\u001f]/g, ' ').replace(/\s+/g, ' ')
  .replace(/^[. ]+/, '').slice(0, 80).replace(/[. ]+$/, '') || 'word';
const folderOf = (cfg) => obsidianFolder(cfg.obsidianFolder).split('/');
const vaultPath = (cfg, name) => `/vault/${[...folderOf(cfg), `${name}.md`].map(encodeURIComponent).join('/')}`;
const INDEX = '单词本';

async function request(cfg, path, options = {}) {
  if (!cfg.obsidianKey) throw new Error('请在设置里填写 Obsidian 的 API Key');
  let res;
  try {
    res = await fetch((cfg.obsidianUrl || '').trim().replace(/\/+$/, '') + path, {
      ...options,
      headers: { Authorization: `Bearer ${cfg.obsidianKey}`, ...options.headers },
      cache: 'no-store',
      signal: AbortSignal.timeout(8000),
    });
  } catch {
    throw new Error('连不上 Obsidian：请确认它已打开，并启用了 Local REST API 的 HTTP 服务');
  }
  if (res.status === 401) throw new Error('Obsidian 的 API Key 不正确');
  return res;
}

// Obsidian 的索引区分大小写，而 macOS 磁盘不区分：设置里的目录名与库中实际目录大小写不一致时，
// 覆盖已有文件会返回 500（File already exists）。同步前先按库中的真实大小写解析目录。
const folderCache = new WeakMap();
async function withFolder(cfg) {
  let actual = folderCache.get(cfg);
  if (actual === undefined) {
    const want = obsidianFolder(cfg.obsidianFolder);
    const segs = want.split('/');
    let prefix = '', matched = 0;
    for (const seg of segs) {
      const res = await request(cfg, `/vault/${prefix ? `${encodeURI(prefix)}/` : ''}`);
      if (!res.ok) break;
      const { files = [] } = await res.json().catch(() => ({}));
      const hit = files.find((f) => f.replace(/\/$/, '').toLowerCase() === seg.toLowerCase());
      if (!hit) break;
      prefix = prefix ? `${prefix}/${hit.replace(/\/$/, '')}` : hit.replace(/\/$/, '');
      matched++;
    }
    actual = matched === segs.length ? prefix : want;
    folderCache.set(cfg, actual);
  }
  if (actual !== obsidianFolder(cfg.obsidianFolder)) cfg.obsidianFolder = actual;
  return cfg;
}

export async function testObsidian(cfg) {
  cfg = await withFolder(cfg);
  const res = await request(cfg, '/vault/');
  if (!res.ok) throw new Error(`Obsidian 返回 ${res.status}`);
}

function block(w) {
  const quote = (s) => s.split('\n').map((l) => `> ${l}`).join('\n');
  const parts = [`**${w.translation.replace(/\n/g, ' ')}**`];
  if (w.context) parts.push('### 原句', quote(w.context));
  if (w.ai?.answer) parts.push('### AI 解释', w.ai.answer.replace(/^【(.+?)】\s*/gm, '**$1**\n').trim());
  parts.push(`状态：${w.status === 'mastered' ? '已掌握' : '学习中'}`);
  return parts.join('\n\n');
}

// 只改标记区块；create 用于文件还不存在时生成整篇内容
async function upsert(cfg, path, content, create) {
  const old = await request(cfg, path);
  // 只有确认文件不存在才新建；读取出错时不写，避免覆盖你的笔记
  if (!old.ok && old.status !== 404) throw new Error(`读取笔记失败（${old.status}）`);
  let text;
  if (old.status === 404) {
    text = create(content);
  } else {
    // 你写在区块之外的内容原样保留
    const current = await old.text();
    const managed = new RegExp(`^<!-- (worldlight|${LEGACY_NAME}):start -->\\r?$(?:(?!^<!-- (?:worldlight|${LEGACY_NAME}):start -->)[\\s\\S])*?^<!-- \\1:end -->(?=\\r?$)`, 'm');
    const found = managed.test(current);
    if (!found) text = `${current.trimEnd()}\n\n${content}\n`;
    else text = current.replace(managed, () => content);
    if (found) text = text.replace(/^---\r?\n[\s\S]*?\r?\n---(?=\r?\n|$)/, (frontmatter) => frontmatter.replace(new RegExp(`^(tags: \\[)${LEGACY_NAME}(?=[,\\]])`, 'm'), '$1worldlight'));
    if (text === current) return;
  }
  const res = await request(cfg, path, { method: 'PUT', headers: { 'Content-Type': 'text/markdown' }, body: text });
  if (!res.ok) throw new Error(`写入笔记失败（${res.status}）`);
}

const day = (t) => new Date(t).toLocaleDateString('sv');

// 一个词一个小节；同名小节加序号，避免标题重复
function headings(list) {
  const used = new Map(), heads = new Map();
  for (const [key] of list) {
    const base = fileName(key);
    const n = (used.get(base.toLowerCase()) || 0) + 1;
    used.set(base.toLowerCase(), n);
    heads.set(key, n === 1 ? base : `${base} (${n})`);
  }
  return heads;
}

// 所有生词（总表 + 释义/原句/AI 解释）写进同一个「单词本.md」，不再生成单独的笔记文件
export async function writeIndex(cfg, words) {
  cfg = await withFolder(cfg);
  const cell = (s) => String(s).replace(/\s+/g, ' ').replace(/[\\|[\]<>`]/g, '\\$&');
  const list = Object.entries(words).sort((a, b) => b[1].addedAt - a[1].addedAt);
  const done = list.filter(([, w]) => w.status === 'mastered').length;
  const heads = headings(list);
  const rows = list.map(([key, w]) => {
    const name = heads.get(key);
    const mastered = w.status === 'mastered';
    return `| [[${INDEX}#${name}\\|${name.slice(0, 40)}]] | ${cell(w.translation.slice(0, 60))} | ${mastered ? '✅ 已掌握' : '⬜ 未掌握'} | ${day(w.addedAt)} | ${mastered ? '—' : day(dueAt(w))} |`;
  });
  const details = list.flatMap(([key, w]) => [`## ${heads.get(key)}`, '', block(w), '']);
  const content = [START, `共 ${list.length} 个，已掌握 ${done} 个，未掌握 ${list.length - done} 个`, '',
    '| 单词 | 释义 | 状态 | 保存日期 | 下次复习 |', '| --- | --- | --- | --- | --- |', ...rows, '',
    ...details, END].join('\n');
  return upsert(cfg, vaultPath(cfg, INDEX), content,
    (c) => `---\ntags: [worldlight]\n---\n\n# ${INDEX}\n\n${c}\n\n## 我的笔记\n\n`);
}

// 提问记录：每段对话一篇笔记，另有一个目录
const CHAT_FOLDER = '对话';
const chatPath = (cfg, name) => vaultPath({ obsidianFolder: `${obsidianFolder(cfg.obsidianFolder)}/${CHAT_FOLDER}` }, name);
const stamp = (t) => new Date(t).toLocaleString('sv');
const chatName = (c) => fileName(`${stamp(c.id).replace(/:/g, '')} ${c.quote.slice(0, 30)}`);

export async function writeChat(cfg, c) {
  cfg = await withFolder(cfg);
  const quote = (s) => s.split('\n').map((l) => `> ${l}`).join('\n');
  const parts = [START, '## 引用内容', quote(c.quote)];
  if (c.context && c.context !== c.quote) parts.push('## 所在句子', quote(c.context));
  for (const t of c.turns) parts.push(`## 问：${t.q.replace(/\s+/g, ' ')}`, t.a.replaceAll(END, ''));
  if (/^https?:/.test(c.url)) parts.push(`[来源网页](<${c.url.replace(/[<>]/g, '')}>)`);
  parts.push(END);
  return upsert(cfg, chatPath(cfg, chatName(c)), parts.join('\n\n'),
    (content) => `---\ntags: [worldlight, 提问]\ncreated: ${day(c.id)}\n---\n\n${content}\n\n## 我的笔记\n\n`);
}

export async function writeChatIndex(cfg, chats) {
  cfg = await withFolder(cfg);
  const cell = (s) => String(s).replace(/\s+/g, ' ').slice(0, 40).replace(/[\\|[\]<>`]/g, '\\$&');
  const rows = Object.values(chats).sort((a, b) => b.id - a.id)
    .map((c) => `| ${day(c.id)} | [[${[...folderOf(cfg), CHAT_FOLDER, chatName(c)].join('/')}\\|${cell(c.quote)}]] | ${cell(c.turns[0].q)} | ${c.turns.length} |`);
  const content = [START, '| 日期 | 引用内容 | 第一个问题 | 轮数 |', '| --- | --- | --- | --- |', ...rows, END].join('\n');
  return upsert(cfg, chatPath(cfg, '对话目录'), content, (c) => `# 对话目录\n\n${c}\n`);
}

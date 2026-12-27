// 通过 Obsidian 社区插件 Local REST API 写笔记，每个生词一个文件
import { dueAt } from './srs.js';

const START = '<!-- wordlight:start -->';
const END = '<!-- wordlight:end -->';

const fileName = (key) => key.replace(/[\\/:*?"<>|#^[\]\u0000-\u001f]/g, ' ').replace(/\s+/g, ' ')
  .replace(/^[. ]+/, '').slice(0, 80).replace(/[. ]+$/, '') || 'word';
const folderOf = (cfg) => (cfg.obsidianFolder || '').split('/').map((s) => s.trim())
  .filter((s) => s && !s.startsWith('.'));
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

export async function testObsidian(cfg) {
  const res = await request(cfg, '/vault/');
  if (!res.ok) throw new Error(`Obsidian 返回 ${res.status}`);
}

function block(w) {
  const quote = (s) => s.split('\n').map((l) => `> ${l}`).join('\n');
  const parts = [START, `**${w.translation.replace(/\n/g, ' ')}**`];
  if (w.context) parts.push('## 原句', quote(w.context));
  if (w.ai?.answer) parts.push('## AI 解释', w.ai.answer.replace(/^【(.+?)】\s*/gm, '**$1**\n').trim());
  if (/^https?:/.test(w.url)) parts.push(`[来源网页](<${w.url.replace(/[<>]/g, '')}>)`);
  parts.push(`状态：${w.status === 'mastered' ? '已掌握' : '学习中'}`, END);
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
    const a = current.indexOf(START);
    const b = current.indexOf(END);
    text = a >= 0 && b > a ? current.slice(0, a) + content + current.slice(b + END.length) : `${current.trimEnd()}\n\n${content}\n`;
    if (text === current) return;
  }
  const res = await request(cfg, path, { method: 'PUT', headers: { 'Content-Type': 'text/markdown' }, body: text });
  if (!res.ok) throw new Error(`写入笔记失败（${res.status}）`);
}

const day = (t) => new Date(t).toLocaleDateString('sv');

export function writeNote(cfg, key, w) {
  return upsert(cfg, vaultPath(cfg, fileName(key)), block(w),
    (content) => `---\ntags: [wordlight]\ncreated: ${day(w.addedAt)}\n---\n\n# ${w.text.replace(/\n/g, ' ')}\n\n${content}\n\n## 我的笔记\n\n`);
}

// 总表：所有生词、掌握状态和日期
export function writeIndex(cfg, words) {
  const cell = (s) => String(s).replace(/\s+/g, ' ').replace(/[\\|[\]<>`]/g, '\\$&');
  const list = Object.entries(words).sort((a, b) => b[1].addedAt - a[1].addedAt);
  const done = list.filter(([, w]) => w.status === 'mastered').length;
  const rows = list.map(([key, w]) => {
    const link = `[[${[...folderOf(cfg), fileName(key)].join('/')}\\|${fileName(key).slice(0, 40)}]]`;
    const mastered = w.status === 'mastered';
    return `| ${link} | ${cell(w.translation.slice(0, 60))} | ${mastered ? '✅ 已掌握' : '⬜ 未掌握'} | ${day(w.addedAt)} | ${mastered ? '—' : day(dueAt(w))} |`;
  });
  const content = [START, `共 ${list.length} 个，已掌握 ${done} 个，未掌握 ${list.length - done} 个`, '',
    '| 单词 | 释义 | 状态 | 保存日期 | 下次复习 |', '| --- | --- | --- | --- | --- |', ...rows, END].join('\n');
  return upsert(cfg, vaultPath(cfg, INDEX), content, (c) => `# ${INDEX}\n\n${c}\n`);
}

// 提问记录：每段对话一篇笔记，另有一个目录
const CHAT_FOLDER = '英语学习知识库';
const chatPath = (name) => `/vault/${[CHAT_FOLDER, `${name}.md`].map(encodeURIComponent).join('/')}`;
const stamp = (t) => new Date(t).toLocaleString('sv');
const chatName = (c) => fileName(`${stamp(c.id).replace(/:/g, '')} ${c.quote.slice(0, 30)}`);

export function writeChat(cfg, c) {
  const quote = (s) => s.split('\n').map((l) => `> ${l}`).join('\n');
  const parts = [START, '## 引用内容', quote(c.quote)];
  if (c.context && c.context !== c.quote) parts.push('## 所在句子', quote(c.context));
  for (const t of c.turns) parts.push(`## 问：${t.q.replace(/\s+/g, ' ')}`, t.a.replaceAll(END, ''));
  if (/^https?:/.test(c.url)) parts.push(`[来源网页](<${c.url.replace(/[<>]/g, '')}>)`);
  parts.push(END);
  return upsert(cfg, chatPath(chatName(c)), parts.join('\n\n'),
    (content) => `---\ntags: [wordlight, 提问]\ncreated: ${day(c.id)}\n---\n\n${content}\n\n## 我的笔记\n\n`);
}

export function writeChatIndex(cfg, chats) {
  const cell = (s) => String(s).replace(/\s+/g, ' ').slice(0, 40).replace(/[\\|[\]<>`]/g, '\\$&');
  const rows = Object.values(chats).sort((a, b) => b.id - a.id)
    .map((c) => `| ${day(c.id)} | [[${CHAT_FOLDER}/${chatName(c)}\\|${cell(c.quote)}]] | ${cell(c.turns[0].q)} | ${c.turns.length} |`);
  const content = [START, '| 日期 | 引用内容 | 第一个问题 | 轮数 |', '| --- | --- | --- | --- |', ...rows, END].join('\n');
  return upsert(cfg, chatPath('对话目录'), content, (c) => `# ${CHAT_FOLDER}\n\n${c}\n`);
}

// 间隔复习：1、3、7、15、30 天
export const STEPS = [1, 3, 7, 15, 30];

// 某天零点起第 n 天（按自然日算，晚上收藏的词第二天早上就能复习）
const dayAfter = (from, n) => {
  const d = new Date(from);
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() + n);
  return d.getTime();
};

export const dueAt = (w) => w.srs?.due ?? dayAfter(w.addedAt, STEPS[0]);
export const isDue = (w) => w.status === 'learning' && dueAt(w) <= Date.now();

export function grade(w, result, now = Date.now()) {
  const stage = w.srs?.stage ?? 0;
  if (result === 'good') {
    const next = stage + 1;
    if (next >= STEPS.length) return { status: 'mastered', srs: { stage: next, due: now } };
    return { srs: { stage: next, due: dayAfter(now, STEPS[next]) } };
  }
  return { srs: { stage: result === 'hard' ? stage : 0, due: dayAfter(now, 1) } };
}

// ---------- 复习记录：每个词和每一天的 认识 / 模糊 / 忘了 次数 ----------
const count = (v) => (Number.isInteger(Number(v)) && Number(v) > 0 ? Number(v) : 0);
export const tally = (t) => ({ good: count(t?.good), hard: count(t?.hard), again: count(t?.again) });
export const total = (t) => t.good + t.hard + t.again;
export const dayKey = (time) => new Date(time).toLocaleDateString('sv');

export function addResult(t, result) {
  const next = tally(t);
  if (Object.hasOwn(next, result)) next[result] += 1;
  return next;
}
export const logReview = (log, result, now = Date.now()) => ({ ...log, [dayKey(now)]: addResult(log[dayKey(now)], result) });

// 导入时按天取较大值，重复导入同一份备份不会翻倍
export function mergeLog(current, incoming) {
  const out = { ...current };
  for (const [day, t] of Object.entries(incoming || {})) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) continue;
    const a = tally(out[day]);
    const b = tally(t);
    out[day] = { good: Math.max(a.good, b.good), hard: Math.max(a.hard, b.hard), again: Math.max(a.again, b.again) };
  }
  return out;
}
export function parseBackupLog(json) {
  try { return mergeLog({}, JSON.parse(json).reviewLog); } catch { return {}; }
}

// ---------- CSV ----------
const HEAD = ['单词', '释义', '原句', '来源', '状态', '收藏日期', '音标', '认识', '模糊', '忘了', '复习阶段', '下次复习'];

export function toCsv(words) {
  // 以 = + - @ 开头的内容前加引号，避免被表格软件当成公式
  const cell = (v = '') => `"${String(v).replace(/^([=+\-@])/, "'$1").replace(/"/g, '""')}"`;
  const rows = Object.values(words).map((w) => {
    const t = tally(w.stats);
    return [w.text, w.translation, w.context, w.url, w.status === 'mastered' ? '已掌握' : '学习中', w.addedAt ? dayKey(w.addedAt) : '',
      w.phonetic, t.good, t.hard, t.again, w.srs?.stage ?? '', w.srs ? dayKey(w.srs.due) : ''];
  });
  return '\ufeff' + [HEAD, ...rows].map((r) => r.map(cell).join(',')).join('\r\n');
}

function csvRows(text) {
  const rows = [[]];
  let field = '';
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c !== '"') field += c;
      else if (text[i + 1] === '"') { field += '"'; i++; }
      else quoted = false;
    } else if (c === '"' && !field) quoted = true;
    else if (c === ',') { rows.at(-1).push(field); field = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++;
      rows.at(-1).push(field);
      field = '';
      rows.push([]);
    } else field += c;
  }
  rows.at(-1).push(field);
  return rows.filter((r) => r.some((v) => v.trim()));
}

// 表格软件可能把日期改成 2026/12/27
const parseDay = (v) => {
  const m = v.match(/^(\d{4})\D(\d{1,2})\D(\d{1,2})/);
  return m ? new Date(m[1], m[2] - 1, m[3]).getTime() : NaN;
};

export function parseCsv(text, keyOf) {
  const [head = [], ...body] = csvRows(text.replace(/^\ufeff/, ''));
  if (!head.includes('单词') || !head.includes('释义')) throw new Error('CSV 里需要有“单词”和“释义”两列');
  const entries = body.map((row) => {
    const get = (name) => (row[head.indexOf(name)] ?? '').replace(/^'(?=[=+\-@])/, '').trim();
    const stats = tally({ good: get('认识'), hard: get('模糊'), again: get('忘了') });
    const due = parseDay(get('下次复习'));
    return [keyOf(get('单词')), {
      text: get('单词'), translation: get('释义'), phonetic: get('音标'), context: get('原句'),
      url: /^https?:/.test(get('来源')) ? get('来源') : '',
      status: /^(已掌握|mastered)$/.test(get('状态')) ? 'mastered' : 'learning',
      addedAt: parseDay(get('收藏日期')) || Date.now(),
      ...(total(stats) && { stats }),
      ...(due && { srs: { stage: Math.min(count(get('复习阶段')), STEPS.length), due } }),
    }];
  });
  return Object.fromEntries(entries.filter(([k, w]) => k && w.translation));
}

// 只取认识的字段，避免导入的文件带进异常数据
export function parseBackup(json) {
  let data;
  try { data = JSON.parse(json); } catch { throw new Error('这不是有效的备份文件'); }
  const legacyApp = 'word' + 'light'; // 仍可恢复旧版导出的备份
  if (!['worldlight', legacyApp].includes(data?.app) || typeof data.words !== 'object' || !data.words) throw new Error('这不是 worldlight 的备份文件');
  const str = (v) => (typeof v === 'string' ? v : '');
  return Object.fromEntries(Object.entries(data.words)
    .filter(([, w]) => w && str(w.text) && str(w.translation))
    .map(([k, w]) => [k, {
      text: w.text, translation: w.translation, phonetic: str(w.phonetic), context: str(w.context), url: str(w.url),
      status: w.status === 'mastered' ? 'mastered' : 'learning', addedAt: Number(w.addedAt) || Date.now(),
      ...(str(w.ai?.answer) && { ai: { answer: w.ai.answer, context: str(w.ai.context) } }),
      ...(Number.isFinite(w.srs?.due) && { srs: { stage: Number(w.srs.stage) || 0, due: w.srs.due } }),
      ...(total(tally(w.stats)) && { stats: tally(w.stats) }),
    }]));
}

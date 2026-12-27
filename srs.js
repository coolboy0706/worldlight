// 间隔复习：1、3、7、15、30 天
const STEPS = [1, 3, 7, 15, 30];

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

// 只取认识的字段，避免导入的文件带进异常数据
export function parseBackup(json) {
  let data;
  try { data = JSON.parse(json); } catch { throw new Error('这不是有效的备份文件'); }
  if (data?.app !== 'wordlight' || typeof data.words !== 'object' || !data.words) throw new Error('这不是 worldlight 的备份文件');
  const str = (v) => (typeof v === 'string' ? v : '');
  return Object.fromEntries(Object.entries(data.words)
    .filter(([, w]) => w && str(w.text) && str(w.translation))
    .map(([k, w]) => [k, {
      text: w.text, translation: w.translation, phonetic: str(w.phonetic), context: str(w.context), url: str(w.url),
      status: w.status === 'mastered' ? 'mastered' : 'learning', addedAt: Number(w.addedAt) || Date.now(),
      ...(str(w.ai?.answer) && { ai: { answer: w.ai.answer, context: str(w.ai.context) } }),
      ...(Number.isFinite(w.srs?.due) && { srs: { stage: Number(w.srs.stage) || 0, due: w.srs.due } }),
    }]));
}

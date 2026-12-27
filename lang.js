// 语言模块。以后加日语：在这里补一个 ja（判断、分词、归一化），
// 再让 content.js 按内容选择语言即可。
globalThis.WL_LANGS = {
  en: {
    ttsLang: 'en-US',
    // 含拉丁字母、且不含中日文字符时才弹出
    isTarget: (s) => /[A-Za-z]/.test(s) && !/[\u3040-\u30ff\u3400-\u9fff]/.test(s),
    wordPattern: () => /[A-Za-zÀ-ÖØ-öø-ÿ]+(?:['’-][A-Za-zÀ-ÖØ-öø-ÿ]+)*/g,
    normalize: (s) => s.replace(/’/g, "'").replace(/\s+/g, ' ').trim().toLowerCase(),
  },
};

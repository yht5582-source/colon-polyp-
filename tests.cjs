// 計算引擎測試（載入 index.html 中 /*ENGINE-START*/…/*ENGINE-END*/ 區塊）
// Run: node tests.cjs
const fs = require('fs');
const path = require('path');
const assert = require('assert');

const html = fs.readFileSync(path.join(__dirname, 'index.html'), 'utf8');
const m = html.match(/\/\*ENGINE-START\*\/([\s\S]*?)\/\*ENGINE-END\*\//);
if (!m) throw new Error('engine block not found');
const mod = { exports: {} };
new Function('module', m[1])(mod);
const CP = mod.exports;

let pass = 0, fail = 0;
function t(name, fn) {
  try { fn(); pass++; console.log('  ✓ ' + name); }
  catch (e) { fail++; console.log('  ✗ ' + name + '\n    ' + e.message); }
}
const base = { cecum: true, prep: 'adequate', adSmall: 0, adLarge: 0, sslSmall: 0, sslLarge: 0, hpLarge: 0 };
const E = o => CP.evaluate({ ...base, ...o });
const iv = o => E(o).interval;
const hasNote = (r, re) => r.notes.some(n => re.test(n.t));

console.log('USMSTF 2020 Table 4 — 腺瘤');
t('正常 → 10 年', () => assert.equal(iv({}), '10 年'));
t('1 TA → 7–10 年', () => assert.equal(iv({ adSmall: 1 }), '7–10 年'));
t('2 TA → 7–10 年', () => assert.equal(iv({ adSmall: 2 }), '7–10 年'));
t('3 TA → 3–5 年', () => assert.equal(iv({ adSmall: 3 }), '3–5 年'));
t('4 TA → 3–5 年', () => assert.equal(iv({ adSmall: 4 }), '3–5 年'));
t('5 TA → 3 年', () => assert.equal(iv({ adSmall: 5 }), '3 年'));
t('10 TA → 3 年', () => assert.equal(iv({ adSmall: 10 }), '3 年'));
t('11 TA → 1 年', () => assert.equal(iv({ adSmall: 11 }), '1 年'));
t('≥10 mm 腺瘤 → 3 年', () => assert.equal(iv({ adLarge: 1 }), '3 年'));
t('villous → 3 年', () => assert.equal(iv({ adSmall: 1, villous: true }), '3 年'));
t('HGD → 3 年', () => assert.equal(iv({ adSmall: 1, hgd: true }), '3 年'));
t('9 小 + 2 大 腺瘤 = 11 → 1 年（舊版無法計入）', () => assert.equal(iv({ adSmall: 9, adLarge: 2 }), '1 年'));
t('piecemeal → 6 個月', () => assert.equal(iv({ piecemeal: true, adLarge: 1 }), '6 個月'));
t('piecemeal 附後續 1 年→3 年提醒', () => assert.ok(hasNote(E({ piecemeal: true }), /再 1 年/)));
t('10 顆累積 → 遺傳諮詢提醒', () => assert.ok(hasNote(E({ adSmall: 10 }), /遺傳/)));
t('9 顆 → 無遺傳提醒', () => assert.ok(!hasNote(E({ adSmall: 9 }), /遺傳/)));

console.log('USMSTF 2020 Table 5 — 鋸齒狀');
t('1 SSL → 5–10 年', () => assert.equal(iv({ sslSmall: 1 }), '5–10 年'));
t('3 SSL → 3–5 年', () => assert.equal(iv({ sslSmall: 3 }), '3–5 年'));
t('5 SSL → 3 年', () => assert.equal(iv({ sslSmall: 5 }), '3 年'));
t('SSL ≥10 mm → 3 年', () => assert.equal(iv({ sslLarge: 1 }), '3 年'));
t('SSL dysplasia → 3 年', () => assert.equal(iv({ sslSmall: 1, sslDys: true }), '3 年'));
t('TSA → 3 年', () => assert.equal(iv({ tsa: true }), '3 年'));
t('HP ≥10 mm → 3–5 年（舊版缺）', () => assert.equal(iv({ hpLarge: 1 }), '3–5 年'));
t('>10 SSL → 1 年 + SPS 提醒', () => { const r = E({ sslSmall: 11 }); assert.equal(r.interval, '1 年'); assert.ok(hasNote(r, /WHO 2019/)); });
t('5 SSL → SPS 提醒', () => assert.ok(hasNote(E({ sslSmall: 5 }), /WHO 2019/)));

console.log('組合取最短');
t('1 TA + 1 SSL → 5–10 年', () => assert.equal(iv({ adSmall: 1, sslSmall: 1 }), '5–10 年'));
t('2 TA + 2 SSL → 5–10 年 + 合併計數提醒 3–5 年', () => { const r = E({ adSmall: 2, sslSmall: 2 }); assert.equal(r.interval, '5–10 年'); assert.ok(hasNote(r, /合計 4 顆.*3–5 年/)); });
t('3 TA + SSL ≥10 → 3 年', () => assert.equal(iv({ adSmall: 3, sslLarge: 1 }), '3 年'));
t('HP ≥10 + 1 TA → 3–5 年', () => assert.equal(iv({ hpLarge: 1, adSmall: 1 }), '3–5 年'));
t('findings 依間隔排序', () => { const f = E({ adSmall: 1, adLarge: 1, piecemeal: true }).findings.map(x => x.key); assert.deepEqual(f, ['piecemeal', 'aa', 'ad-small']); });

console.log('品質與惡性');
t('未達盲腸 → 儘早補做', () => { const r = E({ cecum: false }); assert.equal(r.status, 'incomplete'); assert.equal(r.interval, '儘早補做'); });
t('清腸不佳 → ≤1 年', () => { const r = E({ prep: 'inadequate' }); assert.equal(r.interval, '≤ 1 年'); assert.ok(!/更短/.test(r.reason)); });
t('清腸不佳 + 進階腺瘤 → 更短', () => assert.ok(/更短/.test(E({ prep: 'inadequate', adLarge: 1 }).reason)));
t('品質問題時仍列出依病理之間隔', () => assert.equal(E({ prep: 'inadequate', adSmall: 3 }).findings[0].interval, '3–5 年'));
t('侵犯癌 → 不適用', () => assert.equal(E({ cancer: true, adLarge: 1 }).status, 'cancer'));
t('品質不佳屬 urgent', () => assert.ok(E({ prep: 'inadequate' }).urgent));
t('7–10 年不屬 urgent', () => assert.ok(!E({ adSmall: 1 }).urgent));

console.log('日期與年齡');
t('addMonths 一般', () => assert.equal(CP.addMonths('2026-10-25', 36), '2029-10-25'));
t('addMonths 月底夾擠', () => assert.equal(CP.addMonths('2026-08-31', 6), '2027-02-28'));
t('addMonths 閏年', () => assert.equal(CP.addMonths('2024-02-29', 12), '2025-02-28'));
t('日期範圍 3–5 年', () => { const r = E({ adSmall: 3, examDate: '2026-01-15' }); assert.equal(r.dueFrom, '2029-01-15'); assert.equal(r.dueTo, '2031-01-15'); });
t('清腸不佳日期 ≤1 年', () => assert.equal(E({ prep: 'inadequate', examDate: '2026-01-15' }).dueTo, '2027-01-15'));
t('未達盲腸無日期', () => assert.equal(E({ cecum: false, examDate: '2026-01-15' }).dueFrom, undefined));
t('80 歲 + 7–10 年 → >85 提醒', () => assert.ok(hasNote(E({ adSmall: 1, age: 80 }), />85/)));
t('70 歲 + 7–10 年 → 個別化', () => assert.ok(hasNote(E({ adSmall: 1, age: 70 }), /75–85/)));
t('50 歲無年齡提醒', () => assert.ok(!hasNote(E({ adSmall: 1, age: 50 }), /歲/)));

console.log('輸入防呆');
t('負數/空白視為 0', () => assert.equal(iv({ adSmall: -3, sslSmall: '' }), '10 年'));
t('小數取整', () => assert.equal(iv({ adSmall: 2.9 }), '7–10 年'));

console.log('教學分頁');
const block = (a, b, v) => new Function(html.slice(html.indexOf(a), html.indexOf(b)) + '; return ' + v)();
const CASES = block('/*CASES-START*/', '/*CASES-END*/', 'CP_CASES');
const QUIZ = block('/*QUIZ-START*/', '/*QUIZ-END*/', 'CP_QUIZ');
const MAP = block('/*MAP-START*/', '/*MAP-END*/', 'CP_MAP');
t('6 cases, unique ids', () => { assert.equal(CASES.length, 6); assert.equal(new Set(CASES.map(c => c.id)).size, 6); });
CASES.forEach(c => t('case ' + c.id + ' 與引擎一致', () => {
  const r = E(c.input), x = c.expect;
  assert.equal(r.interval, x.interval);
  if (x.status) assert.equal(r.status, x.status);
  if (x.top) assert.equal(r.findings[0].interval, x.top);
  if (x.dueTo) assert.equal(r.dueTo, x.dueTo);
  if (x.note) assert.ok(hasNote(r, x.note));
  assert.ok(c.q.length >= 3 && c.pit && c.src && c.rows.length);
}));
t('quiz 10 basic + 10 advanced', () => {
  assert.equal(QUIZ.length, 20);
  assert.equal(QUIZ.filter(q => q.l === 'basic').length, 10);
  assert.equal(QUIZ.filter(q => q.l === 'adv').length, 10);
});
t('quiz 結構完整，答案 A–D 各 5', () => {
  const c = [0, 0, 0, 0];
  QUIZ.forEach(q => { assert.equal(q.o.length, 4); assert.equal(new Set(q.o).size, 4); assert.ok(q.x && q.s); c[q.a]++; });
  assert.deepEqual(c, [5, 5, 5, 5]);
});
t('正確答案不集中於最長選項', () => {
  const longest = QUIZ.filter(q => q.o[q.a].length === Math.max(...q.o.map(s => s.length)) && q.o.filter(s => s.length === q.o[q.a].length).length === 1).length;
  assert.ok(longest <= 6, 'longest-correct = ' + longest);
});
QUIZ.filter(q => q.calc).forEach(q => t('calc 題與引擎一致：' + q.q.slice(0, 14), () => assert.equal(iv(q.calc), q.o[q.a].replace(/^取 /, ''))));
t('map 兩側完整', () => {
  assert.ok(MAP.dx.length >= 4 && MAP.tx.length >= 4);
  MAP.dx.concat(MAP.tx).forEach(b => { assert.ok(b.t && b.l.length); b.l.forEach(l => assert.ok(l[0] && l[1])); });
});

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);

// 自分の回答欄の置き場所と、精算の「支払済み」の検査。
// 回答欄が右端にあり、3人が答えると画面の外に出て見つからなかった（2026-12-31）。
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { loadFunctions } = require('./extract');

const load = (isHost) => loadFunctions(['escHtml', 'isPresetEntry', 'bulkVoteRowHtml', 'buildNameHeaders', 'buildVoteCell', 'buildDateRows', 'buildNoteRow'],
  { isHost, WEEKS: ['日', '月', '火', '水', '木', '金', '土'], VOTE_LABEL: { o: 'o', t: 't', x: 'x' } });
const entries = ['田中', '佐藤', '鈴木'].map(n => [n, { 0: 'o', _note: '' }]);

test('回答欄は、見出し・日付の行・備考のどれでも、ほかの人より前（日付のとなり）', () => {
  const f = load(false);
  const rows = [f.buildNameHeaders(entries, 1), f.buildDateRows(['2027-01-22 19:00'], entries, [3], null), f.buildNoteRow(entries)];
  rows.forEach((html, i) => {
    const mine = html.indexOf('input-col'), other = html.indexOf('data-col="田中"');
    assert.ok(mine >= 0 && other >= 0 && mine < other, `${i} 番目の行で列がずれる`);
  });
});
test('確定・削除は幹事だけに出て、日付とは別のかたまりになっている', () => {
  const d = ['2027-01-22 19:00'];
  assert.match(load(true).buildDateRows(d, entries, [3], null), /date-actions"><button class="confirm-btn[\s\S]*date-del-btn/);
  assert.doesNotMatch(load(false).buildDateRows(d, entries, [3], null), /date-actions|confirm-btn/);
});
test('支払済み：言葉は見出しに1回だけ。だれの印かは読み上げで分かる', () => {
  const { buildSettleTable } = loadFunctions(['escHtml', 'normalizeName', 'buildSettleTable'], { settleWeights: {} });
  const html = buildSettleTable(['田中', '佐藤'], 1, [100], ['1次会'], {}, {}, true, '田中', [[100, 100]]);
  assert.equal((html.replace(/aria-label="[^"]*"/g, '').match(/支払済み/g) || []).length, 1);
  assert.match(html, /aria-label="佐藤 支払済み"/);
  assert.match(html, /for-guest/);
});

// つながらないときの見せ方・書きかけの回答・触っている間の描き直しの検査。
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const { loadFunctions, HTML_PATH } = require('./extract');
const html = fs.readFileSync(HTML_PATH, 'utf8');

function store(init = {}) {
  const m = new Map(Object.entries(init));
  return { getItem: k => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, v), removeItem: k => m.delete(k), m };
}
const DAY = 86400000;
const load = (localStorage) => loadFunctions(['answerDraftKey', 'readAnswerDraft', 'clearAnswerDraft'], { localStorage, eventId: 'ev1', ANSWER_DRAFT_DAYS: 14 });

test('書きかけは会ごとに持ち、期限を過ぎたら戻さない', () => {
  const ls = store({ chouseikun_answer_ev1: JSON.stringify({ name: '新田', votes: {}, at: 100 * DAY }) });
  const { readAnswerDraft, clearAnswerDraft } = load(ls);
  assert.equal(readAnswerDraft(101 * DAY).name, '新田');
  assert.equal(readAnswerDraft(115 * DAY), null);
  clearAnswerDraft();
  assert.equal(readAnswerDraft(101 * DAY), null);
});
test('壊れた書きかけ・保存できない端末でも落ちない', () => {
  assert.equal(load(store({ chouseikun_answer_ev1: '{' })).readAnswerDraft(0), null);
  assert.equal(load({ getItem() { throw new Error('blocked'); } }).readAnswerDraft(0), null);
});
test('サーバに確かめられていない「無い」を「イベントが見つかりません」と見せない', () => {
  const off = html.indexOf('if (!snap.exists() && snap.metadata.fromCache)'), miss = html.indexOf('イベントが見つかりません');
  assert.ok(off > 0 && miss > off, '圏外の判定が先にあること');
});
test('一覧の0件も、圏外なら「まだイベントがありません」にしない', () => {
  assert.match(html, /snap\.metadata\.fromCache && snap\.empty\) throw/);
});
test('打っている間・変換中・指で触れている間は表を描き直さない', () => {
  const g = (o) => loadFunctions(['TABLE_TYPING_MS', 'isTableBusy'], { _tableComposing: false, _tableTouching: false, _tableTypedAt: 0, ...o }).isTableBusy();
  assert.equal(g({}), false);
  assert.equal(g({ _tableTypedAt: Date.now() - 1000 }), true);
  assert.equal(g({ _tableTypedAt: Date.now() - 6000 }), false);
  assert.equal(g({ _tableComposing: true }), true);
  assert.equal(g({ _tableTouching: true }), true);
});

// 書き込みの見張り（送信中・時間切れ・二重に入らない）の検査。
// 電波が弱いと Firestore の書き込みは成功も失敗もせず待ち続ける。画面に何も出ないまま
// もう一度押され、同じ立替が2件入っていた（2026-12-31 に模擬環境で確認）。
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const { loadFunctions, HTML_PATH } = require('./extract');

const html = fs.readFileSync(HTML_PATH, 'utf8');
const { sendErrorText, withExpense } = loadFunctions(['sendErrorText', 'withExpense']);

test('立替：同じ番号をもう一度送っても1件のまま（後から送った中身になる）', () => {
  const once = withExpense([{ id: 'a', title: '花束' }], { id: 'b', title: '会場費', amount: 100 });
  const twice = withExpense(once, { id: 'b', title: '会場費', amount: 120 });
  assert.deepEqual(twice.map(e => e.id), ['a', 'b']);
  assert.equal(twice[1].amount, 120);
});
test('立替：番号が違えば別の立替として増える・元の配列は変えない', () => {
  const src = [{ id: 'a' }];
  assert.equal(withExpense(src, { id: 'b' }).length, 2);
  assert.equal(src.length, 1);
  assert.equal(withExpense(undefined, { id: 'b' }).length, 1);
});

test('失敗の知らせは「どうすればよいか」まで言う', () => {
  for (const code of ['send-timeout', 'send-timeout-queued', 'unavailable', 'firestore/unavailable', 'permission-denied', '']) {
    assert.match(sendErrorText({ code }, '保存に失敗しました'), /ください|自動で送ります/, code);
  }
  assert.equal(sendErrorText(null, '保存に失敗しました'), '保存に失敗しました。もう一度お試しください');
  // 自動で送られるものに「もう一度」と言うと二重になる
  assert.doesNotMatch(sendErrorText({ code: 'send-timeout-queued' }, 'x'), /もう一度/);
});
test('「〜に失敗しました」だけで終わる知らせが残っていない', () => {
  const bare = html.split('\n').filter(l => /showToast\('[^']*失敗しました'\)/.test(l) && !/ログイン|座席の保存/.test(l));
  assert.deepEqual(bare, []);
});

test('見張りを通さない書き込み(raw)は、利用者が押したものではない決まった場所だけ', () => {
  const uses = html.split('\n').filter(l => /\braw(SetDoc|UpdateDoc|DeleteDoc|RunTransaction)\(/.test(l) && !/trackSend\(/.test(l));
  // 通知トークン・一覧の索引3・旧イベントの移行2・ホスト用URL・保存期限・会の作成（自分で見張る）
  assert.equal(uses.length, 9, uses.join('\n'));
});

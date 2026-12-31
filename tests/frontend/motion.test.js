// 動きに使う計算（開催日までの残り・日付ごとの集まり具合）
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { loadFunctions } = require('./extract');
const f = loadFunctions(['isPresetEntry', 'countdownParts', 'tallyCounts']);
const text = (d, meet, now) => { const p = f.countdownParts(d, meet, now); return p && p.pre + (p.n ?? '') + p.post; };

test('残り日数は時刻に関係なく日付で数える', () => {
  assert.equal(text('2027-01-23', '18:15', new Date(2026, 11, 31, 23, 59)), 'あと23日');
  assert.equal(text('2027-01-23 18:30', '', new Date(2027, 0, 21, 0, 1)), 'あと2日');
  assert.equal(text('2027-01-23', '', new Date(2027, 0, 22, 23, 59)), '明日');
});

test('当日は集合時刻まで。過ぎたら「今日」、翌日からは出さない', () => {
  assert.equal(text('2027-01-23', '18:15', new Date(2027, 0, 23, 16, 0)), '集合まで2時間15分');
  assert.equal(text('2027-01-23', '18:15', new Date(2027, 0, 23, 16, 15)), '集合まで2時間');
  assert.equal(text('2027-01-23', '18:15', new Date(2027, 0, 23, 18, 0)), '集合まで15分');
  assert.equal(text('2027-01-23', '18:15', new Date(2027, 0, 23, 18, 15)), '今日');
  assert.equal(text('2027-01-23', '駅で待ち合わせ', new Date(2027, 0, 23, 9, 0)), '今日');
  assert.equal(text('2027-01-23', '18:15', new Date(2027, 0, 24, 0, 0)), null);
});

test('日付が読めないときは出さない', () => {
  for (const d of ['', null, undefined, '未定', '1/23']) assert.equal(f.countdownParts(d, '18:15', new Date()), null);
});

test('集まり具合：名前だけの人は数えず、選びかけの自分の回答は足す', () => {
  const saved = [{ 0: 'o', 1: 't' }, { 0: 'o', 1: 'x' }, { _note: '', _joinedAt: 1 }];
  assert.deepEqual(JSON.parse(JSON.stringify(f.tallyCounts(2, saved, [{}]))), [{ o: 2, t: 0, n: 2 }, { o: 0, t: 1, n: 2 }]);
  assert.deepEqual(JSON.parse(JSON.stringify(f.tallyCounts(2, saved, [{ 0: 'o' }]))), [{ o: 3, t: 0, n: 3 }, { o: 0, t: 1, n: 3 }]);
});

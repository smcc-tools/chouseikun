// 読み込みの速さを支える決まり（先読みする部品・控えで開く範囲）
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const read = f => fs.readFileSync(path.join(__dirname, '../../test', f), 'utf8');

test('先読みする部品と、実際に使う部品は同じ（版がずれると二重に取ってしまう）', () => {
  const html = read('index.html');
  const pre = [...html.matchAll(/rel="modulepreload" href="([^"]+)"/g)].map(m => m[1]).sort();
  const used = [...new Set([...html.matchAll(/^\s*import \{[^}]*\} from "([^"]+)"/gm)].map(m => m[1]))].sort();
  assert.ok(used.length >= 5);
  assert.deepEqual(pre, used);
});

test('控えで開くのは自分の場所のページだけ（本番の控えを /test/ に出さない）', () => {
  const on = scope => {
    const self = { location: new URL(`https://x.test${scope}sw.js`), addEventListener() {}, registration: {} };
    const ctx = vm.createContext({ self, URL, importScripts() {}, firebase: { initializeApp() {}, messaging: () => ({ onBackgroundMessage() {} }) } });
    vm.runInContext(read('sw.js') + ';this.isShell = isShell;', ctx);
    return p => ctx.isShell(new URL(p, 'https://x.test'));
  };
  const prod = on('/chouseikun/'), test_ = on('/chouseikun/test/');
  assert.equal(prod('/chouseikun/?event=abc'), true);
  assert.equal(prod('/chouseikun/index.html'), true);
  assert.equal(prod('/chouseikun/test/'), false);
  assert.equal(test_('/chouseikun/test/?event=abc'), true);
  assert.equal(test_('/chouseikun/'), false);
  assert.equal(prod('https://other.test/chouseikun/'), false);
});

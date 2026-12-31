// 配る HTML から、画面に出ない注釈・字下げ・余分な改行を取り除く。名前や処理は変えない。
// 使い方: node scripts/slim.cjs <file.html> …（そのファイルを書き換える。リポジトリの原本には使わない）
const fs = require('node:fs');
const { transformSync } = require('esbuild');

function slim(html) {
  // style / script の中身と、それ以外の HTML を分けて扱う
  return html.split(/(<(?:style|script)\b[^>]*>[\s\S]*?<\/(?:style|script)>)/).map((part, i) => {
    if (i % 2 === 0) return part.replace(/<!--[\s\S]*?-->/g, '').replace(/\n\s*\n/g, '\n');
    const [, open, tag, body, close] = part.match(/^(<(style|script)\b[^>]*>)([\s\S]*)(<\/(?:style|script)>)$/);
    if (!body.trim()) return part;
    const { code } = transformSync(body, {
      loader: tag === 'style' ? 'css' : 'js', minifyWhitespace: true, charset: 'utf8', legalComments: 'none', target: 'esnext',
    });
    return open + code.trim() + close;
  }).join('');
}

module.exports = { slim };
if (require.main === module) for (const f of process.argv.slice(2)) {
  const before = fs.readFileSync(f, 'utf8'), after = slim(before);
  fs.writeFileSync(f, after);
  console.log(`${f}: ${Buffer.byteLength(before)} → ${Buffer.byteLength(after)} バイト`);
}

#!/usr/bin/env node
'use strict';
const fs = require('fs'), path = require('path'), { parseArgs } = require('util'), GP = require('../giay-phep.js'), C = require('../core.js');
const HELP = {
  vi: `giay-phep: khóa bản quyền không cần máy chủ

  keys    --out ban-hang.key.json [--label "Tên"]        tạo cặp khóa, khóa riêng được bọc bằng mật khẩu
  create  --key FILE --product P [--name] [--contact] [--plan] [--features a,b]
          [--expires YYYY-MM-DD | --days N] [--max-version 2] [--json]
  bulk    --key FILE --product P --in nguoi-mua.csv --out khoa.csv [các tùy chọn của create]
  verify  --pub gp-pub-... --product P [--app-version 1.4.0] [--revoked FILE] [--date YYYY-MM-DD] [--json] [KHÓA]
          (không có KHÓA thì đọc từ stdin; mã thoát 0 là hợp lệ, 1 là không)
  revoke  --key FILE --out thu-hoi.txt SỐ_KHÓA...         ký danh sách thu hồi

  Mật khẩu: gõ khi được hỏi, hoặc đặt biến môi trường GIAY_PHEP_PASS.
  --lang en|vi đổi ngôn ngữ.`,
  en: `giay-phep: license keys without a server

  keys    --out shop.key.json [--label "Name"]            make a key pair, private key wrapped with a passphrase
  create  --key FILE --product P [--name] [--contact] [--plan] [--features a,b]
          [--expires YYYY-MM-DD | --days N] [--max-version 2] [--json]
  bulk    --key FILE --product P --in buyers.csv --out licenses.csv [same options as create]
  verify  --pub gp-pub-... --product P [--app-version 1.4.0] [--revoked FILE] [--date YYYY-MM-DD] [--json] [KEY]
          (reads stdin without KEY; exit code 0 means valid, 1 means not)
  revoke  --key FILE --out revoked.txt ID...              sign a revocation list

  Passphrase: typed when asked, or set GIAY_PHEP_PASS.
  --lang en|vi switches language.` };
const S = { type: 'string' }, B = { type: 'boolean' };
const OPTS = { out: S, label: S, key: S, product: S, name: S, contact: S, plan: S, features: S, expires: S, days: S, 'max-version': S, in: S, pub: S, 'app-version': S, revoked: S, date: S, lang: S, json: B, help: B, force: B };
function askPass(q) {
  return new Promise((resolve, reject) => {
    const inp = process.stdin; if (!inp.isTTY) return reject(Object.assign(new Error('Set GIAY_PHEP_PASS'), { vi: 'Không có bàn phím để hỏi mật khẩu. Đặt biến môi trường GIAY_PHEP_PASS.', en: 'No terminal to ask for the passphrase. Set GIAY_PHEP_PASS.' }));
    process.stderr.write(q); inp.setRawMode(true); inp.resume(); inp.setEncoding('utf8'); let s = '';
    const on = (chunk) => { for (const c of chunk) { if (c === '\r' || c === '\n') { inp.setRawMode(false); inp.pause(); inp.off('data', on); process.stderr.write('\n'); return resolve(s); } if (c === '\u0003') { inp.setRawMode(false); process.stderr.write('\n'); process.exit(130); } if (c === '\u007f' || c === '\b') s = Array.from(s).slice(0, -1).join(''); else if (c >= ' ') s += c; } };
    inp.on('data', on);
  });
}
async function main(argv) {
  const cmd = argv[0], envLang = /^vi/i.test(process.env.LC_ALL || process.env.LANG || '') ? 'vi' : 'en'; let a; try { a = parseArgs({ args: argv.slice(1), options: OPTS, allowPositionals: true }); } catch (e) { console.error(e.message); return 2; }
  const o = a.values, lang = o.lang === 'vi' || o.lang === 'en' ? o.lang : envLang, vi = lang === 'vi', t = (x, y) => (vi ? x : y); main.lang = lang;
  const need = (...ks) => { const m = ks.filter((k) => !o[k]); if (m.length) throw Object.assign(new Error('missing'), { vi: 'Thiếu ' + m.map((k) => '--' + k).join(', '), en: 'Missing ' + m.map((k) => '--' + k).join(', ') }); };
  const read = (f) => { try { return fs.readFileSync(f, 'utf8'); } catch (e) { throw Object.assign(e, { vi: `Không đọc được file ${f}`, en: `Cannot read ${f}` }); } };
  const write = (f, s, mode) => { if (fs.existsSync(f) && !o.force) throw Object.assign(new Error('exists'), { vi: `File ${f} đã có. Chọn tên khác, hoặc thêm --force nếu muốn ghi đè.`, en: `${f} already exists. Pick another name, or add --force to overwrite.` }); fs.writeFileSync(f, s, mode ? { mode } : undefined); };
  const unlock = async () => C.decryptKey(read(o.key), process.env.GIAY_PHEP_PASS || await askPass(t('Mật khẩu file khóa: ', 'Key file passphrase: ')));
  const base = () => { if (o.days != null && !/^\d{1,5}$/.test(o.days)) throw Object.assign(new Error('days'), { vi: '--days phải là số ngày', en: '--days must be a number of days' }); return { product: o.product, name: o.name, contact: o.contact, plan: o.plan, features: o.features, maxVersion: o['max-version'], expires: o.days != null ? GP._.fromDay(GP._.toDay(new Date()) + Number(o.days)) : o.expires }; };
  if (cmd === 'keys') {
    need('out'); if (fs.existsSync(o.out) && !o.force) write(o.out, ''); let pass = process.env.GIAY_PHEP_PASS; if (!pass) { pass = await askPass(t(`Đặt mật khẩu cho file khóa (ít nhất ${C.PASS_MIN} ký tự): `, `Choose a passphrase (at least ${C.PASS_MIN} characters): `)); if (pass !== await askPass(t('Gõ lại: ', 'Again: '))) throw Object.assign(new Error('mismatch'), { vi: 'Hai lần gõ không giống nhau.', en: 'The two passphrases differ.' }); }
    const keys = await GP.generateKeys(); write(o.out, JSON.stringify(await C.encryptKey(keys, pass, o.label || path.basename(o.out).replace(/(\.key)?\.json$/, '')), null, 1) + '\n', 0o600); console.log(keys.publicKey); console.error(t(`Đã lưu khóa riêng vào ${o.out}. Hãy cất thêm một bản ở nơi khác: mất file hoặc quên mật khẩu là không cấp thêm khóa được.`, `Private key saved to ${o.out}. Keep a second copy elsewhere: without the file and passphrase you cannot issue more licenses.`)); return 0;
  }
  if (cmd === 'create') { need('key', 'product'); const k = await unlock(), r = await GP.createLicense(base(), k.privateKey); console.log(o.json ? JSON.stringify(Object.assign({ key: r.key }, r.license), null, 1) : r.key); return 0; }
  if (cmd === 'bulk') {
    need('key', 'product', 'in', 'out'); const list = C.parseBuyers(read(o.in)), bad = list.rows.filter((r) => r.error); if (bad.length) { for (const r of bad) console.error(t(`Dòng ${r.line}: ${r.error.vi}`, `Line ${r.line}: ${r.error.en}`)); console.error(t('Chưa tạo khóa nào. Sửa các dòng trên rồi chạy lại.', 'No license was created. Fix these lines and run again.')); return 1; }
    if (list.cut) throw Object.assign(new Error('many'), { vi: `Mỗi lần tối đa ${C.BULK_MAX} dòng.`, en: `At most ${C.BULK_MAX} rows at a time.` }); const k = await unlock(), b = base(), out = [];
    for (const r of list.rows) { const l = await GP.createLicense(Object.assign({}, b, Object.fromEntries(Object.entries(r).filter(([x, v]) => v !== undefined && v !== '' && !['line', 'error', 'note'].includes(x)))), k.privateKey); out.push(C.record(l.key)); } write(o.out, C.registerCSV(out)); console.error(t(`Đã tạo ${out.length} khóa, ghi vào ${o.out}`, `Created ${out.length} licenses in ${o.out}`)); return 0;
  }
  if (cmd === 'verify') { need('pub', 'product'); const key = a.positionals.join(' ') || fs.readFileSync(0, 'utf8'), r = await GP.verifyLicense(key, { publicKey: o.pub, product: o.product, version: o['app-version'], revoked: o.revoked ? read(o.revoked) : undefined, now: o.date, lang }); if (o.json) console.log(JSON.stringify(r, null, 1)); else { console.log(`${r.code}: ${r.message}`); if (r.ok) console.log([r.license.id, r.license.name, r.license.contact, r.license.plan].filter(Boolean).join(' | ')); } if (r.revocation === 'unreadable') console.error(t('Danh sách thu hồi không đọc được nên chưa kiểm phần này.', 'The revocation list could not be read, so that check was skipped.')); return r.ok ? 0 : 1; }
  if (cmd === 'revoke') { need('key', 'out'); if (!a.positionals.length) throw Object.assign(new Error('ids'), { vi: 'Thiếu số khóa cần thu hồi', en: 'No license ids given' }); const k = await unlock(); write(o.out, await GP.createRevocationList(a.positionals, k.privateKey) + '\n'); console.error(t(`Đã ký danh sách ${a.positionals.length} khóa vào ${o.out}`, `Signed a list of ${a.positionals.length} ids in ${o.out}`)); return 0; }
  console.log(HELP[lang]); return cmd && !o.help && cmd !== 'help' && cmd !== '--help' ? 2 : 0;
}
main(process.argv.slice(2)).then((c) => { process.exitCode = c; }, (e) => { console.error(main.lang === 'vi' && e.vi ? e.vi : e.en || e.message); process.exitCode = 2; });

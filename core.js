/* core.js: phần tính toán của xưởng (không đụng tới giao diện). Trình duyệt: window.GiayPhepCore, Node: require('./core.js') */
(function (root, make) { if (typeof module === 'object' && module.exports) module.exports = make(root, require('./giay-phep.js')); else root.GiayPhepCore = make(root, root.GiayPhep); })(typeof globalThis !== 'undefined' ? globalThis : self, function (root, GP) {
  'use strict';
  const I = GP._, err = (code, vi, en) => { const e = new Error(en); e.code = code; e.vi = vi; e.en = en; return e; };

  /* ---------- Hình chiếc chìa: mọi số đo suy ra từ chính khóa bản quyền ----------
     Gốc tọa độ: vai chìa (x = 0) và trục giữa thân (y = 0). Thân dài về bên phải, răng ở cạnh trên. */
  const K = { cuts: 7, first: 70, gap: 56, len: 456, top: -42, bottom: 42, level0: -22, step: 6, levels: 7, flat: 7, slope: 1, rest: 24 };
  const cutX = (i) => K.first + i * K.gap, cutY = (d) => K.level0 + d * K.step;
  function hash(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } h ^= h >>> 15; h = Math.imul(h, 2246822519); h ^= h >>> 13; h = Math.imul(h, 3266489917); return (h ^ (h >>> 16)) >>> 0; }
  const canon = (s) => String(s || '').normalize('NFKC').toUpperCase().replace(/[^\p{L}\p{N}]/gu, '').replace(/O/g, '0').replace(/[IL]/g, '1');
  /** Bảy độ sâu 0..6. Hai vết cạnh nhau không lệch quá 4 bậc, như thợ khóa vẫn giữ để thân chìa không gãy. */
  function bitting(key) { const s = canon(key), out = []; for (let i = 0; i < K.cuts; i++) { let d = hash(s + '/' + i) % K.levels; if (i && Math.abs(d - out[i - 1]) > 4) d = out[i - 1] + (d > out[i - 1] ? 4 : -4); if (i > 1 && d === out[i - 1] && d === out[i - 2]) d = d > 2 ? d - 2 : d + 2; out.push(d); } return out; }
  const bowOf = (product) => hash('bow/' + I.tidy(product).toLowerCase()) % 4;
  /** Độ cao cạnh trên của thân tại x. ys: tung độ đáy từng vết cắt (null là chưa cắt). */
  function profile(x, ys) { let y = x > 428 ? K.top + (x - 428) * 1.35 : K.top; for (let i = 0; i < ys.length; i++) if (ys[i] != null) { const v = ys[i] - K.slope * Math.max(0, Math.abs(x - cutX(i)) - K.flat); if (v > y) y = v; } return y; }
  /** Các điểm gãy của cạnh trên, đã bỏ điểm thẳng hàng. */
  function edge(ys) { const p = []; for (let x = 0; x <= K.len; x += 0.5) { const q = [x, profile(x, ys)]; while (p.length > 1) { const a = p[p.length - 2], b = p[p.length - 1]; if (Math.abs((b[1] - a[1]) * (q[0] - a[0]) - (q[1] - a[1]) * (b[0] - a[0])) < 0.02 * (q[0] - a[0])) p.pop(); else break; } p.push(q); } return p; }
  const f1 = (n) => +n.toFixed(2);
  const bladePath = (ys) => 'M' + edge(ys).map((p) => f1(p[0]) + ' ' + f1(p[1])).join('L') + `L${K.len} 15L438 ${K.bottom}L0 ${K.bottom}Z`;
  /** Mặt vát dọc cạnh trên; nghiêng về trái thì đón sáng, nghiêng về phải thì khuất. */
  function facets(ys, t) { const p = edge(ys), th = t || 6, out = []; for (let i = 1; i < p.length; i++) { const a = p[i - 1], b = p[i], dy = b[1] - a[1]; out.push({ side: Math.abs(dy) < 0.6 ? (a[1] <= K.top + 0.01 ? 'top' : 'flat') : dy < 0 ? 'lit' : 'dark', d: `M${f1(a[0])} ${f1(a[1])}L${f1(b[0])} ${f1(b[1])}L${f1(b[0])} ${f1(b[1] + th)}L${f1(a[0])} ${f1(a[1] + th)}Z` }); } return out; }
  /** Đầu chốt thứ i cao bao nhiêu khi chìa còn cách vị trí cuối r đơn vị. */
  const pinY = (i, r, ys) => { const x = cutX(i) + r; return x > K.len || x < 0 ? K.rest : Math.min(K.rest, profile(x, ys)); };

  /* ---------- Bọc khóa riêng bằng mật khẩu ---------- */
  const PASS_MIN = 10, ROUNDS = 600000, FILE_TYPE = 'giay-phep-key';
  const utf = (s) => { const b = unescape(encodeURIComponent(s)), r = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) r[i] = b.charCodeAt(i); return r; };
  const aad = (f) => utf(JSON.stringify([f.type, f.v, f.label, f.publicKey, f.kdf.iterations]));
  async function wrapKey(pass, salt, iterations) { const s = root.crypto.subtle, k = await s.importKey('raw', utf(String(pass).normalize('NFC')), 'PBKDF2', false, ['deriveKey']); return s.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations }, k, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']); }
  async function encryptKey(keys, pass, label, rounds) {
    if (String(pass || '').normalize('NFC').length < PASS_MIN) throw err('short_pass', `Mật khẩu cần ít nhất ${PASS_MIN} ký tự.`, `Use at least ${PASS_MIN} characters.`);
    const salt = root.crypto.getRandomValues(new Uint8Array(16)), iv = root.crypto.getRandomValues(new Uint8Array(12)), f = { type: FILE_TYPE, v: 1, label: I.tidy(label), publicKey: keys.publicKey, kdf: { name: 'PBKDF2', hash: 'SHA-256', iterations: rounds || ROUNDS, salt: I.toBase64(salt) }, cipher: { name: 'AES-GCM', iv: I.toBase64(iv) }, data: '' };
    f.data = I.toBase64(new Uint8Array(await root.crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: aad(f) }, await wrapKey(pass, salt, f.kdf.iterations), utf(keys.privateKey)))); return f;
  }
  function readKeyFile(v) {
    let f = v; if (typeof v === 'string') { try { f = JSON.parse(v.replace(/^\uFEFF/, '')); } catch (e) { f = null; } }
    const b = (s, n) => { const r = typeof s === 'string' ? I.fromBase64(s) : null; return r && (!n || r.length === n); };
    const ok = f && f.type === FILE_TYPE && f.v === 1 && f.kdf && f.cipher && b(f.kdf.salt, 16) && b(f.cipher.iv, 12) && b(f.data) && Number.isInteger(f.kdf.iterations) && f.kdf.iterations >= 1000 && f.kdf.iterations <= 5000000;
    if (ok) try { I.publicBytes(f.publicKey); return { type: FILE_TYPE, v: 1, label: I.tidy(f.label).slice(0, 200), publicKey: f.publicKey, kdf: { name: 'PBKDF2', hash: 'SHA-256', iterations: f.kdf.iterations, salt: f.kdf.salt }, cipher: { name: 'AES-GCM', iv: f.cipher.iv }, data: f.data }; } catch (e) { /* rơi xuống lỗi chung */ }
    throw err('bad_key_file', 'Đây không phải file khóa của xưởng. Chọn file có đuôi .key.json.', 'This is not a key file from this workshop. Choose the .key.json file.');
  }
  async function decryptKey(file, pass) {
    const f = readKeyFile(file); let plain;
    try { plain = new Uint8Array(await root.crypto.subtle.decrypt({ name: 'AES-GCM', iv: I.fromBase64(f.cipher.iv), additionalData: aad(f) }, await wrapKey(pass, I.fromBase64(f.kdf.salt), f.kdf.iterations), I.fromBase64(f.data))); } catch (e) { throw err('wrong_pass', 'Mật khẩu chưa đúng, hoặc file khóa đã bị hỏng.', 'Wrong passphrase, or the key file is damaged.'); }
    let s = ''; for (const c of plain) s += String.fromCharCode(c); I.privateBytes(s); return { publicKey: f.publicKey, privateKey: s };
  }

  /* ---------- CSV và danh sách người mua ---------- */
  function parseTable(text) {
    const s = String(text || '').replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n'), first = s.split('\n').find((l) => l.trim()) || '', sep = ['\t', ';', '|', ','].find((c) => first.includes(c)) || ',';
    const rows = []; let row = [], cell = '', q = false, line = 1, start = 1; const push = () => { row.push(cell.trim()); cell = ''; }, end = () => { push(); if (row.some(Boolean)) rows.push({ line: start, cells: row }); row = []; start = line; };
    for (let i = 0; i < s.length; i++) { const c = s[i]; if (q) { if (c === '"') { if (s[i + 1] === '"') { cell += '"'; i++; } else q = false; } else { if (c === '\n') line++; cell += c; } } else if (c === '"' && !cell.trim()) { q = true; cell = ''; } else if (c === sep) push(); else if (c === '\n') { line++; end(); } else cell += c; }
    end(); return rows;
  }
  const bare = (s) => String(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/[^a-z0-9]+/g, ' ').trim();
  const HEADS = { name: ['ten', 'ho ten', 'ho va ten', 'nguoi mua', 'khach', 'khach hang', 'ten khach', 'name', 'buyer', 'customer', 'full name'], contact: ['email', 'mail', 'lien he', 'ma don', 'don hang', 'so don', 'contact', 'order', 'order id', 'email hoac ma don'], plan: ['goi', 'plan', 'tier', 'loai'], expires: ['het han', 'han', 'han dung', 'ngay het han', 'expires', 'expiry', 'expires at', 'valid until'], maxVersion: ['phien ban', 'phien ban toi da', 'max version', 'maxversion', 'version'], features: ['tinh nang', 'features'], product: ['san pham', 'product'] };
  const FOREVER = /^(vinh vien|mai mai|khong|khong het han|forever|lifetime|never|none|)$/;
  /** '31/12/2027', '31-12-2027' hoặc '2027-12-31' -> '2027-12-31'; rỗng hoặc "vĩnh viễn" -> null; sai -> undefined */
  function parseDate(v) { const s = String(v == null ? '' : v).trim(); if (FOREVER.test(bare(s))) return null; let m = /^(\d{1,2})[/.\-](\d{1,2})[/.\-](\d{4})$/.exec(s), y; if (m) y = [m[3], m[2], m[1]]; else if ((m = /^(\d{4})[/.\-](\d{1,2})[/.\-](\d{1,2})$/.exec(s))) y = [m[1], m[2], m[3]]; else return undefined; const iso = y[0] + '-' + y[1].padStart(2, '0') + '-' + y[2].padStart(2, '0'); try { const d = I.toDay(iso); return d < 0 || d > 65535 ? undefined : iso; } catch (e) { return undefined; } }
  const BULK_MAX = 2000;
  function parseBuyers(text, known) {
    const rows = parseTable(text), out = [], seen = new Map(); if (!rows.length) return { rows: [], errors: 0, header: false };
    const heads = rows[0].cells.map((c) => Object.keys(HEADS).find((k) => HEADS[k].includes(bare(c)))), header = heads.some(Boolean) && !rows[0].cells.some((c) => c.includes('@')); let cols = header ? heads : null;
    if (!cols) { const w = rows[0].cells, mail = w.findIndex((c) => c.includes('@')); cols = mail === 0 ? ['contact', 'name', 'plan', 'expires', 'maxVersion'] : ['name', 'contact', 'plan', 'expires', 'maxVersion']; }
    for (const r of rows.slice(header ? 1 : 0, BULK_MAX + (header ? 1 : 0))) {
      const o = { line: r.line, name: '', contact: '', error: null, note: null }; r.cells.forEach((c, i) => { if (cols[i] && c) o[cols[i]] = I.tidy(c); }); const bad = (vi, en) => { if (!o.error) o.error = { vi, en }; };
      if (!o.name && !o.contact) bad('Thiếu cả tên lẫn email hoặc mã đơn', 'No name and no email or order id');
      if (o.expires !== undefined) { const d = parseDate(o.expires); if (d === undefined) bad(`Không hiểu ngày “${o.expires}”, viết dạng 31/12/2027`, `Cannot read the date “${o.expires}”, use 2027-12-31`); else o.expires = d; }
      if (o.maxVersion && !/^v?\d+(\.\d+)*$/i.test(o.maxVersion)) bad(`Phiên bản “${o.maxVersion}” phải là số`, `Version “${o.maxVersion}” must be numeric`);
      for (const k of ['name', 'contact', 'plan', 'features', 'product']) if (o[k] && utf(o[k]).length > 255) bad('Có ô quá dài, tối đa 255 byte', 'A field is too long, 255 bytes at most');
      const id = (o.contact || o.name).toLowerCase(); if (id) { if (seen.has(id)) o.note = { vi: `Trùng dòng ${seen.get(id)}`, en: `Same as line ${seen.get(id)}` }; else { seen.set(id, r.line); if (known && known.has(id)) o.note = { vi: 'Đã có khóa trong sổ', en: 'Already has a license' }; } } out.push(o);
    }
    return { rows: out, errors: out.filter((o) => o.error).length, header, cut: rows.length - (header ? 1 : 0) > BULK_MAX };
  }
  const cell = (v) => { let s = String(v == null ? '' : v); if (/^[=+\-@\t]/.test(s)) s = "'" + s; return /[",\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
  const toCSV = (rows) => '\uFEFF' + rows.map((r) => r.map(cell).join(',')).join('\r\n') + '\r\n';
  function registerCSV(list, today) { return toCSV([['so_khoa', 'ten', 'lien_he', 'san_pham', 'goi', 'tinh_nang', 'ngay_cap', 'het_han', 'phien_ban_toi_da', 'trang_thai', 'khoa']].concat(list.map((l) => [l.id, l.name, l.contact, l.product, l.plan, (l.features || []).join('; '), l.issued, l.expires || 'vinh vien', l.maxVersion || '', status(l, today), l.key]))); }

  /* ---------- Sổ khóa ---------- */
  function status(l, today) { if (l.revoked) return 'revoked'; if (!l.expires) return 'active'; const d = I.toDay(l.expires) - I.toDay(today || new Date()); return d < 0 ? 'expired' : d <= 30 ? 'soon' : 'active'; }
  function addYears(iso, n) { const [y, m, d] = iso.split('-').map(Number), t = new Date(Date.UTC(y + n, m - 1, d)); if (t.getUTCMonth() !== m - 1) t.setUTCDate(0); return t.toISOString().slice(0, 10); }
  /** Lấy một dòng sổ từ chính nội dung khóa, nên sổ khôi phục không thể nói khác khóa. */
  function record(key, extra) { const l = GP.inspectLicense(key); return l ? Object.assign(l, { key: String(key).trim(), revoked: !!(extra && extra.revoked) }) : null; }
  function readBackup(text) {
    let b; try { b = JSON.parse(String(text).replace(/^\uFEFF/, '')); } catch (e) { b = null; }
    if (!b || b.app !== 'giay-phep-offline' || b.v !== 1 || !Array.isArray(b.licenses) || b.licenses.length > 100000) throw err('bad_backup', 'Đây không phải file sao lưu của xưởng. Chọn file tên xuong-duc-khoa-….json.', 'This is not a backup from this workshop. Choose the file named xuong-duc-khoa-….json.');
    const licenses = [], ids = new Set(); let dropped = 0; for (const x of b.licenses) { const r = x && typeof x.key === 'string' && x.key.length < 5000 ? record(x.key, x) : null; if (r && !ids.has(r.id)) { ids.add(r.id); licenses.push(r); } else dropped++; }
    return { sample: b.sample === true && !b.file, file: b.file ? readKeyFile(b.file) : null, saved: b.saved === true, licenses, dropped };
  }
  const backup = (s) => JSON.stringify({ app: 'giay-phep-offline', v: 1, sample: !!s.sample, file: s.file || null, saved: !!s.saved, licenses: s.licenses.map((l) => ({ key: l.key, revoked: l.revoked })) }, null, 1);

  /* ---------- Làm hỏng một khóa để thử ---------- */
  function damage(key, kind) {
    const u = I.unpack(key, 'GP'); if (u.code !== 'ok') return key;
    if (kind === 'cut') return key.slice(0, -14); if (kind === 'typo') { const i = 4 + 6 * 7 + 2; return key.slice(0, i) + (key[i] === '7' ? 'T' : '7') + key.slice(i + 1); }
    if (kind === 'edit') { const l = I.decodeFields(u.payload), parts = I.encodeFields({ product: l.product, name: l.name, contact: l.contact, plan: l.plan, features: l.features, maxVersion: '', idBytes: I.parseId(l.id), issuedDay: I.toDay(l.issued), expiresDay: 65000 }, u.payload.slice(0, 2)); return I.pack('GP1', parts, u.sig); }
    return key;
  }

  /* ---------- Lời nhắn và mã mẫu ---------- */
  function buyerMessage(l, lang) { const d = l.expires ? l.expires.split('-').reverse().join('/') : null; return lang === 'en' ? `Hi${l.name ? ' ' + l.name : ''},\n\nHere is your license for ${l.product}${l.plan ? ' (' + l.plan + ')' : ''}. ${l.expires ? 'It is valid through ' + l.expires + '.' : 'It does not expire.'}\nCopy the whole line below and paste it into the app:\n\n${l.key}\n\nLicense number: ${l.id}` : `Chào ${l.name || 'bạn'},\n\nĐây là khóa bản quyền ${l.product}${l.plan ? ' (gói ' + l.plan + ')' : ''}. ${d ? 'Khóa dùng được hết ngày ' + d + '.' : 'Khóa không có hạn dùng.'}\nChép cả dòng dưới đây rồi dán vào ứng dụng:\n\n${l.key}\n\nSố khóa: ${l.id}`; }
  function snippet(kind, o) {
    const q = (v) => JSON.stringify(v).replace(/</g, '\\u003c'), vi = o.lang !== 'en', c = (a, b) => (vi ? a : b), conf = (p) => [`publicKey: ${q(o.publicKey)},`, `product: ${q(o.product)},`, `version: '1.0.0', // ${c('phiên bản ứng dụng của bạn', 'your app version')}`, `revoked: ${q(o.revoked || [])}, // ${c('số các khóa đã thu hồi, lấy từ sổ khóa', 'revoked license numbers, from the register')}`, `lang: '${vi ? 'vi' : 'en'}',`].map((l) => p + l).join('\n');
    if (kind === 'node') return `const { verifyLicense } = require('./giay-phep.js');\n\nconst CONFIG = {\n${conf('  ')}\n};\n\nasync function openWithLicense(text) {\n  const r = await verifyLicense(text, CONFIG);\n  if (!r.ok) throw new Error(r.message);\n  return r.license; // name, plan, features, expires\n}\n\nmodule.exports = { openWithLicense };\n`;
    return `<form id="license-form">\n  <label for="license-key">${c('Khóa bản quyền', 'License key')}</label>\n  <textarea id="license-key" rows="4"></textarea>\n  <button>${c('Mở khóa', 'Unlock')}</button>\n  <p id="license-status" role="status"></p>\n</form>\n\n<script src="giay-phep.js"></script>\n<script>\nconst CONFIG = {\n${conf('  ')}\n};\nconst box = document.getElementById('license-key');\n\nasync function checkLicense(text) {\n  const r = await GiayPhep.verifyLicense(text, CONFIG);\n  document.getElementById('license-status').textContent = r.message;\n  document.documentElement.classList.toggle('licensed', r.ok);\n  if (r.ok) localStorage.setItem('license-key', text);\n  return r; // r.license.plan, r.license.features\n}\n\ndocument.getElementById('license-form').addEventListener('submit', (e) => {\n  e.preventDefault();\n  checkLicense(box.value);\n});\nbox.value = localStorage.getItem('license-key') || '';\nif (box.value) checkLicense(box.value);\n</script>\n`;
  }
  return { K, cutX, cutY, bitting, bowOf, profile, edge, bladePath, facets, pinY, PASS_MIN, encryptKey, decryptKey, readKeyFile, parseTable, parseDate, parseBuyers, BULK_MAX, toCSV, registerCSV, status, addYears, record, readBackup, backup, damage, buyerMessage, snippet };
});

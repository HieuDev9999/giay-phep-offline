/*! giay-phep.js 1.0.0 | Offline license keys, Ed25519 | MIT (c) 2026 HieuDev9999
    Tạo và kiểm tra khóa bản quyền không cần máy chủ. Chạy trong trình duyệt và Node >= 20.
    Ký (createLicense) cần WebCrypto có Ed25519. Kiểm tra (verifyLicense) chạy ở mọi nơi có BigInt. */
(function giayPhep(root) {
  'use strict';
  const VERSION = '1.0.0';
  const CHARS = '0123456789ABCDEFGHJKMNPQRSTVWXYZ'; // Crockford base32: không có I, L, O, U
  const VALUE = {}; for (let i = 0; i < 32; i++) VALUE[CHARS[i]] = i; VALUE.O = 0; VALUE.I = 1; VALUE.L = 1;
  const DAY = 86400000, DAY0 = Date.UTC(2020, 0, 1), MAX_FIELD = 255;
  const CHECKS = ['complete', 'typo', 'signature', 'product', 'revoked', 'date', 'version'];
  const TAG = { product: 1, name: 2, contact: 3, plan: 4, features: 5, expires: 6, maxVersion: 7 };

  /* ---------- Lời báo ---------- */
  const TEXT = {
    ok: ['Khóa hợp lệ.', 'License is valid.'],
    empty: ['Chưa có khóa. Dán khóa bắt đầu bằng GP1 vào ô này.', 'No license key yet. Paste the key that starts with GP1.'],
    not_a_license: ['Đây không phải khóa bản quyền. Khóa đúng bắt đầu bằng GP1.', 'This is not a license key. A key starts with GP1.'],
    unsupported_format: ['Khóa thuộc định dạng mới hơn. Hãy cập nhật ứng dụng rồi thử lại.', 'This key uses a newer format. Update the app and try again.'],
    too_short: [(p) => `Khóa bị thiếu ${p.missing} ký tự. Hãy chép lại toàn bộ khóa, từ GP1 đến nhóm cuối.`, (p) => `The key is missing ${p.missing} character${p.missing === 1 ? '' : 's'}. Copy it again, from GP1 to the last group.`],
    typo: [(p) => (p.group ? `Có chữ gõ sai ở nhóm thứ ${p.group} sau GP1. Hãy so lại nhóm đó.` : 'Khóa có chữ bị gõ sai. Hãy chép và dán lại thay vì gõ tay.'), (p) => (p.group ? `There is a typo in group ${p.group} after GP1. Compare that group again.` : 'The key contains a typo. Copy and paste it instead of typing.')],
    tampered: ['Nội dung khóa đã bị sửa nên chữ ký không còn khớp.', 'The key was altered, so its signature no longer matches.'],
    wrong_key: ['Khóa này do một bộ khóa khác ký, không phải của ứng dụng này.', 'This key was signed with a different key pair, not the one this app trusts.'],
    wrong_product: [(p) => `Khóa này dành cho “${p.product}”, không phải ứng dụng này.`, (p) => `This key is for “${p.product}”, not for this app.`],
    revoked: ['Khóa này đã bị người bán thu hồi.', 'This key has been revoked by the seller.'],
    expired: [(p) => `Khóa đã hết hạn sau ngày ${viDate(p.expires)}. Hãy gia hạn để dùng tiếp.`, (p) => `The license expired after ${p.expires}. Renew it to continue.`],
    clock: [(p) => `Đồng hồ máy đang sớm hơn ngày cấp khóa (${viDate(p.issued)}). Hãy chỉnh lại ngày giờ.`, (p) => `This device's clock is earlier than the issue date (${p.issued}). Correct the date and time.`],
    version: [(p) => `Khóa dùng được tới phiên bản ${p.maxVersion}. Bạn đang mở phiên bản ${p.version}.`, (p) => `This license covers versions up to ${p.maxVersion}. You are running ${p.version}.`],
  };
  function viDate(s) { return s ? s.split('-').reverse().join('/') : ''; }
  function message(code, params, lang) { const t = TEXT[code]; if (!t) return ''; const m = t[lang === 'en' ? 1 : 0]; return typeof m === 'function' ? m(params || {}) : m; }
  function fail(code, vi, en) { const e = new Error(`${en} (${vi})`); e.code = code; e.vi = vi; e.en = en; return e; }

  /* ---------- Byte, chữ, ngày ---------- */
  const bytes = (n) => new Uint8Array(n);
  function join() { let n = 0, o = 0; for (const a of arguments) n += a.length; const r = bytes(n); for (const a of arguments) { r.set(a, o); o += a.length; } return r; }
  function utf8(s) { const b = unescape(encodeURIComponent(s.replace(/[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(^|[^\uD800-\uDBFF])[\uDC00-\uDFFF]/g, '$1\uFFFD'))), r = bytes(b.length); for (let i = 0; i < b.length; i++) r[i] = b.charCodeAt(i); return r; }
  function text(b) { let s = ''; for (let i = 0; i < b.length; i++) s += String.fromCharCode(b[i]); return decodeURIComponent(escape(s)); }
  const CRC = []; for (let i = 0; i < 256; i++) { let c = i; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; CRC[i] = c >>> 0; }
  function crc32(b, end) { let c = 0xffffffff; for (let i = 0; i < end; i++) c = CRC[(c ^ b[i]) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; }
  const be32 = (n) => Uint8Array.of(n >>> 24, (n >>> 16) & 255, (n >>> 8) & 255, n & 255);
  function toBase32(b) { let out = '', acc = 0, n = 0; for (let i = 0; i < b.length; i++) { acc = (acc << 8) | b[i]; n += 8; while (n >= 5) { n -= 5; out += CHARS[(acc >>> n) & 31]; } acc &= (1 << n) - 1; } return n ? out + CHARS[(acc << (5 - n)) & 31] : out; }
  /** Giải mã; trả null khi bit thừa cuối cùng khác 0 (dấu hiệu gõ sai chữ cuối). */
  function fromBase32(v, size) { const r = bytes(size); let acc = 0, n = 0, o = 0; for (let i = 0; i < v.length; i++) { acc = (acc << 5) | v[i]; n += 5; if (n >= 8) { n -= 8; if (o < size) r[o++] = (acc >>> n) & 255; acc &= (1 << n) - 1; } } return acc === 0 ? r : null; }
  const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
  function toBase64(b) { let o = '', a = 0, n = 0; for (let i = 0; i < b.length; i++) { a = (a << 8) | b[i]; n += 8; while (n >= 6) { n -= 6; o += B64[(a >>> n) & 63]; } a &= (1 << n) - 1; } return n ? o + B64[(a << (6 - n)) & 63] : o; }
  function fromBase64(s) { const r = []; let a = 0, n = 0; for (const c of s.replace(/=+$/, '')) { const v = B64.indexOf(c === '+' ? '-' : c === '/' ? '_' : c); if (v < 0) return null; a = (a << 6) | v; n += 6; if (n >= 8) { n -= 8; r.push((a >>> n) & 255); a &= (1 << n) - 1; } } return Uint8Array.from(r); }

  const pad = (n) => String(n).padStart(2, '0');
  /** Nhận Date (lấy ngày theo giờ máy), 'YYYY-MM-DD' hoặc số mili giây. Trả số ngày tính từ 2020-01-01. */
  function toDay(v, what) {
    if (typeof v === 'number') v = new Date(v);
    if (Object.prototype.toString.call(v) === '[object Date]' && !isNaN(v)) return Math.round((Date.UTC(v.getFullYear(), v.getMonth(), v.getDate()) - DAY0) / DAY);
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(v)); if (m) { const t = Date.UTC(+m[1], m[2] - 1, +m[3]), d = new Date(t); if (d.getUTCMonth() === m[2] - 1 && d.getUTCDate() === +m[3]) return Math.round((t - DAY0) / DAY); }
    throw fail('bad_date', `${what || 'Ngày'} phải có dạng YYYY-MM-DD`, `${what || 'date'} must be YYYY-MM-DD`);
  }
  const fromDay = (n) => { const d = new Date(DAY0 + n * DAY); return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`; };
  const tidy = (s) => String(s == null ? '' : s).normalize('NFC').replace(/[\u0000-\u001f\u007f\s]+/g, ' ').trim();
  const fold = (s) => tidy(s).toLowerCase();
  function parseVersion(v) { const m = /^\s*v?(\d{1,9}(?:\.\d{1,9}){0,5})(?![\d.])/i.exec(String(v)); return m ? m[1].split('.').map(Number) : null; }
  /** Giới hạn "2" bao gồm mọi bản 2.x.x; "2.5" bao gồm mọi bản 2.5.x. */
  function versionAllowed(app, max) { const a = parseVersion(app), m = parseVersion(max); for (let i = 0; i < m.length; i++) { const x = a[i] || 0; if (x !== m[i]) return x < m[i]; } return true; }

  /* ---------- Vỏ khóa: GP1 + base32( độ dài 2 | crc8 1 | nội dung | chữ ký 64 | crc32 4 ) ---------- */
  const HEAD = 3, SIG = 64, TAIL = 4;
  const need = (len) => Math.ceil(((HEAD + len + SIG + TAIL) * 8) / 5);
  function pack(prefix, payload, sig) {
    const len = Uint8Array.of(payload.length >>> 8, payload.length & 255), body = join(len, Uint8Array.of(crc32(len, 2) & 255), payload, sig);
    return prefix + '-' + toBase32(join(body, be32(crc32(body, body.length)))).replace(/(.{5})(?=.)/g, '$1-');
  }
  function open(vals) { // vals: mảng giá trị 0..31
    const h = fromBase32(vals.slice(0, 5).map((v, i) => (i === 4 ? v & 30 : v)), 3), len = (h[0] << 8) | h[1];
    if ((crc32(h, 2) & 255) !== h[2]) return { bad: true, need: 0 };
    const n = need(len); if (vals.length < n) return { short: n - vals.length, need: n };
    const b = fromBase32(vals.slice(0, n), HEAD + len + SIG + TAIL); if (!b) return { bad: true, need: n };
    const end = b.length - TAIL, c = crc32(b, end); if (((b[end] << 24) | (b[end + 1] << 16) | (b[end + 2] << 8) | b[end + 3]) >>> 0 !== c) return { bad: true, need: n };
    return { payload: b.slice(HEAD, HEAD + len), sig: b.slice(HEAD + len, end), need: n };
  }
  /** Tìm một chữ sai hoặc hai chữ kề bị đảo, để chỉ đúng nhóm cho người dùng. */
  function locate(vals) {
    if (vals.length > 700) return 0; const v = vals.slice(), good = (r) => r.payload && v.length - r.need < 5;
    for (let i = 0; i < v.length; i++) { const old = v[i]; for (let x = 0; x < 32; x++) if (x !== old) { v[i] = x; if (good(open(v))) return Math.floor(i / 5) + 1; } v[i] = old;
      if (i + 1 < v.length && v[i + 1] !== old) { v[i] = v[i + 1]; v[i + 1] = old; if (good(open(v))) return Math.floor(i / 5) + 1; v[i + 1] = v[i]; v[i] = old; } }
    return 0;
  }
  function unpack(input, letters) {
    const s = String(input == null ? '' : input).slice(0, 300000).normalize('NFKC').toUpperCase(), word = /[\p{L}\p{N}]/u;
    if (!word.test(s)) return { code: 'empty' };
    const gap = '[^\\p{L}\\p{N}]*', re = new RegExp(letters.split('').join(gap) + gap + '([0-9IL])', 'gu'); let m, best = null, tries = 0;
    while ((m = re.exec(s)) && tries++ < 20) {
      re.lastIndex = m.index + 1; if (!/[1IL]/.test(m[1])) { if (m[0] === letters + m[1] && !best) best = { code: 'unsupported_format', got: 0 }; continue; }
      const vals = []; let badAt = -1, target = 0;
      for (const c of s.slice(m.index + m[0].length)) { if (!word.test(c)) continue; const v = VALUE[c]; if (v === undefined) { if (badAt < 0) badAt = vals.length; vals.push(0); } else vals.push(v); if (vals.length === 5 && badAt < 0) { const o = open(vals); target = o.need; } if (target && vals.length >= target) break; }
      let r; if (vals.length < 5) r = { code: 'too_short', missing: need(9) - vals.length }; else { const o = open(vals);
        if (o.payload && badAt < 0) return { code: 'ok', payload: o.payload, sig: o.sig };
        if (badAt >= 0) r = { code: 'typo', group: Math.floor(badAt / 5) + 1 }; else if (o.short) r = { code: 'too_short', missing: o.short }; else { const g = letters === 'GP' ? locate(vals) : 0; r = g ? { code: 'typo', group: g } : { code: 'typo' }; } }
      r.got = vals.length; if (!best || r.got > best.got) best = r;
    }
    return best || { code: 'not_a_license' };
  }

  /* ---------- Nội dung khóa: dấu bộ khóa 2 | số khóa 5 | ngày cấp 2 | các trường (nhãn, dài, dữ liệu) ---------- */
  function formatId(b) { const s = toBase32(b); return s.slice(0, 4) + '-' + s.slice(4); }
  function parseId(s) { const v = []; for (const c of String(s).normalize('NFKC').toUpperCase()) if (/[\p{L}\p{N}]/u.test(c)) { if (VALUE[c] === undefined) return null; v.push(VALUE[c]); } return v.length === 8 ? fromBase32(v, 5) : null; }
  function encodeFields(d, keyMark) {
    const out = [keyMark, d.idBytes, Uint8Array.of(d.issuedDay >>> 8, d.issuedDay & 255)];
    const put = (tag, b) => { if (b.length > MAX_FIELD) throw fail('field_too_long', 'Một ô có nội dung quá dài (tối đa 255 byte)', 'a field is too long (255 bytes at most)'); if (b.length) out.push(Uint8Array.of(tag, b.length), b); };
    put(TAG.product, utf8(d.product)); put(TAG.name, utf8(d.name)); put(TAG.contact, utf8(d.contact)); put(TAG.plan, utf8(d.plan)); put(TAG.features, utf8(d.features.join('\n')));
    if (d.expiresDay != null) put(TAG.expires, Uint8Array.of(d.expiresDay >>> 8, d.expiresDay & 255)); put(TAG.maxVersion, utf8(d.maxVersion));
    return join.apply(null, out);
  }
  function decodeFields(p) {
    try {
      if (p.length < 9) return null; const f = {}; let i = 9, last = 0;
      while (i < p.length) { const t = p[i], n = p[i + 1]; if (t <= last || t > 7 || !n || i + 2 + n > p.length) return null; f[t] = p.slice(i + 2, i + 2 + n); i += 2 + n; last = t; }
      const s = (t) => (f[t] ? text(f[t]) : ''), e = f[TAG.expires]; if (!f[1] || (e && e.length !== 2)) return null;
      return { id: formatId(p.slice(2, 7)), product: s(1), name: s(2), contact: s(3), plan: s(4), features: f[5] ? s(5).split('\n') : [], issued: fromDay((p[7] << 8) | p[8]), expires: e ? fromDay((e[0] << 8) | e[1]) : null, maxVersion: s(7) || null };
    } catch (e) { return null; }
  }
  const signedText = (kind, payload) => join(utf8(`giay-phep/${kind}/1\n`), payload);

  /* ---------- Khóa công khai và khóa riêng dạng chữ ---------- */
  function wrapKey(head, b) { return head + toBase64(join(b, be32(crc32(b, 32)).slice(0, 2))); }
  function readKey(v, head, what) {
    if (v && typeof v === 'object' && v.length === 32) return Uint8Array.from(v);
    const s = String(v == null ? '' : v).replace(/\s+/g, ''), b = s.indexOf(head) === 0 ? fromBase64(s.slice(head.length)) : null;
    if (!b || b.length !== 34 || crc32(b, 32) >>> 24 !== b[32] || ((crc32(b, 32) >>> 16) & 255) !== b[33]) throw fail(what === 'private' ? 'bad_private_key' : 'bad_public_key', what === 'private' ? 'Khóa riêng không đúng, phải bắt đầu bằng gp-secret-' : 'Khóa công khai không đúng, phải bắt đầu bằng gp-pub-', what === 'private' ? 'bad private key, expected gp-secret-...' : 'bad public key, expected gp-pub-...');
    return b.slice(0, 32);
  }
  const publicBytes = (v) => readKey(v, 'gp-pub-', 'public'), privateBytes = (v) => readKey(v, 'gp-secret-', 'private');

  /* ---------- WebCrypto ---------- */
  const ED = { name: 'Ed25519' }, PKCS8 = Uint8Array.of(0x30, 0x2e, 2, 1, 0, 0x30, 5, 6, 3, 0x2b, 0x65, 0x70, 4, 0x22, 4, 0x20);
  const subtle = () => (root.crypto && root.crypto.subtle) || null;
  const noSign = () => fail('signing_unsupported', 'Trình duyệt này chưa ký được Ed25519. Hãy dùng Chrome hoặc Edge 137, Firefox 129, Safari 17 trở lên, hoặc Node 20', 'signing needs WebCrypto Ed25519: Chrome/Edge 137+, Firefox 129+, Safari 17+ (on https or a local file), or Node 20+');
  const importPrivate = (seed) => subtle().importKey('pkcs8', join(PKCS8, seed), ED, true, ['sign']);
  /** Máy này có tạo và ký khóa được không. */
  async function canSign() { try { await subtle().generateKey(ED, true, ['sign', 'verify']); return true; } catch (e) { return false; } }
  async function generateKeys() {
    let pair; try { pair = await subtle().generateKey(ED, true, ['sign', 'verify']); } catch (e) { throw noSign(); }
    const p8 = new Uint8Array(await subtle().exportKey('pkcs8', pair.privateKey)), pub = new Uint8Array(await subtle().exportKey('raw', pair.publicKey));
    return { publicKey: wrapKey('gp-pub-', pub), privateKey: wrapKey('gp-secret-', p8.slice(p8.length - 32)) };
  }
  async function derive(seed) { let k; try { k = await importPrivate(seed); } catch (e) { throw noSign(); } const jwk = await subtle().exportKey('jwk', k); return { key: k, pub: fromBase64(jwk.x) }; }
  /** Tính lại khóa công khai từ khóa riêng. */
  async function publicKeyOf(privateKey) { return wrapKey('gp-pub-', (await derive(privateBytes(privateKey))).pub); }
  const signWith = async (key, msg) => new Uint8Array(await subtle().sign(ED, key, msg));

  /* ---------- Tạo khóa ---------- */
  async function createLicense(data, privateKey) {
    const d = data || {}, product = tidy(d.product), max = tidy(d.maxVersion).replace(/^v/i, ''), seed = privateBytes(privateKey);
    if (!product) throw fail('missing_product', 'Thiếu tên sản phẩm', 'product is required');
    if (max && (!parseVersion(max) || !/^[\d.]+$/.test(max))) throw fail('bad_version', 'Phiên bản phải là số, ví dụ 2 hoặc 2.5', 'maxVersion must be numeric, like 2 or 2.5');
    const issuedDay = toDay(d.issued == null || d.issued === '' ? new Date() : d.issued, 'issued'), expiresDay = d.expires == null || d.expires === '' ? null : toDay(d.expires, 'expires');
    for (const n of [issuedDay, expiresDay]) if (n != null && (n < 0 || n > 65535)) throw fail('bad_date', 'Ngày phải nằm trong khoảng 2020 đến 2199', 'dates must be between 2020 and 2199');
    if (expiresDay != null && expiresDay < issuedDay) throw fail('expires_before_issued', 'Ngày hết hạn sớm hơn ngày cấp', 'expires is earlier than issued');
    const idBytes = d.id ? parseId(d.id) : root.crypto.getRandomValues(bytes(5)); if (!idBytes) throw fail('bad_id', 'Số khóa phải có 8 ký tự', 'id must be 8 Crockford base32 characters');
    const features = (Array.isArray(d.features) ? d.features : String(d.features || '').split(',')).map(tidy).filter(Boolean);
    const { key, pub } = await derive(seed), payload = encodeFields({ product, name: tidy(d.name), contact: tidy(d.contact), plan: tidy(d.plan), features, maxVersion: max, issuedDay, expiresDay, idBytes }, pub.slice(0, 2));
    return { key: pack('GP1', payload, await signWith(key, signedText('license', payload))), license: decodeFields(payload) };
  }
  /** Đọc nội dung mà KHÔNG kiểm chữ ký. Chỉ để hiển thị, đừng dùng để mở khóa. */
  function inspectLicense(input) { const u = unpack(input, 'GP'); return u.code === 'ok' ? decodeFields(u.payload) : null; }

  /* ---------- Danh sách thu hồi có chữ ký ---------- */
  async function createRevocationList(ids, privateKey, options) {
    const list = Array.from(new Set(Array.from(ids).map((s) => { const b = parseId(s); if (!b) throw fail('bad_id', `Số khóa không đúng: ${s}`, `bad license id: ${s}`); return formatId(b); }))).sort();
    if (list.length > 13000) throw fail('too_many', 'Tối đa 13.000 khóa bị thu hồi', 'at most 13,000 revoked ids');
    const { key, pub } = await derive(privateBytes(privateKey)), day = toDay((options && options.issued) || new Date(), 'issued');
    const payload = join.apply(null, [pub.slice(0, 2), Uint8Array.of(day >>> 8, day & 255)].concat(list.map(parseId)));
    return pack('GR1', payload, await signWith(key, signedText('revoked', payload)));
  }
  function readList(input, pubs) { const u = unpack(input, 'GR'); if (u.code !== 'ok' || (u.payload.length - 4) % 5) return null; return { msg: signedText('revoked', u.payload), sig: u.sig, pubs: pubs.filter((p) => p[0] === u.payload[0] && p[1] === u.payload[1]), ids: () => { const r = []; for (let i = 4; i < u.payload.length; i += 5) r.push(formatId(u.payload.slice(i, i + 5))); return r; }, issued: fromDay((u.payload[2] << 8) | u.payload[3]) }; }

  /* ---------- Kiểm tra ---------- */
  function settings(o) {
    if (!o || !o.publicKey) throw fail('missing_public_key', 'Thiếu publicKey', 'options.publicKey is required');
    if (o.product === undefined) throw fail('missing_product', 'Thiếu product. Truyền null nếu cố ý bỏ qua', 'options.product is required (pass null to skip the check on purpose)');
    if (o.version != null && !parseVersion(o.version)) throw fail('bad_version', 'version phải là số, ví dụ 1.4.0', 'options.version must look like 1.4.0');
    return { pubs: (Array.isArray(o.publicKey) ? o.publicKey : [o.publicKey]).map(publicBytes), today: toDay(o.now == null ? new Date() : o.now, 'now'), list: typeof o.revoked === 'string' ? o.revoked : null, ids: Array.isArray(o.revoked) ? o.revoked : [] };
  }
  function finish(o, at, code, extra) {
    const x = Object.assign({ license: null }, extra), ok = code === 'ok', skip = x.skipped || [];
    const checks = CHECKS.map((name, i) => ({ name, state: ok || i < at ? (skip.indexOf(name) >= 0 ? 'skipped' : 'pass') : i === at ? 'fail' : 'not_checked' }));
    return Object.assign({ ok, code, message: message(code, x, o.lang), messages: { vi: message(code, x, 'vi'), en: message(code, x, 'en') }, failedCheck: ok ? null : CHECKS[at], checks }, x);
  }
  function before(input, o, set) {
    const u = unpack(input, 'GP'); if (u.code !== 'ok') return { done: finish(o, u.code === 'typo' ? 1 : 0, u.code, u.code === 'typo' ? { group: u.group || null } : u.code === 'too_short' ? { missing: u.missing } : {}) };
    const pubs = set.pubs.filter((p) => p[0] === u.payload[0] && p[1] === u.payload[1]); if (!pubs.length) return { done: finish(o, 2, 'wrong_key') };
    return { payload: u.payload, sig: u.sig, msg: signedText('license', u.payload), pubs };
  }
  function after(o, set, payload, revoked, engine) {
    const lic = decodeFields(payload), base = { license: lic, engine, revocation: revoked.state }; if (!lic) return finish(o, 2, 'unsupported_format', { engine });
    const skipped = []; if (o.product === null) skipped.push('product'); if (revoked.state !== 'checked') skipped.push('revoked'); if (lic.maxVersion && o.version == null) skipped.push('version'); base.skipped = skipped;
    if (o.product !== null && fold(lic.product) !== fold(o.product)) return finish(o, 3, 'wrong_product', Object.assign({ product: lic.product }, base));
    if (revoked.ids.some((s) => { const b = parseId(s); return b && formatId(b) === lic.id; })) return finish(o, 4, 'revoked', base);
    const issued = toDay(lic.issued), left = lic.expires ? toDay(lic.expires) - set.today : null; base.daysLeft = left;
    if (left !== null && left < 0) return finish(o, 5, 'expired', Object.assign({ expires: lic.expires }, base));
    if (set.today < issued - 2) return finish(o, 5, 'clock', Object.assign({ issued: lic.issued }, base)); // 2 ngày bù lệch múi giờ
    if (lic.maxVersion && o.version != null && !versionAllowed(o.version, lic.maxVersion)) return finish(o, 6, 'version', Object.assign({ maxVersion: lic.maxVersion, version: String(o.version) }, base));
    return finish(o, 7, 'ok', base);
  }
  const NONE = { ids: [], state: 'none' };
  async function checkSig(pub, sig, msg, force) {
    if (!force && subtle()) { let k = null; try { k = await subtle().importKey('raw', pub, ED, false, ['verify']); } catch (e) { k = null; } if (k) return { ok: await subtle().verify(ED, k, sig, msg), engine: 'webcrypto' }; }
    return { ok: verifyPure(pub, sig, msg), engine: 'js' };
  }
  async function anySig(pubs, sig, msg, force) { let r = { ok: false, engine: 'js' }; for (const p of pubs) { r = await checkSig(p, sig, msg, force); if (r.ok) break; } return r; }
  async function verifyLicense(input, options) {
    const o = options, set = settings(o), b = before(input, o, set); if (b.done) return b.done;
    const s = await anySig(b.pubs, b.sig, b.msg, o.engine === 'js'); if (!s.ok) return finish(o, 2, 'tampered', { engine: s.engine });
    let rev = o.revoked == null ? NONE : { ids: set.ids, state: 'checked' }; if (set.list !== null) { const l = readList(set.list, set.pubs); rev = l && (await anySig(l.pubs, l.sig, l.msg, o.engine === 'js')).ok ? { ids: l.ids(), state: 'checked' } : { ids: [], state: 'unreadable' }; }
    return after(o, set, b.payload, rev, s.engine);
  }
  /** Bản đồng bộ, chỉ dùng JS thuần: không cần crypto, Promise hay TextEncoder. */
  function verifyLicenseSync(input, options) {
    const o = options, set = settings(o), b = before(input, o, set); if (b.done) return b.done;
    if (!b.pubs.some((p) => verifyPure(p, b.sig, b.msg))) return finish(o, 2, 'tampered', { engine: 'js' });
    let rev = o.revoked == null ? NONE : { ids: set.ids, state: 'checked' }; if (set.list !== null) { const l = readList(set.list, set.pubs); rev = l && l.pubs.some((p) => verifyPure(p, l.sig, l.msg)) ? { ids: l.ids(), state: 'checked' } : { ids: [], state: 'unreadable' }; }
    return after(o, set, b.payload, rev, 'js');
  }

  /* ---------- Ed25519 (chỉ kiểm chữ ký) và SHA-512 bằng BigInt, theo RFC 8032 và FIPS 180-4 ----------
     Không có bí mật nào đi qua phần này nên không cần chạy trong thời gian cố định. */
  let C = null;
  function setup() {
    const B = root.BigInt || (typeof BigInt !== 'undefined' ? BigInt : null); if (!B) throw fail('no_bigint', 'Trình duyệt quá cũ, thiếu BigInt', 'this JavaScript engine has no BigInt');
    const n = (x) => B(x), o = n(0), i = n(1), two = n(2), M = (i << n(64)) - i, P = (i << n(255)) - n(19), L = (i << n(252)) + B('27742317777372353535851937790883648493');
    const mod = (a) => { const r = a % P; return r < o ? r + P : r; }, pow = (b, e) => { let r = i; b = mod(b); while (e > o) { if (e & i) r = (r * b) % P; b = (b * b) % P; e >>= i; } return r; }, inv = (a) => pow(a, P - two);
    const D = mod(n(-121665) * inv(n(121666))), D2 = mod(D * two), I = pow(two, (P - i) / n(4));
    // Hằng số SHA-512: 64 bit phần lẻ của căn bậc hai và bậc ba các số nguyên tố đầu tiên.
    const primes = []; for (let k = 2; primes.length < 80; k++) if (primes.every((p) => k % p)) primes.push(k);
    const rootOf = (v, k) => { let lo = o, hi = i << n(k === 2 ? 72 : 70); while (lo < hi) { const m = (lo + hi + i) >> i; if ((k === 2 ? m * m : m * m * m) <= v) lo = m; else hi = m - i; } return lo & M; };
    const c = { n, o, i, two, M, P, L, mod, pow, inv, D, D2, I, K: primes.map((p) => rootOf(n(p) << n(192), 3)), H: primes.slice(0, 8).map((p) => rootOf(n(p) << n(128), 2)) };
    c.r = {}; for (const k of [1, 6, 7, 8, 14, 18, 19, 28, 34, 39, 41, 61]) c.r[k] = [n(k), n(64 - k)];
    C = c; const by = mod(n(4) * inv(n(5))), le = bytes(32); let y = by; for (let k = 0; k < 32; k++) { le[k] = Number(y & n(255)); y >>= n(8); } C.B = decodePoint(le); return C;
  }
  function sha512(msg) {
    const c = C || setup(), M = c.M, rot = (x, k) => { const r = c.r[k]; return ((x >> r[0]) | (x << r[1])) & M; }, len = msg.length, total = Math.ceil((len + 17) / 128) * 128, b = bytes(total); b.set(msg); b[len] = 128; let bits = len * 8; for (let k = total - 1; bits > 0; k--) { b[k] = bits % 256; bits = Math.floor(bits / 256); }
    let H = c.H.slice(); const W = new Array(80), n8 = c.n(8);
    for (let off = 0; off < total; off += 128) {
      for (let t = 0; t < 16; t++) { let x = c.o; for (let k = 0; k < 8; k++) x = (x << n8) | c.n(b[off + t * 8 + k]); W[t] = x; }
      for (let t = 16; t < 80; t++) { const p = W[t - 15], q = W[t - 2]; W[t] = (W[t - 16] + W[t - 7] + (rot(p, 1) ^ rot(p, 8) ^ (p >> c.r[7][0])) + (rot(q, 19) ^ rot(q, 61) ^ (q >> c.r[6][0]))) & M; }
      let [A, B, D, E, F, G, X, Y] = H;
      for (let t = 0; t < 80; t++) { const t1 = Y + (rot(F, 14) ^ rot(F, 18) ^ rot(F, 41)) + ((F & G) ^ (~F & M & X)) + c.K[t] + W[t], t2 = (rot(A, 28) ^ rot(A, 34) ^ rot(A, 39)) + ((A & B) ^ (A & D) ^ (B & D)); Y = X; X = G; G = F; F = (E + t1) & M; E = D; D = B; B = A; A = (t1 + t2) & M; }
      H = [A, B, D, E, F, G, X, Y].map((v, k) => (v + H[k]) & M);
    }
    const out = bytes(64); H.forEach((h, k) => { for (let j = 7; j >= 0; j--) { out[k * 8 + j] = Number(h & c.n(255)); h >>= n8; } }); return out;
  }
  const little = (b, c) => { let r = c.o; for (let k = b.length - 1; k >= 0; k--) r = (r << c.n(8)) | c.n(b[k]); return r; };
  function decodePoint(b) {
    const c = C, sign = b[31] >> 7, t = Uint8Array.from(b); t[31] &= 127; const y = little(t, c); if (y >= c.P) return null;
    const y2 = c.mod(y * y), u = c.mod(y2 - c.i), v = c.mod(c.D * y2 + c.i), v3 = c.mod(v * v * v); let x = c.mod(u * v3 * c.pow(u * v3 * v3 * v, (c.P - c.n(5)) / c.n(8)));
    const vx = c.mod(v * x * x); if (vx !== u) { if (vx !== c.mod(-u)) return null; x = c.mod(x * c.I); }
    if (x === c.o && sign) return null; if (Number(x & c.i) !== sign) x = c.P - x; return [x, y, c.i, c.mod(x * y)];
  }
  function add(p, q) { const c = C, a = c.mod((p[1] - p[0]) * (q[1] - q[0])), b = c.mod((p[1] + p[0]) * (q[1] + q[0])), k = c.mod(p[3] * c.D2 * q[3]), d = c.mod(p[2] * c.two * q[2]), e = b - a, f = d - k, g = d + k, h = b + a; return [c.mod(e * f), c.mod(g * h), c.mod(f * g), c.mod(e * h)]; }
  function dbl(p) { const c = C, a = c.mod(p[0] * p[0]), b = c.mod(p[1] * p[1]), k = c.mod(c.two * p[2] * p[2]), h = a + b, s = p[0] + p[1], e = h - c.mod(s * s), g = a - b, f = k + g; return [c.mod(e * f), c.mod(g * h), c.mod(f * g), c.mod(e * h)]; }
  function verifyPure(pub, sig, msg) {
    const c = C || setup(); if (pub.length !== 32 || sig.length !== 64) return false; const A = decodePoint(pub), S = little(sig.slice(32), c); if (!A || S >= c.L) return false;
    const h = little(sha512(join(sig.slice(0, 32), pub, msg)), c) % c.L, nA = [c.mod(-A[0]), A[1], A[2], c.mod(-A[3])], both = add(c.B, nA); let r = [c.o, c.i, c.i, c.o];
    const sb = S.toString(2).padStart(256, '0'), hb = h.toString(2).padStart(256, '0'); // [S]B + [h](-A) phải bằng R
    for (let k = 0; k < 256; k++) { r = dbl(r); const s1 = sb[k] === '1', h1 = hb[k] === '1'; if (s1 && h1) r = add(r, both); else if (s1) r = add(r, c.B); else if (h1) r = add(r, nA); }
    const z = c.inv(r[2]), x = c.mod(r[0] * z); let y = c.mod(r[1] * z); for (let k = 0; k < 32; k++) { let v = Number(y & c.n(255)); y >>= c.n(8); if (k === 31 && x & c.i) v |= 128; if (v !== sig[k]) return false; } return true;
  }

  const api = { VERSION, CHECKS: CHECKS.slice(), generateKeys, publicKeyOf, createLicense, verifyLicense, verifyLicenseSync, inspectLicense, createRevocationList, canSign, message,
    /** Mã nguồn của chính thư viện, để trang xưởng cho tải file mà không cần mạng. */
    source() { return `/*! giay-phep.js ${VERSION} | Offline license keys, Ed25519 | MIT (c) 2026 HieuDev9999 */\n(${giayPhep.toString()})(typeof globalThis !== 'undefined' ? globalThis : typeof self !== 'undefined' ? self : this);\n`; },
    _: { pack, unpack, encodeFields, decodeFields, parseId, formatId, verifyPure, sha512, toBase64, fromBase64, toDay, fromDay, publicBytes, privateBytes, tidy, parseVersion } };
  if (typeof module === 'object' && module.exports) module.exports = api; else root.GiayPhep = api;
})(typeof globalThis !== 'undefined' ? globalThis : typeof self !== 'undefined' ? self : this);

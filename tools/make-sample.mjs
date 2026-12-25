// Tạo lại sample.js: node tools/make-sample.mjs
// Bộ khóa mẫu nằm công khai trong mã nguồn, ai cũng ký được. Chỉ dùng để xem thử.
import { createRequire } from 'node:module'; import { writeFileSync } from 'node:fs';
const require = createRequire(import.meta.url), GP = require('../giay-phep.js'), I = GP._;
const seed = Uint8Array.from('khoa mau, dung dung de ban hang!'.slice(0, 32).split('').map((c) => c.charCodeAt(0)));
const priv = 'gp-secret-' + I.toBase64(Uint8Array.from([...seed, ...crc(seed)])); const pub = await GP.publicKeyOf(priv);
function crc(b) { let c = 0xffffffff; for (const x of b) { c ^= x; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; } c = (c ^ 0xffffffff) >>> 0; return [c >>> 24, (c >>> 16) & 255]; }
const P = 'Lịch Tuần Pro', rows = [
  ['4H7T-M2QA', 'Lê Thử Minh', 'minh@example.com', P, 'Cá nhân', '', '2026-03-02', '2030-03-02', ''],
  ['9BXC-60KE', 'Phạm Mẫu Hoa', 'hoa@example.com', P, 'Cửa hàng', 'xuất PDF, nhiều máy', '2026-03-18', '', '2'],
  ['T51V-RRG8', 'Studio Ví Dụ', 'don-mau-0113', 'Bộ Slide Gọn', 'Thương mại', '', '2026-04-05', '', ''],
  ['2ZDN-8WJ4', 'Trần Thử An', 'an@example.com', P, 'Cá nhân', '', '2025-10-31', '2026-10-31', ''],
  ['HQ3F-V7YM', 'Đỗ Mẫu Khánh', 'khanh@example.com', P, 'Cửa hàng', 'xuất PDF', '2026-06-21', '2031-06-21', ''],
  ['C8PK-1A9S', 'Ngô Thử Vy', 'don-mau-0127', 'Bộ Slide Gọn', 'Cá nhân', '', '2026-07-09', '', '', true],
  ['W04E-JXT6', 'Bùi Mẫu Long', 'long@example.com', P, 'Cá nhân', '', '2026-09-14', '2030-09-14', '1.9'],
  ['7K3M-Q2PX', 'Nguyễn Mẫu An', 'nguyen.an@example.com', P, 'Cửa hàng', 'xuất PDF, đồng bộ', '2026-11-20', '2031-11-20', '2'],
];
const licenses = []; for (const [id, name, contact, product, plan, features, issued, expires, maxVersion, revoked] of rows) licenses.push({ key: (await GP.createLicense({ id, name, contact, product, plan, features, issued, expires, maxVersion }, priv)).key, revoked: !!revoked });
writeFileSync(new URL('../sample.js', import.meta.url), `/* Dữ liệu mẫu, sinh bởi tools/make-sample.mjs. Người và đơn hàng đều bịa.\n   KHÓA RIÊNG DƯỚI ĐÂY LÀ CÔNG KHAI: ai cũng ký được, đừng dùng để bán hàng. */\n(function (root, d) { if (typeof module === 'object' && module.exports) module.exports = d; else root.GiayPhepSample = d; })(typeof globalThis !== 'undefined' ? globalThis : self, ${JSON.stringify({ publicKey: pub, privateKey: priv, licenses }, null, 1)});\n`);
console.log(pub, licenses.length);

# giay-phep-offline

Khóa bản quyền cho người bán ứng dụng nhỏ, plugin và mẫu thiết kế. Bạn ký khóa trên máy mình, người mua dán vào ứng dụng, ứng dụng tự kiểm bằng khóa công khai. Không cần máy chủ.

[English below](#english)

![Xưởng đúc khóa với khóa mẫu](docs/man-hinh.jpg)

## Có gì trong này

**Xưởng đúc khóa** là một trang web một file cho người không viết mã:

- Tạo bộ khóa, bọc khóa riêng bằng mật khẩu rồi lưu thành file.
- Cấp khóa cho một người, hoặc dán cả danh sách người mua (tối đa 2.000 dòng mỗi lần).
- Sổ các khóa đã cấp: tìm, lọc, thu hồi, xuất CSV.
- Thử khóa như người mua. Khóa sai thì chốt bị kẹt sẽ chỉ ra lý do.
- Đoạn mã có sẵn khóa công khai của bạn, chép vào trang web hoặc dự án Node.js.
- Đổi được giữa tiếng Việt và tiếng Anh.

**Thư viện `giay-phep.js`** là một file, không phụ thuộc gì thêm, chạy trong trình duyệt và Node.js 20 trở lên. Kèm công cụ dòng lệnh và khai báo TypeScript.

Hình chiếc chìa không phải để trang trí. Răng chìa tính từ chính nội dung khóa, dáng cán theo tên sản phẩm, số dập trên cán là số khóa. Bảy chốt trong ổ là bảy bước kiểm tra thật.

## Dùng ngay

1. Tải file `dist/giay-phep-offline.html`.
2. Bấm đúp để mở bằng trình duyệt.
3. Bấm "Xóa mẫu, làm thật", đặt mật khẩu, rồi tải file khóa về cất.

Phần ký cần Chrome hoặc Edge 137, Firefox 129, Safari 17 trở lên. Phần kiểm tra khóa chạy được cả trên trình duyệt cũ hơn, miễn có BigInt (khoảng từ năm 2020).

## Ví dụ

Khóa dưới đây nằm trong dữ liệu mẫu, ký bằng bộ khóa mẫu của dự án:

```
GP1-01572-24YT5-1VRRG-813Q0-2422W-6XSJ8-2KDHM-P8S90-8ZGVQ-3BE08-7N6X3-NCHMP-Y82PR-EPJ0H-71QEJ-G6334-DXQ2T-VB1EM-PK0C9-H6C20-WN38R-TRCD8-BECWG-6VRDT-M5MZ7-DHZ62-DA88G-DSGJF-4DRNR-JJRR7-M59JY-QZ27Z-5A87N-72X72-8GSQS-2R27X-TP0PG-E357X-85J4C-HYZCD-H0VYG-1A6JB-7GTNB-854J1-7KPW0-1HA7H-PK
```

Kiểm bằng dòng lệnh, đặt khóa vào cuối lệnh:

```
node bin/giay-phep.js verify --lang vi --product "Bộ Slide Gọn" \
  --pub gp-pub-CJ7rmjNBjCzuqrZ0XKOrnMEc4XNc66dX7W28liffYXlYVw GP1-01572-...
```

Kết quả:

```
ok: Khóa hợp lệ.
T51V-RRG8 | Studio Ví Dụ | don-mau-0113 | Thương mại
```

Bỏ 14 ký tự cuối của khóa rồi kiểm lại:

```
too_short: Khóa bị thiếu 12 ký tự. Hãy chép lại toàn bộ khóa, từ GP1 đến nhóm cuối.
```

## Gắn vào ứng dụng

### Trang web

Đặt `giay-phep.js` cạnh trang của bạn:

```html
<script src="giay-phep.js"></script>
<script>
async function moKhoa(text) {
  const r = await GiayPhep.verifyLicense(text, {
    publicKey: 'gp-pub-...',
    product: 'Tên sản phẩm',
    version: '1.4.0',
    revoked: [],
  });
  if (!r.ok) throw new Error(r.message);
  console.log(r.license.name, r.license.plan, r.license.features);
}
</script>
```

Bản đầy đủ có ô nhập và nhớ khóa nằm ở `examples/web.html`.

### Node.js và Electron

```js
const { verifyLicense } = require('./giay-phep.js');
const r = await verifyLicense(text, { publicKey: 'gp-pub-...', product: 'Tên sản phẩm', version: '1.4.0' });
if (!r.ok) throw new Error(r.message);
```

Bản chạy được nằm ở `examples/node.js`. Trong Electron, gọi ở main process vì đó là môi trường Node. Phần Node có kiểm thử tự động, còn Electron thật thì tôi chưa chạy thử.

### Lý do trả về

| `code` | Nghĩa |
| --- | --- |
| `ok` | Hợp lệ |
| `empty`, `not_a_license`, `unsupported_format` | Chưa dán, dán nhầm thứ khác, hoặc định dạng mới hơn |
| `too_short` | Chép thiếu, kèm số ký tự còn thiếu ở `missing` |
| `typo` | Gõ sai, kèm nhóm nghi sai ở `group` nếu tìm ra |
| `tampered` | Nội dung bị sửa, chữ ký không khớp |
| `wrong_key` | Do bộ khóa khác ký |
| `wrong_product` | Khóa của sản phẩm khác |
| `revoked` | Đã thu hồi |
| `expired` | Hết hạn. Ngày cuối vẫn dùng được trọn ngày |
| `clock` | Đồng hồ máy sớm hơn ngày cấp quá 2 ngày |
| `version` | Phiên bản ứng dụng cao hơn mức được phép |

### Dòng lệnh

```
node bin/giay-phep.js keys   --out ban-hang.key.json
node bin/giay-phep.js create --key ban-hang.key.json --product "Tên sản phẩm" --name "An" --days 365
node bin/giay-phep.js bulk   --key ban-hang.key.json --product "Tên sản phẩm" --in nguoi-mua.csv --out khoa.csv
node bin/giay-phep.js revoke --key ban-hang.key.json --out thu-hoi.txt T51V-RRG8
```

Mật khẩu được hỏi khi chạy, hoặc lấy từ biến môi trường `GIAY_PHEP_PASS`.

## Giới hạn, nói thẳng

- **Ai quyết phá đều phá được.** Bước kiểm tra nằm trong mã nguồn mà người mua đang giữ, nên họ xóa được nó. Công cụ này giúp người ngay thẳng dùng đúng phần đã mua. Nó không chống bẻ khóa.
- **Mất khóa riêng là không cấp thêm được.** Mất file hoặc quên mật khẩu thì không ai khôi phục giúp được. Khóa đã phát vẫn chạy. Hãy cất file ở hai nơi.
- **Lộ khóa riêng là người khác ký được khóa như bạn.** Khi đó phải đổi bộ khóa và phát hành bản ứng dụng mới.
- Thu hồi chỉ có tác dụng khi ứng dụng nhận danh sách mới, qua bản cập nhật hoặc do ứng dụng tự tải.
- Không đếm được số máy đang dùng một khóa, vì không có máy chủ nào để đếm.
- Người mua chỉnh lùi đồng hồ thì khóa hết hạn có thể mở lại.
- Khóa khá dài, thường 180 đến 320 ký tự. Riêng chữ ký đã chiếm hơn 100 ký tự. Khóa để chép và dán, không phải để đọc qua điện thoại.
- Tên và email người mua nằm trong khóa ở dạng đọc được. Đừng ghi vào đó thứ gì cần giữ kín.
- Dự án chưa được bên thứ ba kiểm định bảo mật.

## Dữ liệu và riêng tư

Trang không gửi gì ra mạng. Sổ khóa nằm trong localStorage của trình duyệt, có tên và email người mua. Khóa riêng chỉ được lưu ở dạng đã bọc (PBKDF2 SHA-256 600.000 vòng, AES-GCM 256). Bản chưa bọc chỉ ở trong bộ nhớ khi tab đang mở. Xóa dữ liệu trình duyệt là mất sổ, nên hãy tải file sao lưu.

Bộ khóa mẫu nằm công khai trong `sample.js`. Đừng bán hàng bằng bộ khóa đó.

## Cho người viết code

```
giay-phep.js     thư viện: tạo, ký, kiểm khóa (UMD)
giay-phep.d.ts   kiểu TypeScript
core.js          sổ khóa, file khóa, CSV, hình học răng chìa (không đụng DOM)
stage.js         bàn thợ khóa bằng SVG và chuyển động
app.js           giao diện
sample.js        dữ liệu mẫu, sinh bởi tools/make-sample.mjs
bin/             dòng lệnh
examples/        ví dụ chạy được
```

```
npm install
npm test
npm run build
```

Định dạng khóa: `GP1-` rồi Crockford base32 của `độ dài (2 byte) | crc8 | nội dung | chữ ký Ed25519 (64) | crc32 (4)`. Chữ ký tính trên `giay-phep/license/1\n` nối với nội dung. Nội dung gồm 2 byte đầu của khóa công khai, số khóa 5 byte, ngày cấp 2 byte (số ngày từ 2020-01-01), rồi các trường dạng nhãn, độ dài, dữ liệu UTF-8. Nhãn: 1 sản phẩm, 2 tên, 3 liên hệ, 4 gói, 5 tính năng, 6 hạn dùng, 7 phiên bản tối đa.

Khi trình duyệt không có Ed25519, thư viện kiểm chữ ký bằng phần JS thuần đi kèm. Phần này được đối chiếu với bộ mẫu RFC 8032 và với Node trên hàng trăm thông điệp ngẫu nhiên mỗi lần chạy `npm test`. Ký thì luôn dùng WebCrypto, không có bản thay thế.

## Cách dự án này có thể kiếm tiền

Không có gì bảo đảm thu nhập, và giấy phép MIT cho phép người khác sao chép. Vài hướng thực tế:

- Nhận gắn khóa bản quyền vào ứng dụng, plugin hoặc mẫu của người khác theo từng dự án.
- Bán phần mở rộng riêng, ví dụ tự gửi khóa sau khi có đơn hàng, hoặc trang tra cứu khóa cho khách.
- Dùng cho chính sản phẩm bạn bán.
- Nhận viết bản kiểm khóa cho ngôn ngữ khác theo định dạng ở trên.

## English

Offline license keys for people who sell small apps, plugins and templates. You sign a license on your own machine, the buyer pastes it, and your app verifies it with a public key. There is no server.

- **Workshop page** (`dist/giay-phep-offline.html`): create a key pair, issue one license or a pasted list, keep a register, revoke, export CSV, test a key as the buyer would, and copy a ready snippet. Press EN at the top right for English. Works from a local file, makes no network requests.
- **Library** (`giay-phep.js`): one UMD file, no dependencies, browsers and Node.js 20+, with TypeScript types.
- **CLI** (`bin/giay-phep.js`): `keys`, `create`, `bulk`, `verify`, `revoke`. Run it with `--help`.

```js
const { generateKeys, createLicense, verifyLicense } = require('./giay-phep.js'); // browsers: window.GiayPhep

const keys = await generateKeys(); // { publicKey: 'gp-pub-...', privateKey: 'gp-secret-...' }

const { key } = await createLicense({
  product: 'My App',
  name: 'Jane Sample',
  contact: 'order-1001',
  plan: 'Pro',
  features: ['export', 'sync'],
  expires: '2030-12-31', // optional, valid through this day
  maxVersion: '2',       // optional, covers every 2.x
}, keys.privateKey);

const r = await verifyLicense(key, {
  publicKey: keys.publicKey, // or an array while you rotate keys
  product: 'My App',
  version: '1.4.0',
  revoked: [],               // ids, or the text from createRevocationList()
  lang: 'en',
});
// r.ok, r.code, r.message, r.license, r.daysLeft
```

Pasting is forgiving: lowercase, spaces, line breaks, dashes, zero-width characters, `O` for `0`, `I` or `L` for `1`, and a chat message around the key are all accepted. A short key reports how many characters are missing. A single wrong or swapped character reports which group to compare. Codes: `ok`, `empty`, `not_a_license`, `unsupported_format`, `too_short`, `typo`, `tampered`, `wrong_key`, `wrong_product`, `revoked`, `expired`, `clock`, `version`.

`verifyLicense` uses WebCrypto Ed25519 and falls back to a bundled pure JS verifier where it is missing, for example on plain http pages. `verifyLicenseSync` always uses the pure JS verifier and needs only BigInt. Signing always needs WebCrypto Ed25519: Chrome or Edge 137+, Firefox 129+, Safari 17+, or Node.js 20+.

In Electron, call it from the main process, which is a Node environment. The Node path is covered by tests. It has not been run inside a real Electron app.

**Limits, plainly**

- Anyone determined can remove an offline check from code they already hold. This keeps honest people honest. It is not copy protection.
- Back up the key file and its passphrase. Lose either and you cannot issue more licenses. If the private key leaks, others can sign as you, and you must switch keys and ship an update.
- A revoked key keeps working until your app receives the new list. A damaged list never locks out a paying buyer, `r.revocation` reports `unreadable` instead.
- There is no device counting, and turning the clock back can reopen an expired license.
- Keys are 180 to 320 characters long. The signature alone takes more than 100. Buyer names and emails inside a key are readable by anyone who has it.
- No third-party security audit has been done.
- The sample key pair is public. Never sell with it.

## Giấy phép và ghi công / License and credits

MIT. Phông chữ / fonts: Space Grotesk, JetBrains Mono (SIL Open Font License, xem / see `fonts/`). Thuật toán / algorithms: RFC 8032, FIPS 180-4, Crockford base32.

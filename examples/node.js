// node examples/node.js
// Trong Electron, đặt đoạn này ở main process. In Electron, use this in the main process.
const { verifyLicense } = require('../giay-phep.js');

// Bộ khóa mẫu của dự án. Hãy thay bằng khóa công khai của bạn.
const publicKey = 'gp-pub-CJ7rmjNBjCzuqrZ0XKOrnMEc4XNc66dX7W28liffYXlYVw';
const key = 'GP1-01572-24YT5-1VRRG-813Q0-2422W-6XSJ8-2KDHM-P8S90-8ZGVQ-3BE08-7N6X3-NCHMP-Y82PR-EPJ0H-71QEJ-G6334-DXQ2T-VB1EM-PK0C9-H6C20-WN38R-TRCD8-BECWG-6VRDT-M5MZ7-DHZ62-DA88G-DSGJF-4DRNR-JJRR7-M59JY-QZ27Z-5A87N-72X72-8GSQS-2R27X-TP0PG-E357X-85J4C-HYZCD-H0VYG-1A6JB-7GTNB-854J1-7KPW0-1HA7H-PK';

(async () => {
  const good = await verifyLicense(key, { publicKey, product: 'Bộ Slide Gọn', version: '1.4.0' });
  console.log(good.code, good.license.name, good.license.plan);

  const other = await verifyLicense(key, { publicKey, product: 'Ứng dụng khác', lang: 'en' });
  console.log(other.code, other.message);
})();

/* stage.js: bàn thợ khóa. Vẽ chìa, máy cắt và ổ khóa bổ dọc bằng SVG, rồi cho chúng chuyển động.
   Mọi hình tĩnh đều nằm ở thuộc tính SVG; chuyển động chỉ chạy đè lên, nên tắt chuyển động thì hình vẫn đúng. */
(function (root) {
  'use strict';
  const C = root.GiayPhepCore, M = root.Motion, K = C.K, NS = 'http://www.w3.org/2000/svg';
  const AXIS = 230, SHEAR = 168, LOCK = 786, BENCH = 262, CAP = 82, DRIVER = 34, REST = AXIS + K.rest, TURN = 0.62, BOLT = 44;
  const el = (n, a, kids) => { const e = document.createElementNS(NS, n); for (const k in a) if (a[k] != null) e.setAttribute(k, a[k]); for (const c of [].concat(kids || [])) if (c != null) e.append(c); return e; };
  const g = (a, kids) => el('g', a, kids), path = (d, a) => el('path', Object.assign({ d }, a)), rect = (x, y, w, h, a) => el('rect', Object.assign({ x, y, width: w, height: h }, a));
  const grad = (id, x2, y2, stops, abs) => el('linearGradient', Object.assign({ id }, abs ? { gradientUnits: 'userSpaceOnUse', x1: abs[0], y1: abs[1], x2: abs[2], y2: abs[3] } : { x1: 0, y1: 0, x2, y2 }), stops.map(([o, c, a]) => el('stop', { offset: o, 'stop-color': c, 'stop-opacity': a })));

  /* ---------- Cán chìa: bốn dáng, chọn theo tên sản phẩm. n là khoảng thụt vào ---------- */
  const circle = (x, y, r) => `M${x - r} ${y}a${r} ${r} 0 1 1 ${2 * r} 0a${r} ${r} 0 1 1 ${-2 * r} 0Z`;
  const BOWS = [
    { d: (n) => circle(-122, 0, 96 - n), hole: [-184, 0], text: -108 },
    { d: (n) => { const l = -220 + n, r = -34 - n, t = 84 - n, c = 34 - n * 0.42; return `M${l + c} ${-t}H${r - c}L${r} ${-t + c}V${t - c}L${r - c} ${t}H${l + c}L${l} ${t - c}V${-t + c}Z`; }, hole: [-184, 0], text: -108 },
    { d: (n) => circle(-168, 0, 54 - n) + circle(-100, -47, 55 - n) + circle(-100, 47, 55 - n) + (n < 30 ? `M-150 ${-30 + n * 0.3}H-70V${30 - n * 0.3}H-150Z` : ''), hole: [-184, 0], text: -100 },
    { d: (n) => { const s = 1 - n / 92, x = (v) => (-128 + (v + 128) * s).toFixed(1), y = (v) => (v * s).toFixed(1); return `M${x(-34)} ${y(-36)}C${x(-54)} ${y(-84)} ${x(-104)} ${y(-98)} ${x(-146)} ${y(-90)}C${x(-200)} ${y(-80)} ${x(-222)} ${y(-42)} ${x(-222)} 0C${x(-222)} ${y(42)} ${x(-200)} ${y(80)} ${x(-146)} ${y(90)}C${x(-104)} ${y(98)} ${x(-54)} ${y(84)} ${x(-34)} ${y(36)}Z`; }, hole: [-186, 0], text: -108 },
  ];

  function defs() {
    const brass = [[0, '#f6e2a8'], [0.28, '#dcb660'], [0.62, '#b98b38'], [1, '#815a1d']], steel = [[0, '#e3e8e6'], [0.3, '#b7c0bd'], [0.7, '#848f8b'], [1, '#5a6461']];
    const hatch = (id, rot, c) => el('pattern', { id, width: 7, height: 7, patternUnits: 'userSpaceOnUse', patternTransform: `rotate(${rot})` }, el('path', { d: 'M0 0V7', stroke: c, 'stroke-width': 1.4 }));
    return el('defs', {}, [
      grad('bow', 1, 1, brass, [-214, -92, -36, 96]), grad('bowFace', 1, 1, [[0, '#e6c779'], [0.5, '#cfa64f'], [1, '#a67a2e']], [-214, -92, -36, 96]),
      grad('dipEdge', 1, 1, [[0, '#6d4b15'], [0.45, '#a67a2e'], [1, '#f8e7b4']], [-200, -76, -50, 80]), grad('dip', 1, 1, [[0, '#ae8232'], [0.55, '#c69b45'], [1, '#d9b562']], [-200, -76, -50, 80]),
      grad('blade', 0, 1, [[0, '#e9cc80'], [0.2, '#d6ae56'], [0.62, '#bb8d39'], [1, '#855d1f']], [0, -42, 0, 42]), grad('collar', 0, 1, [[0, '#f8e8b8'], [0.16, '#e0bc68'], [0.6, '#b98b38'], [1, '#77521a']], [0, -58, 0, 58]),
      grad('pinB', 1, 0, [[0, '#8a6220'], [0.28, '#f3dc9c'], [0.6, '#c4963d'], [1, '#6f4c17']]), grad('pinS', 1, 0, [[0, '#59635f'], [0.28, '#f0f3f1'], [0.6, '#a7b1ad'], [1, '#48514e']]), grad('pinF', 1, 0, [[0, '#5e2014'], [0.28, '#cf7a5c'], [0.6, '#9a402a'], [1, '#4b170d']]),
      grad('steelV', 0, 1, steel), grad('steelH', 1, 0, [[0, '#8d9894'], [0.3, '#e6ebe9'], [0.65, '#a5afab'], [1, '#5a6461']]), grad('steelDark', 0, 1, [[0, '#76817d'], [0.5, '#56605c'], [1, '#3b4441']]),
      grad('section', 0, 1, [[0, '#b3bcb9'], [1, '#8d9793']]), grad('plug', 0, 1, [[0, '#7f8a86'], [0.45, '#6b7672'], [1, '#4b5552']]), grad('bore', 1, 0, [[0, '#0d1211'], [0.5, '#242d2a'], [1, '#121817']]), grad('way', 0, 1, [[0, '#0c1110'], [0.5, '#1b2321'], [1, '#262f2c']]),
      hatch('hatchA', 45, 'rgba(38,48,45,.20)'), hatch('hatchB', -45, 'rgba(12,18,16,.24)'),
      el('clipPath', { id: 'wheelClip' }, path('M-7 0H7L37 -30V-64H-37V-30Z')),
    ]);
  }
  /* Bóng đổ: ba lớp mờ chồng nhau, lệch xuống phải vì đèn ở góc trên trái. */
  const cast = (d, dx, dy) => [[1, 0.16], [0.62, 0.16], [0.3, 0.2]].map(([k, o]) => path(d, { transform: `translate(${dx * k},${dy * k})`, fill: '#0b1311', opacity: o }));

  function makeKey() {
    const shade = g({ class: 'k-shade' }), bow = g(), collar = g({}, [ rect(-18, -58, 18, 116, { rx: 4, fill: 'url(#collar)', stroke: '#5f4114', 'stroke-width': 1 }), path('M-15.5 -53V53', { stroke: '#fbeec6', 'stroke-width': 1.6, opacity: 0.75 })]);
    const body = path('', { fill: 'url(#blade)', stroke: '#5f4114', 'stroke-width': 1.2, 'stroke-linejoin': 'round' }), cuts = g();
    const mill = g({}, [path('M4 21H440L434 29H4Z', { fill: '#76521b' }), path('M4 21H440', { stroke: '#4f3610', 'stroke-width': 1.2 }), path('M4 29.5H433', { stroke: '#f3dca0', 'stroke-width': 1.3, opacity: 0.9 }), path('M4 37H438', { stroke: '#6b4816', 'stroke-width': 1, opacity: 0.8 }), path('M4 38.3H437', { stroke: '#dcb868', 'stroke-width': 0.8, opacity: 0.7 })]);
    const serial = g({ class: 'k-serial', 'font-family': "'JetBrains Mono', monospace", 'font-weight': 700, 'font-size': 33, 'text-anchor': 'middle' }), blade = g({}, [body, mill, cuts]), turn = g({ class: 'k-turn' }, [shade, blade, bow, collar, serial]), pos = g({ class: 'k-pos' }, turn);
    return { pos, turn, shade, bow, body, cuts, serial, blade };
  }
  const TONE = { lit: '#fbecc0', flat: '#eed28a', dark: '#93691f', top: '#f3dea2' };

  function makeLock() {
    const pins = [], back = g(), shell = g(), turn = g({ class: 'l-turn' }), front = g(), marks = g({ class: 'l-marks' }), names = g({ class: 'l-names', 'text-anchor': 'middle', 'font-family': "'Space Grotesk', sans-serif", 'font-weight': 500, 'font-size': 16, fill: '#afbdb6' });
    const top = 62, x0 = 800, x1 = 1262;
    back.append(...cast(`M${x0 - 16} 54H${x1}V336H${x0 - 16}Z`, 20, 24));
    shell.append(rect(x0, top, x1 - x0, SHEAR - top, { fill: 'url(#section)' }), rect(x0, top, x1 - x0, SHEAR - top, { fill: 'url(#hatchA)' }), rect(x0, 292, x1 - x0, 38, { fill: 'url(#section)' }), rect(x0, 292, x1 - x0, 38, { fill: 'url(#hatchA)' }),
      path(`M${x0} ${top + 1}H${x1}`, { stroke: '#eef2f0', 'stroke-width': 2 }), path(`M${x1 - 1} ${top}V${SHEAR}M${x1 - 1} 292V330M${x0} 329H${x1}`, { stroke: '#4c5653', 'stroke-width': 2 }),
      rect(x0, SHEAR, x1 - x0, 124, { fill: 'url(#plug)' }), rect(x0, SHEAR, x1 - x0, 124, { fill: 'url(#hatchB)' }), path(`M${x0} ${SHEAR}H${x1}M${x0} 292H${x1}`, { stroke: '#1a2220', 'stroke-width': 2.2 }), path(`M${x0} ${SHEAR + 2}H${x1}`, { stroke: '#a9b4b0', 'stroke-width': 1 }));
    turn.append(rect(x0 - 16, 184, 462, 92, { fill: 'url(#way)' }), path(`M${x0 - 16} 275.5H${x1 - 16}`, { stroke: '#93a09b', 'stroke-width': 1.4, opacity: 0.7 }), path(`M${x0 - 16} 256H${x1 - 18}`, { stroke: '#46514d', 'stroke-width': 7 }), path(`M${x0 - 16} 252.5H${x1 - 18}`, { stroke: '#6f7b77', 'stroke-width': 1 }));
    const inPlug = g(), upper = g(), low = g(), hi = g();
    for (let i = 0; i < K.cuts; i++) {
      const x = LOCK + C.cutX(i); upper.append(rect(x - 13, CAP - 8, 26, SHEAR - CAP + 8, { fill: 'url(#bore)' }), path(`M${x + 13.5} ${CAP}V${SHEAR}`, { stroke: '#dfe5e2', 'stroke-width': 1, opacity: 0.7 })); inPlug.append(rect(x - 13, SHEAR, 26, 20, { fill: 'url(#bore)' }));
      const cap = g({}, [rect(x - 16, CAP - 14, 32, 14, { rx: 2, fill: 'url(#pinS)' }), path(`M${x - 5} ${CAP - 7}H${x + 5}`, { stroke: '#39423f', 'stroke-width': 2 })]);
      const coil = []; for (let k = 0; k < 6; k++) coil.push(path(`M-9 ${k * 9}L9 ${k * 9 + 5}`, { stroke: k % 1 ? '' : '#cdd5d2', 'stroke-width': 2.6, 'stroke-linecap': 'round', 'vector-effect': 'non-scaling-stroke' }), path(`M9 ${k * 9 + 5}L-9 ${k * 9 + 9}`, { stroke: '#5d6864', 'stroke-width': 1.8, 'vector-effect': 'non-scaling-stroke' }));
      const spring = g({ class: 'l-spring' }, coil.filter((e, n) => n % 2).concat(coil.filter((e, n) => !(n % 2)))), driver = g({ class: 'l-driver' }), pin = g({ class: 'l-pin' }); upper.append(cap, g({ transform: `translate(${x},${CAP})` }, spring)); hi.append(g({ transform: `translate(${x},0)` }, driver)); low.append(g({ transform: `translate(${x},0)` }, pin));
      const mark = g({ transform: `translate(${x},311)`, class: 'l-mark' }), name = g({ transform: `translate(${x},0)`, class: 'l-name' }); marks.append(mark); names.append(name); pins.push({ x, spring, driver, pin, mark, name, len: 40, off: 0 });
    }
    turn.append(inPlug);
    front.append(rect(x0 - 18, 52, 18, SHEAR - 54, { rx: 3, fill: 'url(#steelH)' }), rect(x0 - 18, 294, 18, 46, { rx: 3, fill: 'url(#steelH)' }), rect(x0 - 14, SHEAR - 2, 14, 18, { fill: 'url(#steelDark)' }), rect(x0 - 14, 276, 14, 18, { fill: 'url(#steelDark)' }));
    const cam = g({ class: 'l-cam' }, [rect(1262, 214, 24, 32, { fill: 'url(#steelV)' }), rect(1284, 168, 13, 124, { rx: 5, fill: 'url(#steelH)', stroke: '#3f4946', 'stroke-width': 1 })]);
    const bolt = g({ class: 'l-bolt' }, [rect(1340, 212, 80, 36, { rx: 3, fill: 'url(#steelV)', stroke: '#3f4946', 'stroke-width': 1 }), path('M1344 215H1416', { stroke: '#fff', 'stroke-width': 1.4, opacity: 0.7 })]);
    const box = g({}, [...cast('M1304 190H1376V270H1304Z', 12, 16), rect(1304, 190, 72, 80, { rx: 4, fill: 'url(#steelV)', stroke: '#4a5451', 'stroke-width': 1 }), path('M1308 193H1372', { stroke: '#fff', 'stroke-width': 1.4, opacity: 0.7 }), ...[[1318, 204], [1362, 204], [1318, 256], [1362, 256]].map(([x, y]) => g({}, [el('circle', { cx: x, cy: y, r: 5, fill: 'url(#steelH)', stroke: '#4a5451', 'stroke-width': 0.8 }), path(`M${x - 3} ${y + 2}L${x + 3} ${y - 2}`, { stroke: '#39423f', 'stroke-width': 1.6 })]))]);
    const jamb = g({}, [...cast('M1398 128H1432V332H1398Z', 10, 14), rect(1398, 128, 34, 204, { rx: 4, fill: 'url(#steelH)', stroke: '#434d4a', 'stroke-width': 1 }), rect(1398, 207, 26, 46, { rx: 2, fill: '#0c1211' }), path('M1400 253H1423V209', { fill: 'none', stroke: '#dfe5e2', 'stroke-width': 1.2, opacity: 0.6 }), ...[156, 304].map((y) => g({}, [el('circle', { cx: 1415, cy: y, r: 6, fill: 'url(#steelV)', stroke: '#434d4a', 'stroke-width': 0.8 }), path(`M1411 ${y + 2}L1419 ${y - 2}`, { stroke: '#39423f', 'stroke-width': 1.8 })]))]);
    return { root: g({ class: 'lock' }, [back, jamb, bolt, cam, box, shell, turn, upper]), low, hi, front, marks, names, turn, cam, bolt, pins };
  }
  function makeCutter() {
    const teeth = g(); for (let y = -96; y <= 10; y += 6) teeth.append(path(`M-37 ${y}L37 ${y + 5}`, { stroke: '#2f3936', 'stroke-width': 1.7, opacity: 0.55 }));
    const wheel = g({ class: 'c-wheel' }, [rect(-9, -190, 18, 130, { fill: 'url(#steelH)' }), rect(-15, -76, 30, 14, { rx: 2, fill: 'url(#steelH)', stroke: '#3f4946', 'stroke-width': 0.8 }), path('M-7 0H7L37 -30V-64H-37V-30Z', { fill: 'url(#steelH)' }), g({ 'clip-path': 'url(#wheelClip)' }, teeth), path('M-7 0L-37 -30V-64H37V-30L7 0', { fill: 'none', stroke: '#36403d', 'stroke-width': 1.2, 'stroke-linejoin': 'round' }), path('M-36 -31L-7 -1.5', { stroke: '#f5f8f6', 'stroke-width': 1.3 })]);
    const car = g({ class: 'c-car' }, [wheel, path('M-44 18H44V62L34 72H-34L-44 62Z', { fill: 'url(#steelV)', stroke: '#434d4a', 'stroke-width': 1 }), path('M-42 20H42', { stroke: '#fff', 'stroke-width': 1.4, opacity: 0.8 }), el('circle', { cx: 0, cy: 46, r: 11, fill: 'url(#steelH)', stroke: '#434d4a' }), path('M-5 49L5 43', { stroke: '#2b3431', 'stroke-width': 2.4 })]);
    const rail = g({}, [...cast('M26 34H752V48H26Z', 10, 14), rect(26, 32, 726, 16, { rx: 2, fill: 'url(#steelV)' }), path('M26 33H752', { stroke: '#fff', 'stroke-width': 1.2, opacity: 0.7 }), ...Array.from({ length: 24 }, (_, i) => path(`M${68 + i * 28} 41V48`, { stroke: '#39423f', 'stroke-width': 1.2 })), ...[26, 734].map((x) => rect(x, 22, 18, 36, { rx: 3, fill: 'url(#steelH)', stroke: '#434d4a', 'stroke-width': 0.8 }))]);
    return { root: g({ class: 'cutter' }, [rail, car]), car, wheel, teeth };
  }
  function makeJaw() { const b = (x) => g({}, [el('circle', { cx: x, cy: 308, r: 13, fill: 'url(#steelH)', stroke: '#434d4a' }), path(`M${x} 301l6 3.5v7l-6 3.5l-6 -3.5v-7Z`, { fill: '#27302d' })]); return g({ class: 'jaw' }, [...cast('M296 262H704V346H296Z', 14, 18), path('M296 266L302 262H698L704 266V346H296Z', { fill: 'url(#steelV)', stroke: '#434d4a', 'stroke-width': 1 }), path('M299 264.5H701', { stroke: '#fff', 'stroke-width': 1.8, opacity: 0.85 }), path('M296 284H704', { stroke: '#5a6461', 'stroke-width': 1 }), path('M296 285.2H704', { stroke: '#dbe1de', 'stroke-width': 1 }), b(332), b(668)]); }

  /* ---------- Trạng thái và điều khiển ---------- */
  let svg, cam, key, lock, cutter, jaw, chips, token = 0, live = [], cur = { x: BENCH, ys: [], id: '', bow: 0 }, mode = 'bench', narrow = false, look = null;
  const track = (a) => { live.push(a); return a; }, run = (e, f, o) => track(M.run(e, f, o)), stop = () => { const l = live; live = []; l.forEach((a) => { try { a.cancel(); } catch (e) { /* đã xong */ } }); };
  const wait = (a) => (a && a.finished ? a.finished.catch(() => {}) : Promise.resolve());
  const T = (x, y) => `translate(${x}px,${y || 0}px)`, S = (k) => `translate(0px,${AXIS}px) scale(1,${k}) translate(0px,${-AXIS}px)`, attrS = (k) => `translate(0,${AXIS}) scale(1,${k}) translate(0,${-AXIS})`;
  const nowX = (e, fallback) => { try { const m = /matrix\(([^)]+)\)/.exec(root.getComputedStyle(e).transform); return m ? +m[1].split(',')[4] : fallback; } catch (x) { return fallback; } };

  function setBlade(ys) { cur.ys = ys; const d = C.bladePath(ys); key.body.setAttribute('d', d); key.cuts.replaceChildren(...C.facets(ys, 6).map((f) => path(f.d, { fill: TONE[f.side], opacity: f.side === 'top' ? 0.55 : 1 }))); const bow = BOWS[cur.bow].d(0); key.shade.replaceChildren(...cast(d, 14, 17), ...cast(bow, 14, 17)); }
  function setBow(n) { cur.bow = n; const b = BOWS[n]; key.bow.replaceChildren(path('M-60 -36H-10V36H-60Z', { fill: 'url(#collar)', stroke: '#5f4114', 'stroke-width': 1 }), path(b.d(0), { fill: '#5f4114', stroke: '#5f4114', 'stroke-width': 2.4, 'stroke-linejoin': 'round' }), path(b.d(0), { fill: 'url(#bow)' }), path(b.d(5), { fill: 'url(#bowFace)' }), path(b.d(19), { fill: 'url(#dipEdge)' }), path(b.d(22), { fill: 'url(#dip)' }), el('circle', { cx: b.hole[0] + 1, cy: b.hole[1] + 1, r: 20, fill: 'url(#dipEdge)' }), el('circle', { cx: b.hole[0], cy: b.hole[1], r: 16.5, fill: '#101917' }), path(`M${b.hole[0] - 11} ${b.hole[1] + 12}a16.5 16.5 0 0 0 26 -5`, { fill: 'none', stroke: '#2f443d', 'stroke-width': 3 })); }
  function setSerial(id) { cur.id = id; const x = BOWS[cur.bow].text, parts = id ? id.split('-') : []; key.serial.replaceChildren(...parts.map((s, i) => { const y = i ? 31 : -8, t = (dx, dy, fill, o) => { const e = el('text', { x: x + dx, y: y + dy, fill, opacity: o, 'letter-spacing': 1 }); e.textContent = s; return e; }; return g({ class: 'k-line' }, [t(1.1, 1.5, '#fbeabb', 0.9), t(0, 0, '#4a310b')]); })); }
  const seatYs = (depths) => depths.map(C.cutY);
  function place(x, k) { cur.x = x; key.pos.setAttribute('transform', `translate(${x},${AXIS})`); key.turn.setAttribute('transform', `scale(1,${k == null ? 1 : k})`); }
  /** Lắp chốt cho khớp độ sâu của chìa; off: chốt đang lệch khỏi đường cắt bao nhiêu. */
  function fit(depths) { lock.pins.forEach((p, i) => { p.len = AXIS + C.cutY(depths[i]) - SHEAR; const L = p.len; p.pin.replaceChildren(path(`M-11 ${-L + 2.5}Q-11 ${-L} -8.5 ${-L}H8.5Q11 ${-L} 11 ${-L + 2.5}V-9L6 0H-6L-11 -9Z`, { class: 'body', fill: 'url(#pinB)' }), path(`M-9 ${-L + 1.3}H9`, { stroke: '#fdf0c8', 'stroke-width': 1.2, opacity: 0.85 })); p.driver.replaceChildren(path(`M-11 ${-L - 1}V${-L - 9}L-8 ${-L - 12}V${-L - 24}L-11 ${-L - 27}V${-L - DRIVER}H11V${-L - 27}L8 ${-L - 24}V${-L - 12}L11 ${-L - 9}V${-L - 1}Z`, { class: 'body', fill: 'url(#pinS)' }), path(`M-9 ${-L - DRIVER + 1.2}H9`, { stroke: '#fff', 'stroke-width': 1.1, opacity: 0.8 })); }); }
  const seat = (p) => SHEAR + p.len, springK = (p, off) => Math.max(0.12, (SHEAR - DRIVER + off - CAP) / 54);
  function setPin(p, off) { p.off = off; const t = `translate(0,${seat(p) + off})`; p.pin.setAttribute('transform', t); p.driver.setAttribute('transform', t); p.spring.setAttribute('transform', `scale(1,${springK(p, off)})`); }
  const pinsRest = () => lock.pins.forEach((p) => setPin(p, REST - seat(p)));
  function setMark(p, st) { const ic = { pass: 'M-6 0L-2 4.5L6.5 -5', fail: 'M-5 -5L5 5M5 -5L-5 5', skipped: 'M-5 0H5' }[st]; p.mark.setAttribute('data-s', st || ''); p.mark.replaceChildren(...(ic ? [el('circle', { r: 13, class: 'm-bg', fill: st === 'fail' ? '#8d3723' : '#232d2a' }), path(ic, { class: 'm-ic', fill: 'none', stroke: st === 'fail' ? '#fff' : st === 'pass' ? '#f1d997' : '#b7c2bd', 'stroke-width': 2.6, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' })] : [el('circle', { r: 3.5, fill: '#46514d' })])); p.name.setAttribute('data-s', st || ''); for (const [e, a, b] of [[p.pin, 'url(#pinB)', 'url(#pinF)'], [p.driver, 'url(#pinS)', 'url(#pinS)']]) { const x = e.querySelector('.body'); if (x) x.setAttribute('fill', st === 'fail' ? b : a); } }
  function turnTo(k) { key.turn.setAttribute('transform', `scale(1,${k})`); lock.turn.setAttribute('transform', attrS(k)); lock.lowTurn.setAttribute('transform', attrS(k)); lock.cam.setAttribute('transform', attrS(k)); }
  const setBolt = (x) => lock.bolt.setAttribute('transform', `translate(${x},0)`);
  function camera() { const v = narrow ? (mode === 'lock' ? 'translate(-978 -8) scale(1.3)' : 'translate(-20 34) scale(.98)') : 'translate(0 0) scale(1)'; svg.setAttribute('viewBox', narrow ? '0 0 720 430' : '0 0 1440 400'); const old = cam.getAttribute('transform'); cam.setAttribute('transform', v); return [old, v]; }
  const cssCam = (s) => s.replace(/translate\((\S+) (\S+)\)/, 'translate($1px,$2px)');

  function setMode(m, quiet) {
    if (m === mode && !quiet) return; const from = mode; mode = m; svg.setAttribute('data-mode', m); const [a, b] = camera(), bench = m === 'bench';
    cutter.root.setAttribute('transform', bench ? 'translate(0,0)' : 'translate(0,-250)'); jaw.setAttribute('transform', bench ? 'translate(0,0)' : 'translate(0,190)'); jaw.setAttribute('opacity', bench ? 1 : 0); cutter.root.setAttribute('opacity', bench ? 1 : 0);
    if (quiet || from === m) return; if (narrow && a !== b) M.run(cam, [{ transform: cssCam(a) }, { transform: cssCam(b) }], { duration: 620, easing: M.ease.inOut });
    const slide = (e, off) => M.run(e, bench ? [{ transform: T(0, off), opacity: 1 }, { transform: T(0, 0), opacity: 1 }] : [{ transform: T(0, 0), opacity: 1 }, { transform: T(0, off), opacity: 1 }], { duration: 460, easing: bench ? M.ease.out : 'cubic-bezier(.5,0,.8,.4)' }); slide(cutter.root, -250); slide(jaw, 190);
  }
  /** Đặt một chìa đã cắt lên bàn, không diễn. */
  function rest(l) { token++; const x0 = nowX(key.pos, cur.x); stop(); look = l; const d = C.bitting(l.key); setBow(C.bowOf(l.product)); setBlade(seatYs(d)); setSerial(l.id); fit(d); pinsRest(); lock.pins.forEach((p) => setMark(p, '')); turnTo(1); setBolt(0); cutter.car.setAttribute('transform', 'translate(682,0)'); cutter.wheel.setAttribute('transform', 'translate(0,150)'); place(BENCH); if (Math.abs(x0 - BENCH) > 4) run(key.pos, [{ transform: T(x0, AXIS) }, { transform: T(BENCH, AXIS) }], { duration: 520, easing: M.ease.inOut }); }
  /** Phôi trơn, khi chưa có khóa nào. */
  function blank() { token++; stop(); look = null; setBow(0); setSerial(''); setBlade([]); fit([3, 3, 3, 3, 3, 3, 3]); pinsRest(); lock.pins.forEach((p) => setMark(p, '')); turnTo(1); setBolt(0); place(BENCH); cutter.car.setAttribute('transform', 'translate(682,0)'); cutter.wheel.setAttribute('transform', 'translate(0,150)'); }
  /** Đổi sang chìa khác: chìa cũ trượt ra, chìa mới trượt vào. */
  async function swap(l) { if (cur.id === l.id) { rest(l); return; } const my = ++token; stop(); await wait(run(key.pos, [{ transform: T(BENCH, AXIS) }, { transform: T(-520, AXIS) }], { duration: 200, easing: 'cubic-bezier(.5,0,.9,.5)', fill: 'both' })); if (my !== token) return; rest(l); run(key.pos, [{ transform: T(-520, AXIS) }, { transform: T(BENCH, AXIS) }], { duration: 420 }); }

  function spray(x, y, n) {
    for (let i = 0; i < n; i++) { const c = chips.children[(chips._n = ((chips._n || 0) + 1) % chips.children.length)], a = (i / n) * 2 - 1, vx = a * 46 + (Math.random() - 0.5) * 26, up = 24 + Math.random() * 34, fall = 86 + Math.random() * 50, r = Math.random() * 520 - 260;
      M.run(c, [{ transform: `${T(x, y)} rotate(0deg)`, opacity: 1, easing: 'cubic-bezier(.2,.6,.5,1)' }, { transform: `${T(x + vx * 0.55, y - up)} rotate(${r * 0.5}deg)`, opacity: 1, offset: 0.32, easing: 'cubic-bezier(.5,0,.9,.6)' }, { transform: `${T(x + vx * 1.25, y + fall)} rotate(${r}deg)`, opacity: 1, offset: 0.78 }, { transform: `${T(x + vx * 1.25, y + fall)} rotate(${r}deg)`, opacity: 0 }], { duration: 620 + Math.random() * 220, fill: 'none' }); }
  }
  /** Đúc một chìa: phôi trơn vào ngàm, dao đi từng vết, số khóa được dập vào cán. */
  async function forge(l, onStep) {
    const step = onStep || (() => {}); if (M.reduced) { rest(l); for (let i = 1; i <= K.cuts; i++) step(i); return true; }
    const my = ++token, gone = () => my !== token, had = cur.id; stop(); look = l; const depths = C.bitting(l.key), ys = seatYs(depths), done = ys.map(() => null), quick = { easing: 'cubic-bezier(.3,0,.3,1)', fill: 'both' };
    if (had) { await wait(run(key.pos, [{ transform: T(BENCH, AXIS) }, { transform: T(-520, AXIS) }], { duration: 210, easing: 'cubic-bezier(.5,0,.9,.5)', fill: 'both' })); if (gone()) return false; }
    setBow(C.bowOf(l.product)); setSerial(''); setBlade(done); fit(depths); pinsRest(); lock.pins.forEach((p) => setMark(p, '')); turnTo(1); setBolt(0); place(BENCH); stop();
    const wx = (i) => BENCH + C.cutX(i), up = 150; cutter.car.setAttribute('transform', `translate(${wx(0)},0)`); cutter.wheel.setAttribute('transform', `translate(0,${up})`);
    const spin = track(M.run(cutter.teeth, [{ transform: T(0, 0) }, { transform: T(0, 12) }], { duration: 60, iterations: Infinity, easing: 'linear' }));
    run(cutter.car, [{ transform: T(682, 0) }, { transform: T(wx(0), 0) }], { duration: 380, easing: M.ease.inOut }); await wait(run(key.pos, [{ transform: T(-520, AXIS) }, { transform: T(BENCH, AXIS) }], { duration: 380 })); if (gone()) return false;
    for (let i = 0; i < K.cuts; i++) {
      const depth = AXIS + ys[i]; if (i) { cutter.car.setAttribute('transform', `translate(${wx(i)},0)`); await wait(run(cutter.car, [{ transform: T(wx(i - 1), 0) }, { transform: T(wx(i), 0) }], Object.assign({ duration: 80 }, quick))); if (gone()) return false; }
      await wait(run(cutter.wheel, [{ transform: T(0, up) }, { transform: T(0, depth) }], { duration: 95, easing: 'cubic-bezier(.4,0,.9,.7)', fill: 'both' })); if (gone()) return false;
      done[i] = ys[i]; setBlade(done); spray(wx(i), depth, 5); step(i + 1); run(key.pos, [{ transform: T(BENCH, AXIS) }, { transform: T(BENCH, AXIS + 1.6) }, { transform: T(BENCH, AXIS) }], { duration: 90 }); await wait(run(cutter.wheel, [{ transform: T(0, depth) }, { transform: T(0, up) }], { duration: 85, easing: 'ease-out', fill: 'both' })); if (gone()) return false;
    }
    stop(); setSerial(l.id); spin.cancel(); cutter.car.setAttribute('transform', 'translate(682,0)'); run(cutter.car, [{ transform: T(wx(6), 0) }, { transform: T(682, 0) }], { duration: 320, easing: M.ease.inOut });
    M.stagger(key.serial.children, [{ opacity: 0, transform: `${T(0, -5)}` }, { opacity: 1, transform: T(0, 0) }], { duration: 110, each: 90, easing: 'ease-in' }); await wait(run(key.pos, [{ transform: T(BENCH, AXIS) }, { transform: T(BENCH, AXIS + 3), offset: 0.3 }, { transform: T(BENCH, AXIS), offset: 0.48 }, { transform: T(BENCH, AXIS + 3), offset: 0.7 }, { transform: T(BENCH, AXIS) }], { duration: 260, delay: 60 })); return !gone();
  }

  /** Kéo chìa từ a tới b; chốt nhấp nhô theo đúng biên dạng răng đang đi qua bên dưới. */
  function ride(a, b, ys, ms) {
    const N = 56, rs = [], o = { duration: ms, easing: 'linear' }; for (let k = 0; k <= N; k++) { const t = k / N, e = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2; rs.push(LOCK - a - (b - a) * e); }
    lock.pins.forEach((p, i) => { const ps = rs.map((r) => AXIS + C.pinY(i, r, ys) - seat(p)), f = ps.map((v) => ({ transform: T(0, seat(p) + v) })); run(p.pin, f, o); run(p.driver, f, o); run(p.spring, ps.map((v) => ({ transform: `scale(1,${springK(p, v)})` })), o); });
    return wait(run(key.pos, rs.map((r) => ({ transform: T(LOCK - r, AXIS) })), o));
  }
  async function withdraw(from) { const my = token, was = /scale\(1,([\d.]+)\)/.exec(key.turn.getAttribute('transform')), k = was ? +was[1] : 1; lock.pins.forEach((p) => setMark(p, '')); turnTo(1); if (k < 1) { const x = nowBolt(); setBolt(0); run(lock.bolt, [{ transform: T(x, 0) }, { transform: T(0, 0) }], { duration: 200 }); run(key.turn, [{ transform: `scale(1,${k})` }, { transform: 'scale(1,1)' }], { duration: 200 }); for (const t of [lock.lowTurn, lock.cam]) run(t, [{ transform: S(k) }, { transform: S(1) }], { duration: 200 }); await wait(run(lock.turn, [{ transform: S(k) }, { transform: S(1) }], { duration: 200 })); if (my !== token) return; } pinsRest(); place(BENCH); await ride(from, BENCH, cur.ys, 420); }
  const nowBolt = () => { const m = /translate\((-?[\d.]+)/.exec(lock.bolt.getAttribute('transform') || ''); return m ? +m[1] : 0; };

  /** Tra chìa vào ổ. result: kết quả verifyLicense; l: {key, product, id} để vẽ chìa. */
  async function insert(l, result, onMark) {
    const my = ++token, gone = () => my !== token, tell = onMark || (() => {}), fromX = nowX(key.pos, cur.x); stop(); look = l; if (!M.reduced && fromX > BENCH + 60) { await withdraw(fromX); if (gone()) return false; }
     const depths = C.bitting(l.key), ys = seatYs(depths), at = result.ok ? -1 : result.checks.findIndex((c) => c.state === 'fail'), real = ys.map((y, i) => (i === at ? Math.max(-40, y - 20) : y));
    if (l.id !== cur.id || cur.bow !== C.bowOf(l.product)) { setBow(C.bowOf(l.product)); setSerial(l.id || ''); } setBlade(real); fit(depths); lock.pins.forEach((p) => setMark(p, '')); turnTo(1); setBolt(0); place(LOCK);
    const offs = lock.pins.map((p, i) => AXIS + C.pinY(i, 0, real) - seat(p)); lock.pins.forEach((p, i) => setPin(p, offs[i]));
    const finish = () => { lock.pins.forEach((p, i) => setMark(p, result.checks[i].state === 'not_checked' ? '' : result.checks[i].state)); if (result.ok) { turnTo(TURN); setBolt(-BOLT); } }; if (M.reduced) { finish(); tell(); return true; }
    await ride(Math.min(fromX, BENCH), LOCK, real, 1050); if (gone()) return false;
    for (let i = 0; i < K.cuts; i++) { const st = result.checks[i].state; if (st === 'not_checked') break; const p = lock.pins[i]; setMark(p, st); run(p.mark, [{ opacity: 0 }, { opacity: 1 }], { duration: 120 }); if (st === 'fail') { const y = seat(p) + p.off, f = [{ transform: T(0, y + 6) }, { transform: T(0, y - 3), offset: 0.5 }, { transform: T(0, y) }]; run(p.pin, f, { duration: 260 }); run(p.driver, f, { duration: 260 }); break; } await wait(run(p.pin, [{ transform: T(0, seat(p) + p.off) }, { transform: T(0, seat(p) + p.off - 2) }, { transform: T(0, seat(p) + p.off) }], { duration: 85 })); if (gone()) return false; }
    tell(); const both = (fs, d, e) => { const css = fs.map(([k, off]) => ({ k, off })); run(key.turn, css.map((c) => ({ transform: `scale(1,${c.k})`, offset: c.off })), { duration: d, easing: e }); for (const t of [lock.turn, lock.lowTurn, lock.cam]) run(t, css.map((c) => ({ transform: S(c.k), offset: c.off })), { duration: d, easing: e }); };
    if (result.ok) { turnTo(TURN); setBolt(-BOLT); both([[1, 0], [0.55, 0.52], [0.655, 0.76], [TURN, 1]], 760, 'cubic-bezier(.45,0,.3,1)'); await wait(run(lock.bolt, [{ transform: T(0, 0) }, { transform: T(-BOLT - 4, 0), offset: 0.7 }, { transform: T(-BOLT, 0) }], { duration: 420, delay: 180, easing: M.ease.inOut })); }
    else { both([[1, 0], [0.955, 0.2], [1, 0.42], [0.965, 0.62], [1, 1]], 420, 'ease-in-out'); await wait(run(key.pos, [{ transform: T(LOCK, AXIS) }, { transform: T(LOCK, AXIS) }], { duration: 420 })); }
    return !gone();
  }
  function setNames(list) { lock.pins.forEach((p, i) => { const w = list[i]; p.name.replaceChildren(...w.map((s, k) => { const t = el('text', { y: w.length === 1 ? 44 : 26 + k * 18 }); t.textContent = s; return t; })); }); }
  /** Vị trí ngang của chốt i so với khung chứa sân khấu, để đặt lời báo đúng dưới chốt. */
  const pinAt = (i) => { const x = lock.pins[i].x, f = narrow ? (x * 1.3 - 978) / 720 : x / 1440, r = svg.getBoundingClientRect(); return r.width ? `${(r.left - svg.parentElement.getBoundingClientRect().left + f * r.width).toFixed(1)}px` : `${(f * 100).toFixed(2)}%`; };
  function resize() { const n = root.innerWidth < 1100; if (n === narrow && svg.getAttribute('viewBox')) return; narrow = n; camera(); }
  function mount(host) {
    svg = host; key = makeKey(); lock = makeLock(); cutter = makeCutter(); jaw = makeJaw(); chips = g({ class: 'chips' }, Array.from({ length: 30 }, (_, i) => path(['M-3 -1L2 -2.5L3 1L-2 2Z', 'M-2.5 0C-1 -2.5 2 -2 3 0C1 -.5 -1 0 -2.5 0Z', 'M-2 -2L2.5 0L-1 2Z'][i % 3], { fill: ['#f3dc9c', '#d9b25a', '#a67a2e'][i % 3], opacity: 0 })));
    lock.lowTurn = g({}, lock.low); cam = g({ class: 'cam' }, [lock.root, lock.front, cutter.root, key.pos, jaw, lock.lowTurn, lock.hi, lock.marks, lock.names, chips]); const title = svg.querySelector('title'); svg.replaceChildren(...[title, defs(), cam].filter(Boolean));
    // Dao phải nằm trước thân chìa thì mới che được phần đồng đang bị cắt.
    key.pos.after(cutter.root); narrow = root.innerWidth < 1100; setMode('bench', true); root.addEventListener('resize', resize); return api;
  }
  /** Hình thu nhỏ cho sổ khóa: cùng dáng cán, cùng răng. */
  function mini(l) { const b = BOWS[C.bowOf(l.product)], d = C.bladePath(seatYs(C.bitting(l.key))), s = el('svg', { viewBox: '-226 -100 686 200', class: 'mini', 'aria-hidden': 'true' }); s.append(path(b.d(0), { class: 'mb', fill: '#a87a2b' }), path(b.d(24), { class: 'md', fill: '#c99f49' }), el('circle', { cx: b.hole[0], cy: 0, r: 17, class: 'mh', fill: '#d2d8d5' }), path('M-44 -30H-14V-56H2V56H-14V30H-44Z', { class: 'mb', fill: '#a87a2b' }), path(d, { class: 'mb', fill: '#a87a2b' }), path('M4 25H436', { class: 'mg', stroke: '#7a5518', 'stroke-width': 8 })); return s; }
  const api = { mount, setMode, blank, rest, swap, forge, insert, setNames, pinAt, mini, get mode() { return mode; }, get current() { return look; }, intro() { M.run(key.pos, [{ transform: T(-420, AXIS) }, { transform: T(BENCH, AXIS) }], { duration: 760 }); M.run(cutter.car, [{ transform: T(300, 0) }, { transform: T(682, 0) }], { duration: 820, easing: M.ease.inOut }); M.stagger(lock.pins.map((p) => p.name), [{ opacity: 0 }, { opacity: 1 }], { duration: 200, each: 30, delay: 300 }); } };
  root.KeyStage = api;
})(window);

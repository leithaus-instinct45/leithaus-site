/* Tafsela configurator demo — no dependencies */
(function () {
  'use strict';

  var VIEW = { w: 700, h: 770 };
  var BACK_ZONE = { x: 190, y: 170, w: 260, h: 250 };
  var FRONT_ZONE = { x: 385, y: 190, w: 90, h: 95 };
  var MOCK_CROP = { x: 55, y: 35, w: 600, h: 600 };

  var COLORS = [
    { id: 'green', name: 'أخضر (الأصلي)', hex: null, sw: '#1E5B45' },
    { id: 'black', name: 'أسود', hex: '#191919', sw: '#191919' },
    { id: 'navy',  name: 'كحلي', hex: '#1E2A4A', sw: '#1E2A4A' },
    { id: 'coral', name: 'كورال', hex: '#FF837D', sw: '#FF837D' },
    { id: 'cream', name: 'كريمي', hex: '#FFFAE3', sw: '#FFFAE3' },
    { id: 'sage',  name: 'سيج', hex: '#5D9B89', sw: '#5D9B89' }
  ];

  var state = {
    side: 'front',
    color: 'green',
    name: '',
    num: '',
    logoKind: null,      // null | 'sample' | 'custom'
    logoImg: null,
    logoPlace: 'chest'
  };

  var cv = document.getElementById('cv');
  var ctx = cv.getContext('2d');
  var frame = document.getElementById('frame');

  var SRC = {}, MASK = {}, MED = {};
  var baseCache = { front: null, back: null };
  var sampleLogo = {}, customLogo = null;
  var ref = 'TF-' + Math.random().toString(36).slice(2, 6).toUpperCase();

  /* ---------- helpers ---------- */
  function hex2rgb(h) {
    h = h.replace('#', '');
    return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
  }
  function lum(r, g, b) { return 0.299 * r + 0.587 * g + 0.114 * b; }
  function colorDef(id) {
    for (var i = 0; i < COLORS.length; i++) if (COLORS[i].id === id) return COLORS[i];
    return COLORS[0];
  }
  function garmentHex() {
    var c = colorDef(state.color);
    return c.hex || c.sw;
  }
  function printHex() {
    var c = hex2rgb(garmentHex());
    return lum(c[0], c[1], c[2]) > 140 ? '#191919' : '#FFFAE3';
  }
  function printName() { return printHex() === '#191919' ? 'أسود' : 'كريمي'; }

  function loadImage(src) {
    return new Promise(function (res, rej) {
      var im = new Image();
      im.onload = function () { res(im); };
      im.onerror = rej;
      im.src = src;
    });
  }

  /* ---------- masks ---------- */
  function maskAlpha(img) {
    var c = document.createElement('canvas');
    c.width = VIEW.w; c.height = VIEW.h;
    var x = c.getContext('2d');
    x.drawImage(img, 0, 0, VIEW.w, VIEW.h);
    var d = x.getImageData(0, 0, VIEW.w, VIEW.h).data;
    var out = new Uint8Array(VIEW.w * VIEW.h);
    for (var i = 0, p = 0; i < d.length; i += 4, p++) out[p] = Math.min(d[i], d[i + 3]);
    return out;
  }

  function medianLum(side) {
    var c = document.createElement('canvas');
    c.width = VIEW.w; c.height = VIEW.h;
    var x = c.getContext('2d');
    x.drawImage(SRC[side], 0, 0, VIEW.w, VIEW.h);
    var d = x.getImageData(0, 0, VIEW.w, VIEW.h).data;
    var m = MASK[side];
    var hist = new Uint32Array(256), n = 0;
    for (var i = 0, p = 0; i < d.length; i += 4, p++) {
      if (m[p] < 200) continue;
      var L = lum(d[i], d[i + 1], d[i + 2]) | 0;
      hist[L]++; n++;
    }
    if (!n) return 120;
    var acc = 0, half = n / 2;
    for (var v = 0; v < 256; v++) { acc += hist[v]; if (acc >= half) return Math.max(20, v); }
    return 120;
  }

  /* ---------- recolour ---------- */
  function buildBase(side) {
    var c = document.createElement('canvas');
    c.width = VIEW.w; c.height = VIEW.h;
    var x = c.getContext('2d');
    x.drawImage(SRC[side], 0, 0, VIEW.w, VIEW.h);
    var def = colorDef(state.color);
    if (!def.hex) return c;

    var id = x.getImageData(0, 0, VIEW.w, VIEW.h);
    var d = id.data, m = MASK[side];
    var Lref = Math.max(MED[side] / 255, 0.02);
    var t = hex2rgb(def.hex);
    var T0 = t[0] / 255, T1 = t[1] / 255, T2 = t[2] / 255;
    var Lt = 0.3 * T0 + 0.59 * T1 + 0.11 * T2;
    for (var i = 0, p = 0; i < d.length; i += 4, p++) {
      var a = m[p] / 255;
      if (a < 0.004) continue;
      var r = d[i], g = d[i + 1], b = d[i + 2];
      // keep the photo's own light and shade, scaled so the fabric's median
      // tone lands exactly on the target colour
      var Lp = (0.3 * r + 0.59 * g + 0.11 * b) / 255;
      var ratio = Math.pow(Lp / Lref, 0.92);
      if (ratio < 0.45) ratio = 0.45; else if (ratio > 1.35) ratio = 1.35;
      var dL = Lt * (ratio - 1);
      var cr = T0 + dL, cg = T1 + dL, cb = T2 + dL;
      // W3C ClipColor: keep hue instead of hard-clipping one channel
      var n = Math.min(cr, cg, cb), Lc = 0.3 * cr + 0.59 * cg + 0.11 * cb;
      if (n < 0) {
        var k1 = Lc - n;
        cr = Lc + ((cr - Lc) * Lc) / k1;
        cg = Lc + ((cg - Lc) * Lc) / k1;
        cb = Lc + ((cb - Lc) * Lc) / k1;
      }
      var xm = Math.max(cr, cg, cb); Lc = 0.3 * cr + 0.59 * cg + 0.11 * cb;
      if (xm > 1) {
        var k2 = xm - Lc;
        cr = Lc + ((cr - Lc) * (1 - Lc)) / k2;
        cg = Lc + ((cg - Lc) * (1 - Lc)) / k2;
        cb = Lc + ((cb - Lc) * (1 - Lc)) / k2;
      }
      d[i]     = r + (cr * 255 - r) * a;
      d[i + 1] = g + (cg * 255 - g) * a;
      d[i + 2] = b + (cb * 255 - b) * a;
    }
    x.putImageData(id, 0, 0);
    return c;
  }

  function getBase(side) {
    var key = state.color;
    var cache = baseCache[side];
    if (cache && cache.key === key) return cache.canvas;
    var canvas = buildBase(side);
    baseCache[side] = { key: key, canvas: canvas };
    return canvas;
  }

  /* ---------- print drawing (VIEW coordinate space) ---------- */
  function currentLogo() {
    if (state.logoKind === 'custom') return customLogo;
    if (state.logoKind === 'sample') {
      return printHex() === '#191919' ? sampleLogo.ink : sampleLogo.cream;
    }
    return null;
  }

  function drawLogoAt(g, cx, cy, maxW, maxH) {
    var im = currentLogo();
    if (!im) return;
    var r = Math.min(maxW / im.width, maxH / im.height);
    var w = im.width * r, h = im.height * r;
    g.drawImage(im, cx - w / 2, cy - h / 2, w, h);
  }

  function fitText(g, text, cx, cy, maxSize, maxW, weight) {
    var size = maxSize;
    g.font = weight + ' ' + size + 'px Fustat, sans-serif';
    var w = g.measureText(text).width;
    if (w > maxW) {
      size = Math.max(10, Math.floor(size * maxW / w));
      g.font = weight + ' ' + size + 'px Fustat, sans-serif';
    }
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(text, cx, cy);
  }

  function drawPrint(g, side) {
    var pc = printHex();
    g.save();
    g.fillStyle = pc;
    g.direction = 'ltr';
    if (side === 'back') {
      var cx = BACK_ZONE.x + BACK_ZONE.w / 2;
      var withLogo = !!(state.logoKind && state.logoPlace === 'back');
      if (withLogo) drawLogoAt(g, cx, 200, 112, 58);
      var ny = withLogo ? 258 : 224, nn = withLogo ? 90 : 110, ncy = withLogo ? 334 : 322;
      if (state.name) fitText(g, state.name, cx, ny, 32, BACK_ZONE.w - 24, '700');
      if (state.num) fitText(g, state.num, cx, ncy, nn, BACK_ZONE.w - 20, '800');
    } else {
      if (state.logoKind && state.logoPlace === 'chest') {
        drawLogoAt(g, FRONT_ZONE.x + FRONT_ZONE.w / 2, FRONT_ZONE.y + FRONT_ZONE.h / 2,
                   FRONT_ZONE.w - 8, FRONT_ZONE.h - 8);
      }
    }
    g.restore();
  }

  /* ---------- render ---------- */
  var pending = false;
  function render() {
    if (pending) return;
    pending = true;
    requestAnimationFrame(function () {
      pending = false;
      ctx.clearRect(0, 0, VIEW.w, VIEW.h);
      ctx.drawImage(getBase(state.side), 0, 0);
      drawPrint(ctx, state.side);
    });
  }

  function layout() {
    var pad = 24;
    var availW = Math.min(window.innerWidth, 560) - pad;
    var maxH = Math.min(availW * VIEW.h / VIEW.w, window.innerHeight * 0.46);
    var h = Math.max(220, maxH);
    var w = h * VIEW.w / VIEW.h;
    frame.style.width = w + 'px';
    frame.style.height = h + 'px';
  }

  /* ---------- UI ---------- */
  function paintSwatches() {
    var wrap = document.getElementById('swatches');
    wrap.innerHTML = '';
    COLORS.forEach(function (c) {
      var b = document.createElement('button');
      b.className = 'sw' + (c.id === state.color ? ' on' : '');
      b.setAttribute('data-color', c.id);
      b.innerHTML = '<i style="background:' + c.sw + '"></i><span>' + c.name.split(' ')[0] + '</span>';
      b.addEventListener('click', function () {
        state.color = c.id;
        paintSwatches();
        render();
      });
      wrap.appendChild(b);
    });
  }

  function setSide(s) {
    state.side = s;
    var btns = document.querySelectorAll('.sideToggle button');
    for (var i = 0; i < btns.length; i++) {
      btns[i].classList.toggle('on', btns[i].getAttribute('data-side') === s);
    }
    render();
  }

  function setPlace(p) {
    state.logoPlace = p;
    var btns = document.querySelectorAll('#placeRow [data-place]');
    for (var i = 0; i < btns.length; i++) {
      btns[i].classList.toggle('on', btns[i].getAttribute('data-place') === p);
    }
    setSide(p === 'chest' ? 'front' : 'back');
  }

  function setLogo(kind, img) {
    state.logoKind = kind;
    if (kind === 'custom') customLogo = img;
    document.getElementById('placeRow').hidden = false;
    setPlace(state.logoPlace);
    render();
  }

  /* ---------- production file ---------- */
  function roundRect(g, x, y, w, h, r) {
    g.beginPath();
    g.moveTo(x + r, y);
    g.arcTo(x + w, y, x + w, y + h, r);
    g.arcTo(x + w, y + h, x, y + h, r);
    g.arcTo(x, y + h, x, y, r);
    g.arcTo(x, y, x + w, y, r);
    g.closePath();
  }

  function withZone(g, zone, rect, fn) {
    var s = Math.min(rect.w / zone.w, rect.h / zone.h);
    g.save();
    g.translate(rect.x + (rect.w - zone.w * s) / 2 - zone.x * s,
                rect.y + (rect.h - zone.h * s) / 2 - zone.y * s);
    g.scale(s, s);
    fn(s);
    g.restore();
  }

  function panelArtwork(g, side, rect) {
    var zone = side === 'back' ? BACK_ZONE : FRONT_ZONE;
    // garment-coloured board so the print reads exactly as on the piece
    g.save();
    g.fillStyle = garmentHex();
    roundRect(g, rect.x, rect.y, rect.w, rect.h, 10);
    g.fill();
    // dashed trim
    g.setLineDash([8, 7]);
    g.lineWidth = 1.6;
    g.strokeStyle = 'rgba(255,250,227,.55)';
    roundRect(g, rect.x + 8, rect.y + 8, rect.w - 16, rect.h - 16, 8);
    g.stroke();
    g.setLineDash([]);
    // corner crop marks
    g.strokeStyle = 'rgba(255,250,227,.9)';
    g.lineWidth = 2;
    var cm = 16, o = 2;
    [[rect.x, rect.y, 1, 1], [rect.x + rect.w, rect.y, -1, 1],
     [rect.x, rect.y + rect.h, 1, -1], [rect.x + rect.w, rect.y + rect.h, -1, -1]]
      .forEach(function (c) {
        g.beginPath();
        g.moveTo(c[0] + c[2] * o, c[1] + c[3] * (cm + o));
        g.lineTo(c[0] + c[2] * o, c[1] + c[3] * o);
        g.lineTo(c[0] + c[2] * (cm + o), c[1] + c[3] * o);
        g.stroke();
      });
    g.restore();
    var has = side === 'back'
      ? !!(state.name || state.num || (state.logoKind && state.logoPlace === 'back'))
      : !!(state.logoKind && state.logoPlace === 'chest');
    if (has) {
      withZone(g, zone, { x: rect.x + 20, y: rect.y + 20, w: rect.w - 40, h: rect.h - 40 }, function () {
        drawPrint(g, side);
      });
    } else {
      g.save();
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillStyle = 'rgba(255,250,227,.55)';
      g.font = '600 20px Fustat, sans-serif';
      g.fillText('لا توجد طباعة على هذا الوجه', rect.x + rect.w / 2, rect.y + rect.h / 2);
      g.restore();
    }
  }

  function panelMockup(g, side, rect) {
    g.save();
    g.beginPath();
    roundRect(g, rect.x, rect.y, rect.w, rect.h, 10);
    g.clip();
    g.drawImage(getBase(side), MOCK_CROP.x, MOCK_CROP.y, MOCK_CROP.w, MOCK_CROP.h,
                rect.x, rect.y, rect.w, rect.h);
    g.restore();
    g.save();
    g.lineWidth = 1.5;
    g.strokeStyle = 'rgba(25,25,25,.12)';
    roundRect(g, rect.x, rect.y, rect.w, rect.h, 10);
    g.stroke();
    g.restore();
  }

  function buildSpec() {
    var W = 1080, H = 1620, pad = 56;
    var c = document.createElement('canvas');
    c.width = W; c.height = H;
    var g = c.getContext('2d');
    g.direction = 'rtl';
    g.textBaseline = 'alphabetic';

    var cream = '#FFFAE3', ink = '#191919', coral = '#FF837D';
    g.fillStyle = cream;
    g.fillRect(0, 0, W, H);

    // header
    g.fillStyle = ink;
    g.fillRect(0, 0, W, 164);
    g.fillStyle = cream;
    g.textAlign = 'right';
    g.font = '800 46px Fustat, sans-serif';
    g.fillText('تفصيلة', W - pad, 84);
    g.fillStyle = coral;
    g.font = '600 16px Fustat, sans-serif';
    g.fillText('T A F S E L A   ·   T A I L O R E D   F O R   Y O U', W - pad, 118);
    g.textAlign = 'left';
    g.fillStyle = cream;
    g.font = '800 32px Fustat, sans-serif';
    g.fillText('ملف تنفيذ', pad, 80);
    g.fillStyle = coral;
    g.font = '600 15px Fustat, sans-serif';
    g.fillText('P R O D U C T I O N   F I L E', pad, 114);

    // meta row
    var today = new Date();
    var dstr = today.getDate() + '/' + (today.getMonth() + 1) + '/' + today.getFullYear();
    var meta = [
      { label: 'القطعة', value: 'جاكيت بيسبول' },
      { label: 'اللون', value: colorDef(state.color).name + '  ' + garmentHex() },
      { label: 'المرجع', value: ref }
    ];
    g.font = '600 16px Fustat, sans-serif';
    meta.forEach(function (m, i) {
      var x = i === 0 ? W - pad : (i === 1 ? W / 2 : pad);
      g.textAlign = i === 0 ? 'right' : (i === 1 ? 'center' : 'left');
      g.fillStyle = 'rgba(25,25,25,.5)';
      g.fillText(m.label, x, 216);
      g.fillStyle = ink;
      g.font = '700 26px Fustat, sans-serif';
      g.fillText(m.value, x, 252);
      g.font = '600 16px Fustat, sans-serif';
    });
    g.fillStyle = 'rgba(25,25,25,.5)';
    g.textAlign = 'left';
    g.font = '600 16px Fustat, sans-serif';
    g.fillText('التاريخ', pad, 292);
    g.fillStyle = ink;
    g.font = '700 26px Fustat, sans-serif';
    g.fillText(dstr, pad, 326);
    g.textAlign = 'right';
    g.fillStyle = 'rgba(25,25,25,.5)';
    g.font = '600 16px Fustat, sans-serif';
    g.fillText('المقاس', W - pad, 292);
    g.fillStyle = ink;
    g.font = '700 26px Fustat, sans-serif';
    g.fillText('L /  مقاس كبير', W - pad, 326);

    // sections
    function section(title, sub, side, top, cm) {
      g.textAlign = 'right';
      g.fillStyle = ink;
      g.font = '800 30px Fustat, sans-serif';
      g.fillText(title, W - pad, top + 28);
      g.fillStyle = 'rgba(25,25,25,.55)';
      g.font = '600 17px Fustat, sans-serif';
      g.fillText(sub, W - pad, top + 58);
      var ph = 360;
      var pr = { x: W - pad - 420, y: top + 76, w: 420, h: ph };
      var pa = { x: pad, y: top + 76, w: 420, h: ph };
      panelMockup(g, side, pr);
      panelArtwork(g, side, pa);
      g.textAlign = 'center';
      g.fillStyle = 'rgba(25,25,25,.55)';
      g.font = '600 15px Fustat, sans-serif';
      g.fillText('القطعة النهائية', pr.x + pr.w / 2, pr.y + ph + 24);
      g.fillText('منطقة الطباعة ' + cm + ' سم', pa.x + pa.w / 2, pa.y + ph + 24);
      return top + 76 + ph + 60;
    }

    var y = 340;
    y = section('الظهر  ·  Back', 'الاسم والرقم أعلى الظهر · محاذاة للمنتصف', 'back', y, '30 × 32');
    y = section('الأمام  ·  Front', 'اللوجو على الصدر الأيسر', 'front', y + 10, '9 × 9');

    // colour spec
    g.fillStyle = 'rgba(25,25,25,.06)';
    roundRect(g, pad, y + 6, W - pad * 2, 118, 12);
    g.fill();
    g.fillStyle = garmentHex();
    roundRect(g, W - pad - 96, y + 28, 74, 74, 10);
    g.fill();
    g.strokeStyle = 'rgba(25,25,25,.2)';
    g.lineWidth = 1.5;
    roundRect(g, W - pad - 96, y + 28, 74, 74, 10);
    g.stroke();
    g.textAlign = 'right';
    g.fillStyle = ink;
    g.font = '700 22px Fustat, sans-serif';
    g.fillText('اللون: ' + colorDef(state.color).name, W - pad - 112, y + 62);
    g.fillStyle = 'rgba(25,25,25,.6)';
    g.font = '600 18px Fustat, sans-serif';
    g.fillText('لون الطباعة: ' + printName() + ' ' + printHex() + '   ·   قماش: جاكيت بيسبول مبطن', W - pad - 112, y + 92);
    g.textAlign = 'left';
    g.fillStyle = 'rgba(25,25,25,.6)';
    g.font = '600 15px Fustat, sans-serif';
    g.fillText('CMYK', pad + 14, y + 44);
    g.fillText('≈ ' + cmyk(garmentHex()), pad + 14, y + 74);

    // notes
    g.textAlign = 'right';
    g.fillStyle = 'rgba(25,25,25,.62)';
    g.font = '600 17px Fustat, sans-serif';
    g.fillText('طريقة الطباعة: DTF أو سيلك سكرين — بتتأكد حسب الكمية واللون.', W - pad, y + 150);
    g.fillText('القياسات في الملف تقديرية للديمو، وبتتظبط على مقاس المصنع قبل التنفيذ.', W - pad, y + 182);

    // footer
    g.fillStyle = 'rgba(25,25,25,.12)';
    g.fillRect(pad, H - 76, W - pad * 2, 1.5);
    g.textAlign = 'right';
    g.fillStyle = 'rgba(25,25,25,.55)';
    g.font = '600 16px Fustat, sans-serif';
    g.fillText('tafsela.business', W - pad, H - 38);
    g.textAlign = 'left';
    g.fillText('ملف تنفيذ تجريبي · ديمو', pad, H - 38);
    g.textAlign = 'center';
    g.fillText(ref, W / 2, H - 38);

    return c;
  }

  function cmyk(hex) {
    var c = hex2rgb(hex);
    var r = c[0] / 255, g = c[1] / 255, b = c[2] / 255;
    var k = 1 - Math.max(r, g, b);
    if (k >= 0.999) return '0/0/0/100';
    var cc = (1 - r - k) / (1 - k), mm = (1 - g - k) / (1 - k), yy = (1 - b - k) / (1 - k);
    return [cc, mm, yy, k].map(function (v) { return Math.round(v * 100); }).join('/');
  }

  function openSheet() {
    var c = buildSpec();
    var url = c.toDataURL('image/png');
    document.getElementById('sheetImg').src = url;
    var dl = document.getElementById('dl');
    dl.href = url;
    dl.download = 'tafsela-production-' + ref + '.png';
    document.getElementById('sheet').hidden = false;
    document.body.style.overflow = 'hidden';
  }

  function closeSheet() {
    document.getElementById('sheet').hidden = true;
    document.body.style.overflow = '';
  }

  /* ---------- boot ---------- */
  function parseQuery() {
    var q = {};
    location.search.replace(/^\?/, '').split('&').forEach(function (kv) {
      if (!kv) return;
      var i = kv.indexOf('=');
      q[decodeURIComponent(kv.slice(0, i))] = decodeURIComponent(kv.slice(i + 1));
    });
    return q;
  }

  function boot() {
    var q = parseQuery();
    if (q.color && colorDef(q.color).id === q.color) state.color = q.color;
    if (q.name) state.name = q.name;
    if (q.num) state.num = q.num;

    Promise.all([
      loadImage('assets/front.jpg').then(function (i) { SRC.front = i; }),
      loadImage('assets/back.jpg').then(function (i) { SRC.back = i; }),
      loadImage('assets/front-mask.png').then(function (i) { MASK.front = maskAlpha(i); }),
      loadImage('assets/back-mask.png').then(function (i) { MASK.back = maskAlpha(i); }),
      loadImage('assets/logo-sample-cream.png').then(function (i) { sampleLogo.cream = i; }),
      loadImage('assets/logo-sample-ink.png').then(function (i) { sampleLogo.ink = i; }),
      document.fonts.load('800 40px Fustat').catch(function () {}),
      document.fonts.load('700 40px Fustat').catch(function () {}),
      document.fonts.load('600 20px Fustat').catch(function () {})
    ]).then(function () {
      MED.front = medianLum('front');
      MED.back = medianLum('back');
      paintSwatches();
      layout();
      if (q.logo === 'sample') { state.logoKind = 'sample'; document.getElementById('placeRow').hidden = false; }
      if (q.place) state.logoPlace = q.place;
      document.getElementById('name').value = state.name;
      document.getElementById('num').value = state.num;
      setSide(q.side === 'back' ? 'back' : 'front');
      if (q.logo === 'sample') setPlace(state.logoPlace);
      if (q.spec === '1') openSheet();
      document.body.classList.add('ready');
    });
  }

  document.querySelectorAll('.sideToggle button').forEach(function (b) {
    b.addEventListener('click', function () { setSide(b.getAttribute('data-side')); });
  });

  document.getElementById('name').addEventListener('input', function (e) {
    state.name = e.target.value.trim();
    if (state.name && state.side !== 'back') setSide('back');
    render();
  });
  document.getElementById('num').addEventListener('input', function (e) {
    state.num = e.target.value.replace(/[^0-9]/g, '').slice(0, 2);
    e.target.value = state.num;
    if (state.num && state.side !== 'back') setSide('back');
    render();
  });

  document.getElementById('sampleLogo').addEventListener('click', function () {
    setLogo('sample');
  });

  document.getElementById('pickLogo').addEventListener('click', function () {
    document.getElementById('file').click();
  });

  document.getElementById('file').addEventListener('change', function (e) {
    var f = e.target.files && e.target.files[0];
    if (!f) return;
    var r = new FileReader();
    r.onload = function () {
      loadImage(r.result).then(function (im) { setLogo('custom', im); });
    };
    r.readAsDataURL(f);
  });

  document.querySelectorAll('#placeRow [data-place]').forEach(function (b) {
    b.addEventListener('click', function () { setPlace(b.getAttribute('data-place')); });
  });

  document.getElementById('clearLogo').addEventListener('click', function () {
    state.logoKind = null;
    customLogo = null;
    document.getElementById('placeRow').hidden = true;
    render();
  });

  document.getElementById('specBtn').addEventListener('click', openSheet);
  document.getElementById('specTop').addEventListener('click', openSheet);
  document.getElementById('closeSheet').addEventListener('click', closeSheet);

  window.addEventListener('resize', function () { layout(); });

  boot();
})();

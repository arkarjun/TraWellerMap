/* Minimal GIF89a encoder: shared 255-colour palette (median cut) + frame differencing via a transparent index. */
(function (root) {
"use strict";
var TRANSPARENT = 255;

// frames: array of RGBA Uint8ClampedArray samples. Returns { palette: Uint8Array(768), lut: Uint8Array(32768) }
function buildPalette(frames){
  var hist = new Uint32Array(32768), i, k;
  frames.forEach(function(d){ for (i = 0; i < d.length; i += 4) hist[((d[i] >> 3) << 10) | ((d[i + 1] >> 3) << 5) | (d[i + 2] >> 3)]++; });
  var cols = []; for (k = 0; k < 32768; k++) if (hist[k]) cols.push(k);
  function box(list){
    var rmin = 31, rmax = 0, gmin = 31, gmax = 0, bmin = 31, bmax = 0, n = 0;
    list.forEach(function(c){ var r = c >> 10, g = (c >> 5) & 31, b = c & 31; n += hist[c];
      if (r < rmin) rmin = r; if (r > rmax) rmax = r; if (g < gmin) gmin = g; if (g > gmax) gmax = g; if (b < bmin) bmin = b; if (b > bmax) bmax = b; });
    var rr = rmax - rmin, gr = gmax - gmin, br = bmax - bmin, ch = rr >= gr && rr >= br ? 0 : gr >= br ? 1 : 2;
    return { list: list, n: n, ch: ch, range: Math.max(rr, gr, br) };
  }
  var boxes = [box(cols.length ? cols : [0])];
  while (boxes.length < TRANSPARENT){
    var bi = -1, best = -1;
    boxes.forEach(function(b, j){ if (b.list.length > 1){ var sc = b.range * Math.sqrt(b.n); if (sc > best){ best = sc; bi = j; } } });
    if (bi < 0) break;
    var b = boxes[bi], shift = b.ch === 0 ? 10 : b.ch === 1 ? 5 : 0;
    b.list.sort(function(x, y){ return ((x >> shift) & 31) - ((y >> shift) & 31); });
    var half = b.n / 2, acc = 0, cut = 1;
    for (i = 0; i < b.list.length - 1; i++){ acc += hist[b.list[i]]; cut = i + 1; if (acc >= half) break; }
    boxes.splice(bi, 1, box(b.list.slice(0, cut)), box(b.list.slice(cut)));
  }
  var palette = new Uint8Array(768), pr = [], pg = [], pb = [];
  boxes.forEach(function(b, j){
    var r = 0, g = 0, bl = 0, n = 0;
    b.list.forEach(function(c){ var w = hist[c]; r += (c >> 10) * w; g += ((c >> 5) & 31) * w; bl += (c & 31) * w; n += w; });
    n = n || 1; var R = Math.round(r / n), G = Math.round(g / n), B = Math.round(bl / n);
    pr[j] = (R << 3) | (R >> 2); pg[j] = (G << 3) | (G >> 2); pb[j] = (B << 3) | (B >> 2);
    palette[j * 3] = pr[j]; palette[j * 3 + 1] = pg[j]; palette[j * 3 + 2] = pb[j];
  });
  var lut = new Uint8Array(32768), np = boxes.length;
  for (k = 0; k < 32768; k++){
    var r5 = k >> 10, g5 = (k >> 5) & 31, b5 = k & 31, R8 = (r5 << 3) | (r5 >> 2), G8 = (g5 << 3) | (g5 >> 2), B8 = (b5 << 3) | (b5 >> 2), bd = 1e9, bj = 0;
    for (var j = 0; j < np; j++){ var dr = pr[j] - R8, dg = pg[j] - G8, db = pb[j] - B8, d = dr * dr * 3 + dg * dg * 4 + db * db * 2; if (d < bd){ bd = d; bj = j; } }
    lut[k] = bj;
  }
  return { palette: palette, lut: lut };
}

function lzw(pix, minCode){
  var clear = 1 << minCode, eoi = clear + 1, out = [], cur = 0, shift = 0, size = minCode + 1, next = eoi + 1, table = new Map();
  function emit(code){ cur |= code << shift; shift += size; while (shift >= 8){ out.push(cur & 255); cur >>>= 8; shift -= 8; } }
  emit(clear);
  var ib = pix[0];
  for (var i = 1; i < pix.length; i++){
    var k = pix[i], key = (ib << 8) | k, v = table.get(key);
    if (v === undefined){
      emit(ib);
      if (next === 4096){ emit(clear); next = eoi + 1; size = minCode + 1; table.clear(); }
      else { if (next >= (1 << size)) size++; table.set(key, next++); }
      ib = k;
    } else ib = v;
  }
  emit(ib); if (next >= (1 << size)) size++; emit(eoi);
  if (shift > 0) out.push(cur & 255);
  return out;
}

function Encoder(w, h, pal, opts){
  opts = opts || {}; this.w = w; this.h = h; this.pal = pal; this.parts = []; this.prev = null;
  var head = [0x47, 0x49, 0x46, 0x38, 0x39, 0x61, w & 255, w >> 8, h & 255, h >> 8, 0xF7, 0, 0];
  this.parts.push(new Uint8Array(head), pal.palette, new Uint8Array([0x21, 0xFF, 0x0B, 0x4E, 0x45, 0x54, 0x53, 0x43, 0x41, 0x50, 0x45, 0x32, 0x2E, 0x30, 3, 1, (opts.loop || 0) & 255, ((opts.loop || 0) >> 8) & 255, 0]));
}
Encoder.prototype.addFrame = function(rgba, delayCs){
  var w = this.w, h = this.h, n = w * h, idx = new Uint8Array(n), lut = this.pal.lut, i;
  for (i = 0; i < n; i++){ var o = i * 4; idx[i] = lut[((rgba[o] >> 3) << 10) | ((rgba[o + 1] >> 3) << 5) | (rgba[o + 2] >> 3)]; }
  var x0 = 0, y0 = 0, fw = w, fh = h, pix = idx, trans = 0;
  if (this.prev){
    var minx = w, miny = h, maxx = -1, maxy = -1, p = this.prev;
    for (var y = 0; y < h; y++) for (var x = 0; x < w; x++) if (p[y * w + x] !== idx[y * w + x]){ if (x < minx) minx = x; if (x > maxx) maxx = x; if (y < miny) miny = y; if (y > maxy) maxy = y; }
    if (maxx < 0){ x0 = 0; y0 = 0; fw = 1; fh = 1; pix = new Uint8Array([TRANSPARENT]); }
    else {
      x0 = minx; y0 = miny; fw = maxx - minx + 1; fh = maxy - miny + 1; pix = new Uint8Array(fw * fh);
      for (var yy = 0; yy < fh; yy++) for (var xx = 0; xx < fw; xx++){ var a = (y0 + yy) * w + x0 + xx; pix[yy * fw + xx] = p[a] === idx[a] ? TRANSPARENT : idx[a]; }
    }
    trans = 1;
  }
  this.prev = idx;
  var d = Math.max(2, Math.round(delayCs));
  this.parts.push(new Uint8Array([0x21, 0xF9, 4, (1 << 2) | trans, d & 255, d >> 8, TRANSPARENT, 0]));
  this.parts.push(new Uint8Array([0x2C, x0 & 255, x0 >> 8, y0 & 255, y0 >> 8, fw & 255, fw >> 8, fh & 255, fh >> 8, 0, 8]));
  var data = lzw(pix, 8), blocks = [];
  for (i = 0; i < data.length; i += 255){ var len = Math.min(255, data.length - i); blocks.push(len); for (var j = 0; j < len; j++) blocks.push(data[i + j]); }
  blocks.push(0);
  this.parts.push(new Uint8Array(blocks));
};
Encoder.prototype.finish = function(){ this.parts.push(new Uint8Array([0x3B])); return this.parts; };

var API = { buildPalette: buildPalette, Encoder: Encoder, lzw: lzw };
if (typeof module !== "undefined" && module.exports) module.exports = API; else root.TMGif = API;
})(typeof window !== "undefined" ? window : this);

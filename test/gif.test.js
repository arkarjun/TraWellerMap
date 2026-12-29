const G = require("../src/gif.js"); const fs = require("fs"); const { execSync } = require("child_process");
const W = 90, H = 160; let fail = 0; const ok = (c, m) => { console.log(c ? "ok  :" : "FAIL:", m); if (!c) fail++; };
function frame(t){ const d = new Uint8ClampedArray(W * H * 4); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++){ const o = (y * W + x) * 4;
  d[o] = 20 + x; d[o + 1] = 40 + y; d[o + 2] = 90; d[o + 3] = 255;
  const dx = x - (10 + t * 6), dy = y - 80; if (dx * dx + dy * dy < 100){ d[o] = 255; d[o + 1] = 80; d[o + 2] = 80; } } return d; }
const frames = []; for (let t = 0; t < 12; t++) frames.push(frame(t));
const pal = G.buildPalette([frames[0], frames[6], frames[11]]);
const enc = new G.Encoder(W, H, pal, { loop: 0 }); frames.forEach(f => enc.addFrame(f, 8)); enc.addFrame(frames[11], 8);  // identical frame -> 1x1 transparent
const buf = Buffer.concat(enc.finish().map(p => Buffer.from(p)));
fs.writeFileSync("/tmp/t.gif", buf); ok(buf.slice(0, 6).toString() === "GIF89a" && buf[buf.length - 1] === 0x3B, "header/trailer, " + buf.length + " bytes");
const probe = execSync("ffprobe -v error -count_frames -show_entries stream=codec_name,width,height,nb_read_frames -of default=nw=1 /tmp/t.gif").toString();
ok(/gif/.test(probe) && /width=90/.test(probe) && /height=160/.test(probe) && /nb_read_frames=13/.test(probe), "ffprobe decodes 13 frames: " + probe.replace(/\n/g, " "));
// decode last frame and compare to source
require("child_process").execFileSync("ffmpeg",["-y","-loglevel","error","-i","/tmp/t.gif","-vf","select=eq(n\\,11)","-frames:v","1","-pix_fmt","rgb24","-f","rawvideo","/tmp/last.rgb"]);
const rgb = fs.readFileSync("/tmp/last.rgb"); let err = 0; const src = frames[11];
for (let i = 0; i < W * H; i++) err += Math.abs(rgb[i * 3] - src[i * 4]) + Math.abs(rgb[i * 3 + 1] - src[i * 4 + 1]) + Math.abs(rgb[i * 3 + 2] - src[i * 4 + 2]);
const mean = err / (W * H * 3); ok(mean < 6, "decoded frame close to source (mean abs err " + mean.toFixed(2) + ")");
// size benefit of differencing: second frame should be much smaller than full
const e2 = new G.Encoder(W, H, pal); e2.addFrame(frames[0], 8); const s1 = e2.parts.reduce((a, p) => a + p.length, 0); e2.addFrame(frames[1], 8); const s2 = e2.parts.reduce((a, p) => a + p.length, 0) - s1;
ok(s2 < s1 - 800 - 0 || s2 < 2500, "delta frame small (" + s2 + " B vs first " + s1 + " B incl. palette)");
console.log(fail ? fail + " FAILED" : "ALL PASSED"); process.exit(fail ? 1 : 0);

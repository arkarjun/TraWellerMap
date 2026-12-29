// Renders the HUD/card layer with a real 2D canvas (skia) over a fake dark "map" to eyeball layout.
const { JSDOM } = require("jsdom"); const fs = require("fs"); const { createCanvas } = require("@napi-rs/canvas");
const html = fs.readFileSync(__dirname + "/../index.html", "utf8");
const dom = new JSDOM(html.replace(/<script src="[^"]+"><\/script>/g, ""), { runScripts: "outside-only", pretendToBeVisual: true, url: "https://example.test/" });
const w = dom.window; const realST = w.setTimeout.bind(w); w.setTimeout = (f) => realST(f, 0);
class Ev { constructor(){ this.h = {}; } on(e, f){ (this.h[e] = this.h[e] || []).push(f); } once(e, f){ this.on(e, (...a) => f(...a)); } fire(e){ (this.h[e] || []).forEach(f => f()); } }
// fake map surface: dark satellite-ish gradient + faint grid, with the drawn routes painted from the sources
const mapCanvas = createCanvas(1080, 1920); const mc = mapCanvas.getContext("2d");
let doneF = [], activeF = null, cam = { c: [78, 20], z: 4 };
function paintMap(){
  const g = mc.createLinearGradient(0, 0, 1080, 1920); g.addColorStop(0, "#10261d"); g.addColorStop(1, "#1d1b12"); mc.fillStyle = g; mc.fillRect(0, 0, 1080, 1920);
  mc.strokeStyle = "rgba(255,255,255,.05)"; for (let i = 0; i < 1080; i += 90){ mc.beginPath(); mc.moveTo(i, 0); mc.lineTo(i, 1920); mc.stroke(); }
  const scale = 512 * Math.pow(2, cam.z) / 360;
  const P = p => [540 + (p[0] - cam.c[0]) * scale, 960 - (p[1] - cam.c[1]) * scale * 1.15];
  const line = (f, wd, a) => { const c = f.geometry.coordinates; mc.strokeStyle = f.properties.color; mc.globalAlpha = a; mc.lineWidth = wd; mc.beginPath(); c.forEach((p, i) => { const q = P(p); i ? mc.lineTo(q[0], q[1]) : mc.moveTo(q[0], q[1]); }); mc.stroke(); mc.globalAlpha = 1; };
  doneF.forEach(f => { line(f, 10, .25); line(f, 3, .9); }); if (activeF){ line(activeF, 22, .5); line(activeF, 6, 1); }
  window_P = P;
}
let window_P = null;
class MockMap extends Ev { constructor(o){ super(); this.src = {}; Object.keys(o.style.sources).forEach(k => this.src[k] = { setData: d => { if (k === "s-done") doneF = d.features; if (k === "s-active") activeF = d.type === "Feature" ? d : null; } }); realST(() => this.fire("load"), 0); }
  addControl(){} getSource(i){ return this.src[i]; } isStyleLoaded(){ return true; } setLayoutProperty(){} setPaintProperty(){} setTerrain(){} easeTo(){} fitBounds(){}
  jumpTo(o){ cam = { c: o.center, z: o.zoom }; } getCanvas(){ return mapCanvas; } project(p){ const q = window_P(p); return { x: q[0], y: q[1] }; }
  redraw(){ paintMap(); } triggerRepaint(){ realST(() => this.fire("idle"), 0); }
  cameraForBounds(b){ const span = Math.max(b[1][0] - b[0][0], (b[1][1] - b[0][1]) * 0.6, 0.01); return { center: { lng: (b[0][0] + b[1][0]) / 2, lat: (b[0][1] + b[1][1]) / 2 }, zoom: Math.log2(700 * 360 / (512 * span)) }; } }
w.maplibregl = { Map: MockMap, NavigationControl: class {}, Marker: class { setLngLat(){ return this; } addTo(){ return this; } remove(){} }, LngLatBounds: class { constructor(a){} extend(){ return this; } } };
const storyReal = createCanvas(1080, 1920);
w.HTMLCanvasElement.prototype.getContext = function(){ return storyReal.getContext("2d"); };
w.HTMLCanvasElement.prototype.toDataURL = function(){ return "data:image/jpeg;base64," + storyReal.toBuffer("image/jpeg").toString("base64"); };
w.fetch = (url) => { if (/reverse/.test(url)){ const m = url.match(/lat=([-\d.]+)&lon=([-\d.]+)/); const lat = +m[1], lon = +m[2]; const names = [[12.95, 77.6, "Bengaluru"], [12.3, 76.65, "Mysuru"], [28.6, 77.2, "New Delhi"], [26.9, 75.8, "Jaipur"], [15.3, 74.1, "Goa"], [19.1, 72.9, "Mumbai"], [13.1, 80.3, "Chennai"], [9.9, 76.3, "Kochi"], [18.5, 73.85, "Pune"], [15.3, 76.45, "Hosapete"]];
  let best = names.sort((a, b) => Math.hypot(a[0] - lat, a[1] - lon) - Math.hypot(b[0] - lat, b[1] - lon))[0]; return Promise.resolve({ ok: true, json: () => Promise.resolve({ lat: String(best[0]), lon: String(best[1]), address: { city: best[2] } }) }); } return Promise.reject(new Error("x")); };
w.eval([...html.matchAll(/<script>\n([\s\S]*?)<\/script>/g)].map(m => m[1]).join("\n"));
const $ = id => w.document.getElementById(id); const wait = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  await wait(30); $("startTimeline").click(); $("tlSample").click(); await wait(900);
  $("tlGo").click(); await wait(200);
  $("titleInput").value = "My 2026 in motion"; $("titleInput").dispatchEvent(new w.Event("input"));
  $("txAdd").click(); $("txText").value = "Summer of 2026"; $("txText").dispatchEvent(new w.Event("input")); $("txY").value = 22; $("txY").dispatchEvent(new w.Event("input")); $("txU").click(); $("txFont").value = "serif"; $("txFont").dispatchEvent(new w.Event("change"));
  const T = w.TM.logic; const story = null;
  const dur = w.TM.duration(); const out = process.argv[2] || "/tmp/frames"; fs.mkdirSync(out, { recursive: true });
  const shots = { "1_intro": 0.3, "2_commute": 5, "3_flight": 70, "4_finale": dur - 4 - 1.6, "5_card": dur - 1.5 };
  for (const [name, t] of Object.entries(shots)){ await w.TM.renderFrame(t); fs.writeFileSync(out + "/" + name + ".png", storyReal.toBuffer("image/png")); console.log("wrote", name, t.toFixed(1)); }
  process.exit(0);
})().catch(e => { console.log("CRASH", e); process.exit(1); });

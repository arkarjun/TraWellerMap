const { JSDOM } = require("jsdom");
const fs = require("fs");
const html = fs.readFileSync(__dirname + "/../mob/index.html", "utf8")
  .replace(/<script src="[^"]+"><\/script>/g, "");   // CDN libs stubbed below
let fail = 0; function ok(c, m){ if (!c){ console.log("FAIL:", m); fail++; } else console.log("ok  :", m); }
const errors = [];
const dom = new JSDOM(html, { runScripts: "outside-only", pretendToBeVisual: true, url: "https://example.test/travel-map/mob/" });
const w = dom.window;
w.addEventListener("error", e => errors.push(e.message));
const realST = w.setTimeout.bind(w); w.setTimeout = (f, ms) => realST(f, 0);

// ---- stubs ----
const calls = { layout: [], paint: [], terrain: [], setData: {}, jump: 0, markers: 0, project: 0 };
class Evented { constructor(){ this.h = {}; } on(e, f){ (this.h[e] = this.h[e] || []).push(f); } once(e, f){ const g = (...a) => { this.h[e] = this.h[e].filter(x => x !== g); f(...a); }; this.on(e, g); } fire(e, a){ (this.h[e] || []).slice().forEach(f => f(a)); } }
const canvasEl = w.document.createElement("canvas"); canvasEl.width = 1080; canvasEl.height = 1920;
class MockMap extends Evented {
  constructor(o){ super(); this.o = o; this.sources = {}; this.styleSources = o.style.sources; this.terrain = null;
    Object.keys(o.style.sources).forEach(k => this.sources[k] = { setData: d => { calls.setData[k] = d; } });
    realST(() => this.fire("load"), 0); this.isMain = o.container === "map"; }
  addControl(){} getSource(id){ return this.sources[id]; } isStyleLoaded(){ return true; }
  setLayoutProperty(l, p, v){ calls.layout.push([l, p, v]); } setPaintProperty(l, p, v){ calls.paint.push([l, p, v]); }
  resize(){} setTerrain(t){ calls.terrain.push(t); } jumpTo(){ calls.jump++; } easeTo(){} fitBounds(){}
  getCanvas(){ return canvasEl; } project(){ calls.project++; return { x: 540, y: 960 }; } redraw(){} triggerRepaint(){ realST(() => this.fire("idle"), 0); }
  cameraForBounds(b){ return { center: { lng: (b[0][0] + b[1][0]) / 2, lat: (b[0][1] + b[1][1]) / 2 }, zoom: 5 }; }
}
w.maplibregl = { Map: MockMap, NavigationControl: class {}, Marker: class { constructor(){ calls.markers++; } setLngLat(){ return this; } addTo(){ return this; } remove(){} },
  LngLatBounds: class { constructor(a){ this.p = [a]; } extend(p){ this.p.push(p); return this; } } };
let gifTick = 0;
const ctx = new Proxy({}, { get: (t, k) => k === "measureText" ? () => ({ width: 100 }) : k === "getImageData" ? (x, y, W, H) => { const d = new Uint8ClampedArray(W * H * 4); for (let i = 0; i < d.length; i += 4){ d[i] = (i >> 4) & 255; d[i + 1] = 80; d[i + 2] = (gifTick++ & 1) ? 200 : 100; d[i + 3] = 255; } return { data: d }; } : k === "createLinearGradient" || k === "createRadialGradient" ? () => ({ addColorStop(){} }) : (t[k] !== undefined ? t[k] : () => {}), set: (t, k, v) => { t[k] = v; return true; } });
w.HTMLCanvasElement.prototype.getContext = function(){ return ctx; };
w.HTMLCanvasElement.prototype.toDataURL = function(){ return "data:image/jpeg;base64,AAAA"; };
w.HTMLCanvasElement.prototype.captureStream = function(){ return {}; };
w.html2canvas = () => Promise.resolve(canvasEl);
let nom = 0;
w.fetch = (url) => {
  if (/datameet/.test(url)) return Promise.resolve({ ok: true, json: () => Promise.resolve({ type: "FeatureCollection", features: [{ type: "Feature", properties: {}, geometry: { type: "LineString", coordinates: [[68, 8], [97, 35]] } }] }) });
  if (/nominatim.*reverse/.test(url)){ nom++; const m = url.match(/lat=([-\d.]+)&lon=([-\d.]+)/); const lat = +m[1], lon = +m[2];
    const city = Math.abs(lat - 12.95) < 0.2 ? "Bengaluru" : "City" + nom; return Promise.resolve({ ok: true, json: () => Promise.resolve({ lat: String(lat), lon: String(lon), display_name: city + ", X", address: { city } }) }); }
  if (/nominatim.*search/.test(url)) return Promise.resolve({ ok: true, json: () => Promise.resolve([{ lat: "28.61", lon: "77.2", display_name: "Delhi, India" }]) });
  return Promise.reject(new Error("unexpected fetch " + url));
};
w.eval([...fs.readFileSync(__dirname + "/../mob/index.html", "utf8").matchAll(/<script>\n([\s\S]*?)<\/script>/g)].map(m => m[1]).join("\n"));

const $ = id => w.document.getElementById(id);
const wait = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  await wait(30);
  ok($("basemapSel").options.length === 23, "23 base maps in the selector");
  ok($("basemapSel").querySelectorAll("optgroup").length === 4, "grouped into 4 optgroups");
  ok($("modeIn").options.length === 8, "mode select has 7 modes + placeholder");
  ok($("openStoryBtn").disabled, "Next disabled with no stops");
  ok(/Re:Earth Papers/.test($("attributionBarText").innerHTML) && /OpenStreetMap/.test($("attributionBarText").innerHTML), "attribution bar populated");

  // base map + terrain
  $("basemapSel").value = "paint-sumi"; $("basemapSel").dispatchEvent(new w.Event("change"));
  await wait(10);
  ok(calls.layout.filter(c => c[0] === "b-paint-sumi" && c[2] === "visible").length === 1 && calls.layout.filter(c => c[2] === "visible" && /^b-/.test(c[0])).length === 1, "only chosen base layer visible");
  $("basemapSel").value = "esri"; $("basemapSel").dispatchEvent(new w.Event("change"));
  ok(/Esri/.test($("attributionBarText").innerHTML), "attribution adds Esri credit");
  $("terrainChk").checked = true; $("terrainChk").dispatchEvent(new w.Event("change")); await wait(10);
  ok(calls.terrain.some(t => t && t.source === "dem") && /Terrain/.test($("attributionBarText").innerHTML), "terrain on + credited");

  // start flow
  ok(!$("startModal").hidden && /TraWeller Map/.test($("startTitle").textContent), "start modal visible at load, branded");
  ok(/TraWeller Map/.test(w.document.title) && !/Schemify/.test(w.document.documentElement.outerHTML), "branding is TraWeller Map, no Schemify mention");
  $("startManual").click(); ok($("startModal").hidden && $("importView").hidden, "Enter manually shows the manual editor");

  // manual stops: place, mode, date
  $("placeInput").value = "12.9716, 77.5946"; $("dateIn").value = "2026-03-10"; $("addBtn").click(); await wait(20);
  $("placeInput").value = "28.6139, 77.2090"; $("modeIn").value = "flight"; $("dateIn").value = "2026-03-05"; $("addBtn").click(); await wait(20);
  const rows = () => w.document.querySelectorAll("#waypointList .stopRow");
  ok(rows().length === 2, "two manual stops listed");
  ok(rows()[0].querySelector(".rowDate").value === "2026-03-05" && rows()[1].querySelector(".rowDate").value === "2026-03-10", "stops sorted by date");
  ok(rows()[1].querySelector(".rowMode") && rows()[1].querySelector(".rowMode").value === "flight" || rows()[1].querySelector(".rowMode").value === "car", "row has mode select: " + rows()[1].querySelector(".rowMode").value);
  rows()[1].querySelector(".rowMode").value = "flight"; rows()[1].querySelector(".rowMode").dispatchEvent(new w.Event("change"));
  ok(calls.setData.legs && calls.setData.legs.features.length === 1 && calls.setData.legs.features[0].properties.dash === "dash", "flight leg drawn dashed");
  ok($("openStoryBtn").disabled === false, "Next enabled with 1 leg");
  $("placeInput").value = "Delhi"; $("modeIn").value = ""; $("addBtn").click(); await wait(20);
  ok(/mode of arrival/i.test($("status").textContent) && rows().length === 2, "mode required for non-first stop");
  $("dateIn").value = ""; $("modeIn").value = "bus"; $("addBtn").click(); await wait(20);
  ok(/date/i.test($("status").textContent), "date required");
  $("dateIn").value = "2026-04-01"; $("placeInput").value = "Delhi"; $("addBtn").click(); await wait(30);
  ok(rows().length === 3, "named place added via geocode");
  // manual story uses dates
  $("openStoryBtn").click(); await wait(100);
  ok(!$("storyModal").hidden, "studio opens from manual");
  ok(w.TM.duration() > 5, "manual story duration ok");
  ok(!$("stepLayout").hidden && $("stepRecord").hidden, "studio opens on layout step");
  $("toRecordBtn").click();
  ok($("stepLayout").hidden && !$("stepRecord").hidden && /Record/.test($("studioStepLabel").textContent), "Next moves to record step");
  $("toLayoutBtn").click();
  ok(!$("stepLayout").hidden && $("stepRecord").hidden, "Back returns to layout step");
  $("storyBack").click(); await wait(80); ok($("storyModal").hidden, "back from studio");
  $("clearBtn").click();
  ok($("openStoryBtn").disabled, "Next disabled after clear");

  // Timeline flow
  $("changeSrc").click(); ok(!$("startModal").hidden, "Change source reopens start modal");
  $("startTimeline").click(); ok(!$("importView").hidden && $("startModal").hidden, "Import Timeline shows import view");
  ok($("tlGo").disabled, "Next disabled before import");
  $("tlSample").click(); await wait(300);
  ok(!$("tlOptions").hidden && $("tlYear").value === "2026", "options visible, year preselected");
  ok(/Synthetic sample/.test($("tlInfo").innerHTML) && /GPS glitch/.test($("tlInfo").innerHTML) && /Home hidden/.test($("tlInfo").innerHTML), "info: synthetic + glitch + home hidden");
  await wait(600);
  ok($("tlGo").disabled === false && $("tlSkip").hidden, "Next enabled after naming");
  const n0 = (await (async () => { $("tlWalk").checked = true; $("tlWalk").dispatchEvent(new w.Event("change")); await wait(300); return 1; })());
  $("tlWalk").checked = false; $("tlWalk").dispatchEvent(new w.Event("change")); await wait(800);
  ok($("tlGo").disabled === false, "Next enabled again after re-import");

  // studio
  $("tlGo").click(); await wait(150);
  ok($("importView").hidden && $("waypointList").children.length > 50 && /Imported/.test($("storyHint").textContent), "import hands off to editable waypoint list");
  ok(!!w.document.querySelector("#waypointList .zoomTo") && !!w.document.querySelector("#waypointList .insertAfter"), "each imported row has zoom + insert actions");
  $("openStoryBtn").click(); await wait(150);
  ok(!$("storyModal").hidden && $("storyLoading").hidden, "studio open and ready");
  const dur = w.TM.duration(); ok(dur > 20, "story duration " + dur.toFixed(1) + "s");
  ok(calls.jump > 0 && calls.setData["s-done"] !== undefined, "map seeked at open");
  $("spScrub").value = (dur * 0.5).toFixed(2); $("spScrub").dispatchEvent(new w.Event("input")); await wait(10);
  ok(/\d:\d\d \/ \d:\d\d/.test($("spTime").textContent), "scrub updates time: " + $("spTime").textContent);
  ok(calls.setData["s-done"].features.length > 0 && calls.project > 0, "mid-story: completed routes + head projected");
  $("spScrub").value = (dur - 0.05).toFixed(2); $("spScrub").dispatchEvent(new w.Event("input"));
  ok(calls.setData["s-done"].features.length > 50, "end: all routes shown (" + calls.setData["s-done"].features.length + ")");
  $("spTerrain").checked = false; $("spTerrain").dispatchEvent(new w.Event("change"));
  ok(calls.terrain[calls.terrain.length - 1] === null, "story terrain off -> setTerrain(null)");
  const du = await w.TM.renderFrame(3); ok(/^data:image\/jpeg/.test(du), "renderFrame returns JPEG data URL");

  // India boundary in studio
  $("indiaBoundaryChk").checked = true; $("indiaBoundaryChk").dispatchEvent(new w.Event("change")); await wait(50);
  ok(calls.setData.india && calls.setData.india.features && calls.layout.some(c => c[0] === "india-line" && c[2] === "visible"), "India boundary drawn in studio");

  // text overlays + brand
  ok(w.document.querySelectorAll("#txList li").length === 1 && /TraWeller Map brand text/.test($("txList").textContent), "brand text listed, locked, labelled");
  w.document.querySelector("#txList li button").click();
  ok(!$("txEditor").hidden && $("txText").disabled && $("txText").value === "TraWeller Map \u2764\uFE0F (labs.geominds.in/TraWellerMap)" && $("txDel").hidden, "brand text: not editable, not deletable");
  $("txSize").value = 50; $("txSize").dispatchEvent(new w.Event("input")); $("txColor").value = "#ffcc00"; $("txColor").dispatchEvent(new w.Event("input")); $("txFont").value = "serif"; $("txFont").dispatchEvent(new w.Event("change"));
  $("txU").click(); ok($("txU").getAttribute("aria-pressed") === "true", "brand style options work");
  $("txAdd").click(); ok(w.document.querySelectorAll("#txList li").length === 2 && $("txText").value === "Your text", "add text");
  $("txText").value = "Summer trip"; $("txText").dispatchEvent(new w.Event("input"));
  $("txB").click(); $("txI").click(); $("txX").value = 20; $("txX").dispatchEvent(new w.Event("input")); $("txY").value = 30; $("txY").dispatchEvent(new w.Event("input"));
  ok(/Summer trip/.test($("txList").textContent), "text label updates in list");
  ok($("txGuide").style.display === "block" && parseFloat($("txGuide").style.left) >= 0, "selection guide shown");
  // drag
  const cv = $("storyCanvas"); cv.getBoundingClientRect = () => ({ left: 0, top: 0, width: 540, height: 960 });
  const ev = (t, x, y) => { const e = new w.MouseEvent(t, { clientX: x, clientY: y, bubbles: true }); e.pointerId = 1; return e; };
  const bx = $("txGuide"); const gx = parseFloat(bx.style.left) / 100 * 540 + 5, gy = parseFloat(bx.style.top) / 100 * 960 + 5;
  $("storyStage").dispatchEvent(ev("pointerdown", gx, gy)); $("storyStage").dispatchEvent(ev("pointermove", gx + 100, gy + 200)); $("storyStage").dispatchEvent(ev("pointerup", gx + 100, gy + 200));
  ok(Math.abs(parseFloat($("txX").value) - 20 - 100 / 540 * 100) < 3 && Math.abs(parseFloat($("txY").value) - 30 - 200 / 960 * 100) < 3, "drag moves text: x=" + $("txX").value + " y=" + $("txY").value);
  const cb = w.document.querySelector("#txList li input[type=checkbox]"); cb.checked = false; cb.dispatchEvent(new w.Event("change"));
  ok($("txGuide").style.display === "none", "toggle off hides text + guide");
  cb.checked = true; cb.dispatchEvent(new w.Event("change"));
  // static image export
  let pngBlob = null; w.HTMLCanvasElement.prototype.toBlob = function(cbk){ cbk(new w.Blob(["PNG"], { type: "image/png" })); };
  const origC = w.URL.createObjectURL; w.URL.revokeObjectURL = () => {}; w.URL.createObjectURL = b => { if (b.type === "image/png") pngBlob = b; return "blob:x"; };
  $("toRecordBtn").click();
  ok($("spSpeed").options.length === 5 && $("spSpeed").value === "1", "speed dropdown present, defaults to 1x");
  $("spSpeed").value = "2"; $("spSpeed").dispatchEvent(new w.Event("change")); ok($("spSpeed").value === "2", "speed dropdown selectable");
  $("exFormat").value = "image"; $("exFormat").dispatchEvent(new w.Event("change")); ok(!$("optImg").hidden && $("optGif").hidden && /PNG/.test($("exGo").textContent), "image format shows image options");
  $("imgWhich").value = "final"; $("exGo").click(); await wait(100); ok(pngBlob && /traweller-map\.png/.test($("spStatus").textContent), "PNG exported");

  // story json round-trip (includes overlays)
  let blobText = null; w.URL.createObjectURL = b => { blobText = b; return "blob:x"; }; w.URL.revokeObjectURL = () => {}; w.HTMLAnchorElement.prototype.click = function(){};
  $("spJson").click(); await wait(10);
  ok(blobText && blobText.size > 1000, "story JSON generated (" + (blobText && blobText.size) + " bytes)");
  const txt = await new Promise(r => { const fr = new w.FileReader(); fr.onload = () => r(fr.result); fr.readAsText(blobText); });
  const sj = JSON.parse(txt); ok(sj.version === 2 && sj.trips.length > 50 && !txt.includes("12.9352"), "JSON has trips and no exact home");
  ok(sj.overlays.texts.length === 1 && sj.overlays.texts[0].text === "Summer trip" && sj.overlays.brand.size === 50 && sj.style.india === true, "JSON carries text overlays, brand style and boundary flag");
  w.TM.loadStory(sj); const d2 = await w.TM.prepare(); ok(d2 > 20, "loadStory + prepare OK (" + d2.toFixed(1) + "s)");
  ok(!$("storyModal").hidden, "studio open before Esc");
  ok(/Back to editor/.test($("storyBack").textContent), "visible Back to editor button present");
  w.document.dispatchEvent(new w.KeyboardEvent("keydown", { key: "Escape" })); await wait(100); ok($("storyModal").hidden, "Escape closes studio (via history back)");
  $("tlGo").click(); await wait(300); $("openStoryBtn").click(); await wait(150); ok(!$("storyModal").hidden, "reopen studio");
  $("storyBack").click(); await wait(100); ok($("storyModal").hidden, "Back button closes studio");
  $("tlGo").click(); await wait(300); $("openStoryBtn").click(); await wait(150); w.dispatchEvent(new w.PopStateEvent("popstate")); await wait(50); ok($("storyModal").hidden, "browser/phone back gesture closes studio");
  $("changeSrc") && $("startManual").click(); $("menuBtn").click(); ok(w.document.body.classList.contains("menuOpen") && $("menuBtn").getAttribute("aria-expanded") === "true", "mobile menu opens"); $("backdrop").click(); ok(!w.document.body.classList.contains("menuOpen"), "backdrop closes menu");
  // GIF export (with text overlays)
  let gifBlob = null; w.URL.createObjectURL = b => { if (b.type === "image/gif") gifBlob = b; return "blob:x"; };
  $("tlGo").click(); await wait(300); $("openStoryBtn").click(); await wait(150); $("toRecordBtn").click(); $("exFormat").value = "gif"; $("exFormat").dispatchEvent(new w.Event("change")); $("spGifSize").value = "270"; $("spGifSpeed").value = "4"; $("exGo").click();
  for (let i = 0; i < 400 && !gifBlob; i++) await wait(50);
  ok(gifBlob && gifBlob.size > 500, "GIF exported (" + (gifBlob && gifBlob.size) + " bytes)");
  const gb = Buffer.from(await new Promise(r => { const fr = new w.FileReader(); fr.onload = () => r(Buffer.from(fr.result)); fr.readAsArrayBuffer(gifBlob); }));
  ok(gb.slice(0, 6).toString() === "GIF89a" && gb[gb.length - 1] === 0x3B && gb.readUInt16LE(6) === 270 && gb.readUInt16LE(8) === 480, "GIF header 270x480 + trailer");
  ok(!$("exGo").disabled && $("spProgWrap").hidden, "GIF UI reset after export");
  $("exGo").click(); await wait(30); $("spGifCancel").click(); await wait(500); ok(/cancel/i.test($("spStatus").textContent) && !$("exGo").disabled, "GIF cancel works");
  $("storyBack").click(); await wait(100);

  // invalid files
  const bad = new w.File(["{not json"], "x.json", { type: "application/json" });
  Object.defineProperty($("tlFile"), "files", { value: [bad], configurable: true }); $("tlFile").dispatchEvent(new w.Event("change")); await wait(50);
  ok(/valid JSON/.test($("status").textContent), "invalid JSON message");
  const rec = new w.File([JSON.stringify({ locations: [] })], "Records.json", { type: "application/json" });
  Object.defineProperty($("tlFile"), "files", { value: [rec], configurable: true }); $("tlFile").dispatchEvent(new w.Event("change")); await wait(50);
  ok(/Records\.json/.test($("status").textContent), "Records.json guidance shown");

  ok(errors.length === 0, "no uncaught errors " + errors.join("|"));
  console.log(fail ? "\n" + fail + " FAILED" : "\nALL PASSED"); process.exit(fail ? 1 : 0);
})().catch(e => { console.log("CRASH", e); process.exit(1); });

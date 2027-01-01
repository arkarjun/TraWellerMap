/* TraWeller Map - MapLibre app: start flow, manual stops / Timeline import, studio (preview, text overlays, video / GIF / image export). */
(function(){
"use strict";
var TL = window.TMLogic, MODES = TL.MODES;
var MODE_ICONS = {};
Object.keys(MODES).forEach(function(k){ var img = new Image(); img.src = MODES[k].icon; MODE_ICONS[k] = img; });
function drawModeIcon(x, mode, cx, cy, size){
  var img = MODE_ICONS[mode]; if (!img || !img.complete || !img.naturalWidth) return;
  x.drawImage(img, cx - size / 2, cy - size / 2, size, size);
}
function $(id){ return document.getElementById(id); }
function esc(s){ return String(s == null ? "" : s).replace(/[&<>"']/g, function(c){ return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
function sleep(ms){ return new Promise(function(r){ setTimeout(r, ms); }); }
function setStatus(msg, isErr){ var el = $("status"); el.textContent = msg || ""; el.className = isErr ? "error" : ""; var im = $("impStatus"); im.textContent = msg || ""; im.className = "hint" + (isErr ? " warn" : ""); }

// ---------------------------------------------------------------- basemaps (23)
var REP = "https://papers.reearth.land";
function repStyle(id, label, group, maxzoom){ return { id: id, label: label, group: group, tiles: [REP + "/styles/" + id + "/tile/{z}/{x}/{y}.webp"], tileSize: 512, maxzoom: maxzoom || 22, credit: "" }; }
function repImg(id, path, label, ext, maxzoom, credit){ return { id: id, label: label, group: "Imagery & terrain", tiles: [REP + "/" + path + "/{z}/{x}/{y}." + ext], tileSize: 256, maxzoom: maxzoom, credit: credit || "" }; }
var BASEMAPS = [
  { id: "osm", label: "OSM Standard", group: "Standard", tiles: ["https://tile.openstreetmap.org/{z}/{x}/{y}.png"], tileSize: 256, maxzoom: 19, credit: "" },
  repStyle("papers-light", "Papers Light", "Standard"),
  repStyle("papers-dark", "Papers Dark", "Standard"),
  repStyle("protomaps-light", "Protomaps Light", "Protomaps"),
  repStyle("protomaps-dark", "Protomaps Dark", "Protomaps"),
  repStyle("protomaps-white", "Protomaps White", "Protomaps"),
  repStyle("protomaps-black", "Protomaps Black", "Protomaps"),
  repStyle("protomaps-grayscale", "Protomaps Grayscale", "Protomaps"),
  repStyle("paint-pencil-sketch", "Paint: Pencil Sketch", "Paint", 20),
  repStyle("paint-pixel-art", "Paint: Pixel Art", "Paint"),
  repStyle("paint-sumi", "Paint: Sumi", "Paint"),
  repStyle("paint-voltage", "Paint: Voltage", "Paint"),
  repStyle("paint-wash", "Paint: Wash", "Paint"),
  repImg("watercolor", "watercolor", "Stamen Watercolor", "jpg", 18, "Stamen Watercolor"),
  { id: "opentopo", label: "OpenTopoMap", group: "Imagery & terrain", tiles: ["https://a.tile.opentopomap.org/{z}/{x}/{y}.png", "https://b.tile.opentopomap.org/{z}/{x}/{y}.png", "https://c.tile.opentopomap.org/{z}/{x}/{y}.png"], tileSize: 256, maxzoom: 17, credit: "OpenTopoMap (CC-BY-SA), SRTM" },
  { id: "esri", label: "Satellite (Esri)", group: "Imagery & terrain", tiles: ["https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}"], tileSize: 256, maxzoom: 19, credit: "Imagery \u00A9 Esri, Maxar, Earthstar Geographics" },
  repImg("worldcover", "esa_worldcover_2021", "ESA WorldCover 2021", "webp", 13, "ESA WorldCover 2021"),
  repImg("blackmarble", "blackmarble", "Black Marble (Night Lights)", "webp", 8, "NASA Black Marble 2016"),
  repImg("ne1", "ne1", "Natural Earth I", "webp", 6, "Natural Earth"),
  repImg("ne2", "ne2", "Natural Earth II", "webp", 6, "Natural Earth"),
  repImg("hypso", "hypso", "Hypsometric Tint", "webp", 6, "Natural Earth"),
  repImg("grayearth", "grayearth", "Gray Earth", "webp", 6, "Natural Earth"),
  repImg("oceanbottom", "oceanbottom", "Ocean Bottom", "webp", 5, "Natural Earth / CleanTOPO2")
];
function baseById(id){ for (var i = 0; i < BASEMAPS.length; i++) if (BASEMAPS[i].id === id) return BASEMAPS[i]; return BASEMAPS[0]; }
function fillBaseSelect(sel, current){
  var groups = {}, order = [];
  BASEMAPS.forEach(function(b){ if (!groups[b.group]){ groups[b.group] = document.createElement("optgroup"); groups[b.group].label = b.group; order.push(b.group); } var o = document.createElement("option"); o.value = b.id; o.textContent = b.label; groups[b.group].appendChild(o); });
  sel.innerHTML = ""; order.forEach(function(g){ sel.appendChild(groups[g]); }); sel.value = current;
}

var EMPTY = { type: "FeatureCollection", features: [] };
var DEM = { type: "raster-dem", tiles: ["https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png"], tileSize: 256, maxzoom: 15, encoding: "terrarium" };
var WIDTH = function(a, b, c){ return ["interpolate", ["linear"], ["zoom"], 2, a, 6, b, 10, c]; };

function buildStyle(kind, activeId){
  var sources = { dem: DEM }, layers = [{ id: "bg", type: "background", paint: { "background-color": "#0b0d12" } }];
  BASEMAPS.forEach(function(b){
    sources["b-" + b.id] = { type: "raster", tiles: b.tiles, tileSize: b.tileSize, maxzoom: b.maxzoom };
    layers.push({ id: "b-" + b.id, type: "raster", source: "b-" + b.id, layout: { visibility: b.id === activeId ? "visible" : "none" }, paint: { "raster-fade-duration": 0 } });
  });
  layers.push({ id: "hill", type: "hillshade", source: "dem", layout: { visibility: "none" }, paint: { "hillshade-exaggeration": 0.55, "hillshade-shadow-color": "#000000", "hillshade-highlight-color": "#ffffff", "hillshade-accent-color": "#000000" } });
  var round = { "line-cap": "round", "line-join": "round" };
  if (kind === "main"){
    sources.legs = { type: "geojson", data: EMPTY };
    ["solid", "dash", "dot"].forEach(function(k){
      var p = { "line-color": ["get", "color"], "line-width": 3, "line-opacity": 0.9 };
      if (k === "dash") p["line-dasharray"] = [2, 2]; if (k === "dot") p["line-dasharray"] = [0.5, 2];
      layers.push({ id: "legs-" + k, type: "line", source: "legs", filter: ["==", ["get", "dash"], k], layout: round, paint: p });
    });
  } else {
    sources["s-done"] = { type: "geojson", data: EMPTY }; sources["s-active"] = { type: "geojson", data: EMPTY }; sources.india = { type: "geojson", data: EMPTY };
    layers.push({ id: "india-line", type: "line", source: "india", layout: { visibility: "none", "line-join": "round" }, paint: { "line-color": "#ff9f1c", "line-width": 3, "line-opacity": 0.95 } });
    layers.push({ id: "done-glow", type: "line", source: "s-done", layout: round, paint: { "line-color": ["get", "color"], "line-width": WIDTH(6, 10, 18), "line-blur": 7, "line-opacity": 0.3 } });
    layers.push({ id: "done-core", type: "line", source: "s-done", layout: round, paint: { "line-color": ["get", "color"], "line-width": WIDTH(1.6, 2.4, 4), "line-opacity": 0.9 } });
    layers.push({ id: "active-glow", type: "line", source: "s-active", layout: round, paint: { "line-color": ["get", "color"], "line-width": WIDTH(12, 20, 34), "line-blur": 10, "line-opacity": 0.6 } });
    layers.push({ id: "active-core", type: "line", source: "s-active", layout: round, paint: { "line-color": ["get", "color"], "line-width": WIDTH(3, 4.5, 7), "line-opacity": 1 } });
    layers.push({ id: "active-hot", type: "line", source: "s-active", layout: round, paint: { "line-color": "#ffffff", "line-width": WIDTH(1, 1.6, 2.6), "line-opacity": 0.85 } });
  }
  return { version: 8, sources: sources, layers: layers };
}
function setBaseVisibility(m, id){ BASEMAPS.forEach(function(b){ m.setLayoutProperty("b-" + b.id, "visibility", b.id === id ? "visible" : "none"); }); }

// ---------------------------------------------------------------- main map
var state = { base: "esri", terrain: false };
var map = new maplibregl.Map({ container: "map", style: buildStyle("main", state.base), center: [78.9, 20.5], zoom: 3.8, attributionControl: false, preserveDrawingBuffer: true, maxPitch: 80 });
map.addControl(new maplibregl.NavigationControl({ visualizePitch: true }), "top-right");
var mapReady = false, pending = [];
map.on("load", function(){ mapReady = true; pending.splice(0).forEach(function(f){ f(); }); });
function whenReady(f){ if (mapReady) f(); else pending.push(f); }
var tileErrAt = 0;
map.on("error", function(e){ var now = Date.now(); if (now - tileErrAt > 4000 && e && e.error && /tile|fetch|load/i.test(String(e.error.message || e.error))){ tileErrAt = now; setStatus("Some map tiles failed to load - check your connection or try another base map.", true); } });

fillBaseSelect($("basemapSel"), state.base);
function modeOptions(first){ return '<option value="">' + first + "</option>" + Object.keys(MODES).map(function(k){ return '<option value="' + k + '">' + MODES[k].emoji + " " + MODES[k].label + "</option>"; }).join(""); }
$("modeIn").innerHTML = modeOptions("Mode of arrival...");
function todayISO(){ var d = new Date(), m = d.getMonth() + 1, dd = d.getDate(); return d.getFullYear() + "-" + (m < 10 ? "0" : "") + m + "-" + (dd < 10 ? "0" : "") + dd; }
$("dateIn").value = todayISO();

// ---------------------------------------------------------------- attribution bar
var ATTR_BASE = '\u00A9 <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> contributors &middot; <a href="https://papers.reearth.land/attribution" target="_blank" rel="noopener">Re:Earth Papers</a> &middot; geocoding via Nominatim';
function attrHtml(baseId, terrain, boundary){
  var b = baseById(baseId), parts = [];
  if (b.credit) parts.push(esc(b.credit));
  if (terrain) parts.push("Terrain: Mapzen / AWS Terrain Tiles");
  if (boundary) parts.push('India boundary: <a href="https://github.com/datameet/maps" target="_blank" rel="noopener">DataMeet</a>');
  return ATTR_BASE + (parts.length ? " &middot; " + parts.join(" &middot; ") : "");
}
function updateAttributionBar(){ $("attributionBarText").innerHTML = attrHtml(state.base, state.terrain, false); }
function plain(html){ var d = document.createElement("div"); d.innerHTML = html; return d.textContent.replace(/\s+/g, " ").trim(); }
function storyAttribution(){ return storyAttr || plain(attrHtml(st.base, st.terrain, st.india)); }

// ---------------------------------------------------------------- base map + terrain controls
function applyTerrainMain(on){
  whenReady(function(){
    state.terrain = on;
    map.setLayoutProperty("hill", "visibility", on ? "visible" : "none");
    if (on){ map.setTerrain({ source: "dem", exaggeration: 1.5 }); map.easeTo({ pitch: 55, duration: 700 }); }
    else { map.setTerrain(null); map.easeTo({ pitch: 0, bearing: 0, duration: 500 }); }
    updateAttributionBar();
  });
}
$("basemapSel").addEventListener("change", function(e){ state.base = e.target.value; whenReady(function(){ setBaseVisibility(map, state.base); }); updateAttributionBar(); });
$("terrainChk").addEventListener("change", function(e){ applyTerrainMain(e.target.checked); });
applyTerrainMain(true);

// ---------------------------------------------------------------- geocoding
var lastNominatim = 0;
function nominatim(path){
  var wait = Math.max(0, 1100 - (Date.now() - lastNominatim)); lastNominatim = Date.now() + wait;
  return sleep(wait).then(function(){ return fetch("https://nominatim.openstreetmap.org/" + path, { headers: { "Accept-Language": "en" } }); })
    .then(function(r){ if (!r.ok) throw new Error("Nominatim request failed (" + r.status + ")"); return r.json(); });
}
function geocode(q){
  return nominatim("search?format=json&limit=1&q=" + encodeURIComponent(q)).then(function(res){
    if (!res.length) throw new Error("No match found for \"" + q + "\"");
    return { lat: parseFloat(res[0].lat), lon: parseFloat(res[0].lon), label: res[0].display_name.split(",")[0] };
  });
}
function reverseName(lat, lon){
  return nominatim("reverse?format=json&lat=" + lat + "&lon=" + lon).then(function(r){ return (r && r.display_name) ? r.display_name.split(",")[0] : "Point"; }).catch(function(){ return "Point"; });
}

// ---------------------------------------------------------------- manual stops (place, mode of arrival, date)
var waypoints = [], markers = [], clickModeOn = false, source = "manual";
function dateMs(d){ var t = d ? Date.parse(d + "T12:00:00") : NaN; return isNaN(t) ? null : t; }
function msToISO(ms){ if (ms == null) return todayISO(); var d = new Date(ms), m = d.getMonth() + 1, dd = d.getDate(); return d.getFullYear() + "-" + (m < 10 ? "0" : "") + m + "-" + (dd < 10 ? "0" : "") + dd; }
function sortWaypoints(){
  waypoints.forEach(function(w, i){ w._o = w._o == null ? i : w._o; });
  waypoints.sort(function(a, b){ return a.date < b.date ? -1 : a.date > b.date ? 1 : a._o - b._o; });
  waypoints.forEach(function(w, i){ if (i > 0 && !w.modeIn) w.modeIn = "car"; });
}
var orderSeq = 0;
function addWaypoint(lat, lon, name, modeIn, date){ waypoints.push({ lat: lat, lon: lon, name: name, modeIn: modeIn || null, date: date || todayISO(), _o: orderSeq++ }); sortWaypoints(); renderAll(); }
function removeWaypoint(i){ waypoints.splice(i, 1); sortWaypoints(); renderAll(); }
function legLine(a, b, mode){ var A = [a.lon, a.lat], B = [b.lon, b.lat]; return mode.curved ? TL.greatCircle(A, B, 48) : [A, B]; }
function timelineToWaypoints(trips){
  var wps = [];
  if (!trips || !trips.length) return wps;
  var first = trips[0].line[0];
  wps.push({ lat: first[1], lon: first[0], name: trips[0].fromName || "Start", modeIn: null, date: msToISO(trips[0].start), _o: 0 });
  trips.forEach(function(t, i){
    var last = t.line[t.line.length - 1];
    wps.push({ lat: last[1], lon: last[0], name: t.toName || "Stop " + (i + 2), modeIn: t.mode, date: msToISO(t.end), _o: i + 1 });
  });
  return wps;
}
function manualTrips(){
  var out = [];
  for (var i = 1; i < waypoints.length; i++){
    var a = waypoints[i - 1], b = waypoints[i], key = b.modeIn || "car", mode = MODES[key];
    var line = mode.curved ? TL.greatCircle([a.lon, a.lat], [b.lon, b.lat], 64) : [[a.lon, a.lat], [b.lon, b.lat]];
    out.push({ mode: key, start: dateMs(a.date), end: dateMs(b.date), line: line, km: TL.pathKm(line), fromName: a.name, toName: b.name });
  }
  return out;
}
function pinEl(i, name){ var el = document.createElement("div"); el.className = "stopPin"; el.innerHTML = '<span class="dot">' + (i + 1) + '</span><span class="placeLabel">' + esc(name) + "</span>"; return el; }
function iconEl(mode){ var el = document.createElement("img"); el.className = "modeMarker"; el.src = mode.icon; el.alt = mode.label; return el; }
function renderAll(){
  markers.forEach(function(m){ m.remove(); }); markers = [];
  var feats = [], pts = [];
  waypoints.forEach(function(wp, i){
    pts.push([wp.lon, wp.lat]);
    markers.push(new maplibregl.Marker({ element: pinEl(i, wp.name), anchor: "center" }).setLngLat([wp.lon, wp.lat]).addTo(map));
  });
  for (var i = 1; i < waypoints.length; i++){
    var a = waypoints[i - 1], b = waypoints[i], mode = MODES[b.modeIn] || MODES.car, line = legLine(a, b, mode);
    feats.push({ type: "Feature", properties: { color: mode.color, dash: mode.dash }, geometry: { type: "LineString", coordinates: line } });
    var mid = line.length === 2 ? [(line[0][0] + line[1][0]) / 2, (line[0][1] + line[1][1]) / 2] : line[Math.floor(line.length / 2)];
    markers.push(new maplibregl.Marker({ element: iconEl(mode), anchor: "center" }).setLngLat(mid).addTo(map));
  }
  whenReady(function(){ map.getSource("legs").setData({ type: "FeatureCollection", features: feats }); });
  renderList(); renderLegend(); updateStoryButton();
}
function fitPoints(pts, maxZoom){
  var b = new maplibregl.LngLatBounds(pts[0], pts[0]); pts.forEach(function(p){ b.extend(p); });
  map.fitBounds(b, { padding: 60, maxZoom: maxZoom || 10, duration: 700 });
}
function fitAllStops(){ var pts = waypoints.map(function(w){ return [w.lon, w.lat]; }); if (pts.length) fitPoints(pts, 10); }
function renderList(){
  var list = $("waypointList"); $("wpCount").textContent = waypoints.length; list.innerHTML = "";
  waypoints.forEach(function(wp, i){
    var row = document.createElement("div"); row.className = "stopRow";
    var modeSel = i > 0 ? '<select class="rowMode" aria-label="Mode of arrival to ' + esc(wp.name) + '">' + Object.keys(MODES).map(function(k){ return '<option value="' + k + '"' + (wp.modeIn === k ? " selected" : "") + ">" + MODES[k].emoji + " " + MODES[k].label + "</option>"; }).join("") + "</select>" : '<span class="hint" style="flex:1.2">Start</span>';
    row.innerHTML = '<span class="idx">' + (i + 1) + '</span><span class="name"><input type="text" class="rowNameInput" value="' + esc(wp.name) + '" aria-label="Place name for stop ' + (i + 1) + '"><small>' + wp.lat.toFixed(3) + ", " + wp.lon.toFixed(3) + '</small></span><div class="ctl">' + modeSel +
      '<input type="date" class="rowDate" value="' + esc(wp.date) + '" aria-label="Date at ' + esc(wp.name) + '">' +
      '<button class="zoomTo" title="Zoom to this place" aria-label="Zoom to ' + esc(wp.name) + '">Zoom</button>' +
      '<button class="insertAfter" title="Insert a new stop after this one" aria-label="Insert a new stop after ' + esc(wp.name) + '">+ Insert</button>' +
      '<button class="remove" title="Remove stop" aria-label="Remove stop ' + esc(wp.name) + '">&times;</button></div>';
    row.querySelector(".rowNameInput").addEventListener("change", function(e){
      var v = e.target.value.trim(); if (!v){ e.target.value = wp.name; return; }
      wp.name = v; renderAll();
    });
    var ms = row.querySelector(".rowMode"); if (ms) ms.addEventListener("change", function(){ wp.modeIn = ms.value; renderAll(); });
    row.querySelector(".rowDate").addEventListener("change", function(e){ if (!e.target.value){ e.target.value = wp.date; return; } wp.date = e.target.value; sortWaypoints(); renderAll(); });
    row.querySelector(".zoomTo").addEventListener("click", function(){ map.easeTo({ center: [wp.lon, wp.lat], zoom: 14, duration: 900 }); });
    row.querySelector(".insertAfter").addEventListener("click", function(){
      $("dateIn").value = wp.date; $("placeInput").focus();
      setStatus("Add the new stop below - it will slot in right after " + wp.name + ".");
      if (window.innerWidth <= 820){ document.body.classList.add("menuOpen"); $("menuBtn").setAttribute("aria-expanded", "true"); }
      $("placeInput").scrollIntoView({ block: "center", behavior: "smooth" });
    });
    row.querySelector(".remove").addEventListener("click", function(){ removeWaypoint(i); });
    list.appendChild(row);
  });
}
function renderLegend(){
  var used = {}; waypoints.forEach(function(w, i){ if (i > 0 && w.modeIn) used[w.modeIn] = 1; });
  var el = $("legend"), keys = Object.keys(used);
  if (!keys.length){ el.innerHTML = '<span class="hint">Add a second stop to see the legend.</span>'; return; }
  el.innerHTML = keys.map(function(k){ var m = MODES[k]; return '<div class="legendRow"><span class="swatch" style="background:' + m.color + '"></span><img src="' + m.icon + '" alt="" width="18" height="18">' + m.label + "</div>"; }).join("");
}
function parseCoord(txt){ var m = txt.match(/^\s*(-?\d+(\.\d+)?)\s*[,\s]\s*(-?\d+(\.\d+)?)\s*$/); if (!m) return null; var la = +m[1], lo = +m[3]; return (Math.abs(la) <= 90 && Math.abs(lo) <= 180) ? { lat: la, lon: lo } : null; }
function modeAndDate(){
  var mode = $("modeIn").value, date = $("dateIn").value;
  if (!date){ setStatus("Pick a date for this stop.", true); return null; }
  if (waypoints.length && !mode){ setStatus("Pick the mode of arrival for this stop.", true); return null; }
  return { mode: mode, date: date };
}
$("addBtn").addEventListener("click", function(){
  var q = $("placeInput").value.trim(); if (!q){ setStatus("Type a place name or coordinates first.", true); return; }
  var md = modeAndDate(); if (!md) return;
  var c = parseCoord(q);
  setStatus(c ? "Naming the point..." : "Looking up \"" + q + "\"...");
  var pr = c ? reverseName(c.lat, c.lon).then(function(n){ return { lat: c.lat, lon: c.lon, label: n }; }) : geocode(q);
  pr.then(function(r){ addWaypoint(r.lat, r.lon, r.label, md.mode, md.date); $("placeInput").value = ""; setStatus(""); }).catch(function(e){ setStatus(e.message, true); });
});
$("placeInput").addEventListener("keydown", function(e){ if (e.key === "Enter"){ e.preventDefault(); $("addBtn").click(); } });
$("clickModeBtn").addEventListener("click", function(){
  clickModeOn = !clickModeOn; $("clickModeBtn").classList.toggle("active", clickModeOn); $("clickModeBtn").setAttribute("aria-pressed", String(clickModeOn));
  $("clickModeBtn").textContent = "Click-to-add on map: " + (clickModeOn ? "on" : "off"); map.getCanvas().style.cursor = clickModeOn ? "crosshair" : "";
});
map.on("click", function(e){
  if (!clickModeOn) return;
  var md = modeAndDate(); if (!md) return;
  var lat = e.lngLat.lat, lon = e.lngLat.lng; setStatus("Naming the point...");
  reverseName(lat, lon).then(function(n){ addWaypoint(lat, lon, n, md.mode, md.date); setStatus(""); });
});
$("showOnMapBtn").addEventListener("click", fitAllStops);
$("clearBtn").addEventListener("click", function(){ waypoints = []; renderAll(); });

// ---------------------------------------------------------------- Google Timeline import
var tl = { raw: null, imported: [], token: 0, names: {}, sample: false, naming: false };
function cellKey(p){ return Math.round(p[1] / 0.05) + "," + Math.round(p[0] / 0.05); }
function cellCentre(p){ return [Math.round(p[0] / 0.05) * 0.05, Math.round(p[1] / 0.05) * 0.05]; }
function reverseCity(p){
  var c = cellCentre(p);   // only a ~5 km grid cell centre is ever sent, never exact coordinates
  return nominatim("reverse?format=jsonv2&zoom=10&lat=" + c[1].toFixed(2) + "&lon=" + c[0].toFixed(2)).then(function(r){
    var a = (r && r.address) || {};
    var name = a.city || a.town || a.village || a.municipality || a.county || a.state_district || a.state || "";
    return { name: name, pt: (r && r.lat && r.lon) ? [parseFloat(r.lon), parseFloat(r.lat)] : c };
  }).catch(function(){ return { name: "", pt: c }; });
}
function setTlInfo(html, warn){ var el = $("tlInfo"); el.innerHTML = html || ""; el.className = "hint" + (warn ? " warn" : ""); }
function loadTimelineObject(json, isSample){
  var parsed = TL.parseTimeline(json);
  tl.raw = parsed; tl.sample = !!isSample;
  var years = {}; parsed.trips.forEach(function(t){ if (t.start != null) years[new Date(t.start).getFullYear()] = 1; });
  var ys = Object.keys(years).sort().reverse(), sel = $("tlYear");
  sel.innerHTML = '<option value="all">All years</option>' + ys.map(function(y){ return '<option value="' + y + '">' + y + "</option>"; }).join("");
  sel.value = ys.length ? ys[0] : "all";
  $("tlOptions").hidden = false;
  return processImport();
}
$("tlFile").addEventListener("change", function(e){
  var f = e.target.files && e.target.files[0]; if (!f) return;
  setStatus("Reading " + f.name + " (stays in your browser)...");
  f.text().then(function(t){ return loadTimelineObject(JSON.parse(t), false); }).catch(function(err){ setStatus(err instanceof SyntaxError ? "That file isn't valid JSON." : err.message, true); });
});
$("tlSample").addEventListener("click", function(){ setStatus("Loading synthetic sample..."); loadTimelineObject(TL.makeSampleTimeline(2026), true).catch(function(err){ setStatus(err.message, true); }); });
["tlYear", "tlWalk", "tlHide"].forEach(function(id){ $(id).addEventListener("change", function(){ processImport().catch(function(err){ setStatus(err.message, true); }); }); });
$("tlClear").addEventListener("click", function(){ tl.token++; tl.naming = false; tl.raw = null; tl.imported = []; tl.sample = false; $("tlOptions").hidden = true; $("tlFile").value = ""; setTlInfo(""); renderImported(); setStatus(""); });

function processImport(){
  if (!tl.raw) return Promise.resolve();
  tl.naming = true; var token = ++tl.token, year = $("tlYear").value, incl = $("tlWalk").checked, hide = $("tlHide").checked;
  var sel = TL.filterTrips(tl.raw.trips, { year: year, includeWalkBike: incl }), cleaned = [], glitches = 0;
  sel.forEach(function(t){ var c = TL.cleanTrip(t); if (c && c.km >= 0.5){ cleaned.push(c); glitches += c.glitches; } });
  if (!cleaned.length){ tl.naming = false; tl.imported = []; renderImported(); setTlInfo("No trips found for these settings.", true); setStatus(""); updateStoryButton(); return Promise.resolve(); }
  var chain = Promise.resolve({ home: null, name: "", pt: null });
  if (hide){
    var home = TL.detectHome(tl.raw.visits);
    if (home){ setStatus("Finding your home city (rounded to ~5 km)..."); chain = reverseCity([home.lon, home.lat]).then(function(c){ return { home: home, name: c.name, pt: c.pt }; }); }
  }
  return chain.then(function(h){
    if (token !== tl.token) return;
    var hidden = 0;
    if (h.home) hidden = TL.hideHome(cleaned, h.home, h.pt, 1.5);
    cleaned.sort(function(a, b){ return (a.start == null ? Infinity : a.start) - (b.start == null ? Infinity : b.start); });
    cleaned.forEach(function(t){ if (t.fromHome) t.fromName = h.name; if (t.toHome) t.toName = h.name; });
    tl.imported = cleaned; renderImported(); updateStoryButton();
    var km = cleaned.reduce(function(s, t){ return s + t.km; }, 0), r = tl.raw.report;
    var msg = (tl.sample ? "<strong>Synthetic sample data.</strong> " : "") + cleaned.length + " trips &middot; " + TL.fmtKm(km) + " km" +
      (glitches ? " &middot; " + glitches + " GPS glitch point" + (glitches > 1 ? "s" : "") + " removed" : "") +
      (r.skippedUnknownType ? " &middot; " + r.skippedUnknownType + " segment(s) with no travel type skipped" : "");
    if (hide && h.home) msg += "<br>Home hidden: " + hidden + " trip(s) start/end at " + esc(h.name || "city level") + " instead of your address.";
    else if (hide) msg += "<br>No home place found in this file - nothing was hidden.";
    setTlInfo(msg, hide && !h.home);
    if (!hide) setTlInfo(msg + "<br><strong>Home is NOT hidden.</strong> Exact start/end points are visible - don't share the result.", true);
    setStatus("");
    startNaming(token);
  });
}
function renderImported(){ updateStoryButton(); }
// Names each trip end at city level (1 request/second to Nominatim, ~5 km cells, cached).
function startNaming(token){
  var need = [], seen = {};
  tl.imported.forEach(function(t){
    [["fromName", "fromHome", t.line[0]], ["toName", "toHome", t.line[t.line.length - 1]]].forEach(function(e){
      if (t[e[1]]) return; var k = cellKey(e[2]); if (!(k in tl.names) && !seen[k]){ seen[k] = 1; need.push({ k: k, p: e[2] }); }
    });
  });
  function apply(){ tl.imported.forEach(function(t){ if (!t.fromHome) t.fromName = tl.names[cellKey(t.line[0])] || ""; if (!t.toHome) t.toName = tl.names[cellKey(t.line[t.line.length - 1])] || ""; }); }
  apply(); tl.naming = true; updateStoryButton();
  var i = 0;
  (function next(){
    if (token !== tl.token){ return; }
    if (i >= need.length){ apply(); tl.naming = false; updateStoryButton(); setStatus(need.length ? "Place names ready." : ""); return; }
    setStatus("Naming places " + (i + 1) + "/" + need.length + "...");
    var n = need[i++];
    reverseCity(n.p).then(function(c){ tl.names[n.k] = c.name; apply(); next(); });
  })();
}

// ---------------------------------------------------------------- story mode
var story = null, sm = null, storyReady = null, override = null, storyAttr = "";
var st = { base: "esri", dark: 25, terrain: true, title: "", india: false };
var cams = [], doneFeats = [], lastDone = -1, tNow = 0, playing = false, lastTs = 0, recording = null, lastInfo = null, speedMul = 1, studioStep = "layout";
var W = 1080, H = 1920, FONT = '-apple-system, "Segoe UI", Roboto, Helvetica, Arial, sans-serif';
fillBaseSelect($("spBase"), st.base);

function storyTripsSource(){ if (override) return override; return source === "timeline" ? tl.imported : manualTrips(); }
function updateStoryButton(){
  var n = Math.max(0, waypoints.length - 1);
  $("openStoryBtn").disabled = n < 1; $("storyBtnMap").disabled = n < 1; $("storyHint").textContent = n < 1 ? "Add at least two stops to continue." : n + " trip" + (n > 1 ? "s" : "") + " ready.";
  var ready = tl.imported.length > 0 && !tl.naming;
  $("tlGo").disabled = !ready; $("tlSkip").hidden = !(tl.imported.length > 0 && tl.naming);
}
function ensureStoryMap(){
  if (storyReady) return storyReady;
  storyReady = new Promise(function(resolve){
    sm = new maplibregl.Map({ container: $("storyMapHost"), style: buildStyle("story", st.base), center: [78.9, 20.5], zoom: 4, interactive: false, attributionControl: false,
      preserveDrawingBuffer: true, pixelRatio: 1, fadeDuration: 0, maxPitch: 80 });
    sm.on("load", function(){ applyStoryLook(); resolve(sm); });
  });
  return storyReady;
}
function applyStoryLook(){
  if (!sm || !sm.isStyleLoaded()) return;
  setBaseVisibility(sm, st.base);
  var d = st.dark / 100;
  BASEMAPS.forEach(function(b){ sm.setPaintProperty("b-" + b.id, "raster-brightness-max", 1 - 0.7 * d); sm.setPaintProperty("b-" + b.id, "raster-saturation", -0.35 * d); });
  sm.setLayoutProperty("hill", "visibility", st.terrain ? "visible" : "none");
  if (st.terrain) sm.setTerrain({ source: "dem", exaggeration: 1.5 }); else sm.setTerrain(null);
  if (st.india && indiaGeo){ sm.getSource("india").setData(indiaGeo); sm.setLayoutProperty("india-line", "visibility", "visible"); } else sm.setLayoutProperty("india-line", "visibility", "none");
}
var indiaGeo = null;
function loadIndia(){
  if (indiaGeo) return Promise.resolve(indiaGeo);
  return fetch("https://raw.githubusercontent.com/datameet/maps/master/Country/india-osm.geojson").then(function(r){ if (!r.ok) throw new Error("boundary fetch failed (" + r.status + ")"); return r.json(); }).then(function(g){ indiaGeo = g; return g; });
}
function bounds(lines){ var w = 1e9, s = 1e9, e = -1e9, n = -1e9; lines.forEach(function(l){ l.forEach(function(p){ w = Math.min(w, p[0]); e = Math.max(e, p[0]); s = Math.min(s, p[1]); n = Math.max(n, p[1]); }); }); return [[w, s], [e, n]]; }
function expand(b, span){ var cx = (b[0][0] + b[1][0]) / 2, cy = (b[0][1] + b[1][1]) / 2, hw = Math.max((b[1][0] - b[0][0]) / 2, span / 2), hh = Math.max((b[1][1] - b[0][1]) / 2, span / 2); return [[cx - hw, cy - hh], [cx + hw, cy + hh]]; }
function camFor(b, pitch, bearing, maxZoom){
  var c = sm.cameraForBounds(b, { padding: { top: 430, bottom: 300, left: 110, right: 110 }, maxZoom: maxZoom });
  var ctr = c && c.center ? (c.center.lng != null ? [c.center.lng, c.center.lat] : c.center) : [(b[0][0] + b[1][0]) / 2, (b[0][1] + b[1][1]) / 2];
  return { c: ctr, z: (c && c.zoom != null ? c.zoom : 3) - (pitch > 0 ? 0.35 : 0), b: bearing, p: pitch };
}
function planCameras(){
  cams = []; var prevBear = 0;
  story.trips.forEach(function(tr){
    var b = bounds([tr.line]); if (tr.local) b = expand(b, 0.3);
    var hd = TL.bearing(tr.line[0], tr.line[tr.line.length - 1]); if (!tr.local) prevBear = hd;
    var pitch = tr.mode === "flight" ? 42 : tr.local ? 50 : 55;
    var cam = camFor(b, pitch, prevBear, tr.local ? 10.5 : 12); cam.t = tr.t0 + 0.25 * tr.dur; cams.push(cam);
  });
  var all = camFor(bounds(story.trips.map(function(t){ return t.line; })), 25, 0, 12); all.z -= 0.2; all.t = story.tEnd + story.finale * 0.9;
  cams.unshift({ c: cams[0].c, z: cams[0].z, b: cams[0].b, p: cams[0].p, t: 0 });
  cams.push(all);
}
function lerp(a, b, s){ return a + (b - a) * s; }
function angLerp(a, b, s){ var d = ((b - a + 540) % 360) - 180; return a + d * s; }
function evalCamera(t){
  if (t <= cams[0].t) return cams[0];
  var last = cams[cams.length - 1]; if (t >= last.t) return last;
  var k = 0; while (k < cams.length - 2 && cams[k + 1].t <= t) k++;
  var A = cams[k], B = cams[k + 1], s = TL.ease((t - A.t) / Math.max(1e-6, B.t - A.t));
  var dist = TL.hav(A.c, B.c), dip = TL.clamp(Math.log2(1 + dist / 300) * 0.6, 0, 2.5);
  return { c: [lerp(A.c[0], B.c[0], s), lerp(A.c[1], B.c[1], s)], z: lerp(A.z, B.z, s) - dip * Math.sin(Math.PI * s), b: angLerp(A.b, B.b, s), p: lerp(A.p, B.p, s) };
}
function prepareStory(){
  var src = storyTripsSource();
  if (!src.length) return Promise.reject(new Error("No trips to animate."));
  return ensureStoryMap().then(function(){
    story = TL.buildStory(src.map(function(t){ return Object.assign({}, t); }));
    story.title = st.title;
    doneFeats = story.trips.map(function(t){ return { type: "Feature", properties: { color: t.color }, geometry: { type: "LineString", coordinates: t.line } }; });
    lastDone = -1; planCameras(); tNow = 0;
    $("spScrub").max = story.total.toFixed(2); updateTimeUI();
    return story;
  });
}
function fc(f){ return { type: "FeatureCollection", features: f }; }
function seek(t){
  var s = TL.stateAt(story, t), cam = evalCamera(t), head = null, tr = story.trips[Math.min(s.i || 0, story.count - 1)];
  sm.jumpTo({ center: cam.c, zoom: cam.z, bearing: cam.b, pitch: cam.p });
  var done = s.phase === "trip" ? s.i : s.phase === "intro" ? 0 : story.count;
  if (done !== lastDone){ sm.getSource("s-done").setData(fc(doneFeats.slice(0, done))); lastDone = done; }
  if (s.phase === "trip"){ var sl = TL.sliceLine(tr, s.pe); head = sl.head; sm.getSource("s-active").setData({ type: "Feature", properties: { color: tr.color }, geometry: { type: "LineString", coordinates: sl.coords } }); }
  else sm.getSource("s-active").setData(EMPTY);
  if (sm.redraw) sm.redraw(); else sm.triggerRepaint();
  lastInfo = { s: s, head: head, tr: tr, t: t }; return lastInfo;
}
function rr(x, X, Y, w, h, r){ x.beginPath(); x.moveTo(X + r, Y); x.arcTo(X + w, Y, X + w, Y + h, r); x.arcTo(X + w, Y + h, X, Y + h, r); x.arcTo(X, Y + h, X, Y, r); x.arcTo(X, Y, X + w, Y, r); x.closePath(); }
function fit(x, text, maxW, size, weight){ var s = size; do { x.font = weight + " " + s + "px " + FONT; s -= 2; } while (x.measureText(text).width > maxW && s > 20); }
function drawMonth(x, mo, alpha, dy){
  if (!mo) return; x.save(); x.globalAlpha = alpha; x.textAlign = "left"; x.fillStyle = "#fff"; x.textBaseline = "alphabetic";
  x.font = "800 118px " + FONT; if ("letterSpacing" in x) x.letterSpacing = "6px"; x.fillText(mo.month, 64, 150 + dy);
  if ("letterSpacing" in x) x.letterSpacing = "2px"; x.globalAlpha = alpha * 0.7; x.font = "600 46px " + FONT; x.textAlign = "right"; x.fillText(String(mo.year), W - 64, 150 + dy); x.restore();
}
function compose(info){
  var c = $("storyCanvas"), x = c.getContext("2d"), s = info.s, tr = info.tr, t = info.t;
  x.clearRect(0, 0, W, H); x.drawImage(sm.getCanvas(), 0, 0, W, H);
  var g = x.createLinearGradient(0, 0, 0, 520); g.addColorStop(0, "rgba(3,5,10,.85)"); g.addColorStop(1, "rgba(3,5,10,0)"); x.fillStyle = g; x.fillRect(0, 0, W, 520);
  var g2 = x.createLinearGradient(0, H - 280, 0, H); g2.addColorStop(0, "rgba(3,5,10,0)"); g2.addColorStop(1, "rgba(3,5,10,.75)"); x.fillStyle = g2; x.fillRect(0, H - 280, W, 280);
  var cardP = s.phase === "card" ? TL.ease(s.c * 5) : 0, hudA = 1 - cardP, introA = s.phase === "intro" ? TL.ease(s.f) : 1;
  if (info.head && s.phase === "trip"){
    var pt = sm.project(info.head), r = x.createRadialGradient(pt.x, pt.y, 0, pt.x, pt.y, 118);
    r.addColorStop(0, tr.color + "cc"); r.addColorStop(1, tr.color + "00"); x.fillStyle = r; x.fillRect(pt.x - 118, pt.y - 118, 236, 236);
    drawModeIcon(x, tr.mode, pt.x, pt.y, 166);
  }
  x.save(); x.globalAlpha = hudA * introA;
  var mo = TL.monthOf(tr.start), prevT = story.trips[story.trips.indexOf(tr) - 1], pm = prevT ? TL.monthOf(prevT.start) : null;
  if (s.phase === "trip" && mo && pm && pm.key !== mo.key){ var a = TL.clamp((t - tr.t0) / 0.35, 0, 1); drawMonth(x, pm, (1 - a) * hudA * introA, -a * 22); drawMonth(x, mo, a * hudA * introA, (1 - a) * 22); }
  else drawMonth(x, mo, hudA * introA, 0);
  x.textAlign = "left"; x.fillStyle = "#fff"; x.textBaseline = "alphabetic"; x.font = "700 100px ui-monospace, 'SF Mono', Menlo, Consolas, monospace"; if ("letterSpacing" in x) x.letterSpacing = "0px";
  var kmTxt = TL.fmtKm(s.doneKm || 0); x.fillText(kmTxt, 64, 272); var kw = x.measureText(kmTxt).width;
  x.font = "600 44px " + FONT; x.globalAlpha = hudA * introA * 0.75; x.fillText("km", 64 + kw + 14, 272);
  x.globalAlpha = hudA * introA;
  var fn = tr.fromName, tn = tr.toName, names;
  if (fn && tn && fn === tn) names = "Around " + fn; else if (fn || tn) names = (fn || "?") + "  \u2192  " + (tn || "?"); else names = MODES[tr.mode].label + " \u00B7 " + TL.fmtKm(tr.km) + " km";
  if (s.phase === "trip" || s.phase === "intro"){
    var hudIcon = 120, hudGap = 18, hudTextX = 64 + hudIcon + hudGap;
    x.fillStyle = tr.color; fit(x, names.toUpperCase(), W - 128 - hudIcon - hudGap, 46, 700);
    x.fillText(names.toUpperCase(), hudTextX, 352);
    drawModeIcon(x, tr.mode, 64 + hudIcon / 2, 352 - 18, hudIcon);
  }
  x.restore();
  if (s.phase === "finale" && st.title){ x.save(); x.globalAlpha = TL.ease(s.f * 3); x.textAlign = "center"; x.fillStyle = "#fff"; x.textBaseline = "alphabetic"; fit(x, st.title, W - 160, 70, 800); x.shadowColor = "rgba(0,0,0,.6)"; x.shadowBlur = 14; x.fillText(st.title, W / 2, 470); x.restore(); }
  if (s.phase === "intro" && st.title){ x.save(); x.globalAlpha = 1 - introA; x.textAlign = "center"; x.fillStyle = "#fff"; fit(x, st.title, W - 160, 84, 800); x.fillText(st.title, W / 2, H / 2); x.restore(); }
  if (cardP > 0) drawCard(x, s, cardP);
  var fr = $("frameOverlay"); if (fr.getAttribute("src") && fr.complete && fr.naturalWidth) x.drawImage(fr, 0, 0, W, H);
  drawOverlays(x);
  var at = storyAttribution(); x.font = "500 19px " + FONT; var lines = wrapText(x, at, W - 120), lh = 25, bh = lines.length * lh + 14, tw = 0;
  lines.forEach(function(l){ tw = Math.max(tw, x.measureText(l).width); });
  x.fillStyle = "rgba(0,0,0,.5)"; rr(x, (W - tw) / 2 - 18, H - 20 - bh, tw + 36, bh, 16); x.fill(); x.fillStyle = "rgba(255,255,255,.88)"; x.textAlign = "center"; x.textBaseline = "middle";
  lines.forEach(function(l, i){ x.fillText(l, W / 2, H - 20 - bh + 7 + lh / 2 + i * lh); });
  updateGuide();
}
function wrapText(x, text, maxW){
  var words = text.split(" "), lines = [], cur = "";
  words.forEach(function(w){ var t = cur ? cur + " " + w : w; if (cur && x.measureText(t).width > maxW){ lines.push(cur); cur = w; } else cur = t; });
  if (cur) lines.push(cur); return lines;
}
function drawCard(x, s, p){
  x.save(); x.fillStyle = "rgba(4,6,12," + (0.8 * p) + ")"; x.fillRect(0, 0, W, H); x.textAlign = "center"; x.textBaseline = "alphabetic";
  function show(i){ return TL.clamp(s.c * 5 - 0.4 - i * 0.35, 0, 1); }
  var title = st.title || "My travels", d0 = story.firstDate, d1 = story.lastDate, yr = "";
  if (d0 != null){ var y0 = new Date(d0).getFullYear(), y1 = new Date(d1).getFullYear(); yr = y0 === y1 ? String(y0) : y0 + " \u2013 " + y1; }
  x.globalAlpha = show(0); x.fillStyle = "#fff"; fit(x, title, W - 140, 76, 800); x.fillText(title, W / 2, 520);
  if (yr){ x.font = "600 52px " + FONT; x.globalAlpha = show(0) * 0.7; x.fillText(yr, W / 2, 596); }
  var rows = [[TL.fmtKm(story.totalKm), "KILOMETRES"], [String(story.count), story.count === 1 ? "TRIP" : "TRIPS"], [String(story.places), story.places === 1 ? "PLACE VISITED" : "PLACES VISITED"]];
  rows.forEach(function(r, i){
    var y = 860 + i * 290, a = show(i + 1); x.globalAlpha = a; x.fillStyle = PALETTE_CARD[i];
    x.font = "800 190px ui-monospace, 'SF Mono', Menlo, Consolas, monospace"; x.fillText(r[0], W / 2, y + (1 - a) * 30);
    x.font = "700 44px " + FONT; if ("letterSpacing" in x) x.letterSpacing = "8px"; x.fillStyle = "rgba(255,255,255,.8)"; x.fillText(r[1], W / 2, y + 70 + (1 - a) * 30); if ("letterSpacing" in x) x.letterSpacing = "0px";
  });
  x.restore();
}
var PALETTE_CARD = ["#ffb703", "#4cc9f0", "#06d6a0"];
function render(t){ var info = seek(t); compose(info); return info; }
function fmtTime(s){ s = Math.max(0, s); var m = Math.floor(s / 60), r = Math.floor(s % 60); return m + ":" + (r < 10 ? "0" : "") + r; }
function updateTimeUI(){ $("spTime").textContent = fmtTime(tNow) + " / " + fmtTime(story ? story.total : 0); $("spScrub").value = tNow; $("spPlay").textContent = playing ? "Pause" : (story && tNow >= story.total ? "Replay" : "Play"); $("spPlay").setAttribute("aria-pressed", String(playing)); }
function tick(ts){
  if (!playing) return;
  var dt = lastTs ? (ts - lastTs) / 1000 * speedMul : 0; lastTs = ts; tNow += dt;
  if (tNow >= story.total){ tNow = story.total; playing = false; render(tNow); updateTimeUI(); pauseMusic(); if (recording) finishRecording(); return; }
  render(tNow); updateTimeUI(); if (recording) setProg(tNow / story.total * 100, fmtTime(tNow) + " / " + fmtTime(story.total));
  if (musicGain && story.total - tNow < 1.5) musicGain.gain.value = Math.max(0, (story.total - tNow) / 1.5) * 0.5;
  requestAnimationFrame(tick);
}
function play(){ if (!story) return; if (tNow >= story.total) tNow = 0; playing = true; lastTs = 0; updateTimeUI(); requestAnimationFrame(tick); playMusic(); }
function pause(){ playing = false; updateTimeUI(); pauseMusic(); }
function whenIdle(m){ return new Promise(function(res){ var done = false; function f(){ if (done) return; done = true; res(); } m.once("idle", f); m.triggerRepaint(); setTimeout(f, 10000); }); }
function renderFrameCanvas(t){
  var info = seek(t);
  return whenIdle(sm).then(function(){ if (sm.redraw) sm.redraw(); compose(info); return $("storyCanvas"); });
}
function renderFrameDataURL(t){ return renderFrameCanvas(t).then(function(c){ return c.toDataURL("image/jpeg", 0.92); }); }

function openStory(){
  var modal = $("storyModal"); modal.hidden = false; $("storyLoading").textContent = "Preparing map\u2026"; $("storyLoading").hidden = false; document.body.classList.add("modalOpen");
  setStudioStep("layout"); speedMul = 1; $("spSpeed").value = "1"; resetRecordUI();
  $("spStatus").textContent = ""; closeMenu();
  try { history.pushState({ tmStory: 1 }, ""); storyHist = true; } catch (e) { storyHist = false; }
  st.title = $("titleInput").value.trim();
  prepareStory().then(function(){
    applyStoryLook();
    $("storyLoading").textContent = "Loading map tiles\u2026";
    return warmStoryTiles();
  }).then(function(){ $("storyLoading").hidden = true; render(0); updateTimeUI(); $("storyBack").focus(); })
    .catch(function(err){ $("storyLoading").textContent = err.message; });
}
// The story camera is driven purely by elapsed time (evalCamera), independent of
// whether MapLibre has actually finished loading tiles for wherever it jumps to.
// Reading the canvas for each frame happens synchronously (see seek()/compose()),
// with no wait for "idle" - unlike renderFrameCanvas(), which does wait and is why
// GIF/PNG export don't show this. At real-time playback speed the camera can reach
// a newly-visited region before its tiles arrive, which paints as a black/blank
// flash - most noticeable across a full recording since that is watched start to
// finish. Sampling a few points along the planned path here, each jumped to and
// awaited via the existing whenIdle() helper, pre-warms MapLibre's tile cache
// before playback/recording starts so those tiles are already there by the time
// the real-time camera gets there.
function warmStoryTiles(){
  if (!story) return Promise.resolve();
  // Sampling a fixed number of points spread across the whole journey - rather than
  // a few per trip - keeps this bounded regardless of trip count: a Timeline import
  // can easily carry 50-100+ trips, and "a few per trip" multiplies that into
  // hundreds of sequential tile-loading round trips before the Studio even opens.
  // Sampling in time also naturally gives more samples to segments that get more
  // animated screen time, without needing to special-case short/local trips.
  var N = 24, times = [];
  for (var k = 0; k < N; k++) times.push(story.total * k / (N - 1));
  var i = 0;
  function next(){
    if (i >= times.length) return Promise.resolve();
    var cam = evalCamera(times[i++]);
    sm.jumpTo({ center: cam.c, zoom: cam.z, bearing: cam.b, pitch: cam.p });
    return whenIdle(sm).then(next);
  }
  return next();
}
var storyHist = false, gifCancel = false, gifBusy = false;
function closeStory(){ if ($("storyModal").hidden) return; pause(); gifCancel = true; if (recording){ try { recording.rec.stop(); } catch (e) {} recording = null; resetRecordUI(); } $("storyModal").hidden = true; document.body.classList.remove("modalOpen"); (source === "timeline" ? $("tlGo") : $("openStoryBtn")).focus(); }
function setStudioStep(step){
  studioStep = step;
  $("stepLayout").hidden = step !== "layout";
  $("stepRecord").hidden = step !== "record";
  $("studioStepLabel").textContent = step === "layout" ? "Step 1 of 2 \u00b7 Layout" : "Step 2 of 2 \u00b7 Record & export";
  document.body.classList.toggle("stepLayout", step === "layout");
}
function resetRecordUI(){
  $("recCtlRow").hidden = true; $("exGoRow").hidden = false; $("exGo").disabled = false;
  $("spProgWrap").hidden = true; $("spProgSpin").hidden = true; $("spRecPause").textContent = "Pause"; $("spRecPause").setAttribute("aria-pressed", "false");
  $("spRecPause").disabled = false; $("spRecStop").disabled = false;
  $("exFormat").disabled = false; $("spVideoFormat").disabled = false; $("spSpeed").disabled = false; $("spMusic").disabled = false; $("spMusicStart").disabled = false; $("spMusicLoop").disabled = false; $("spMusicPreview").disabled = false;
  $("spPlay").disabled = false; $("spRestart").disabled = false; $("spScrub").disabled = false;
}
function backToMap(){ if (storyHist){ storyHist = false; try { history.back(); return; } catch (e) {} } closeStory(); }
window.addEventListener("popstate", function(){ storyHist = false; closeStory(); });
$("openStoryBtn").addEventListener("click", function(){ source = "manual"; openStory(); });
$("storyBtnMap").addEventListener("click", function(){ source = "manual"; openStory(); });
$("tlGo").addEventListener("click", function(){
  source = "manual";
  waypoints = timelineToWaypoints(tl.imported); fitAllStops();
  orderSeq = waypoints.length;
  $("importView").hidden = true; map.resize(); renderAll();
  if (window.innerWidth <= 820){ document.body.classList.add("menuOpen"); $("menuBtn").setAttribute("aria-expanded", "true"); }
  $("storyHint").textContent = "Imported " + Math.max(0, waypoints.length - 1) + " trip" + (waypoints.length - 1 === 1 ? "" : "s") + " - review, edit or remove stops below, then open the studio.";
});
$("tlSkip").addEventListener("click", function(){ tl.token++; tl.naming = false; updateStoryButton(); setStatus(""); $("tlGo").click(); });
$("storyBack").addEventListener("click", backToMap);
$("toRecordBtn").addEventListener("click", function(){ setStudioStep("record"); });
$("toLayoutBtn").addEventListener("click", function(){ if (recording){ $("spStatus").textContent = "Stop or finish recording before going back to layout."; return; } setStudioStep("layout"); });
$("spSpeed").addEventListener("change", function(){ speedMul = parseFloat($("spSpeed").value) || 1; });
$("spRecPause").addEventListener("click", function(){ if (recording && recording.paused) resumeRecording(); else pauseRecording(); });
$("spRecStop").addEventListener("click", stopRecordingNow);
function closeMenu(){ document.body.classList.remove("menuOpen"); $("menuBtn").setAttribute("aria-expanded", "false"); }
$("menuBtn").addEventListener("click", function(){ var o = document.body.classList.toggle("menuOpen"); $("menuBtn").setAttribute("aria-expanded", String(o)); });
$("backdrop").addEventListener("click", closeMenu);
["addBtn"].forEach(function(id){ $(id).addEventListener("click", function(){ if (window.innerWidth <= 820) setTimeout(closeMenu, 400); }); });
document.addEventListener("keydown", function(e){
  if (e.key === "Tab" && !$("storyModal").hidden){
    var f = Array.prototype.filter.call($("storyModal").querySelectorAll("button, input, select"), function(el){ return !el.disabled && el.offsetParent !== null || el === document.activeElement; });
    if (f.length){ var first = f[0], last = f[f.length - 1]; if (e.shiftKey && document.activeElement === first){ e.preventDefault(); last.focus(); } else if (!e.shiftKey && document.activeElement === last){ e.preventDefault(); first.focus(); } }
  }
  if (e.key === "Escape" && !$("storyModal").hidden) backToMap(); if (e.key === " " && !$("storyModal").hidden && e.target.tagName !== "INPUT" && e.target.tagName !== "SELECT" && e.target.tagName !== "BUTTON" && e.target.tagName !== "TEXTAREA"){ e.preventDefault(); playing ? pause() : play(); } });
$("spPlay").addEventListener("click", function(){ playing ? pause() : play(); });
$("spRestart").addEventListener("click", function(){ pause(); tNow = 0; render(0); updateTimeUI(); seekMusicToStart(); });
$("spScrub").addEventListener("input", function(e){ var v = parseFloat(e.target.value); pause(); tNow = isNaN(v) ? 0 : v; if (story) render(tNow); updateTimeUI(); });
$("spBase").addEventListener("change", function(e){ st.base = e.target.value; storyAttr = ""; applyStoryLook(); if (story) render(tNow); });
$("spDark").addEventListener("input", function(e){ st.dark = +e.target.value; applyStoryLook(); if (story) render(tNow); });
$("spTerrain").addEventListener("change", function(e){ st.terrain = e.target.checked; storyAttr = ""; applyStoryLook(); if (story) render(tNow); });

function storyJSON(){
  return { version: 2, title: st.title, style: { base: st.base, dark: st.dark, terrain: st.terrain, india: st.india }, attribution: storyAttribution(),
    overlays: { texts: JSON.parse(JSON.stringify(texts)), brand: JSON.parse(JSON.stringify(brand)) },
    trips: story.trips.map(function(t){ return { mode: t.mode, start: t.start, end: t.end, line: t.line.map(function(p){ return [+p[0].toFixed(5), +p[1].toFixed(5)]; }), km: +t.km.toFixed(2), fromName: t.fromName || "", toName: t.toName || "" }; }) };
}
$("spJson").addEventListener("click", function(){
  if (!story) return; var blob = new Blob([JSON.stringify(storyJSON())], { type: "application/json" }), a = document.createElement("a");
  a.href = URL.createObjectURL(blob); a.download = "traweller-story.json"; a.click(); setTimeout(function(){ URL.revokeObjectURL(a.href); }, 2000);
  $("spStatus").textContent = "Saved traweller-story.json (only the cleaned, home-hidden routes, no frame image). Run export-video.mjs on it for a true MP4.";
});
function pickMimeFor(fmt, wantsAudio){
  // A codec string with no audio codec (e.g. "vp8" alone) is accepted by
  // MediaRecorder.isTypeSupported and by `new MediaRecorder(...)` in some
  // browsers (Chrome) even when the stream also carries an audio track, but
  // Firefox rejects it at rec.start() with "An audio track cannot be
  // recorded". When audio will be included, prefer a codec string that
  // declares it, falling back to the bare container (letting the browser
  // choose compatible codecs for every track) rather than a video-only string.
  var mp4c = wantsAudio
    ? ["video/mp4;codecs=avc1.42E01E,mp4a.40.2", "video/mp4;codecs=h264,aac", "video/mp4"]
    : ["video/mp4;codecs=avc1.42E01E", "video/mp4;codecs=h264", "video/mp4"];
  var webmc = wantsAudio
    ? ["video/webm;codecs=vp9,opus", "video/webm;codecs=vp8,opus", "video/webm"]
    : ["video/webm;codecs=vp9", "video/webm;codecs=vp8", "video/webm"];
  var c = fmt === "webm" ? webmc : mp4c;
  for (var i = 0; i < c.length; i++) if (window.MediaRecorder && MediaRecorder.isTypeSupported(c[i])) return c[i];
  return "";
}
var videoFmtChecked = false;
function initVideoFormatSupport(){
  if (videoFmtChecked) return; videoFmtChecked = true;
  var sel = $("spVideoFormat"), mp4Ok = !!pickMimeFor("mp4"), webmOk = !!pickMimeFor("webm");
  var optMp4 = sel.querySelector('option[value="mp4"]'), optWebm = sel.querySelector('option[value="webm"]');
  optMp4.disabled = !mp4Ok; optWebm.disabled = !webmOk;
  if (!mp4Ok) optMp4.textContent = "MP4 (not supported in this browser)";
  if (!webmOk) optWebm.textContent = "WebM (not supported in this browser)";
  sel.value = mp4Ok ? "mp4" : (webmOk ? "webm" : "mp4");
  var hint = $("spVideoFormatHint");
  if (!mp4Ok && !webmOk){ hint.textContent = "This browser can't record video at all - use the MP4 script instead."; hint.className = "hint warn"; }
  else if (!mp4Ok){ hint.textContent = "This browser can only record WebM. For MP4, use the MP4 script, a different browser, or a recent iPhone/Safari."; hint.className = "hint warn"; }
  else if (!webmOk){ hint.textContent = "This browser can only record MP4 (that's fine - MP4 plays everywhere)."; hint.className = "hint"; }
  else { hint.textContent = "MP4 plays on the most devices and apps; WebM is sometimes a little smaller."; hint.className = "hint"; }
}
$("spVideoFormat").addEventListener("change", function(){
  var sel = $("spVideoFormat");
  if (sel.options[sel.selectedIndex].disabled){ $("spStatus").textContent = "This browser can't record that format - pick the other one."; }
});
var MUSIC_TRACKS = [
  { id: "none", label: "No music" },
  { id: "our-story-begins", file: "assets/music/Our Story Begins.mp3", label: "Our Story Begins \u2013 epic, uplifting (1:25)" },
  { id: "heroic-age", file: "assets/music/Heroic Age.mp3", label: "Heroic Age \u2013 epic, driving (1:37)" },
  { id: "adding-the-sun", file: "assets/music/Adding the Sun.mp3", label: "Adding the Sun \u2013 calming, uplifting (2:56)" },
  { id: "morning", file: "assets/music/Morning.mp3", label: "Morning \u2013 calming, relaxed (2:33)" }
];
var MUSIC_CREDIT = "by Kevin MacLeod, licensed under Creative Commons: By Attribution 4.0 (creativecommons.org/licenses/by/4.0/)";
(function fillMusicSelect(){ var sel = $("spMusic"); MUSIC_TRACKS.forEach(function(t){ var o = document.createElement("option"); o.value = t.id; o.textContent = t.label; sel.appendChild(o); }); })();
function currentMusic(){ var id = $("spMusic").value; for (var i = 0; i < MUSIC_TRACKS.length; i++) if (MUSIC_TRACKS[i].id === id) return MUSIC_TRACKS[i]; return MUSIC_TRACKS[0]; }
function fmtMin(s){ s = Math.max(0, Math.round(s)); return Math.floor(s / 60) + ":" + (s % 60 < 10 ? "0" : "") + (s % 60); }
function onMusicChange(){
  var t = currentMusic(), a = $("musicPlayer");
  pauseMusic();
  $("spMusicTrim").hidden = !t.file;
  if (!t.file){ a.removeAttribute("src"); $("spMusicHint").textContent = ""; return; }
  $("spMusicHint").textContent = '"' + t.label.split(" \u2013")[0] + '" ' + MUSIC_CREDIT;
  a.src = t.file; $("spMusicStart").value = 0; $("spMusicStartV").textContent = "0:00";
  a.addEventListener("loadedmetadata", function onLM(){
    a.removeEventListener("loadedmetadata", onLM);
    $("spMusicStart").max = Math.max(0, Math.floor(a.duration - 1));
  });
}
$("spMusic").addEventListener("change", onMusicChange);
$("spMusicStart").addEventListener("input", function(){ $("spMusicStartV").textContent = fmtMin($("spMusicStart").value); });
$("spMusicStart").addEventListener("change", function(){ if (!playing) seekMusicToStart(); });
$("spMusicPreview").addEventListener("click", function(){
  var a = $("musicPlayer");
  if (a.src && !a.paused){ pauseMusic(); return; }
  seekMusicToStart(); playMusic();
});
$("musicPlayer").addEventListener("play", function(){ $("spMusicPreview").textContent = "Pause"; $("spMusicPreview").setAttribute("aria-pressed", "true"); });
$("musicPlayer").addEventListener("pause", function(){ $("spMusicPreview").textContent = "Listen"; $("spMusicPreview").setAttribute("aria-pressed", "false"); });
$("musicPlayer").addEventListener("timeupdate", function(){
  var a = $("musicPlayer");
  if ($("spMusicLoop").checked && a.duration && a.currentTime >= a.duration - 0.15) a.currentTime = +$("spMusicStart").value || 0;
});
onMusicChange();
var audioCtx = null, musicSrcNode = null, musicGain = null, musicDest = null;
function ensureAudioGraph(){
  if (audioCtx) return;
  var AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
  try {
    audioCtx = new AC();
    musicSrcNode = audioCtx.createMediaElementSource($("musicPlayer"));
    musicGain = audioCtx.createGain(); musicGain.gain.value = 0.5;
    musicDest = audioCtx.createMediaStreamDestination();
    musicSrcNode.connect(musicGain); musicGain.connect(audioCtx.destination); musicGain.connect(musicDest);
  } catch (e) { audioCtx = null; }
}
function playMusic(){
  var t = currentMusic(); if (!t.file) return;
  ensureAudioGraph(); if (audioCtx && audioCtx.state === "suspended") audioCtx.resume().catch(function(){});
  if (musicGain) musicGain.gain.value = 0.5;
  $("musicPlayer").play().catch(function(){});
}
function pauseMusic(){ $("musicPlayer").pause(); }
function seekMusicToStart(){ var a = $("musicPlayer"); if (a.src) a.currentTime = +$("spMusicStart").value || 0; }
function startRecording(){
  if (!story) { $("spStatus").textContent = "No story to record yet - add stops first."; return; }
  if (recording){ $("spStatus").textContent = "Already recording."; return; }
  if (!window.MediaRecorder || !$("storyCanvas").captureStream){ $("spStatus").textContent = "This browser can't record canvas video. Use the MP4 script instead."; return; }
  var wantFmt = $("spVideoFormat").value;
  var musicTrack = currentMusic(), wantsAudio = !!musicTrack.file;
  var mime = pickMimeFor(wantFmt, wantsAudio), fellBack = "";
  if (!mime){ var other = wantFmt === "mp4" ? "webm" : "mp4"; mime = pickMimeFor(other, wantsAudio);
    if (!mime){ $("spStatus").textContent = "This browser can't record video. Use the MP4 script instead."; return; }
    fellBack = wantFmt.toUpperCase() + " isn't supported here - recording " + other.toUpperCase() + " instead. ";
  }
  var videoStream, stream, chunks = [], rec, recOpts = mime ? { mimeType: mime, videoBitsPerSecond: 12000000 } : { videoBitsPerSecond: 12000000 };
  try {
    videoStream = $("storyCanvas").captureStream(30); stream = videoStream;
    var usedAudio = false;
    if (musicTrack.file){
      try {
        ensureAudioGraph();
        if (audioCtx && musicDest){
          var combined = new MediaStream();
          videoStream.getVideoTracks().forEach(function(tr){ combined.addTrack(tr); });
          musicDest.stream.getAudioTracks().forEach(function(tr){ combined.addTrack(tr); });
          stream = combined; usedAudio = true;
        }
      } catch (audioErr){ console.error("Audio routing for recording failed, continuing video-only:", audioErr); stream = videoStream; usedAudio = false; }
    }
    if (wantsAudio && !usedAudio){
      // The audio graph didn't come together after all - re-pick a video-only
      // codec string so it matches the stream, which now has no audio track.
      var videoOnlyMime = pickMimeFor(wantFmt, false);
      if (videoOnlyMime){ mime = videoOnlyMime; recOpts = { mimeType: mime, videoBitsPerSecond: 12000000 }; }
    }
    try {
      rec = new MediaRecorder(stream, recOpts);
    } catch (recErr){
      if (usedAudio){
        console.error("MediaRecorder rejected the combined audio+video stream, retrying video-only:", recErr);
        stream = videoStream; usedAudio = false;
        rec = new MediaRecorder(stream, { mimeType: pickMimeFor(wantFmt, false) || mime, videoBitsPerSecond: 12000000 });
        fellBack += "Background music couldn't be included in this browser - recording video only. ";
      } else { throw recErr; }
    }
  } catch (err){
    console.error("startRecording failed:", err);
    $("spStatus").textContent = "Couldn't start recording in this browser (" + (err && err.message ? err.message : err) + "). Use the MP4 script instead.";
    return;
  }
  rec.ondataavailable = function(e){ if (e.data && e.data.size) chunks.push(e.data); };
  rec.onerror = function(e){
    $("spStatus").textContent = "Recording failed (" + ((e.error && e.error.message) || "unknown error") + ").";
    recording = null; clearTimeout(recordStopFailsafe); resetRecordUI();
  };
  rec.onstop = function(){
    clearTimeout(recordStopFailsafe);
    var type = rec.mimeType || mime || "video/webm", ext = /mp4/.test(type) ? "mp4" : "webm", blob = new Blob(chunks, { type: type }), a = document.createElement("a");
    a.href = URL.createObjectURL(blob); a.download = "traweller-story." + ext; a.click(); setTimeout(function(){ URL.revokeObjectURL(a.href); }, 4000);
    $("spStatus").textContent = "Saved traweller-story." + ext + (ext === "webm" ? " (WebM - use the MP4 script for MP4)." : "."); resetRecordUI();
  };
  try {
    recording = { rec: rec, paused: false }; $("exGoRow").hidden = true; $("recCtlRow").hidden = false; $("spRecPause").textContent = "Pause"; $("spRecPause").setAttribute("aria-pressed", "false");
    $("exFormat").disabled = true; $("spVideoFormat").disabled = true; $("spSpeed").disabled = true; $("spMusic").disabled = true; $("spMusicStart").disabled = true; $("spMusicLoop").disabled = true; $("spMusicPreview").disabled = true;
    $("spPlay").disabled = true; $("spRestart").disabled = true; $("spScrub").disabled = true;
    $("spProgWrap").hidden = false; setProg(0, "0:00 / " + fmtTime(story.total));
    $("spStatus").textContent = fellBack + "Recording in real time - keep this tab visible until it finishes.";
    pause(); tNow = 0; render(0); seekMusicToStart();
    play();
  } catch (err){
    console.error("startRecording setup failed after the recorder was created:", err);
    $("spStatus").textContent = "Couldn't start recording (" + (err && err.message ? err.message : err) + ").";
    recording = null; resetRecordUI();
    return;
  }
  try { rec.start(); } catch (err){
    console.error("rec.start() failed:", err);
    $("spStatus").textContent = "Couldn't start recording (" + (err && err.message ? err.message : err) + ").";
    recording = null; pause(); resetRecordUI();
  }
}
function pauseRecording(){
  if (!recording || recording.paused) return;
  pause(); try { if (recording.rec.state === "recording") recording.rec.pause(); } catch (e) {}
  recording.paused = true; $("spRecPause").textContent = "Resume"; $("spRecPause").setAttribute("aria-pressed", "true"); $("spStatus").textContent = "Paused.";
}
function resumeRecording(){
  if (!recording || !recording.paused) return;
  try { if (recording.rec.state === "paused") recording.rec.resume(); } catch (e) {}
  recording.paused = false; $("spRecPause").textContent = "Pause"; $("spRecPause").setAttribute("aria-pressed", "false"); $("spStatus").textContent = "Recording in real time - keep this tab visible until it finishes.";
  play();
}
function stopRecordingNow(){ if (!recording) return; pause(); finishRecording(); }
function dl(blob, name){ var a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = name; a.click(); setTimeout(function(){ URL.revokeObjectURL(a.href); }, 4000); }
function setProg(p, txt){ $("spProg").value = p; $("spProgTxt").textContent = txt || (Math.round(p) + "%"); }
function gifUi(busy){ gifBusy = busy; $("exGo").disabled = busy || !!recording; $("spGifCancel").hidden = !busy; $("spProgWrap").hidden = !busy; }
$("spGifCancel").addEventListener("click", function(){ gifCancel = true; });
function startGif(){
  if (!story || gifBusy) return;
  if (recording){ $("spStatus").textContent = "Wait for the recording to finish."; return; }
  pause(); gifCancel = false; gifUi(true); setProg(0, "Preparing\u2026");
  var W = +$("spGifSize").value, H = Math.round(W * 16 / 9), sp = $("spGifSpeed").value, total = story.total, FPS = 12;
  var speed = sp === "auto" ? Math.max(1, total / 40) : +sp, nFrames = Math.max(2, Math.ceil(total / speed * FPS) + 1), delay = Math.round(100 / FPS);
  var oc = document.createElement("canvas"); oc.width = W; oc.height = H; var ox = oc.getContext("2d", { willReadFrequently: true });
  function grab(t){ return renderFrameCanvas(t).then(function(c){ ox.drawImage(c, 0, 0, W, H); return ox.getImageData(0, 0, W, H).data; }); }
  var samples = [], NS = 16, i = 0;
  function sampleNext(){
    if (gifCancel) return Promise.reject(new Error("cancelled"));
    if (i >= NS) return Promise.resolve();
    var t = total * (i / (NS - 1)); i++; setProg(i / NS * 15, "Preparing\u2026");
    return grab(t).then(function(d){ samples.push(new Uint8ClampedArray(d)); return sampleNext(); });
  }
  var enc, f = 0;
  function frameNext(){
    if (gifCancel) return Promise.reject(new Error("cancelled"));
    if (f >= nFrames) return Promise.resolve();
    var t = Math.min(total, f * speed / FPS);
    return grab(t).then(function(d){ enc.addFrame(d, f === nFrames - 1 ? 200 : delay); f++; setProg(15 + f / nFrames * 85, "Frame " + f + " / " + nFrames); return new Promise(function(r){ setTimeout(r, 0); }).then(frameNext); });
  }
  sampleNext().then(function(){ enc = new TMGif.Encoder(W, H, TMGif.buildPalette(samples), { loop: 0 }); samples = null; return frameNext(); })
    .then(function(){
      var blob = new Blob(enc.finish(), { type: "image/gif" }); dl(blob, "traweller-story.gif");
      var mb = blob.size / 1048576;
      $("spStatus").textContent = "Saved traweller-story.gif (" + mb.toFixed(1) + " MB, " + W + "\u00d7" + H + ", " + (nFrames / FPS).toFixed(0) + " s)." + (mb > 15 ? " Large file - try a smaller size or faster speed for sharing." : "");
    })
    .catch(function(e){ $("spStatus").textContent = e.message === "cancelled" ? "GIF export cancelled." : "GIF export failed: " + e.message; })
    .then(function(){ gifUi(false); if (story && !$("storyModal").hidden) render(tNow); });
}
var recordStopFailsafe = null;
function finishRecording(){
  var r = recording; if (!r) return; recording = null;
  $("spRecPause").disabled = true; $("spRecStop").disabled = true;
  $("spProgSpin").hidden = false; setProg(100, "Finishing up your video\u2026");
  $("spStatus").textContent = "Finishing up - almost done, keep this tab open.";
  recordStopFailsafe = setTimeout(function(){
    $("spStatus").textContent = "The recording didn't finish in time. Try again, or use the MP4 script instead.";
    resetRecordUI();
  }, 15000);
  setTimeout(function(){
    try { r.rec.stop(); } catch (e) { clearTimeout(recordStopFailsafe); $("spStatus").textContent = "Couldn't finish the recording (" + e.message + ")."; resetRecordUI(); }
  }, 600);
}


// ---------------------------------------------------------------- studio look: title, India boundary, frame
$("titleInput").addEventListener("input", function(e){ st.title = e.target.value.trim(); if (story){ story.title = st.title; if (!playing) render(tNow); } });
$("indiaBoundaryChk").addEventListener("change", function(e){
  var on = e.target.checked; st.india = on; storyAttr = "";
  if (!on){ applyStoryLook(); if (story && !playing) render(tNow); return; }
  $("spStatus").textContent = "Fetching India boundary (DataMeet)...";
  loadIndia().then(function(){ $("spStatus").textContent = ""; applyStoryLook(); if (story && !playing) render(tNow); })
    .catch(function(err){ $("spStatus").textContent = "Could not load the boundary overlay: " + err.message; st.india = false; e.target.checked = false; });
});
var frameOverlay = $("frameOverlay");
$("frameInput").addEventListener("change", function(e){
  var f = e.target.files && e.target.files[0]; if (!f) return;
  if (!/^image\/(png|svg\+xml)$/.test(f.type)){ $("spStatus").textContent = "Please choose a PNG or SVG image."; return; }
  var r = new FileReader();
  r.onload = function(ev){ frameOverlay.onload = function(){ if (story && !playing) render(tNow); }; frameOverlay.src = ev.target.result; $("frameThumb").src = ev.target.result; $("frameName").textContent = f.name; $("framePreviewRow").style.display = "flex"; $("spStatus").textContent = ""; };
  r.onerror = function(){ $("spStatus").textContent = "Could not read that file."; };
  r.readAsDataURL(f);
});
$("removeFrameBtn").addEventListener("click", function(){ frameOverlay.removeAttribute("src"); $("framePreviewRow").style.display = "none"; $("frameInput").value = ""; if (story && !playing) render(tNow); });

// ---------------------------------------------------------------- text overlays + TraWeller Map brand text (drawn into every frame)
var BRAND_TEXT = "TraWeller Map \u2764\uFE0F (labs.geominds.in/TraWellerMap)";
var FONTS = {
  sans: { label: "Sans", css: FONT }, serif: { label: "Serif", css: 'Georgia, "Times New Roman", serif' }, mono: { label: "Mono", css: 'ui-monospace, "SF Mono", Menlo, Consolas, monospace' },
  display: { label: "Display", css: 'Impact, "Arial Black", sans-serif' }, script: { label: "Script", css: '"Brush Script MT", "Snell Roundhand", "Segoe Script", cursive' }
};
var texts = [], txSeq = 0, selId = null, boxes = {}, brand = { id: "brand", text: BRAND_TEXT, font: "sans", size: 34, color: "#ffffff", bold: true, italic: false, underline: false, on: true, locked: true, x: 0.5, y: 0.95 };
$("txFont").innerHTML = Object.keys(FONTS).map(function(k){ return '<option value="' + k + '">' + FONTS[k].label + "</option>"; }).join("");
function allItems(){ return texts.concat([brand]); }
function itemById(id){ var a = allItems(); for (var i = 0; i < a.length; i++) if (a[i].id === id) return a[i]; return null; }
function drawTextItem(x, o){
  var lines = String(o.text).split("\n"), size = o.size, lh = size * 1.2;
  x.save(); x.font = (o.italic ? "italic " : "") + (o.bold ? "700 " : "400 ") + size + "px " + FONTS[o.font].css; x.textAlign = "center"; x.textBaseline = "middle"; x.fillStyle = o.color;
  x.shadowColor = "rgba(0,0,0,.55)"; x.shadowBlur = Math.round(size * 0.18);
  var cx = o.x * W, cy = o.y * H, y0 = cy - (lines.length - 1) * lh / 2, mw = 0;
  lines.forEach(function(l, i){
    var w = x.measureText(l).width; mw = Math.max(mw, w); x.fillText(l, cx, y0 + i * lh);
    if (o.underline) x.fillRect(cx - w / 2, y0 + i * lh + size * 0.52, w, Math.max(2, size / 16));
  });
  x.restore();
  boxes[o.id] = { x: cx - mw / 2 - 8, y: cy - lines.length * lh / 2 - 4, w: mw + 16, h: lines.length * lh + 8 };
}
function drawOverlays(x){ allItems().forEach(function(o){ if (o.on && String(o.text).trim()) drawTextItem(x, o); else delete boxes[o.id]; }); }
function updateGuide(){
  var g = $("txGuide"), o = selId && itemById(selId), b = o && o.on && boxes[o.id];
  if (!b){ g.style.display = "none"; return; }
  g.style.display = "block"; g.style.left = (b.x / W * 100) + "%"; g.style.top = (b.y / H * 100) + "%"; g.style.width = (b.w / W * 100) + "%"; g.style.height = (b.h / H * 100) + "%";
}
function redrawNow(){ if (story && !playing) render(tNow); else updateGuide(); }
function renderTxList(){
  var ul = $("txList"); ul.innerHTML = "";
  allItems().forEach(function(o){
    var li = document.createElement("li"), label = o.locked ? "TraWeller Map brand text" : (String(o.text).split("\n")[0] || "(empty text)");
    if (!o.locked){ var cb = document.createElement("input"); cb.type = "checkbox"; cb.checked = o.on; cb.setAttribute("aria-label", "Show text: " + label); cb.style.width = "auto"; cb.addEventListener("change", function(){ o.on = cb.checked; if (!o.on && selId === o.id) selectItem(null); redrawNow(); }); li.appendChild(cb); }
    var b = document.createElement("button"); b.type = "button"; b.textContent = label; b.className = o.id === selId ? "on" : ""; b.addEventListener("click", function(){ selectItem(o.id === selId ? null : o.id); }); li.appendChild(b);
    ul.appendChild(li);
  });
}
function syncEditor(){
  var o = selId && itemById(selId); $("txEditor").hidden = !o; if (!o) return;
  $("txText").value = o.text; $("txText").disabled = !!o.locked; $("txFont").value = o.font; $("txColor").value = o.color; $("txSize").value = o.size; $("txSizeV").textContent = o.size + " px";
  [["txB", "bold"], ["txI", "italic"], ["txU", "underline"]].forEach(function(p){ $(p[0]).setAttribute("aria-pressed", String(!!o[p[1]])); $(p[0]).classList.toggle("active", !!o[p[1]]); });
  $("txX").value = Math.round(o.x * 100); $("txY").value = Math.round(o.y * 100); $("txDel").hidden = !!o.locked;
  $("txHint").textContent = o.locked ? "Locked text. You can change font, size, colour and position." : "Tip: drag the text on the preview to move it.";
}
function selectItem(id){ selId = id; renderTxList(); syncEditor(); updateGuide(); }
function edit(fn){ var o = selId && itemById(selId); if (!o) return; fn(o); redrawNow(); }
$("txAdd").addEventListener("click", function(){
  var o = { id: "t" + (++txSeq), text: "Your text", font: "sans", size: 72, color: "#ffffff", bold: true, italic: false, underline: false, on: true, x: 0.5, y: 0.5 };
  texts.push(o); selectItem(o.id); redrawNow(); $("txText").focus(); $("txText").select();
});
$("txText").addEventListener("input", function(e){ edit(function(o){ if (!o.locked) o.text = e.target.value; }); renderTxList(); });
$("txFont").addEventListener("change", function(e){ edit(function(o){ o.font = e.target.value; }); });
$("txColor").addEventListener("input", function(e){ edit(function(o){ o.color = e.target.value; }); });
$("txSize").addEventListener("input", function(e){ edit(function(o){ o.size = +e.target.value; $("txSizeV").textContent = o.size + " px"; }); });
[["txB", "bold"], ["txI", "italic"], ["txU", "underline"]].forEach(function(p){ $(p[0]).addEventListener("click", function(){ edit(function(o){ o[p[1]] = !o[p[1]]; }); syncEditor(); }); });
$("txX").addEventListener("input", function(e){ edit(function(o){ o.x = e.target.value / 100; }); });
$("txY").addEventListener("input", function(e){ edit(function(o){ o.y = e.target.value / 100; }); });
$("txDel").addEventListener("click", function(){ var o = selId && itemById(selId); if (!o || o.locked) return; texts.splice(texts.indexOf(o), 1); delete boxes[o.id]; selectItem(null); redrawNow(); });
// drag on the preview (position stored as a fraction of the frame, so video / GIF / PNG match)
var drag = null, stage = $("storyStage");
function canvasPt(e){ var r = $("storyCanvas").getBoundingClientRect(); return { x: (e.clientX - r.left) / r.width * W, y: (e.clientY - r.top) / r.height * H }; }
stage.addEventListener("pointerdown", function(e){
  if (!$("storyLoading").hidden) return;
  var p = canvasPt(e), a = allItems();
  for (var i = a.length - 1; i >= 0; i--){
    var o = a[i], b = boxes[o.id];
    if (o.on && b && p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h){
      selectItem(o.id); drag = { o: o, dx: p.x - o.x * W, dy: p.y - o.y * H }; if (stage.setPointerCapture) try { stage.setPointerCapture(e.pointerId); } catch (er) {} e.preventDefault(); return;
    }
  }
});
stage.addEventListener("pointermove", function(e){
  if (!drag) return; var p = canvasPt(e); drag.o.x = TL.clamp((p.x - drag.dx) / W, 0, 1); drag.o.y = TL.clamp((p.y - drag.dy) / H, 0, 1);
  $("txX").value = Math.round(drag.o.x * 100); $("txY").value = Math.round(drag.o.y * 100); redrawNow();
});
function endDrag(){ drag = null; }
stage.addEventListener("pointerup", endDrag); stage.addEventListener("pointercancel", endDrag);
renderTxList();

// ---------------------------------------------------------------- export: video / GIF / static image
function updateFmt(){
  var f = $("exFormat").value; $("optVideo").hidden = f !== "video"; $("optGif").hidden = f !== "gif"; $("optImg").hidden = f !== "image"; $("exHint").hidden = f !== "video";
  $("exGo").textContent = f === "video" ? "Record video" : f === "gif" ? "Export GIF" : "Export PNG";
  if (f === "video") initVideoFormatSupport();
}
$("exFormat").addEventListener("change", updateFmt); updateFmt();
function exportImage(){
  if (!story) return; var w = $("imgWhich").value, t = w === "now" ? tNow : w === "final" ? story.tFinaleEnd : story.total;
  pause(); $("spStatus").textContent = "Rendering PNG\u2026";
  renderFrameCanvas(t).then(function(c){
    var done = function(blob){ if (!blob){ $("spStatus").textContent = "Could not create the image."; return; } dl(blob, "traweller-map.png"); $("spStatus").textContent = "Saved traweller-map.png (1080\u00d71920)."; if (!$("storyModal").hidden) render(tNow); };
    if (c.toBlob) c.toBlob(done, "image/png"); else done(null);
  }).catch(function(e){ $("spStatus").textContent = "Image export failed: " + e.message; });
}
$("exGo").addEventListener("click", function(){ var f = $("exFormat").value; if (f === "video") startRecording(); else if (f === "gif") startGif(); else exportImage(); });

// ---------------------------------------------------------------- start flow
$("startManual").addEventListener("click", function(){ source = "manual"; $("startModal").hidden = true; $("importView").hidden = true; map.resize(); if (window.innerWidth <= 820){ document.body.classList.add("menuOpen"); $("menuBtn").setAttribute("aria-expanded", "true"); } $("placeInput").focus(); });
$("startTimeline").addEventListener("click", function(){ source = "timeline"; $("startModal").hidden = true; $("importView").hidden = false; $("tlFile").focus(); });
$("changeSrc").addEventListener("click", function(){ closeMenu(); $("startModal").hidden = false; $("startManual").focus(); });
$("impBack").addEventListener("click", function(){ $("startModal").hidden = false; $("startManual").focus(); });

// Headless hooks (used by export-video.mjs and tests)
window.TM = {
  loadStory: function(obj){ override = obj.trips.map(function(t){ return Object.assign({ fromName: "", toName: "", fromHome: false, toHome: false }, t); }); st.title = obj.title || ""; if (obj.style){ st.base = obj.style.base || st.base; st.dark = obj.style.dark != null ? obj.style.dark : st.dark; st.terrain = obj.style.terrain !== false; st.india = !!obj.style.india; }
    if (obj.overlays){ texts = (obj.overlays.texts || []).map(function(o){ return Object.assign({ on: true }, o); }); if (obj.overlays.brand) Object.assign(brand, obj.overlays.brand, { id: "brand", text: BRAND_TEXT, locked: true, on: true }); renderTxList(); }
    storyAttr = obj.attribution || ""; $("spBase").value = st.base; $("spDark").value = st.dark; $("spTerrain").checked = st.terrain; },
  prepare: function(){ return (st.india ? loadIndia().catch(function(){ st.india = false; }) : Promise.resolve()).then(prepareStory).then(function(){ applyStoryLook(); return story.total; }); },
  renderFrame: renderFrameDataURL, duration: function(){ return story ? story.total : 0; },
  logic: TL
};

// init
$("tlOptions").hidden = true; $("startManual").focus(); updateAttributionBar(); renderLegend(); updateStoryButton();
})();

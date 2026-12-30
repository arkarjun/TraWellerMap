/* TraWeller Map - pure logic (no DOM, no map library). Shared by the page and the node tests. */
(function (root) {
"use strict";

var R = 6371;
function rad(d){ return d * Math.PI / 180; }
function deg(r){ return r * 180 / Math.PI; }
function clamp(v, lo, hi){ return Math.max(lo, Math.min(hi, v)); }

// All points are [lon, lat] (optionally a 3rd element: time in ms).
function hav(a, b){
  var dLat = rad(b[1] - a[1]), dLon = rad(b[0] - a[0]);
  var h = Math.pow(Math.sin(dLat / 2), 2) + Math.cos(rad(a[1])) * Math.cos(rad(b[1])) * Math.pow(Math.sin(dLon / 2), 2);
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}
function pathKm(pts){ var s = 0; for (var i = 1; i < pts.length; i++) s += hav(pts[i - 1], pts[i]); return s; }
function bearing(a, b){
  var dLon = rad(b[0] - a[0]), la1 = rad(a[1]), la2 = rad(b[1]);
  var y = Math.sin(dLon) * Math.cos(la2);
  var x = Math.cos(la1) * Math.sin(la2) - Math.sin(la1) * Math.cos(la2) * Math.cos(dLon);
  return (deg(Math.atan2(y, x)) + 360) % 360;
}

// Great-circle path with longitudes unwrapped so it never jumps across the antimeridian.
function greatCircle(a, b, steps){
  var lat1 = rad(a[1]), lon1 = rad(a[0]), lat2 = rad(b[1]), lon2 = rad(b[0]);
  var d = 2 * Math.asin(Math.sqrt(Math.pow(Math.sin((lat2 - lat1) / 2), 2) + Math.cos(lat1) * Math.cos(lat2) * Math.pow(Math.sin((lon2 - lon1) / 2), 2)));
  if (!d) return [[a[0], a[1]], [b[0], b[1]]];
  var out = [], prev = a[0];
  for (var i = 0; i <= steps; i++){
    var f = i / steps, A = Math.sin((1 - f) * d) / Math.sin(d), B = Math.sin(f * d) / Math.sin(d);
    var x = A * Math.cos(lat1) * Math.cos(lon1) + B * Math.cos(lat2) * Math.cos(lon2);
    var y = A * Math.cos(lat1) * Math.sin(lon1) + B * Math.cos(lat2) * Math.sin(lon2);
    var z = A * Math.sin(lat1) + B * Math.sin(lat2);
    var lat = deg(Math.atan2(z, Math.sqrt(x * x + y * y))), lon = deg(Math.atan2(y, x));
    while (lon - prev > 180) lon -= 360;
    while (lon - prev < -180) lon += 360;
    prev = lon;
    out.push([lon, lat]);
  }
  return out;
}

// Ramer-Douglas-Peucker in km (equirectangular projection around the mean latitude).
function rdp(pts, tolKm){
  if (pts.length < 3) return pts.slice();
  var lat0 = 0; pts.forEach(function(p){ lat0 += p[1]; }); lat0 = rad(lat0 / pts.length);
  var kx = R * Math.cos(lat0) * Math.PI / 180, ky = R * Math.PI / 180;
  var xy = pts.map(function(p){ return [p[0] * kx, p[1] * ky]; });
  var keep = new Array(pts.length).fill(false); keep[0] = keep[pts.length - 1] = true;
  var stack = [[0, pts.length - 1]];
  while (stack.length){
    var s = stack.pop(), i0 = s[0], i1 = s[1], maxD = -1, idx = -1;
    var ax = xy[i0][0], ay = xy[i0][1], bx = xy[i1][0], by = xy[i1][1];
    var dx = bx - ax, dy = by - ay, len2 = dx * dx + dy * dy;
    for (var i = i0 + 1; i < i1; i++){
      var t = len2 ? clamp(((xy[i][0] - ax) * dx + (xy[i][1] - ay) * dy) / len2, 0, 1) : 0;
      var px = ax + t * dx, py = ay + t * dy;
      var d = Math.hypot(xy[i][0] - px, xy[i][1] - py);
      if (d > maxD){ maxD = d; idx = i; }
    }
    if (maxD > tolKm){ keep[idx] = true; stack.push([i0, idx], [idx, i1]); }
  }
  return pts.filter(function(_, i){ return keep[i]; });
}

var MODES = {
  flight: { label: "Flight", emoji: "\u2708\uFE0F", icon: "assets/icons/png/plane.png", color: "#2f6fed", dash: "dash",  curved: true,  maxKmh: 1100 },
  train:  { label: "Train",  emoji: "\uD83D\uDE86", icon: "assets/icons/png/train.png", color: "#8a4fdb", dash: "solid", curved: false, maxKmh: 400 },
  bus:    { label: "Bus",    emoji: "\uD83D\uDE8C", icon: "assets/icons/png/bus.png",   color: "#e0862a", dash: "solid", curved: false, maxKmh: 160 },
  car:    { label: "Car",    emoji: "\uD83D\uDE97", icon: "assets/icons/png/car.png",   color: "#2aa876", dash: "solid", curved: false, maxKmh: 220 },
  ferry:  { label: "Ferry",  emoji: "\u26F4\uFE0F", icon: "assets/icons/png/ferry.png", color: "#0e9fbc", dash: "solid", curved: false, maxKmh: 80 },
  bike:   { label: "Bike",   emoji: "\uD83D\uDEB4", icon: "assets/icons/png/bike.png",  color: "#d94f8b", dash: "solid", curved: false, maxKmh: 60 },
  walk:   { label: "Walk",   emoji: "\uD83D\uDEB6", icon: "assets/icons/png/walk.png",  color: "#666666", dash: "dot",   curved: false, maxKmh: 25 }
};

var TYPE_MODE = {
  FLYING: "flight", IN_TRAIN: "train", IN_SUBWAY: "train", IN_TRAM: "train", IN_BUS: "bus",
  IN_PASSENGER_VEHICLE: "car", IN_VEHICLE: "car", IN_TAXI: "car", MOTORCYCLING: "car",
  IN_FERRY: "ferry", SAILING: "ferry",
  CYCLING: "bike", ON_BICYCLE: "bike",
  WALKING: "walk", ON_FOOT: "walk", RUNNING: "walk", HIKING: "walk"
};

var PALETTE = ["#ff4d6d", "#ffb703", "#06d6a0", "#4cc9f0", "#c77dff", "#ff9e00", "#80ffdb", "#f72585", "#90be6d", "#00b4d8", "#ffd166", "#e76f51"];

function normType(t){ return String(t == null ? "" : t).trim().toUpperCase().replace(/[\s\-]+/g, "_"); }
function okLL(lat, lon){ return isFinite(lat) && isFinite(lon) && Math.abs(lat) <= 90 && Math.abs(lon) <= 180; }
var NUM = /-?\d+(?:\.\d+)?/g;
function parsePoint(v){
  if (v == null) return null;
  if (typeof v === "string"){
    var m = v.match(NUM);
    if (!m || m.length < 2) return null;
    var la = +m[0], lo = +m[1];
    return okLL(la, lo) ? [lo, la] : null;
  }
  if (typeof v === "object"){
    if (v.latLng) return parsePoint(v.latLng);
    if (v.point) return parsePoint(v.point);
    if (v.placeLocation) return parsePoint(v.placeLocation);
    if (v.latitudeE7 != null){ var a = v.latitudeE7 / 1e7, b = v.longitudeE7 / 1e7; return okLL(a, b) ? [b, a] : null; }
    if (v.latE7 != null){ var c = v.latE7 / 1e7, d = v.lngE7 / 1e7; return okLL(c, d) ? [d, c] : null; }
    if (v.latitude != null){ return okLL(+v.latitude, +v.longitude) ? [+v.longitude, +v.latitude] : null; }
  }
  return null;
}
function ms(v){ if (!v) return null; var t = Date.parse(v); return isNaN(t) ? null : t; }

// Reads the three Google Timeline layouts: on-device "semanticSegments", the phone-export array
// (Android/iOS, "geo:" strings), and the older Takeout "timelineObjects". Never invents trips:
// segments without a usable travel type or coordinates are counted and skipped.
function parseTimeline(json){
  var report = { format: null, skippedUnknownType: 0, skippedNoCoords: 0, segments: 0 };
  var trips = [], visits = [];

  function addTrip(type, st, en, path, p0, p1, distM){
    var mode = TYPE_MODE[normType(type)];
    if (!mode){ report.skippedUnknownType++; return; }
    if (p0 && (!path.length || hav(path[0], p0) > 0.05)) path.unshift([p0[0], p0[1], st]);
    if (p1 && (!path.length || hav(path[path.length - 1], p1) > 0.05)) path.push([p1[0], p1[1], en]);
    if (path.length < 2){ report.skippedNoCoords++; return; }
    trips.push({ mode: mode, start: st, end: en, pts: path, reportedKm: distM != null && isFinite(+distM) ? (+distM) / 1000 : null });
  }
  function pathFrom(list, st){
    var out = [];
    (list || []).forEach(function(q){
      var p = parsePoint(q && (q.point || q));
      if (!p) return;
      var t = null;
      if (q && q.time) t = ms(q.time);
      else if (q && q.timestamp) t = ms(q.timestamp);
      else if (q && q.durationMinutesOffsetFromStartTime != null && st != null) t = st + (+q.durationMinutesOffsetFromStartTime) * 60000;
      out.push([p[0], p[1], t]);
    });
    return out;
  }
  function fromSegment(s){
    report.segments++;
    var st = ms(s.startTime), en = ms(s.endTime);
    if (s.activity){
      var a = s.activity, cand = a.topCandidate || {};
      addTrip(cand.type || a.type || a.activityType, st, en, pathFrom(s.timelinePath, st), parsePoint(a.start), parsePoint(a.end), a.distanceMeters);
    } else if (s.visit){
      var c = s.visit.topCandidate || {}, p = parsePoint(c.placeLocation);
      if (p) visits.push({ pt: p, start: st, end: en, type: normType(c.semanticType) });
    }
  }
  function fromLegacy(o){
    report.segments++;
    if (o.activitySegment){
      var a = o.activitySegment, d = a.duration || {};
      var st = ms(d.startTimestamp), en = ms(d.endTimestamp);
      var list = (a.waypointPath && a.waypointPath.waypoints) || (a.simplifiedRawPath && a.simplifiedRawPath.points) ||
                 (a.transitPath && a.transitPath.transitStops) || [];
      addTrip(a.activityType, st, en, pathFrom(list, st), parsePoint(a.startLocation), parsePoint(a.endLocation), a.distance);
    } else if (o.placeVisit){
      var v = o.placeVisit, l = v.location || {}, dd = v.duration || {}, p = parsePoint(l);
      if (p) visits.push({ pt: p, start: ms(dd.startTimestamp), end: ms(dd.endTimestamp), type: normType(l.semanticType) });
    }
  }

  if (Array.isArray(json)){ report.format = "device-export"; json.forEach(fromSegment); }
  else if (json && Array.isArray(json.semanticSegments)){ report.format = "semanticSegments"; json.semanticSegments.forEach(fromSegment); }
  else if (json && Array.isArray(json.timelineObjects)){ report.format = "takeout-legacy"; json.timelineObjects.forEach(fromLegacy); }
  else if (json && Array.isArray(json.locations)) throw new Error("This is a raw Records.json (location points only, no travel modes). Export \"Timeline\" from the Google Maps app on your phone instead.");
  else throw new Error("Unrecognised file. Expected a Google Timeline export (JSON).");

  trips.sort(function(x, y){ return (x.start == null ? Infinity : x.start) - (y.start == null ? Infinity : y.start); });
  return { trips: trips, visits: visits, report: report };
}

// Glitch filter + simplification. Returns null if nothing usable remains.
function cleanTrip(t){
  var M = MODES[t.mode] || MODES.car, removed = 0;
  var out = [t.pts[0]];
  for (var i = 1; i < t.pts.length; i++){
    var p = t.pts[i], q = out[out.length - 1], d = hav(q, p);
    if (d < 0.0005) continue;
    if (p[2] != null && q[2] != null && p[2] > q[2]){
      var kmh = d / ((p[2] - q[2]) / 3600000);
      if (kmh > M.maxKmh * 1.5 && d > 0.2){ removed++; continue; }
    }
    out.push(p);
  }
  for (var pass = 0; pass < 3; pass++){
    var changed = false;
    for (var j = 1; j < out.length - 1; j++){
      var A = out[j - 1], B = out[j], C = out[j + 1];
      var ab = hav(A, B), bc = hav(B, C);
      if (ab > 0.3 && bc > 0.3 && ab + bc > 3 * hav(A, C) + 0.3){ out.splice(j, 1); removed++; changed = true; j--; }
    }
    if (!changed) break;
  }
  if (out.length < 2) return null;
  var first = out[0], last = out[out.length - 1];
  var line, km;
  if (t.mode === "flight"){
    line = greatCircle(first, last, 64);
    km = t.reportedKm || pathKm(line);
  } else {
    var simp = rdp(out, 0.03);
    line = simp.map(function(p){ return [p[0], p[1]]; });
    var detailed = out.length >= 3;
    km = detailed ? pathKm(out) : (t.reportedKm || pathKm(out));
  }
  if (!(km > 0) || line.length < 2) return null;
  return { mode: t.mode, start: t.start, end: t.end, line: line, km: km, glitches: removed, fromName: "", toName: "", fromHome: false, toHome: false };
}

function filterTrips(trips, opts){
  opts = opts || {};
  return trips.filter(function(t){
    if (opts.year && opts.year !== "all"){
      if (t.start == null || new Date(t.start).getFullYear() !== +opts.year) return false;
    }
    if (!opts.includeWalkBike && (t.mode === "walk" || t.mode === "bike")) return false;
    return true;
  });
}

// Most likely home: a "HOME" visit if Timeline labelled one, otherwise the place with the longest total dwell time.
function detectHome(visits){
  var cells = {}, anyHome = false;
  visits.forEach(function(v){
    var w = (v.start != null && v.end != null && v.end > v.start) ? (v.end - v.start) : 1;
    var k = Math.round(v.pt[1] / 0.003) + "_" + Math.round(v.pt[0] / 0.003);
    var c = cells[k] || (cells[k] = { w: 0, lat: 0, lon: 0, home: 0 });
    c.w += w; c.lat += v.pt[1] * w; c.lon += v.pt[0] * w;
    if (/HOME/.test(v.type)){ c.home += w; anyHome = true; }
  });
  var best = null;
  Object.keys(cells).forEach(function(k){
    var c = cells[k], score = anyHome ? c.home : c.w;
    if (score > 0 && (!best || score > best.score)) best = { score: score, c: c };
  });
  return best ? { lon: best.c.lon / best.c.w, lat: best.c.lat / best.c.w } : null;
}

// Privacy: every point within radiusKm of home is removed from the drawn line; trip ends that were at home
// start/finish at cityPt (a city-level point) instead. Distances (km) are kept as recorded.
function hideHome(trips, home, cityPt, radiusKm){
  var H = [home.lon, home.lat], hidden = 0, kept = [];
  trips.forEach(function(t){
    var L = t.line, n = L.length;
    var startHome = hav(L[0], H) <= radiusKm, endHome = hav(L[n - 1], H) <= radiusKm;
    if (!startHome && !endHome){ kept.push(t); return; }
    hidden++;
    var a = startHome ? cityPt : L[0], b = endHome ? cityPt : L[n - 1];
    if (t.mode === "flight") t.line = greatCircle(a, b, 64);
    else {
      var mid = L.slice(1, n - 1).filter(function(p){ return hav(p, H) > radiusKm; });
      t.line = [a].concat(mid, [b]);
    }
    t.fromHome = startHome; t.toHome = endHome;
    if (startHome && endHome && hav(a, b) < 0.05) return;   // home -> home: nothing left to draw
    kept.push(t);
  });
  trips.length = 0; kept.forEach(function(t){ trips.push(t); });
  return hidden;
}

function cumulative(line){ var c = [0]; for (var i = 1; i < line.length; i++) c.push(c[i - 1] + hav(line[i - 1], line[i])); return c; }

// Pacing: quick through repeat local trips, slower for long journeys.
function buildStory(trips, opts){
  opts = opts || {};
  var intro = opts.intro != null ? opts.intro : 0.8, finale = opts.finale != null ? opts.finale : 3.2, card = opts.card != null ? opts.card : 4;
  var seen = [], cur = intro, totalKm = 0, places = {};
  function near(p){ for (var i = 0; i < seen.length; i++) if (hav(seen[i], p) < 8) return true; return false; }
  trips.forEach(function(tr, i){
    var a = tr.line[0], b = tr.line[tr.line.length - 1];
    tr.cum = cumulative(tr.line);
    tr.local = tr.km < 40 && tr.mode !== "flight";
    tr.repeat = tr.local && near(a) && near(b);
    tr.dur = tr.repeat ? 0.4 : tr.local ? 0.9 : clamp(2.2 + 2.0 * Math.log10(Math.max(tr.km, 1) / 50), 2.5, 9);
    tr.t0 = cur; cur += tr.dur;
    tr.cumKm = totalKm; totalKm += tr.km;
    tr.color = PALETTE[i % PALETTE.length];
    if (!near(a)) seen.push(a); if (!near(b)) seen.push(b);
    [tr.fromName, tr.toName].forEach(function(n){ if (n) places[n] = 1; });
  });
  var first = trips.length ? trips.find(function(t){ return t.start != null; }) : null;
  var lastT = null; trips.forEach(function(t){ if (t.start != null) lastT = t; });
  return {
    trips: trips, intro: intro, tEnd: cur, finale: finale, card: card, tFinaleEnd: cur + finale, total: cur + finale + card,
    totalKm: totalKm, count: trips.length, places: Object.keys(places).length,
    firstDate: first ? first.start : null, lastDate: lastT ? lastT.start : null
  };
}

function ease(p){ p = clamp(p, 0, 1); return p * p * (3 - 2 * p); }

function stateAt(story, t){
  var tr = story.trips;
  if (!tr.length) return { phase: "empty" };
  if (t < story.intro) return { phase: "intro", i: 0, p: 0, doneKm: 0, f: t / story.intro };
  if (t >= story.tEnd){
    var f = clamp((t - story.tEnd) / story.finale, 0, 1);
    if (t >= story.tFinaleEnd) return { phase: "card", i: tr.length - 1, p: 1, doneKm: story.totalKm, f: 1, c: clamp((t - story.tFinaleEnd) / story.card, 0, 1) };
    return { phase: "finale", i: tr.length - 1, p: 1, doneKm: story.totalKm, f: f };
  }
  var lo = 0, hi = tr.length - 1;
  while (lo < hi){ var mid = (lo + hi + 1) >> 1; if (tr[mid].t0 <= t) lo = mid; else hi = mid - 1; }
  var p = clamp((t - tr[lo].t0) / tr[lo].dur, 0, 1), pe = ease(p);
  return { phase: "trip", i: lo, p: p, pe: pe, doneKm: tr[lo].cumKm + pe * tr[lo].km };
}

// Portion of a trip's line up to fraction f of its length, plus the exact head position and heading.
function sliceLine(tr, f){
  var line = tr.line, cum = tr.cum;
  if (f <= 0) return { coords: [line[0], line[0]], head: line[0], bearing: bearing(line[0], line[1]) };
  if (f >= 1) return { coords: line.slice(), head: line[line.length - 1], bearing: bearing(line[line.length - 2], line[line.length - 1]) };
  var target = f * cum[cum.length - 1], lo = 1, hi = cum.length - 1;
  while (lo < hi){ var m = (lo + hi) >> 1; if (cum[m] >= target) hi = m; else lo = m + 1; }
  var seg = (cum[lo] - cum[lo - 1]) || 1e-9, r = (target - cum[lo - 1]) / seg;
  var A = line[lo - 1], B = line[lo];
  var head = [A[0] + (B[0] - A[0]) * r, A[1] + (B[1] - A[1]) * r];
  return { coords: line.slice(0, lo).concat([head]), head: head, bearing: bearing(A, B) };
}

function fmtKm(n){ return Math.round(n).toLocaleString("en-US"); }
function monthOf(msv){
  if (msv == null) return null;
  var d = new Date(msv);
  return { month: d.toLocaleString("en-US", { month: "long" }).toUpperCase(), year: d.getFullYear(), key: d.getFullYear() * 12 + d.getMonth() };
}

// --- Synthetic Timeline (new on-device layout) for demos and tests. Not real data. ---
function makeSampleTimeline(year){
  year = year || 2026;
  var seed = 7; function rnd(){ seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; }
  var C = { home: [77.6245, 12.9352], office: [77.6408, 12.9784], mkt: [77.5946, 12.9716], cafe: [77.6101, 12.9279],
    mysuru: [76.6394, 12.2958], chennai: [80.2707, 13.0827], delhi: [77.2090, 28.6139], mumbai: [72.8777, 19.0760],
    goa: [74.1240, 15.2993], kochi: [76.2673, 9.9312], jaipur: [75.7873, 26.9124], hampi: [76.4600, 15.3350], pune: [73.8567, 18.5204] };
  function ll(p){ return p[1].toFixed(5) + "\u00B0, " + p[0].toFixed(5) + "\u00B0"; }
  function iso(m){ return new Date(m).toISOString(); }
  var segs = [];
  function trip(dateMs, a, b, type, nPts, glitch){
    var km = hav(a, b), speed = { FLYING: 750, IN_TRAIN: 70, IN_BUS: 45, IN_PASSENGER_VEHICLE: 40, WALKING: 5 }[type] || 40;
    var dur = Math.max(10, km / speed * 3600000) , path = [];
    var jit = type === "FLYING" ? 0 : Math.min(0.02, km / 4000);
    for (var i = 0; i <= nPts; i++){
      var f = i / nPts;
      path.push({ point: ll([a[0] + (b[0] - a[0]) * f + (i && i < nPts ? (rnd() - 0.5) * jit : 0), a[1] + (b[1] - a[1]) * f + (i && i < nPts ? (rnd() - 0.5) * jit : 0)]), time: iso(dateMs + f * dur) });
    }
    if (glitch && nPts > 4) path[Math.floor(nPts / 2)].point = ll([a[0] + 8, a[1] + 6]);   // 800 km GPS jump
    segs.push({ startTime: iso(dateMs), endTime: iso(dateMs + dur), activity: { start: { latLng: ll(a) }, end: { latLng: ll(b) },
      distanceMeters: km * 1000 * (type === "FLYING" ? 1 : 1.2), topCandidate: { type: type, probability: 0.9 } }, timelinePath: type === "FLYING" ? [] : path });
    return dateMs + dur;
  }
  function visit(startMs, endMs, p, sem){
    segs.push({ startTime: iso(startMs), endTime: iso(endMs), visit: { hierarchyLevel: 0, probability: 0.9, topCandidate: { placeLocation: { latLng: ll(p) }, semanticType: sem || "UNKNOWN", probability: 0.9 } } });
  }
  var D = function(m, d, h){ return Date.UTC(year, m - 1, d, h || 3, 30); };
  // weekday commute style repeat trips
  for (var m = 1; m <= 12; m++) for (var k = 0; k < 3; k++){
    var day = 3 + k * 7, t0 = D(m, day, 3);
    var tEnd = trip(t0, C.home, C.office, "IN_PASSENGER_VEHICLE", 8, m === 4 && k === 1);
    visit(tEnd, tEnd + 8 * 3600000, C.office, "WORK");
    trip(D(m, day, 12), C.office, C.home, "IN_PASSENGER_VEHICLE", 8);
    visit(D(m, day, 13), D(m, day + 1, 2), C.home, "HOME");
    if (k === 1) { trip(D(m, day + 1, 5), C.home, C.cafe, "WALKING", 4); trip(D(m, day + 1, 7), C.cafe, C.mkt, "IN_PASSENGER_VEHICLE", 6); }
  }
  var trips = [
    [2, 8, C.home, C.mysuru, "IN_BUS", 30], [2, 9, C.mysuru, C.home, "IN_BUS", 30],
    [3, 14, C.home, C.delhi, "FLYING", 0], [3, 20, C.delhi, C.jaipur, "IN_TRAIN", 40], [3, 23, C.jaipur, C.delhi, "IN_TRAIN", 40], [3, 25, C.delhi, C.home, "FLYING", 0],
    [5, 2, C.home, C.goa, "IN_PASSENGER_VEHICLE", 60], [5, 6, C.goa, C.home, "IN_PASSENGER_VEHICLE", 60],
    [6, 12, C.home, C.chennai, "IN_TRAIN", 35], [6, 14, C.chennai, C.home, "IN_TRAIN", 35],
    [8, 5, C.home, C.mumbai, "FLYING", 0], [8, 9, C.mumbai, C.pune, "IN_PASSENGER_VEHICLE", 40], [8, 11, C.pune, C.home, "FLYING", 0],
    [10, 17, C.home, C.hampi, "IN_BUS", 45], [10, 19, C.hampi, C.home, "IN_BUS", 45],
    [11, 21, C.home, C.kochi, "FLYING", 0], [11, 26, C.kochi, C.home, "FLYING", 0]
  ];
  trips.forEach(function(r){ trip(D(r[0], r[1], 4), r[2], r[3], r[4], r[5] || 2); });
  segs.push({ startTime: iso(D(1, 1, 0)), endTime: iso(D(1, 1, 1)), timelinePath: [{ point: ll(C.home), time: iso(D(1, 1, 0)) }] });   // path-only segment: ignored, no mode
  return { semanticSegments: segs };
}

var API = {
  hav: hav, pathKm: pathKm, bearing: bearing, greatCircle: greatCircle, rdp: rdp, clamp: clamp, ease: ease,
  MODES: MODES, TYPE_MODE: TYPE_MODE, PALETTE: PALETTE,
  parsePoint: parsePoint, parseTimeline: parseTimeline, cleanTrip: cleanTrip, filterTrips: filterTrips,
  detectHome: detectHome, hideHome: hideHome, buildStory: buildStory, stateAt: stateAt, sliceLine: sliceLine,
  cumulative: cumulative, fmtKm: fmtKm, monthOf: monthOf, makeSampleTimeline: makeSampleTimeline
};
if (typeof module !== "undefined" && module.exports) module.exports = API; else root.TMLogic = API;
})(typeof window !== "undefined" ? window : this);

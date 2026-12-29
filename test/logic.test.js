const L = require("../src/logic.js");
let fail = 0;
function ok(c, m){ if (!c){ console.log("FAIL:", m); fail++; } else console.log("ok  :", m); }

// parsePoint formats
ok(JSON.stringify(L.parsePoint("12.9716\u00B0, 77.5946\u00B0")) === "[77.5946,12.9716]", "parsePoint degree string");
ok(JSON.stringify(L.parsePoint("geo:12.97,77.59")) === "[77.59,12.97]", "parsePoint geo:");
ok(JSON.stringify(L.parsePoint({latitudeE7:129716000,longitudeE7:775946000})) === "[77.5946,12.9716]", "parsePoint E7");
ok(L.parsePoint("95.0, 10") === null, "parsePoint rejects bad lat");

// sample timeline -> parse
const sample = L.makeSampleTimeline(2026);
const res = L.parseTimeline(sample);
ok(res.report.format === "semanticSegments", "format detected");
ok(res.trips.length > 50 && res.visits.length > 30, "trips="+res.trips.length+" visits="+res.visits.length);
ok(res.trips.every(t => L.MODES[t.mode]), "all trips have known modes");

// filter + clean
const f = L.filterTrips(res.trips, {year: 2026, includeWalkBike: false});
ok(f.every(t => t.mode !== "walk"), "walking excluded by default");
const cleaned = f.map(L.cleanTrip).filter(Boolean);
ok(cleaned.length === f.length, "all cleaned: "+cleaned.length);
const glitched = cleaned.filter(t => t.glitches > 0);
ok(glitched.length >= 1, "glitch detected & removed in "+glitched.length+" trip(s)");
ok(glitched.every(t => t.line.every(p => p[0] < 80 && p[0] > 70 && p[1] < 20)), "glitch point not in drawn line");
const fl = cleaned.find(t => t.mode === "flight");
ok(fl && fl.line.length === 65, "flight is a 65-pt great-circle arc");
ok(Math.abs(fl.km - L.pathKm(fl.line)) / fl.km < 0.2, "flight km ~ arc length "+fl.km.toFixed(0));

// home privacy
const home = L.detectHome(res.visits);
ok(home && L.hav([home.lon, home.lat], [77.6245, 12.9352]) < 0.2, "home detected near synthetic home");
const city = [77.59, 12.97];
const before = cleaned.length;
const hidden = L.hideHome(cleaned, home, city, 1.5);
ok(hidden > 10, "trips touching home rewritten: "+hidden);
const H = [home.lon, home.lat];
ok(cleaned.every(t => t.line.every(p => L.hav(p, H) > 1.5)), "no drawn point within 1.5 km of home");
ok(cleaned.some(t => t.fromHome || t.toHome), "home flags set");
ok(JSON.stringify(cleaned).indexOf("12.9352") === -1, "exact home latitude not present in output");

// story
cleaned.sort((a,b)=>a.start-b.start);
const story = L.buildStory(cleaned);
ok(story.count === cleaned.length && story.total > story.tEnd, "story built, total "+story.total.toFixed(1)+"s");
const rep = cleaned.filter(t => t.repeat), long = cleaned.filter(t => t.km > 800);
ok(rep.length > 5 && rep.every(t => t.dur === 0.4), "repeat local trips are fast ("+rep.length+")");
ok(long.length >= 1 && Math.min(...long.map(t=>t.dur)) > Math.max(...rep.map(t=>t.dur))*3, "long trips slower than repeats");
const sumKm = cleaned.reduce((s,t)=>s+t.km,0);
ok(Math.abs(story.totalKm - sumKm) < 1e-6, "total km = sum of trip km ("+Math.round(sumKm)+")");
// stateAt sanity
const s0 = L.stateAt(story, 0.1), s1 = L.stateAt(story, story.trips[3].t0 + story.trips[3].dur*0.5), s2 = L.stateAt(story, story.tEnd+1), s3 = L.stateAt(story, story.total-0.1);
ok(s0.phase==="intro" && s1.phase==="trip" && s1.i===3 && s2.phase==="finale" && s3.phase==="card", "phases intro/trip/finale/card");
ok(s1.doneKm > story.trips[3].cumKm && s1.doneKm < story.trips[3].cumKm + story.trips[3].km, "running km within trip range");
// monotonic km counter
let prev=-1, mono=true; for (let t=0;t<story.total;t+=0.05){ const k=L.stateAt(story,t).doneKm||0; if (k<prev-1e-9) mono=false; prev=k; }
ok(mono, "km counter monotonic");
const sl = L.sliceLine(story.trips[0], 0.5);
ok(sl.coords.length >= 2 && sl.head, "sliceLine head");

// antimeridian: Tokyo -> LA unwrapped
const gc = L.greatCircle([139.7, 35.7], [-118.2, 34.0], 32);
let maxJump = 0; for (let i=1;i<gc.length;i++) maxJump = Math.max(maxJump, Math.abs(gc[i][0]-gc[i-1][0]));
ok(maxJump < 30, "great circle has no antimeridian jump (max step "+maxJump.toFixed(1)+"deg)");

// formats: legacy + array + raw records
const legacy = {timelineObjects:[{activitySegment:{startLocation:{latitudeE7:129352000,longitudeE7:776245000},endLocation:{latitudeE7:122958000,longitudeE7:766394000},duration:{startTimestamp:"2026-02-08T03:00:00Z",endTimestamp:"2026-02-08T06:00:00Z"},distance:150000,activityType:"IN_BUS",waypointPath:{waypoints:[{latE7:129000000,lngE7:775000000}]}}},{placeVisit:{location:{latitudeE7:129352000,longitudeE7:776245000,semanticType:"TYPE_HOME"},duration:{startTimestamp:"2026-02-08T10:00:00Z",endTimestamp:"2026-02-09T01:00:00Z"}}}]};
const lg = L.parseTimeline(legacy); ok(lg.trips.length===1 && lg.trips[0].mode==="bus" && lg.visits.length===1, "legacy takeout parsed");
const arr = L.parseTimeline([{startTime:"2026-02-08T03:00:00Z",endTime:"2026-02-08T04:00:00Z",activity:{start:"geo:12.9,77.6",end:"geo:12.3,76.6",distanceMeters:"140000",topCandidate:{type:"in passenger vehicle"}}},{startTime:"2026-02-08T05:00:00Z",endTime:"2026-02-08T06:00:00Z",activity:{start:"geo:12.9,77.6",end:"geo:12.3,76.6",topCandidate:{type:"UNKNOWN_ACTIVITY_TYPE"}}}]);
ok(arr.trips.length===1 && arr.trips[0].mode==="car" && arr.report.skippedUnknownType===1, "device array parsed; unknown type skipped (not invented)");
let threw=false; try{ L.parseTimeline({locations:[]}); }catch(e){ threw=/Records\.json/.test(e.message); } ok(threw, "raw Records.json rejected with guidance");
threw=false; try{ L.parseTimeline({foo:1}); }catch(e){ threw=true; } ok(threw, "unknown file rejected");

console.log(fail ? ("\n"+fail+" FAILED") : "\nALL PASSED");
process.exit(fail?1:0);

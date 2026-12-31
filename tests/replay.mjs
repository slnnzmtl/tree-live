// Runs a sound trace through the music engine and compares what it found with the marks set by hand.
// Usage: node tests/replay.mjs <trace.json> [more traces]
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

export const engine = () => new Function(readFileSync(new URL("../Sources/music.js", import.meta.url), "utf8") + "\nreturn {MUSIC,MUSIC_VERSION,newMusic,musicHear,musicTake};")();

/** measurements and a tempo, or a whole trace. Gives the kicks [at, strength], events [at, name], states [at, state], lines [at, energy, confidence, tension, seconds a beat], and the engine at the end. */
export function replay(from, tempo) {
  const M = engine(), m = M.newMusic(), out = { kicks: [], events: [], states: [], lines: [], end: m };
  const trace = Array.isArray(from) ? null : from, all = trace ? trace.samples.map(([at, a, b, c, amp]) => ({ at, db: [a, b, c], amp })) : from, tempos = trace ? trace.tempo : [[-Infinity, tempo]];
  let i = 0, state = "none";
  for (const s of all) {
    while (i + 1 < tempos.length && tempos[i + 1][0] <= s.at) i++;
    M.musicHear(m, s, tempos[i][1]); const f = M.musicTake(m, s.at);
    if (f.kick) out.kicks.push([s.at, f.kick]);
    for (const name in f.events) if (f.events[name]) out.events.push([s.at, name]);
    if (f.state !== state) out.states.push([s.at, state = f.state]);
    out.lines.push([s.at, f.energy, f.confidence, f.tension, f.beat]);
  }
  return out;
}

const round = (v) => Math.round(v * 100) / 100;
/** Marks are set by hand, so an event may be up to 3 s before its mark and 2 s after it. denied: finds near a mark “false detection”. */
export function compare(events, marks) {
  const denied = marks.filter((m) => m[1] === "false").flatMap(([at]) => events.filter(([t]) => t < at + .5 && t > at - 4).map(([t]) => t).slice(-1)), out = { break: null, drop: null, denied };
  for (const [kind, name] of [["break", "breakStart"], ["drop", "dropCandidate"]]) {
    const left = events.filter((e) => e[1] === name).map((e) => e[0]), wanted = marks.filter((m) => m[1] === kind).map((m) => m[0]), missed = [], late = [];
    for (const at of wanted) { const near = left.filter((t) => t > at - 3 && t < at + 2).sort((a, b) => Math.abs(a - at) - Math.abs(b - at))[0]; if (near === undefined) missed.push(at); else { late.push(near - at); left.splice(left.indexOf(near), 1); } }
    out[kind] = { marked: wanted.length, found: wanted.length - missed.length, missed, extra: left, late: late.length ? round(late.reduce((a, b) => a + b, 0) / late.length) : 0 };
  }
  return out;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  if (process.argv.length < 3) { console.error("Usage: node tests/replay.mjs <trace.json> [more traces]"); process.exit(1); }
  const time = (s) => `${Math.floor(s / 60)}:${(s % 60).toFixed(1).padStart(4, "0")}`, list = (a) => a.length ? a.map(time).join(", ") : "none";
  for (const file of process.argv.slice(2)) {
    const trace = JSON.parse(readFileSync(file, "utf8"));
    if (trace.format !== "TreeLive-sound-trace") { console.error(`${file}: this is no sound trace`); process.exitCode = 1; continue; }
    const r = replay(trace), seconds = trace.samples.at(-1)[0], c = compare(r.events, trace.marks), M = engine();
    console.log(`${file}\n  ${time(seconds)} long, ${trace.samples.length} measurements, source ${trace.source}, BPM ${trace.tempo.map((t) => t[1]).join(" then ")}, detector ${M.MUSIC_VERSION} (recorded with ${trace.detector.version})`);
    const sure = r.lines.map((l) => l[2]).sort((a, b) => a - b), old = trace.seen.kicks.length;
    console.log(`  kicks ${r.kicks.length} (${old} while recording), ${(r.kicks.length / seconds * 60).toFixed(0)} a minute; sureness, middle value ${round(sure[sure.length >> 1])}`);
    for (const kind of ["break", "drop"]) console.log(`  ${kind}s: ${c[kind].found} of ${c[kind].marked} marked found, ${c[kind].late} s after the mark on average; missed at ${list(c[kind].missed)}; not marked: ${list(c[kind].extra)}`);
    console.log(`  marked as false: ${list(c.denied)}\n  what happened:`);
    for (const [at, what] of [...r.events, ...r.states.map(([t, s]) => [t, `[${s}]`]), ...trace.marks.map(([t, s]) => [t, `<- marked: ${s}`])].sort((a, b) => a[0] - b[0])) console.log(`    ${time(at).padStart(7)}  ${what}`);
  }
}

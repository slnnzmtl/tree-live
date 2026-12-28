// The page in WebKit, which the Mac app shows it in: it lays grids out and hands
// out pointer events in its own way. webkit.swift holds the window.
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import path from "node:path";
import readline from "node:readline";
import { test } from "node:test";
import { ROOT, buildPage, run, tempDir } from "./tools.mjs";

const dir = buildPage(), program = path.join(tempDir(), "webkit");
run("swiftc", [path.join(ROOT, "tests/webkit.swift"), "-o", program]);

/** Open the page in a WebKit window of its own process. */
async function openWebKit(width, height) {
  const child = spawn(program, [path.join(dir, "Tree-Live.html"), String(width), String(height)], { stdio: ["pipe", "pipe", "inherit"] });
  const kill = () => child.kill("SIGKILL");
  process.on("exit", kill);
  // Writing to a program that has ended is an error of its own; the missing answer says it better.
  child.stdin.on("error", () => {});
  const lines = readline.createInterface({ input: child.stdout })[Symbol.asyncIterator]();
  const answer = async (to) => {
    let timer;
    const late = new Promise((_, no) => { timer = setTimeout(() => no(new Error(`WebKit did not answer: ${to}`)), 30_000); });
    const { value: line } = await Promise.race([lines.next(), late]).finally(() => clearTimeout(timer));
    if (!line) throw new Error(`The WebKit program ended at: ${to}`);
    const { value, error } = JSON.parse(line);
    if (error) throw new Error(`${error}\nin WebKit, at: ${to}`);
    return value;
  };
  const send = (command) => { const text = JSON.stringify(command); child.stdin.write(text + "\n"); return answer(text); };
  const page = {
    eval: async (expression) => JSON.parse((await send({ eval: `JSON.stringify([${expression}])` })))[0],
    async until(expression, ms = 30_000) {
      for (const end = Date.now() + ms; !(await page.eval(`!!(${expression})`)); await new Promise((r) => setTimeout(r, 20)))
        if (Date.now() > end) throw new Error(`Never became true in WebKit: ${expression}`);
    },
    size: (w, h) => send({ size: [w, h] }),
    mouse: (kind, at) => send({ mouse: kind, at }),
    close() { process.off("exit", kill); kill(); },
  };
  try {
    await answer("loading the page");
    await page.until("mapData&&frameTotal>1");
  } catch (e) { page.close(); throw e; }
  return page;
}

const LAYOUTS = ["standard", "performance", "preview"];
const PARTS = [".monitor", "#treeDeck", "#backNow", "#treeLayer", "#backLayer", ".hits", ".quick", "#details"];
const IN_PREVIEW = [".monitor", "#treeDeck", "#backNow", ".hits"];

test("WebKit: the parts of each layout lie side by side inside the window, and the decks hold their contents", async () => {
  const p = await openWebKit(1280, 720);
  try {
    // Both layers run and have a next look, so that the decks are full.
    await p.eval("(back.on=true,Object.assign(back.auto,{seq:true,link:'scene'}),select(7),setLanes(true,true),displayAuto(),backShow(),0)");
    const wrong = [];
    for (const [w, h] of [[1280, 720], [1181, 720], [1360, 855], [1920, 1080]]) {
      await p.size(w, h);
      for (const k of LAYOUTS) {
        const at = `${k} at ${w}×${h}`;
        await p.eval(`(setLayout('${k}'),showNext(),backShowNext(),showLook(),0)`);
        await p.until(`innerWidth===${w}&&innerHeight===${h}&&document.documentElement.style.getPropertyValue('--top')===$('top').offsetHeight+'px'`);
        assert.equal(await p.eval("layoutNow()"), k);
        const parts = await p.eval(`${JSON.stringify(PARTS)}.map(s=>[s,document.querySelector(s)]).filter(([,e])=>e.getClientRects().length).map(([s,e])=>{const r=e.getBoundingClientRect();return [s,r.left,r.top,r.right,r.bottom]})`);
        assert.deepEqual(parts.map((x) => x[0]).sort(), [...(k === "preview" ? IN_PREVIEW : PARTS)].sort(), at);
        parts.forEach(([s, l, t, r, b], i) => {
          if (l < 0 || t < 0 || r > w || b > h || r - l <= 60 || b - t <= 30) wrong.push(`${s} is cut or outside the window, ${at}`);
          for (const [s2, l2, t2, r2, b2] of parts.slice(i + 1)) if (l < r2 && l2 < r && t < b2 && t2 < b) wrong.push(`${s} lies on ${s2}, ${at}`);
        });
        // Half a pixel is rounding. What lies in something that sticks out is not named again.
        const out = await p.eval("['treeDeck','backNow'].flatMap(id=>{const d=$(id).getBoundingClientRect(),out=[...$(id).querySelectorAll('*')].filter(e=>e.getClientRects().length).filter(e=>{const r=e.getBoundingClientRect();return r.left<d.left-.5||r.right>d.right+.5||r.top<d.top-.5||r.bottom>d.bottom+.5});return out.filter(e=>!out.includes(e.parentNode)).map(e=>(e.id||e.className||e.tagName)+' sticks out of '+id)})");
        wrong.push(...out.map((x) => `${x}, ${at}`));
      }
    }
    assert.deepEqual(wrong, []);
  } finally { p.close(); }
});

test("WebKit: a strobe held with the mouse ends with the release, also when the layout changes meanwhile", async () => {
  const p = await openWebKit(1280, 720);
  try {
    const held = [];
    for (const from of LAYOUTS) for (const to of LAYOUTS) {
      if (from === to) continue;
      await p.eval(`(setLayout('${from}'),strobeHold=false,0)`);
      // Counted at the window, before the page's own listeners can stop anything.
      await p.eval("(window.ups=0,window.countUps??=(addEventListener('pointerup',()=>ups++,true),true),0)");
      const at = await p.eval("(r=>[r.x+r.width/2,r.y+r.height/2])($('strobeF').getBoundingClientRect())");
      await p.mouse("down", at);
      await p.until("strobeHold");
      await p.eval(`(setLayout('${to}'),0)`);
      await p.mouse("up", at);
      await p.until("ups===1");
      if (await p.eval("strobeHold")) held.push(`${from} to ${to}`);
    }
    assert.deepEqual(held, []);
  } finally { p.close(); }
});

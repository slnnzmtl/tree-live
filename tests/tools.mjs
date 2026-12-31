// What the tests share: a private build of the page, a real browser to open it
// in, and the native renderer's pictures. No npm packages: it needs Node 22+,
// Xcode Command Line Tools and Playwright's Chromium, which start.sh checks.
import { execFileSync, spawn, spawnSync } from "node:child_process";
import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
export const SOURCES = path.join(ROOT, "Sources");

// Cleaning up hangs on "exit", which a signal skips unless it is turned into one.
for (const s of ["SIGINT", "SIGTERM"]) process.on(s, () => process.exit(130));
const made = [];
process.on("exit", () => made.forEach((d) => fs.rmSync(d, { recursive: true, force: true })));
export function tempDir() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "treelive-test-"));
  made.push(dir);
  return dir;
}

export function run(cmd, args, options = {}) {
  const done = spawnSync(cmd, args, { encoding: "utf8", maxBuffer: 1 << 28, ...options });
  if (done.error) throw done.error;
  if (done.status !== 0) throw new Error(`${cmd} ${args.join(" ")} ended with ${done.status ?? done.signal}\n${done.stderr || done.stdout}`);
  return done.stdout;
}

/** A copy of Sources, so that building never writes into the checkout. */
export function copySources() {
  const to = path.join(tempDir(), "Sources");
  fs.cpSync(path.join(ROOT, "Palms"), path.join(to, "../Palms"), { recursive: true });
  fs.cpSync(SOURCES, to, { recursive: true, filter: (f) => !["dist", "TreeLive", "check"].includes(path.relative(SOURCES, f)) });
  return to;
}

/** Build both pages from Sources and return the folder that holds it. */
export function buildPage() {
  const out = tempDir();
  execFileSync(process.execPath, ["build.cjs", out], { cwd: SOURCES });
  return out;
}

/** Playwright's cached headless Chromium, the newest one; CHROMIUM overrides it. */
export function chromium() {
  if (process.env.CHROMIUM) return process.env.CHROMIUM;
  const cache = path.join(os.homedir(), "Library/Caches/ms-playwright");
  const found = (fs.existsSync(cache) ? fs.readdirSync(cache) : [])
    .filter((d) => d.startsWith("chromium_headless_shell-"))
    .sort((a, b) => b.split("-").pop() - a.split("-").pop())
    .flatMap((d) => fs.readdirSync(path.join(cache, d)).map((s) => path.join(cache, d, s, "chrome-headless-shell")))
    .find((f) => fs.existsSync(f));
  if (!found) throw new Error("No Chromium for the page tests. Run: npx playwright install chromium-headless-shell");
  return found;
}

// Nothing of the show is drawn, nor copied into the small "Output now" picture. The stills on the pads stay empty then,
// so copying them into the cards of Sequence is left out too: a redraw makes dozens of copies. Photos are still drawn.
const STILL = `WebGL2RenderingContext.prototype.drawArrays=()=>{};{const real=CanvasRenderingContext2D.prototype.drawImage;
CanvasRenderingContext2D.prototype.drawImage=function(from,...a){if(!(from instanceof HTMLCanvasElement&&(from.matches(".still")||from.getContext("webgl2"))))real.call(this,from,...a)}}
// Nor are the soft edges of the mask blurred, which takes a fifth of a second for every change of it.
Object.defineProperty(CanvasRenderingContext2D.prototype,"filter",{get:()=>"none",set(){}});`;

// Nothing is drawn, so nothing needs the real shaders either: compiling them in software takes most of a second of CPU per page.
const NO_SHADERS = `{const real=WebGL2RenderingContext.prototype.shaderSource;WebGL2RenderingContext.prototype.shaderSource=function(s){
real.call(this,s,"#version 300 es\\nprecision highp float;"+(this.getShaderParameter(s,this.SHADER_TYPE)===this.VERTEX_SHADER?"void main(){gl_Position=vec4(0);}":"out vec4 o;void main(){o=vec4(0);}"))}}`;

// A mask whose map a page of this test file has computed before gets the same answer again, also after a reload and in
// another page. The first one is always computed by a page. A page keeps the last four, a map is 12 MB; the first three
// it computes are kept by the test file as well, as every start asks for the same ones.
const KEEP_MAPS = `{const Real=Worker;let starting=3;window.Worker=class extends Real{
  #kept=new Map();#asked=null;
  constructor(...a){super(...a);this.addEventListener("message",({data})=>{if(!data?.buf||!this.#asked)return;
    const key=this.#asked,{buf,...rest}=data;this.#asked=null;this.#keep(key,structuredClone(data));
    if(!data.grove&&starting-->0&&!data.png)fetch("/map",{method:"PUT",headers:{"x-map":JSON.stringify(rest)},body:new Blob([key,"\\n",buf])})})}
  #keep(key,data){this.#kept.delete(key);this.#kept.set(key,data);if(this.#kept.size>4)this.#kept.delete(this.#kept.keys().next().value)}
  #answer(key,data){this.#keep(key,data);this.onmessage?.({data:structuredClone(data)})}
  postMessage(ask,...a){const key=JSON.stringify(ask),was=this.#kept.get(key),compute=()=>{this.#asked=key;super.postMessage(ask,...a)};
    if(was)return void setTimeout(()=>this.#answer(key,was),0);
    if(starting<=0||ask.png)return compute();
    fetch("/map",{method:"POST",body:key}).then(async r=>{if(r.status!==200)return compute();
      this.#answer(key,{...JSON.parse(r.headers.get("x-map")),buf:new Uint8Array(await r.arrayBuffer())})})}
}}`;
const startMaps = new Map();
/** The other end of KEEP_MAPS: PUT keeps a map, POST asks for one. */
async function mapRequest(q, r) {
  const parts = [];
  for await (const part of q) parts.push(part);
  const body = Buffer.concat(parts);
  if (q.method === "PUT") {
    const end = body.indexOf("\n");
    startMaps.set(body.toString("utf8", 0, end), { rest: q.headers["x-map"], buf: body.subarray(end + 1) });
    return r.writeHead(204).end();
  }
  const was = startMaps.get(body.toString());
  if (!was) return r.writeHead(204).end();
  r.writeHead(200, { "x-map": was.rest }).end(was.buf);
}

// What the Mac app answers, for tests of the code path that feeds Syphon.
// Messages are kept in window.sent.
const BRIDGE = `window.sent=[];window.webkit={messageHandlers:{tree:{postMessage(m){
  window.sent.push(m);if(window.sent.length>200)window.sent.shift();
  if(m.kind==='start')setTimeout(()=>syphonState(true,'Syphon'),0);
  if(m.kind==='frame')setTimeout(()=>frameAck(),0);
  // window.slow: the test answers for the maps itself.
  if(m.kind==='atlas'&&!window.slow)setTimeout(()=>mapReady(m.no),0);
}}}};`;

const READY = "document.readyState==='complete'&&typeof frames!=='undefined'&&mapData&&frameTotal>1";

/**
 * Open the page in headless Chromium, in a new profile. WebGL runs in software
 * at a few frames a second, so wait for a state with until(), never for a time.
 *   native: true       pretend to be the Mac app
 *   still: true        does not draw the show. This browser draws in software, which takes several cores
 *                      and holds up everything else; for tests that do not look at the picture
 *   shaders: true      with still: compiles the real shaders all the same, for a test that draws with them itself
 *   small: true        draws the show, but at 160 x 90 from the first frame on. In software a frame of 1920 x 1080 takes
 *                      all cores for a good part of a second; for tests that look at the picture and not at its size
 *   keepMaps: true     computes the map of a mask once. It takes half a second of CPU, and a test file that starts every test
 *                      from the same tree asks for the same two each time; not for tests of how a map is computed or applied
 *   file, ready       another page of the build, and what is true once it runs
 *   asFile: true       opens the page from the disk, as people do, and not from a server: the browser allows it less
 *   storage: {k: v}    localStorage as an earlier version left it
 * The page's own top-level names (scene, back, config …) work in page.eval().
 */
export async function openPage({ native = false, still = false, shaders = false, small = false, gpu = false, keepMaps = false, asFile = false, storage = {}, file = "Tree-Live.html", ready = READY, width = 1360, height = 855, dir = buildPage() } = {}) {
  const browser = chromium();
  let html = fs.readFileSync(path.join(dir, file), "utf8");
  if (small) {
    const full = '<canvas width="1920" height="1080" id="gpu">';
    if (!html.includes(full)) throw new Error(`small: the page has no ${full}`);
    html = html.replace(full, '<canvas width="160" height="90" id="gpu">');
  }
  const server = http.createServer((q, r) => {
    // A page that is closed may still be sending a map. That request ends with it, and is no error of the test.
    if (q.url === "/map") return void mapRequest(q, r).catch((e) => { if (e.code !== "ECONNRESET") throw e; });
    if (q.url !== "/") return r.writeHead(204).end();
    r.writeHead(200, { "content-type": "text/html; charset=utf-8" }).end(html);
  });
  await new Promise((r) => server.listen(0, "127.0.0.1", r));

  const child = spawn(browser, [
    // Without a graphics card, 2D canvases and the page itself are drawn many times faster directly than through the
    // emulated one, and putting the page together there 60 times a second takes over half a core for as long as it is open.
    // Not with the show at full size: copying that into a 2D canvas then stalls the page.
    ...(still || small ? ["--disable-accelerated-2d-canvas", "--disable-gpu-rasterization", "--disable-gpu-compositing"] : []),
    "--remote-debugging-port=0", ...(gpu ? ["--use-angle=metal"] : ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"]), "--mute-audio",
    `--user-data-dir=${tempDir()}`, `--window-size=${width},${height}`, "about:blank",
  ], { stdio: ["ignore", "ignore", "pipe"] });
  const kill = () => child.kill("SIGKILL");
  process.on("exit", kill);
  const port = await new Promise((resolve, reject) => {
    let log = "";
    child.on("error", reject);
    child.on("exit", () => reject(new Error(`Chromium did not start\n${log}`)));
    child.stderr.on("data", (d) => {
      log += d;
      const m = /DevTools listening on ws:\/\/[^:]+:(\d+)/.exec(log);
      if (m) resolve(m[1]);
    });
  }).catch((e) => { server.close(); throw e; });
  const target = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find((t) => t.type === "page");
  const ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((r, x) => { ws.onopen = r; ws.onerror = x; });

  let id = 0;
  const waiting = new Map();
  const errors = [];
  let loaded = () => {};
  ws.onmessage = ({ data }) => {
    const msg = JSON.parse(data);
    if (msg.id) {
      const [resolve, reject] = waiting.get(msg.id);
      waiting.delete(msg.id);
      return msg.error ? reject(new Error(msg.error.message)) : resolve(msg.result);
    }
    if (msg.method === "Page.loadEventFired") loaded();
    if (msg.method === "Runtime.exceptionThrown") errors.push(msg.params.exceptionDetails.exception?.description || msg.params.exceptionDetails.text);
    if (msg.method === "Runtime.consoleAPICalled" && msg.params.type === "error") errors.push(msg.params.args.map((a) => a.description ?? a.value).join(" "));
  };
  const send = (method, params = {}) => new Promise((resolve, reject) => {
    waiting.set(++id, [resolve, reject]);
    ws.send(JSON.stringify({ id, method, params }));
  });

  const keyOf = (code) => (/^(Key|Digit)/.test(code) ? code.replace(/^(Key|Digit)/, "").toLowerCase() : code === "Space" ? " " : code);
// What the browser itself needs to act on a key: close a dialog, press the button in focus.
const ACTING = { Escape: [27], Enter: [13, "\r"], Space: [32, " "] };
const acting = (code) => { const [n, text] = ACTING[code] ?? []; return { ...(n && { windowsVirtualKeyCode: n }), ...(text && { type: "keyDown", text }) }; };
  const page = {
    /** One DevTools call. */
    send,
    /** Errors the page threw or logged so far. */
    errors,
    async eval(expression) {
      const { result, exceptionDetails: bad } = await send("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true });
      if (bad) throw new Error(bad.exception?.description || bad.text);
      return result.value;
    },
    async until(expression, ms = 180_000) {
      const end = Date.now() + ms;
      while (!(await page.eval(`!!(${expression})`))) {
        if (Date.now() > end) throw new Error(`Never became true: ${expression}\n${errors.join("\n")}`);
        await new Promise((r) => setTimeout(r, 20));
      }
    },
    /** Press a key by its event.code, e.g. press("KeyG") or press("Digit3", { shift: true }). down() holds it, up() lets go. */
    async press(code, options) { await page.down(code, options); await page.up(code, options); },
    down: (code, { shift = false, meta = false, alt = false, repeat = false } = {}) => send("Input.dispatchKeyEvent", { type: "rawKeyDown", autoRepeat: repeat, code, key: keyOf(code), modifiers: (shift ? 8 : 0) + (meta ? 4 : 0) + (alt ? 1 : 0), ...acting(code) }),
    up: (code, { shift = false } = {}) => send("Input.dispatchKeyEvent", { type: "keyUp", code, key: keyOf(code), windowsVirtualKeyCode: ACTING[code]?.[0], modifiers: shift ? 8 : 0 }),
    /** Click at x, y of an element (CSS pixels from its corner, after its own scale: canvas pixels for a canvas). count 2 is a double-click. */
    async click(selector, x, y, count = 1, to) {
      const [X, Y] = await page.eval(`(()=>{const e=document.querySelector(${JSON.stringify(selector)}),b=e.getBoundingClientRect();return [b.x+${x}*b.width/(e.width||b.width),b.y+${y}*b.height/(e.height||b.height)]})()`);
      const mouse = (type, clickCount) => send("Input.dispatchMouseEvent", { type, x: X, y: Y, button: type === "mouseMoved" ? "none" : "left", clickCount });
      await mouse("mouseMoved", 0);
      for (let n = 1; n <= count; n++) {
        await mouse("mousePressed", n);
        // to: drag by this much, in CSS pixels, before letting go.
        if (to) await send("Input.dispatchMouseEvent", { type: "mouseMoved", x: X + to[0], y: Y + to[1], button: "left", buttons: 1 });
        await mouse("mouseReleased", n);
      }
    },
    /** Trace a line over the picture of the mask with the button held, through points in output pixels. up: false holds it at the end; let go with letGo(). */
    async trace(points, { up = true, shift = false } = {}) {
      const at = await page.eval(`(()=>{const b=stage.getBoundingClientRect();return ${JSON.stringify(points)}.map(([x,y])=>[b.x+(x*view.k+view.x)*b.width/1920,b.y+(y*view.k+view.y)*b.height/1080])})()`);
      const mouse = (type, [x, y], buttons) => send("Input.dispatchMouseEvent", { type, x, y, button: type === "mouseMoved" && !buttons ? "none" : "left", buttons, modifiers: shift ? 8 : 0, clickCount: type === "mouseMoved" ? 0 : 1 });
      await mouse("mouseMoved", at[0], 0);
      await mouse("mousePressed", at[0], 1);
      for (const p of at.slice(1)) await mouse("mouseMoved", p, 1);
      page.letGo = () => mouse("mouseReleased", at.at(-1), 0);
      if (up) await page.letGo();
    },
    /** The right button at a place of the window, down or up. */
    right: (type, x, y) => send("Input.dispatchMouseEvent", { type, x, y, button: "right", buttons: type === "mousePressed" ? 2 : 0, clickCount: 1 }),
    /** Give the window another size, in CSS pixels. */
    width: (width, height = 855) => send("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: 1, mobile: false }),
    /** Load the page again, as after a crash or a new start. */
    async reload() {
      const again = new Promise((r) => { loaded = r; });
      await send("Page.reload");
      await again;
      await page.until(ready);
    },
    async shot(file) {
      const { data } = await send("Page.captureScreenshot", { format: "png" });
      fs.writeFileSync(file, Buffer.from(data, "base64"));
    },
    close() {
      process.off("exit", kill);
      ws.close(); kill(); server.closeAllConnections(); server.close();
    },
  };
  try {
    await send("Runtime.enable");
    await send("Page.enable");
    const before = `for(const [k,v] of Object.entries(${JSON.stringify(storage)}))localStorage.setItem(k,v);`;
    await send("Page.addScriptToEvaluateOnNewDocument", { source: before + (native ? BRIDGE : "") + (still ? STILL : "") + (still && !shaders ? NO_SHADERS : "") + (keepMaps ? KEEP_MAPS : "") });
    await send("Page.navigate", { url: asFile ? "file://" + path.join(dir, file) : `http://127.0.0.1:${server.address().port}/` });
    await page.until(ready);
  } catch (e) { page.close(); throw e; }
  return page;
}

const code = (list, out) => new Function(list.map((f) => fs.readFileSync(path.join(SOURCES, f), "utf8")).join("\n") + `;return ${out}`)();
const { field, mapsOf } = code(["paths.js", "atlas.js", "lists.js", "palm/grove.js", "palm-map.js"], "{field,mapsOf}");
const maps = new Map();
/** The map the page computes from a mask: { buf, reach, broken }. One per mask object. */
export function atlas(mask) {
  if (!maps.has(mask)) maps.set(mask, field(mask));
  return maps.get(mask);
}

/** The map of a mask with its table of palms, as the page makes it. It can stand where draw() and received() take a mask. */
export const groveAtlas = (mask, table) => mapsOf({ m: mask, table, sway: { calm: 0, breeze: 8, wind: 18 }[table.wind] });

let shapes;
/** The plates of the creatures, as the page makes them. A frame with a list of them carries it as its property list. */
export const creatureShapes = () => (shapes ??= new Function(["paths.js", "creature-sim.js", "creature-mesh.js", "creature-art.js"].map((f) => fs.readFileSync(path.join(SOURCES, f), "utf8")).join("\n") + ";return {creatureArt,creatureList,creatureCorners,creatureRoutes,mesh:creatureParts(creatureArt.parts,creatureArt.inks)}")());

let renderer;
/** What tests/render.cpp and tests/syphon.mm read from their folder and from stdin. */
function rendererFiles(mask, frames) {
  if (!renderer) {
    renderer = tempDir();
    for (const f of ["tree.glsl", "optical.glsl", "creature.glsl", "creature-parts.glsl"]) fs.copyFileSync(path.join(SOURCES, f), path.join(renderer, f));
    fs.copyFileSync(path.join(SOURCES, "palm/gate.glsl"), path.join(renderer, "gate.glsl"));
    fs.copyFileSync(path.join(SOURCES, "objects/nye.glsl"), path.join(renderer, "nye.glsl"));
    // main.mm puts the four together in the same way.
    fs.writeFileSync(path.join(renderer, "palm.glsl"), ["palm/palm.glsl", "objects/effects.glsl", "objects/tales.glsl", "objects/kits.glsl"].map((f) => fs.readFileSync(path.join(SOURCES, f), "utf8")).join(""));
    fs.writeFileSync(path.join(renderer, "parts.bin"), creatureShapes().mesh.data);
  }
  const map = mask.buf ? mask : atlas(mask), g = map.grove;
  fs.writeFileSync(path.join(renderer, "atlas.bin"), map.buf);
  fs.writeFileSync(path.join(renderer, "grove.bin"), g ? Buffer.concat([g.permit, g.look, g.info].map((a) => Buffer.from(a.buffer, a.byteOffset, a.byteLength))) : "");
  return Buffer.concat(frames.flatMap((f) => [f, new Float32Array([f.list?.length ?? 0]), f.list ?? new Float32Array(0), new Float32Array([f.palms?.length ?? 0]), f.palms ?? new Float32Array(0), new Float32Array([f.cast?.length ?? 0]), f.cast ?? new Float32Array(0)].map((a) => Buffer.from(a.buffer, a.byteOffset, a.byteLength))));
}
/** Builds one of the two, once. */
function rendererTool(name, source, flags) {
  const file = path.join(renderer, name);
  if (!fs.existsSync(file)) run("clang++", ["-O2", "-std=c++17", "-framework", "OpenGL", ...flags, `-I${SOURCES}`, path.join(ROOT, "tests", source), "-o", file]);
}
/** The frames through the real Syphon to a receiver. For each: how many pixels it got differ from the first frame, how many from what was drawn, how many are not opaque, and how many are lit outside of a map of the light. */
export function received(mask, frames) {
  const input = rendererFiles(mask, frames);
  rendererTool("syphon", "syphon.mm", ["-fobjc-arc", "-framework", "Foundation"]);
  const done = spawnSync("./syphon", ["atlas.bin", "parts.bin"], { cwd: renderer, input, encoding: "utf8", timeout: 180_000 });
  if (done.status !== 0) throw new Error(`syphon ended with ${done.status ?? done.signal ?? done.error}\n${done.stderr}`);
  return done.stdout.trim().split("\n").map((l) => l.split(" ").map(Number));
}
/**
 * Pictures from the native OpenGL renderer that feeds Syphon, one per frame.
 *   mask     a mask as saved by the page; its map is computed here
 *   frames   Float32Arrays from cases.mjs
 * Returns { gpu, pictures }: RGBA Buffers, bottom row first.
 */
export function draw(mask, frames, width) {
  const input = rendererFiles(mask, frames);
  rendererTool("render", "render.cpp", []);
  const done = spawnSync("./render", ["atlas.bin", String(width), "parts.bin"], { cwd: renderer, input, maxBuffer: 1 << 30 });
  if (done.status !== 0) throw new Error(`render ended with ${done.status ?? done.signal ?? done.error}\n${done.stderr}`);
  const size = width * Math.floor((width * 9) / 16) * 4;
  if (done.stdout.length !== size * frames.length) throw new Error(`render drew ${done.stdout.length / size} of ${frames.length} pictures`);
  return { gpu: /GPU (.*)/.exec(done.stderr)[1], pictures: frames.map((_, i) => done.stdout.subarray(i * size, (i + 1) * size)) };
}

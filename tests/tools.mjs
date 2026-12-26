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
  fs.cpSync(SOURCES, to, { recursive: true, filter: (f) => !["dist", "TreeLive", "check"].includes(path.relative(SOURCES, f)) });
  return to;
}

/** Build Tree-Live.html from Sources and return the folder that holds it. */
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

// What the Mac app answers, for tests of the code path that feeds Syphon.
// Messages are kept in window.sent.
const BRIDGE = `window.sent=[];window.webkit={messageHandlers:{tree:{postMessage(m){
  window.sent.push(m);if(window.sent.length>200)window.sent.shift();
  if(m.kind==='start')setTimeout(()=>syphonState(true,'Syphon'),0);
  if(m.kind==='frame')setTimeout(()=>frameAck(),0);
}}}};`;

/**
 * Open the page in headless Chromium, in a new profile. WebGL runs in software
 * at a few frames a second, so wait for a state with until(), never for a time.
 *   native: true       pretend to be the Mac app
 *   storage: {k: v}    localStorage as an earlier version left it
 * The page's own top-level names (scene, back, config …) work in page.eval().
 */
export async function openPage({ native = false, storage = {}, width = 1360, height = 855, dir = buildPage() } = {}) {
  const html = fs.readFileSync(path.join(dir, "Tree-Live.html"));
  const server = http.createServer((q, r) => {
    if (q.url !== "/") return r.writeHead(204).end();
    r.writeHead(200, { "content-type": "text/html; charset=utf-8" }).end(html);
  });
  await new Promise((r) => server.listen(0, "127.0.0.1", r));

  const child = spawn(chromium(), [
    "--remote-debugging-port=0", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--mute-audio",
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
  });
  const target = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find((t) => t.type === "page");
  const ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((r, x) => { ws.onopen = r; ws.onerror = x; });

  let id = 0;
  const waiting = new Map();
  const errors = [];
  ws.onmessage = ({ data }) => {
    const msg = JSON.parse(data);
    if (msg.id) {
      const [resolve, reject] = waiting.get(msg.id);
      waiting.delete(msg.id);
      return msg.error ? reject(new Error(msg.error.message)) : resolve(msg.result);
    }
    if (msg.method === "Runtime.exceptionThrown") errors.push(msg.params.exceptionDetails.exception?.description || msg.params.exceptionDetails.text);
    if (msg.method === "Runtime.consoleAPICalled" && msg.params.type === "error") errors.push(msg.params.args.map((a) => a.description ?? a.value).join(" "));
  };
  const send = (method, params = {}) => new Promise((resolve, reject) => {
    waiting.set(++id, [resolve, reject]);
    ws.send(JSON.stringify({ id, method, params }));
  });

  const page = {
    /** Errors the page threw or logged so far. */
    errors,
    async eval(expression) {
      const { result, exceptionDetails: bad } = await send("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true });
      if (bad) throw new Error(bad.exception?.description || bad.text);
      return result.value;
    },
    async until(expression, ms = 60_000) {
      const end = Date.now() + ms;
      while (!(await page.eval(`!!(${expression})`))) {
        if (Date.now() > end) throw new Error(`Never became true: ${expression}\n${errors.join("\n")}`);
        await new Promise((r) => setTimeout(r, 100));
      }
    },
    /** Press a key by its event.code, e.g. press("KeyG") or press("Digit3", { shift: true }). */
    async press(code, { shift = false } = {}) {
      const key = code.replace(/^(Key|Digit)/, "").toLowerCase();
      const event = { code, key, modifiers: shift ? 8 : 0 };
      await send("Input.dispatchKeyEvent", { type: "rawKeyDown", ...event });
      await send("Input.dispatchKeyEvent", { type: "keyUp", ...event });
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
    await send("Page.addScriptToEvaluateOnNewDocument", { source: before + (native ? BRIDGE : "") });
    await send("Page.navigate", { url: `http://127.0.0.1:${server.address().port}/` });
    await page.until("document.readyState==='complete'&&typeof frames!=='undefined'&&mapData&&frameTotal>1");
  } catch (e) { page.close(); throw e; }
  return page;
}

let renderer;
/**
 * Pictures from the native OpenGL renderer that feeds Syphon, at fixed time and
 * audio levels. mode and args are those of Sources/check.cpp: none for the 24
 * scenes, "back" for the 11 backgrounds, "sway", "entry", "strobe", "fly".
 * Returns one RGBA Buffer per picture, bottom row first.
 */
export function render(width, ...args) {
  if (!renderer) {
    renderer = copySources();
    execFileSync(process.execPath, ["atlas.cjs"], { cwd: renderer });
    run("clang++", ["-O2", "-std=c++17", "-framework", "OpenGL", "check.cpp", "-o", "check"], { cwd: renderer });
  }
  const raw = run("./check", [String(width), ...args.map(String)], { cwd: renderer, encoding: "buffer" });
  const size = width * Math.floor((width * 9) / 16) * 4;
  return Array.from({ length: raw.length / size }, (_, i) => raw.subarray(i * size, (i + 1) * size));
}

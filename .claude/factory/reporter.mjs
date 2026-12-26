// One JSON line per finished test, for check.mjs. Node reports each test file
// as a test too; those lines are kept only when the file itself failed.
export default async function* (events) {
  for await (const { type, data } of events) {
    if (type !== "test:pass" && type !== "test:fail") continue;
    const ok = type === "test:pass", file = /\.test\.mjs$/.test(data.name);
    if (file && ok) continue;
    const e = data.details?.error;
    yield JSON.stringify({ name: data.name, ok, file, skipped: data.skip !== undefined || data.todo !== undefined, error: ok ? "" : String(e?.cause?.stack || e?.cause || e?.message || e) }) + "\n";
  }
}

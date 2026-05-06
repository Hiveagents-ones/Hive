#!/usr/bin/env node
/**
 * Verify that every Centrifugo channel namespace referenced in src/ is
 * declared in KNOWN_NAMESPACES (which mirrors the backend Centrifugo config).
 *
 * Catches regressions like the 2026-04-30 incident where the frontend
 * subscribed to `notification:{user_id}` but the backend `config.json`
 * had no `notification` namespace, breaking chat for new users.
 *
 * Usage:  node scripts/check-centrifugo-namespaces.mjs
 * Hook:   `npm run check:centrifugo` (also wired into the build script).
 */
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const SRC = join(ROOT, "src");

function parseKnownNamespaces() {
  const text = readFileSync(join(SRC, "api/realtime.ts"), "utf8");
  const m = text.match(
    /KNOWN_NAMESPACES[^=]*=\s*new\s+Set[^[]*\[([\s\S]*?)\]/
  );
  if (!m) {
    throw new Error(
      "Could not parse KNOWN_NAMESPACES from src/api/realtime.ts"
    );
  }
  return new Set([...m[1].matchAll(/['"]([^'"]+)['"]/g)].map((x) => x[1]));
}

function* walk(dir) {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    const s = statSync(path);
    if (s.isDirectory()) yield* walk(path);
    else if (/\.(ts|tsx|js|jsx)$/.test(name)) yield path;
  }
}

function findUsages() {
  const used = new Map(); // namespace -> Set<location>
  // Pattern A: makeChannel("ns", ...)
  const reMake = /makeChannel\(\s*['"]([^'"]+)['"]/g;
  // Pattern B: subscribeToChannel(client, "ns:...", ...) — raw string form
  const reSub =
    /subscribeToChannel\([^,]+,\s*['"]([A-Za-z_][A-Za-z0-9_]*):/g;
  // Pattern C: literal channel string passed elsewhere — best-effort
  for (const file of walk(SRC)) {
    const text = readFileSync(file, "utf8");
    const rel = relative(ROOT, file);
    for (const m of text.matchAll(reMake)) record(used, m[1], rel);
    for (const m of text.matchAll(reSub)) record(used, m[1], rel);
  }
  return used;
}

function record(map, ns, location) {
  if (!map.has(ns)) map.set(ns, new Set());
  map.get(ns).add(location);
}

function main() {
  const known = parseKnownNamespaces();
  const used = findUsages();

  const missing = [...used.keys()].filter((ns) => !known.has(ns));
  const unused = [...known].filter((ns) => !used.has(ns));

  if (missing.length === 0) {
    const sorted = [...used.keys()].sort();
    console.log(
      `[ok] All ${sorted.length} Centrifugo namespaces referenced in src/ are declared in KNOWN_NAMESPACES.`
    );
    console.log(`     Used:    ${sorted.join(", ")}`);
    console.log(`     Known:   ${[...known].sort().join(", ")}`);
    if (unused.length > 0) {
      console.log(
        `     Note:    ${unused.join(
          ", "
        )} declared in KNOWN_NAMESPACES but not referenced in src/ (ok if used by other apps).`
      );
    }
    process.exit(0);
  }

  console.error(
    "[FAIL] Frontend references Centrifugo namespaces NOT declared in KNOWN_NAMESPACES:"
  );
  for (const ns of missing) {
    const where = [...used.get(ns)].map((p) => `        - ${p}`).join("\n");
    console.error(`    namespace: '${ns}'\n${where}`);
  }
  console.error(
    "\nFix:\n" +
      "  1. Add the namespace to backend Centrifugo config.json `namespaces`,\n" +
      "  2. Add it to KNOWN_NAMESPACES in src/api/realtime.ts,\n" +
      "  3. Restart `centrifugo.service` on the deploy target.\n" +
      "Skipping any of these will cause subscriptions to fail with code 102."
  );
  process.exit(1);
}

main();

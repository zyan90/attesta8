// Fails if the demo code (lib/demo, app/simulate, app/scan, and everything they import from this repo) can reach
// the real payment path: lib/fund, lib/session, lib/wagmi, @wagmi/core, the wagmi package, or a wagmi
// sendTransaction call. The demo only replays a recording; it never connects a wallet or sends anything.
// Run: npm run check:sim
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const ROOTS = ['lib/demo', 'app/simulate', 'app/scan'];
const EXT = ['.ts', '.tsx', '.mts', '.js', '.mjs', '.jsx'];
const FORBIDDEN_FILES = ['lib/fund', 'lib/session', 'lib/wagmi'];
const FORBIDDEN_PACKAGES = [/^@wagmi\/core(\/|$)/, /^wagmi(\/|$)/];
const SEND_CALL = /\b(sendTransaction|useSendTransaction|sendTransactionAsync)\b/;

const rel = (p) => relative(ROOT, p).split(sep).join('/');
const stripComments = (s) => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"`])\/\/.*$/gm, '$1');

function walk(dir) {
  const abs = join(ROOT, dir);
  if (!existsSync(abs)) return [];
  return readdirSync(abs).flatMap((name) => {
    const p = join(abs, name);
    if (statSync(p).isDirectory()) return walk(rel(p));
    return EXT.some((e) => name.endsWith(e)) ? [p] : [];
  });
}

/** Specifiers of import, export-from, dynamic import() and require() in a file. */
function specifiers(src) {
  const out = [];
  const re = /\bimport\s+(?:type\s+)?(?:[^'"`;]*?\sfrom\s*)?['"]([^'"]+)['"]|\bexport\s+(?:type\s+)?[^'"`;]*?\sfrom\s*['"]([^'"]+)['"]|\bimport\s*\(\s*['"]([^'"]+)['"]\s*\)|\brequire\s*\(\s*['"]([^'"]+)['"]\s*\)/g;
  for (const m of src.matchAll(re)) out.push(m[1] ?? m[2] ?? m[3] ?? m[4]);
  return out;
}

/** A specifier inside the repo, as an absolute file path; null for packages. */
function resolveLocal(spec, from) {
  let base;
  if (spec.startsWith('@/')) base = join(ROOT, spec.slice(2));
  else if (spec.startsWith('.')) base = resolve(dirname(from), spec);
  else return null;
  const tries = [base, ...EXT.map((e) => base + e), ...EXT.map((e) => join(base, 'index' + e))];
  return tries.find((p) => existsSync(p) && statSync(p).isFile()) ?? base;
}

const problems = [];
const seen = new Set();
const queue = ROOTS.flatMap(walk);
if (!queue.length) problems.push('no files found under lib/demo, app/simulate or app/scan');
while (queue.length) {
  const file = queue.shift();
  if (seen.has(file)) continue;
  seen.add(file);
  const src = stripComments(readFileSync(file, 'utf8'));
  const name = rel(file);
  if (SEND_CALL.test(src)) problems.push(`${name}: uses wagmi sendTransaction`);
  for (const spec of specifiers(src)) {
    if (FORBIDDEN_PACKAGES.some((r) => r.test(spec))) {
      problems.push(`${name}: imports ${spec}`);
      continue;
    }
    const target = resolveLocal(spec, file);
    if (!target) continue;
    const t = rel(target).replace(/\.(ts|tsx|mts|js|mjs|jsx)$/, '').replace(/\/index$/, '');
    if (FORBIDDEN_FILES.includes(t)) {
      problems.push(`${name}: imports ${spec} (${t})`);
      continue;
    }
    if (existsSync(target) && !rel(target).startsWith('node_modules/')) queue.push(target);
  }
}

if (problems.length) {
  console.error(`check:sim failed: the practice code reaches the real payment path\n  ${problems.join('\n  ')}`);
  process.exit(1);
}
console.log(`check:sim ok: ${seen.size} files reachable from ${ROOTS.join(' and ')}, none reach lib/fund, lib/session, lib/wagmi, @wagmi/core or wagmi`);

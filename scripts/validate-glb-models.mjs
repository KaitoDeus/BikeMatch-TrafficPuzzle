import { existsSync, readFileSync, statSync } from 'node:fs';
import { resolve } from 'node:path';

const MODELS_DIR = resolve(process.cwd(), 'public/assets/models');
const MANIFEST_PATH = resolve(MODELS_DIR, 'manifest.json');
const MAX_GLB_BYTES = 4 * 1024 * 1024; // 4 MB budget per showroom bike
const MAX_TRIANGLES_WARN = 35_000;
const GLB_MAGIC = 0x46546c67; // "glTF" LE

function fail(msg) {
  console.error(`ERROR: ${msg}`);
  process.exitCode = 1;
}

if (!existsSync(MANIFEST_PATH)) {
  fail(`Missing manifest at ${MANIFEST_PATH}`);
  process.exit(1);
}

const manifest = JSON.parse(readFileSync(MANIFEST_PATH, 'utf8'));
const entries = Object.entries(manifest.models ?? {});

if (entries.length === 0) {
  console.log('GLB Validator: manifest.json has 0 drop-in models (procedural bikes active). PASS.');
  process.exit(0);
}

for (const [color, relUrl] of entries) {
  if (typeof relUrl !== 'string' || !relUrl.endsWith('.glb')) {
    fail(`Model "${color}" must point to a .glb path (got "${relUrl}")`);
    continue;
  }
  const cleanRel = relUrl.replace(/^\.\/assets\/models\//, '');
  if (cleanRel.includes('..')) {
    fail(`Model "${color}" contains path traversal ("${relUrl}")`);
    continue;
  }
  const fullPath = resolve(MODELS_DIR, cleanRel);
  if (!existsSync(fullPath)) {
    fail(`Model "${color}" file not found: ${fullPath}`);
    continue;
  }

  const bytes = statSync(fullPath).size;
  if (bytes > MAX_GLB_BYTES) {
    fail(`Model "${color}" exceeds 4 MB budget (${(bytes / 1024 / 1024).toFixed(2)} MB)`);
    continue;
  }

  const buf = readFileSync(fullPath);
  if (buf.length < 20) {
    fail(`Model "${color}" is truncated (< 20 bytes)`);
    continue;
  }
  const magic = buf.readUInt32LE(0);
  const version = buf.readUInt32LE(4);
  const totalLen = buf.readUInt32LE(8);
  if (magic !== GLB_MAGIC || version !== 2) {
    fail(`Model "${color}" is not a valid binary GLB v2 file`);
    continue;
  }
  if (totalLen !== buf.length) {
    fail(`Model "${color}" length mismatch (header=${totalLen}, actual=${buf.length})`);
    continue;
  }

  const jsonLen = buf.readUInt32LE(12);
  const jsonType = buf.readUInt32LE(16);
  if (jsonType !== 0x4e4f534a) {
    fail(`Model "${color}" missing JSON chunk`);
    continue;
  }
  const gltf = JSON.parse(buf.subarray(20, 20 + jsonLen).toString('utf8'));
  const meshCount = (gltf.meshes ?? []).length;
  const imgCount = (gltf.images ?? []).length;
  const accessorCounts = (gltf.accessors ?? []).map((a) => a.count ?? 0);
  const approxTris = (gltf.meshes ?? []).reduce((sum, m) => {
    return (
      sum +
      (m.primitives ?? []).reduce((ps, p) => {
        const idxCount = p.indices !== undefined ? (accessorCounts[p.indices] ?? 0) : 0;
        return ps + Math.floor(idxCount / 3);
      }, 0)
    );
  }, 0);

  if (approxTris > MAX_TRIANGLES_WARN) {
    console.warn(`WARN: "${color}" has ~${approxTris} triangles (target <= ${MAX_TRIANGLES_WARN})`);
  }
  console.log(
    `OK: ${color} -> ${cleanRel} (${(bytes / 1024).toFixed(1)} KB, ${meshCount} meshes, ${imgCount} textures, ~${approxTris} tris)`,
  );
}

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const sourceWasm = path.join(rootDir, 'node_modules', 'sql.js', 'dist', 'sql-wasm.wasm');
const publicDir = path.join(rootDir, 'public');
const targetWasm = path.join(publicDir, 'sql-wasm.wasm');

if (fs.existsSync(sourceWasm)) {
  fs.mkdirSync(publicDir, { recursive: true });
  fs.copyFileSync(sourceWasm, targetWasm);
  console.log('[sync-wasm] Copied sql-wasm.wasm to public/sql-wasm.wasm');
} else {
  console.warn('[sync-wasm] Source sql-wasm.wasm not found yet, skipping.');
}

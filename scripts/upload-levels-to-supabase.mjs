import { readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import process from 'node:process';
import { createClient } from '@supabase/supabase-js';

const url = (process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '').trim();
const serviceKey = (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();

if (!url || !serviceKey) {
  console.error(
    'Missing required env vars: SUPABASE_URL (or VITE_SUPABASE_URL) and SUPABASE_SERVICE_ROLE_KEY.\n' +
      'Example (PowerShell):\n' +
      '  $env:SUPABASE_URL="https://<ref>.supabase.co"\n' +
      '  $env:SUPABASE_SERVICE_ROLE_KEY="<service-role-key>"\n' +
      '  node scripts/upload-levels-to-supabase.mjs',
  );
  process.exit(1);
}

const levelsDir = resolve(import.meta.dirname, '../public/levels');
const files = readdirSync(levelsDir)
  .filter((f) => /^level-\d+\.json$/.test(f))
  .sort((a, b) => Number(a.match(/\d+/)?.[0] ?? 0) - Number(b.match(/\d+/)?.[0] ?? 0));

const client = createClient(url, serviceKey);
const bucket = client.storage.from('levels');

for (const file of [...files, 'manifest.json']) {
  const body = readFileSync(resolve(levelsDir, file), 'utf8');
  const { error } = await bucket.upload(file, body, {
    contentType: 'application/json',
    upsert: true,
  });
  if (error) {
    console.error(`FAIL ${file}: ${error.message}`);
    process.exit(1);
  }
  console.log(`OK ${file}`);
}

console.log(`Uploaded ${files.length} levels + manifest.json to Supabase bucket "levels".`);

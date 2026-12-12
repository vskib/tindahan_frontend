import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

// Anything named VITE_* is copied into the browser bundle and is PUBLIC.
// Refuse to build if something that looks like a secret ended up in one.
function assertNoSecretsInBrowserEnv(env) {
  const problems = [];
  for (const [key, value] of Object.entries(env)) {
    if (!key.startsWith('VITE_')) continue;
    if (/service|secret|private|password|database_url|db_url/i.test(key)) problems.push(`${key}: name looks like a secret`);
    if (/^sb_secret_/.test(value)) problems.push(`${key}: value is a Supabase secret key`);
    const parts = value.split('.');
    if (parts.length === 3) {
      try {
        const payload = JSON.parse(Buffer.from(parts[1], 'base64url').toString('utf8'));
        if (payload.role === 'service_role') problems.push(`${key}: value is a service_role JWT`);
      } catch { /* not a JWT */ }
    }
  }
  if (problems.length) {
    throw new Error('Refusing to build: secrets must never be exposed to the browser.\n  - ' + problems.join('\n  - '));
  }
}

/**
 * Writes sw.js, which keeps a copy of the app on the device so it opens without internet.
 * Its file list changes with every build, so devices pick up a new version by themselves.
 */
const offlineCopy = () => ({
  name: 'offline-copy',
  apply: 'build',
  generateBundle(_, bundle) {
    // Only needed for PDF and Excel files. The chunk of the Excel writer has no name of its own, so look inside.
    const skip = (file) => /\.map$|html2canvas|jspdf|purify|index\.es/.test(file)
      || (!bundle[file].isEntry && bundle[file].moduleIds?.some((id) => id.includes('write-excel-file')));
    const built = Object.keys(bundle).filter((file) => file.startsWith('assets/') && !skip(file)).map((file) => `/${file}`);
    const files = ['/', ...built, '/icon.svg', '/logo-white.svg', '/manifest.webmanifest', '/icon-192.png'];
    const source = readFileSync(new URL('./src/sw.js', import.meta.url), 'utf8');
    const version = createHash('sha256').update(JSON.stringify(files) + Date.now()).digest('hex').slice(0, 12);
    this.emitFile({ type: 'asset', fileName: 'sw.js', source: source.replace('__VERSION__', version).replace('__FILES__', JSON.stringify(files)) });
  },
});

export default defineConfig(({ mode }) => {
  assertNoSecretsInBrowserEnv(loadEnv(mode, process.cwd(), ''));
  return {
    plugins: [react(), tailwindcss(), offlineCopy()],
    build: { sourcemap: false, chunkSizeWarningLimit: 600 },
    // Integration tests import the sibling backend's local harness.
    server: { fs: { allow: ['..'] } },
    // `npm run test:integration` (INTEGRATION=1) runs the real pages against the real backend + database.
    test: process.env.INTEGRATION
      ? { environment: 'jsdom', globals: true, setupFiles: './src/test/setup.js', css: false, include: ['src/integration/**/*.test.jsx'],
          testTimeout: 30000, hookTimeout: 60000, fileParallelism: false, env: { VITE_API_URL: 'http://127.0.0.1:3917' } }
      : { environment: 'jsdom', globals: true, setupFiles: './src/test/setup.js', css: false, include: ['src/**/*.test.{js,jsx}'], exclude: ['src/integration/**', '**/node_modules/**'] },
  };
});

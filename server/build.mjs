// One file with our own code; libraries stay in node_modules.
import { build } from 'esbuild';
await build({
  entryPoints: ['src/main.ts'], outfile: 'dist/main.js', bundle: true, platform: 'node', format: 'esm', target: 'node22', sourcemap: true,
  plugins: [{ name: 'libraries', setup(b) { b.onResolve({ filter: /^[^./]/ }, a => a.kind === 'entry-point' || a.path === '@mitti/shared' ? null : { path: a.path, external: true }); } }],
});

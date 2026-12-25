// Bundles the spike's renderer code. Production React, minified, as a packaged app would ship.
import { build } from 'esbuild';

await build({
  entryPoints: {
    dashboard: 'src/dashboard.jsx',
    widget: 'src/widget.jsx',
    'widget-plain': 'src/widget-plain.js',
  },
  outdir: 'dist',
  bundle: true,
  minify: true,
  format: 'iife',
  target: 'chrome130',
  jsx: 'automatic',
  define: { 'process.env.NODE_ENV': '"production"' },
  logLevel: 'info',
});

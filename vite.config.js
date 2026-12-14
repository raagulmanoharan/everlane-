import {cpSync, readFileSync, readdirSync} from 'node:fs';
import {resolve, sep} from 'node:path';
import {COUNTY_ASSET_ROOT} from './src/county-release.js';
import {defineConfig} from 'vite';

// The normal build publishes every review gallery. The optional game build
// keeps the public files and the reviews linked from the in-game credits.
export default defineConfig(({command, mode}) => {
  const entries={rollupOptions:{input:{game:resolve('index.html'),controller:resolve('controller.html')}}};
  if (command !== 'build' || mode !== 'game') return {build:entries};
  return {
    publicDir: false,
    build: {...entries,outDir: 'dist-game'},
    plugins: [{
      name: 'copy-game-public-files',
      writeBundle(options) {
        const publicDir = resolve('public');
        // Older map releases remain in Git and in the normal distribution.
        // Only copy the selected immutable release into the portable game.
        const releases=resolve(publicDir,'world/releases'),selected=resolve(publicDir,'.'+COUNTY_ASSET_ROOT);
        const reviewDir = resolve(publicDir, 'review');
        const linkedReviews = new Set();
        for (const page of ['credits.html', 'reference-study.html', 'liminal-notes.html']) {
          const html = readFileSync(resolve(publicDir, page), 'utf8');
          for (const match of html.matchAll(/\/review\/([^"'<>\s]+)/g)) {
            linkedReviews.add(resolve(reviewDir, match[1]));
          }
        }
        // This gallery constructs its image names in JavaScript.
        if (linkedReviews.has(resolve(reviewDir, 'grass-density.html'))) {
          for (const name of readdirSync(reviewDir)) {
            if (name.startsWith('grass-')) linkedReviews.add(resolve(reviewDir, name));
          }
        }
        cpSync(publicDir, options.dir, {
          recursive: true,
          filter: source => {
            if (source.startsWith(releases + sep)) return source===selected || source.startsWith(selected+sep);
            return !source.startsWith(reviewDir + sep) || linkedReviews.has(source)
              || [...linkedReviews].some(path => path.startsWith(source + sep));
          },
        });
      },
    }],
  };
});

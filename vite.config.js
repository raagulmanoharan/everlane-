import {cpSync, lstatSync, readFileSync, readdirSync} from 'node:fs';
import {resolve, sep} from 'node:path';
import {COUNTY_ASSET_ROOT} from './src/county-release.js';
import {drivePack} from './tools/world/drive-pack.mjs';
import {defineConfig} from 'vite';

// The normal build publishes every review gallery. The optional game build
// keeps the public files and the reviews linked from the in-game credits.
export default defineConfig(({command, mode}) => {
  const entries={rollupOptions:{input:{game:resolve('index.html'),controller:resolve('controller.html')}}};
  // In linked worktrees serve WASM from the local dependency path. Keep
  // Vite's filesystem allowlist scoped to this project.
  if (command !== 'build') return {
    build:entries,
    resolve:{preserveSymlinks:lstatSync('node_modules',{throwIfNoEntry:false})?.isSymbolicLink()??false},
  };
  const portable=mode==='game';
  const pack=drivePack(resolve('public','.'+COUNTY_ASSET_ROOT));
  return {
    define:{__DRIVE_MANIFEST__:JSON.stringify(pack.name)},
    build: {...entries,copyPublicDir:false,outDir:portable?'dist-game':'dist'},
    plugins: [{
      name: 'copy-game-public-files',
      generateBundle(){
        for(const [name,source] of pack.files){
          this.emitFile({type:'asset',fileName:COUNTY_ASSET_ROOT.slice(1)+'/'+name,source});
        }
      },
      writeBundle(options) {
        const publicDir = resolve('public');
        // The source checkout keeps the comparison and bake inputs. Neither
        // distribution needs to copy the old world or descend into its trees.
        const world=resolve(publicDir,'world'),selected=resolve(publicDir,'.'+COUNTY_ASSET_ROOT);
        if(!selected.startsWith(resolve(world,'releases')+sep))throw Error('Invalid county release');
        const reviewDir = resolve(publicDir, 'review');
        const linkedReviews = new Set();
        if (portable) for (const page of ['credits.html', 'reference-study.html', 'liminal-notes.html']) {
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
            if (source.startsWith(world + sep)) return source===selected || source.startsWith(selected+sep) || selected.startsWith(source+sep);
            return !portable || !source.startsWith(reviewDir + sep) || linkedReviews.has(source)
              || [...linkedReviews].some(path => path.startsWith(source + sep));
          },
        });
      },
    }],
  };
});

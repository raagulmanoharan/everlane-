import {textures} from './src/departure/textures.js';
import {buildPhoneScans,packScans} from './tools/world/phone-scans.mjs';
import {cpSync, lstatSync, readFileSync, readdirSync} from 'node:fs';
import {resolve, sep} from 'node:path';
import {COUNTY_ASSET_ROOT} from './src/county-release.js';
import {defineConfig} from 'vite';
import {buildCountyDelivery} from './tools/world/county-delivery.mjs';
import {buildPhoneManifest} from './tools/world/phone-manifest.mjs';
import {buildPhonePavement,splitDeparture} from './tools/world/phone-pavement.mjs';

// The normal build publishes every review gallery. The optional game build
// keeps the public files and the reviews linked from the in-game credits.
export default defineConfig(({command, mode}) => {
  const fieldReview=false;
  const input={game:resolve('index.html'),controller:resolve('controller.html')};
  if(fieldReview)input.fieldDrives=resolve('field-drives.html');
  const entries={rollupOptions:{input}};
  // In linked worktrees serve WASM from the local dependency path. Keep
  // Vite's filesystem allowlist scoped to this project.
  if (command !== 'build') return {
    define:{__FIELD_REVIEW__:fieldReview,__STORY_QA__:true},
    build:entries,
    resolve:{preserveSymlinks:lstatSync('node_modules',{throwIfNoEntry:false})?.isSymbolicLink()??false},
  };
  const portable=mode==='game';
  const countyDir=resolve('public','.'+COUNTY_ASSET_ROOT);
  const street=packScans(resolve('public'),Object.values(textures).map(path=>'/assets/'+path));
  const scans=[false,true].map(compact=>buildPhoneScans(resolve('public'),compact));
  const delivery=buildCountyDelivery(countyDir);
  const pavement=buildPhonePavement(countyDir);
  const opening=splitDeparture(countyDir,pavement);
  const survey=opening&&{start:"/"+opening.start.fileName,tail:"/"+opening.tail.fileName,x:opening.x,z:opening.z};
  const parcels=buildPhoneManifest(countyDir,opening);
  const phoneManifest=opening?parcels.full:parcels;
  if(opening)Object.assign(survey,{districts:'/'+parcels.start.fileName,outer:'/'+parcels.tail.fileName});
  return {
    // A static boolean removes the optional test driver and rehearsal
    // imports before Vite discovers chunks for a West Reach release.
    define:{__STREET_SCANS__:JSON.stringify('/'+street.fileName),__PHONE_SCANS__:JSON.stringify(scans.map(a=>'/'+a.fileName)),__FIELD_REVIEW__:fieldReview,__STORY_QA__:process.env.VITE_STORY_QA==='1',__PHONE_MANIFEST__:JSON.stringify('/'+phoneManifest.fileName),__COUNTY_DELIVERY__:JSON.stringify(delivery.paths),__EARLY_ROADS__:JSON.stringify([...delivery.early,...delivery.layers.map(file=>COUNTY_ASSET_ROOT+'/'+file)]),__ALDER_PAVEMENT__:JSON.stringify(survey),__PHONE_PAVEMENT__:JSON.stringify('/'+pavement.fileName)},
    build: {...entries,copyPublicDir:false,outDir:portable?'dist-game':'dist'},
    plugins: [{
      name: 'copy-game-public-files',
      buildStart(){
        this.emitFile(street);
        for(const asset of scans)this.emitFile(asset);
        for(const asset of delivery.assets)this.emitFile(asset);
        this.emitFile(pavement);
        if(opening){this.emitFile(opening.start);this.emitFile(opening.tail);this.emitFile(parcels.start);this.emitFile(parcels.tail);}
        this.emitFile(phoneManifest);
      },
      writeBundle(options) {
        // No film, field-player assets or drive records in the normal game.
        if(fieldReview)cpSync(resolve('docs/art-direction/site-design/approaches'),
          resolve(options.dir,'approaches'),{recursive:true});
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

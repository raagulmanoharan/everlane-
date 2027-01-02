import {mkdirSync,writeFileSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {resolve} from 'node:path';

const root = fileURLToPath(new URL('..', import.meta.url));
const suites = {
  performance: [
    'golden-drive','sport-drive','driving-cameras','coachwork','environment-weather-input','gloomy-weather',
    'drive-benchmark','shader-departure','street-occlusion','plant-shadow-visibility','drive-continuity','v8-rendering',
    'terrain-sectors','county-view','grass-rows','county-grass-patches','grass-cover','understory-batches',
    'plant-visibility','vegetation-upload-ranges','tree-page-visibility','postprocessing','performance-policy',
    'render-budget','gpu-frame-queue','webgpu-frame-timing','gl-frame-timing','webgpu-render-counters','phone-performance',
    'entry-device','camera-transitions','drive-starts','stream-work-budget','opening-frame',
    'stream-publication-budget','stream-arrival-budget','vehicle-handling','tyre-spray','tyre-debris'
  ],
  phone: [
    'stream-arrival-budget','stream-publication-budget','understory-batches','vegetation-upload-ranges',
    'entry-device','phone-performance','phone-driving-memory','phone-county','county-streaming','mobile-world','texture-delivery','cloud-cache','mobile-weather',
    'billboard-navigation','phone-maps','phone-audio','narrative-sound','narrative-variants','narrative-passenger',
    'terrain-sectors','postprocessing','gpu-frame-queue','performance-policy','render-budget','phone-controller',
    'vehicle-controls','photography','touch-drive','phone-layout','storm-splash','splash-audio','lens-glare',
  ],
  quick: [
    'homecoming', 'homecoming-fit',
    'patrol-opening', 'patrol-archive', 'patrol-audio', 'caretaker-cabin', 'caretaker-coast', 'county-echoes', 'patrol-landmarks',
    'highway-steering', 'crash-damage', 'tyre-spray', 'tyre-debris', 'loose-aggregate', 'upland-passes', 'ridge-detail', 'collision-heights', 'county-route-planner', 'terrain-sectors', 'county-grass-patches',
    'drive-starts', 'crosstown-navigation', 'crosstown', 'crosstown-overgrowth', 'crosstown-canopies', 'snow-material', 'road-character', 'local-skin', 'live-texture-slots',
    'passing-showers', 'june-asset', 'june-behaviour', 'june-boarding', 'june-journey', 'june-voice-bank', 'june-voice', 'second-bell', 'storm-budget', 'mobile-weather', 'environment-weather-input', 'volume-light-selection', 'cabin-displays', 'driver-pose-cache', 'occupant-posture', 'world-radio', 'stage-variants',
    'performance-policy', 'greywater-policy', 'greywater-driving', 'windward-trees', 'saw-creek', 'jolt-mesh-upload', 'tree-draw-edges', 'county-float-codec', 'adaptive-foliage', 'driving-handoff', 'render-budget', 'stream-work-budget', 'stream-arrival-budget', 'stream-publication-budget', 'startup-reserve', 'opening-frame', 'opening-textures', 'distant-template-laziness', 'cooperative-plan-cache', 'county-cooperative-planning', 'pavement-clearance-reuse', 'residential-cooperative-planning',
    'authored-template-staging', 'authored-site-streaming', 'cooperative-paving',
    'botanical-cancellation', 'botanical-upload-layout', 'botanical-batches', 'mirror-shadow-reuse', 'vegetation-upload-ranges',
    'ordered-bounds-index', 'surface-index-parity', 'county-query-cache', 'county-envelope-cache', 'county-water-gate', 'groundcover-clearance-reuse',
    'architecture-materials', 'architectural-glass',
    'county-landforms', 'county-landform-shading', 'regional-cutting', 'county-junction-guidance', 'groundcover-colonies', 'groundcover-height', 'grass-blade-profile', 'sad-hill-woodland', 'qa-groundcover-layers', 'reclaimed-settlements',
    'highway-strip-owner', 'county-surface-context', 'county-silhouettes', 'county-junction-readability', 'county-settlements', 'county-street-lighting', 'county-material-lighting', 'county-summits', 'county-rail-safety', 'county-water-ownership', 'grass-cover', 'coast-verge', 'groundcover-detail', 'tree-fidelity', 'surface-details-streaming', 'landmark-fidelity', 'fidelity-terrain', 'cloud-cache', 'water-material', 'shore-profile', 'terrain-sampling', 'terrain-relief', 'qa-replay-contract',
    'county-atlas', 'county-access', 'river-of-hills', 'river-road-visibility', 'river-road-backdrop', 'road-engineering', 'county-masterplan', 'county-districts', 'coastal-county', 'county-streaming', 'entry-device', 'volumetric-fog', 'xz-fog', 'fog-streaming-cover', 'cloud-volume', 'mountain-field', 'mountain-detail', 'realism-completion', 'usage-analytics', 'precipitation-transitions', 'persistent-wet-weather', 'gust-front', 'pre-rain-dust', 'driving-surfaces', 'road-contact-physics', 'road-synthesis', 'road-profile', 'road-paving', 'material-relief',
    'old-growth-grove', 'sad-hill', 'sad-hill-arena', 'sign-orientation', 'wayfinding-arrow', 'billboard-navigation', 'billboard-road-clearance', 'road-material-junctions', 'road-marking-geometry', 'county-highlands', 'county-badlands', 'badlands-ecology', 'meadow-grass', 'vegetation-viewer-anchor', 'regions', 'route-generation', 'journey-registry', 'road-end-treatments', 'building-skyline', 'terrain-seams', 'botanical-paired',
    'tree-detail-policy', 'tree-groves', 'tree-upload-queue', 'foliage-realism', 'overgrowth', 'understory-batches', 'forest-reserve', 'forest-stream-progress', 'world-lifecycle', 'streaming-pool', 'world-state', 'light-fixture-cache',
    'local-lighting', 'practical-lighting', 'light-dust', 'road-grit-materials', 'campus-red-fill', 'authored-material-weathering', 'campus-lighting-details', 'campus-access-details', 'mirrors',
    'gpu-frame-queue', 'mirror-clearing', 'webgpu-frame-timing', 'webgpu-render-counters', 'webgpu-meshlet-foliage', 'render-motion', 'vehicle-controls', 'engine-mounts', 'wipers', 'vehicle-handling', 'vehicle-assists', 'vehicle-foley', 'recorded-car-assets', 'road-audio-cpu', 'collision-staging', 'postprocessing', 'wet-reflections',
    'handbrake-clutch', 'camera-transitions', 'driving-cameras', 'campus-navigation', 'authored-road-integration', 'recovery-transition', 'recovery-readiness',
    'vehicle-fit', 'driver-asset', 'headlamps', 'phone-controller', 'interface-settings', 'photography', 'weather-glass-lifecycle', 'stream-diagnostics', 'terrain-streaming-slices', 'opening-transfer', 'texture-delivery', 'compressed-textures', 'county-region-delivery', 'pilot-photo-stop', 'return-apron-support',
  ],
  exploration: [
    'v3-modes','v3-knowledge','v3-save-history','v3-map','v3-navigation','v3-world',
    'v3-approaches','v3-approach-court','v3-presentation','v3-narrative','v3-journey','v3-mode-drive',
  ],
  'exploration-browser': [
    'story-v6-map','v3-map-menu','v3-browser-history','v3-presentation-browser','v3-legacy-browser',
  ],
  narrative: [
    'story-still', 'story-v7', 'story-v7-road', 'story-v7-absence', 'story-v7-field', 'story-v7-extra', 'story-v7-recognition', 'story-v7-grip',
    'story-v6-foundation', 'story-v6-sequence', 'story-v6-coverage', 'story-v6-geography', 'story-v6-turnout-clearance', 'story-v6-riders', 'story-v6-pull-in',
    'story-v6-reach', 'story-v6-cinema',
    'narrative-session', 'narrative-continuity', 'narrative-opening', 'narrative-key', 'narrative-sound',
    'narrative-places', 'narrative-approach', 'narrative-driving', 'narrative-passenger', 'photographer-cut', 'coachwork',
    'narrative-director', 'narrative-foundations', 'narrative-ride-retry', 'narrative-variants', 'narrative-trip',
    'narrative-perf-harness',
  ],
  encounter: [
    'homecoming', 'homecoming-fit', 'west-reach-driving', 'west-reach-cameras',
    'june-asset', 'june-behaviour', 'june-boarding', 'june-journey', 'june-voice-bank', 'june-voice', 'second-bell', 'local-skin',
    'vehicle-fit', 'driver-asset', 'driver-pose-cache', 'occupant-posture', 'vehicle-controls', 'camera-transitions', 'photography',
    'phone-controller', 'weather-glass-lifecycle', 'precipitation-transitions',
    'storm-budget', 'mobile-weather', 'passing-showers', 'pre-rain-dust',
  ],
  world: [
    'authored-sites', 'meadow-relief', 'discovery-journeys', 'discovery-detours', 'authored-discovery-renderer',
    'connected-destination-roads', 'connected-highway-access', 'connected-campus-driving',
    'road-safety', 'lake-bridge-driving', 'scenery-streaming',
  ],
  roads: [
    'road-junction-safety', 'destination-scene-roads', 'road-bend-driving',
    'connected-destination-roads', 'connected-highway-access', 'campus-navigation', 'authored-road-integration', 'approach-clearance', 'procedural-road-network', 'flyover-continuity',
    'flyover-directions', 'all-destination-driving', 'discovery-highway', 'discovery-journeys',
  ],
};
const suite = process.argv[2] || 'quick';
if (!Object.hasOwn(suites, suite) || process.argv.length > 3) {
  console.error('Usage: node tools/run-checks.mjs [quick|performance|phone|encounter|narrative|exploration|exploration-browser|world|roads]');
  process.exit(2);
}
// Several existing checks write reports here when run from a fresh clone.
mkdirSync(resolve(root, 'artifacts'), {recursive: true});
const results=[];let failed=false;const continuing=process.env.CHECKS_CONTINUE==='1';
for (const name of suites[suite]) {
  const started=Date.now();
  console.log(`\nChecking ${name}`);
  const result = spawnSync(process.execPath, [resolve(root, 'tests', `${name}.mjs`)], {
    cwd: root,
    stdio: 'inherit',
  });
  results.push({name,passed:!result.error&&result.status===0,status:result.status,signal:result.signal,error:result.error?.message,wallMs:Date.now()-started});
  if(process.env.CHECKS_REPORT)writeFileSync(process.env.CHECKS_REPORT,JSON.stringify({suite,passed:results.every(r=>r.passed),complete:results.length===suites[suite].length,results},null,2)+'\n');
  if (result.error) throw result.error;
  if (result.status !== 0) {
    console.error(`${name} failed${result.signal ? ` (${result.signal})` : ''}`);
    failed=true;if(!continuing)process.exit(result.status || 1);
  }
}
console.log(`\n${results.filter(r=>r.passed).length}/${suites[suite].length} ${suite} checks passed.`);if(failed)process.exitCode=1;

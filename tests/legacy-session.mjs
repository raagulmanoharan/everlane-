// Historical V3 saves and route fixtures exercise the same host, but inject
// their own script. No query string enables this path in a shipping build.
import {createNarrative as host} from '../src/narrative/index.js';
import {createDirector} from '../src/narrative/director.js';
import {createVariants} from '../src/narrative/variants.js';

export function createNarrative(options) {
  return host({...options,flags:{...options.flags,v6:false}}, {createDirector,createVariants});
}

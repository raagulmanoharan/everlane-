import assert from 'node:assert/strict';
import {Texture} from 'three';
import {vec2} from 'three/tsl';
import NodeFrame from 'three/src/nodes/core/NodeFrame.js';
import {sampleLive} from '../src/render/surface-nodes.js';

const first=new Texture(),second=new Texture(),third=new Texture();
const previous={value:first},current={value:first};
const a=sampleLive(previous,vec2(.5)).getBase(),b=sampleLive(current,vec2(.5)).getBase(),frame=new NodeFrame();
assert.notEqual(a.getUniformHash({}),b.getUniformHash({}),'same initial texture must not collapse separate GPU slots');
assert.notEqual(a.updateReference(frame),b.updateReference(frame),'render updates must not deduplicate mutable slots by texture');
for(const [old,next]of [[first,first],[first,second],[second,third],[third,first],[first,first],[first,third]]){
 previous.value=old;current.value=next;frame.renderId++;frame.updateNode(a);frame.updateNode(b);
 assert.equal(a.value,old);assert.equal(b.value,next,'both callbacks run even after equality or recycling');
}
console.log('PASS: independent dynamic texture bindings and render updates through equality, swaps and recycling.');

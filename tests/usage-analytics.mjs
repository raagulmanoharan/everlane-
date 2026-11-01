import assert from 'node:assert/strict';
import {analyticsAllowed,sanitizeAnalyticsEvent,createUsageAnalytics} from '../src/usage-analytics.js';

const production={production:true,customEvents:true,location:new URL('https://everwild-exploration.vercel.app/?seed=private#pair-secret'),navigator:{}};
assert(analyticsAllowed(production));
for(const hostname of ['localhost','127.0.0.1','[::1]','preview.localhost']){
  assert(!analyticsAllowed({...production,location:{hostname,search:''}}));
}
assert(!analyticsAllowed({...production,production:false}));
assert(!analyticsAllowed({...production,location:new URL('https://example.test/?qa=1')}));
assert(!analyticsAllowed({...production,navigator:{doNotTrack:'1'}}));
assert(!analyticsAllowed({...production,navigator:{globalPrivacyControl:true}}));
for(const type of ['pageview','event']){
  assert.deepEqual(sanitizeAnalyticsEvent({type,url:'https://example.test/controller.html?seed=secret#pairing-token'}),{type,url:'https://example.test/controller.html'});
}
assert.equal(sanitizeAnalyticsEvent({url:'invalid'}),null);
let injections=0;const calls=[];
const analytics=createUsageAnalytics({...production,injectSdk:options=>{injections++;assert.equal(options.beforeSend,sanitizeAnalyticsEvent);},trackSdk:(...args)=>calls.push(args)});
analytics.event('game_started');assert.equal(calls.length,0,'do not queue events before initialization');
analytics.init();analytics.init();assert.equal(injections,1);
for(let i=0;i<10000;i++)analytics.event('game_started');
analytics.event('phone_connected');analytics.event('seed=private');
assert.deepEqual(calls,[['game_started'],['phone_connected']],'bounded allowlisted feature names only; no custom data');
const basic=createUsageAnalytics({...production,customEvents:false,injectSdk:()=>{},trackSdk:()=>{assert.fail('basic analytics must not send unsupported custom events');}});
basic.init();basic.event('game_started');
const failing=createUsageAnalytics({...production,injectSdk:()=>{throw Error('blocked');},trackSdk:()=>{throw Error('blocked');}});
assert.doesNotThrow(()=>{failing.init();failing.event('game_started');});
const failedEvent=createUsageAnalytics({...production,injectSdk:()=>{},trackSdk:()=>{throw Error('blocked');}});
assert.doesNotThrow(()=>{failedEvent.init();failedEvent.event('game_started');});
console.log('Analytics passed: production gating, QA/local/opt-out exclusions, URL redaction, bounded events and non-blocking failure.');

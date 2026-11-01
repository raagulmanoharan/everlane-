import {inject,track} from '@vercel/analytics';

const events=new Set([
  'game_loaded','game_started','phone_pairing_opened','phone_connected',
  'photo_taken','place_discovered','desktop_link_copied',
]);

export function analyticsAllowed({production,location,navigator}={}){
  if(!production||!location)return false;
  const local=/^(localhost|127(?:\.\d+){3}|\[?::1\]?)$/.test(location.hostname)||location.hostname.endsWith('.localhost');
  return !local&&!new URLSearchParams(location.search).has('qa')
    &&navigator?.doNotTrack!=='1'&&navigator?.globalPrivacyControl!==true;
}

// Pairing tokens live in the fragment and world addresses in the query. Neither
// belongs in usage reports. Events contain only an allowlisted feature name.
export function sanitizeAnalyticsEvent(event){
  try{
    const url=new URL(event.url);url.search='';url.hash='';
    return {...event,url:url.href};
  }catch{return null;}
}

export function createUsageAnalytics({production=import.meta.env?.PROD,customEvents=import.meta.env?.VITE_ANALYTICS_CUSTOM_EVENTS==='true',location=globalThis.location,navigator=globalThis.navigator,injectSdk=inject,trackSdk=track}={}){
  let initialized=false;
  const sent=new Set();
  return {
    init(){
      if(initialized||!analyticsAllowed({production,location,navigator}))return;
      try{injectSdk({mode:'production',beforeSend:sanitizeAnalyticsEvent});initialized=true;}catch{}
    },
    event(name){
      if(!initialized||!customEvents||!events.has(name)||sent.has(name))return;
      // Once per feature per page visit: no frame loop, input telemetry, photo
      // data, persistent tracking ID, or unbounded queue if a blocker is active.
      sent.add(name);
      try{trackSdk(name);}catch{}
    },
  };
}

const usage=createUsageAnalytics();
export const initializeUsageAnalytics=()=>usage.init();
export const usageEvent=name=>usage.event(name);

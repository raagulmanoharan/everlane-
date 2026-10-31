import {RADIO_STATIONS} from './radio-stations.js';
export function radioStorage(){try{return globalThis.localStorage;}catch{return null;}}
const DAY=86400000,CACHE_KEY='everwild.radio.directory.v1';
const reviewedIds=new Set(RADIO_STATIONS.map(s=>s.id));
// An older catalogue's cached checks must not mark newly added stations offline.
const catalogSignature=RADIO_STATIONS.map(s=>s.id).join(',');
function directoryServer(value){
 try{const u=new URL(value);return u.protocol==='https:'&&!u.username&&!u.password&&!u.port&&/^[a-z0-9-]+\.api\.radio-browser\.info$/.test(u.hostname)?u.origin:null;}catch{return null;}
}
function hasStationChecks(rows,now){
 return Array.isArray(rows)&&rows.some(r=>{
  const checked=Date.parse(r?.lastchecktime_iso8601||r?.lastcheckoktime_iso8601||'');
  return reviewedIds.has(r?.stationuuid)&&[0,1].includes(r.lastcheckok)&&Number.isFinite(checked)&&checked<=now+300000&&now-checked<=7*DAY;
 });
}
export function publicStream(url){
 try{const u=new URL(url);return u.protocol==='https:'&&!u.username&&!u.password&&!/^(localhost|127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|\[|0\.)/i.test(u.hostname)&&!u.hostname.endsWith('.local')?u.href:null;}catch{return null;}
}
function hash(s){let h=2166136261;for(const c of s)h=Math.imul(h^c.charCodeAt(0),16777619);return (h>>>0)/4294967296;}
export function withDial(stations){
 const weights=stations.map(s=>.45+hash(s.id)*2.5),total=weights.reduce((a,b)=>a+b,0);let position=0;
 return stations.map((s,i)=>{const dial=87.5+20.5*position/total;position+=weights[i];return {...s,dial};});
}
export function scanJourney(from,to,direction=1,random=Math.random){
 if(!from)return{duration:.8+random()*.5,kilometres:0,dialGap:0};
 const rad=Math.PI/180,[a,b]=from.location,[c,d]=to.location;
 const h=Math.sin((c-a)*rad/2)**2+Math.cos(a*rad)*Math.cos(c*rad)*Math.sin((d-b)*rad/2)**2;
 const kilometres=12742*Math.asin(Math.sqrt(Math.min(1,h))),dialGap=((to.dial-from.dial)*direction+20.5)%20.5;
 return{kilometres,dialGap,duration:Math.min(4.5,.65+dialGap*.20+Math.sqrt(kilometres/20015)*1.8+random()*.38)};
}
export function refreshedStations(rows,now=Date.now()){
 if(!Array.isArray(rows))return[];const byId=new Map(rows.map(r=>[r.stationuuid,r]));
 return RADIO_STATIONS.flatMap(s=>{
  const r=byId.get(s.id),date=Date.parse(r?.lastcheckoktime_iso8601||r?.lastchecktime_iso8601||'');
  if(!r||r.lastcheckok!==1||r.ssl_error||r.hls||!['MP3','AAC','AAC+','OGG'].includes(r.codec)||!Number.isFinite(date)||date>now+300000||now-date>7*DAY)return[];
  const url=publicStream(s.url);if(!url)return[];
  // Keep reviewed identity, location and homepage. Directory data only refreshes
  // availability, never the station's virtual dial or broadcaster's reviewed
  // stable entry URL. Resolved CDN URLs may be signed and expire within hours.
  return[{...s,url,checkedAt:new Date(date).toISOString()}];
 });
}
export async function refreshRadioDirectory({fetcher=fetch,storage=radioStorage(),now=Date.now()}={}){
 try{const cache=JSON.parse(storage?.getItem(CACHE_KEY)||'null');if(cache?.catalog===catalogSignature&&Number.isFinite(cache?.savedAt)&&cache.savedAt<=now&&now-cache.savedAt<DAY&&hasStationChecks(cache.rows,now)){return{stations:refreshedStations(cache.rows,now),source:'cached-directory',server:directoryServer(cache.server)};}}catch{}
 const get=async url=>{const response=await fetcher(url,{signal:AbortSignal.timeout(4500),credentials:'omit',referrerPolicy:'no-referrer'});if(!response.ok)throw Error('Radio directory unavailable');return response.json();};
 // Browsers cannot do DNS discovery; the documented /json/servers endpoint can.
 const bootstraps=['https://de1.api.radio-browser.info','https://nl1.api.radio-browser.info'];let servers=[];
 for(const base of bootstraps){try{const rows=await get(base+'/json/servers');servers=[...new Set(rows.filter(r=>/^[a-z0-9-]+\.api\.radio-browser\.info$/.test(r.name)).map(r=>'https://'+r.name))];if(servers.length)break;}catch{}}
 if(servers.length>1){const offset=Math.floor(Math.random()*servers.length);servers=[...servers.slice(offset),...servers.slice(0,offset)];}
 for(const server of servers){try{
  const rows=await get(server+'/json/stations/byuuid?uuids='+RADIO_STATIONS.map(s=>s.id).join(',')),stations=refreshedStations(rows,now);
  // An explicit failed check is different from an unavailable directory. Do
  // not reintroduce failed streams from the bundled list when all checks fail.
  if(!hasStationChecks(rows,now))continue;
  try{storage?.setItem(CACHE_KEY,JSON.stringify({savedAt:now,rows,server,catalog:catalogSignature}));}catch{}
  return{stations,source:'radio-browser',server};
 }catch{}}
 return{stations:RADIO_STATIONS,source:'verified-fallback',server:null};
}
export const INITIAL_STATIONS=withDial(RADIO_STATIONS);

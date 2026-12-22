import test from 'node:test';
import assert from 'node:assert/strict';
import {createWorker} from '../worker/index.js';
import {xmlEscape} from '../src/common.js';
import {createICS} from '../src/ical.js';
import {CalDAV,appleURL} from '../src/caldav.js';

const root='https://caldav.icloud.com.cn/';
const host='https://p999-caldav.icloud.com.cn/';
const cal=host+'123/calendars/test/';
const ev=cal+'event.ics';
const uid='example-test@example.invalid';
const config={OWNER_USER_ID:'owner-fixture',CALDAV_USERNAME:'test@example.invalid',CALDAV_PASSWORD:'fixture-only-not-real',CALDAV_ALLOWED_REGIONAL_HOSTS:'["p999-caldav.icloud.com.cn"]',CALDAV_ALLOWED_CALENDAR_URLS:JSON.stringify([cal]),CALDAV_WRITABLE_CALENDAR_URLS:JSON.stringify([cal]),WRITE_ENABLED:'true',DELETE_ENABLED:'true'};
const initial = createICS({uid,summary:'Test event',start:'2026-12-21T10:00:00+08:00',end:'2026-12-21T11:00:00+08:00',all_day:false,timezone:'Asia/Shanghai'},'fixture');
function xml(inner){return new Response('<?xml version="1.0"?><d:multistatus xmlns:d="DAV:" xmlns:c="urn:ietf:params:xml:ns:caldav">'+inner+'</d:multistatus>',{status:207})}
function row(href,props){return '<d:response><d:href>'+xmlEscape(href)+'</d:href><d:propstat><d:prop>'+props+'</d:prop><d:status>HTTP/1.1 200 OK</d:status></d:propstat></d:response>'}
function fixture({initialBody=initial,readonly=false,deleteConflict=false,redirect=false,uidReject=false,weakGet=false}={}){
 let eventUrl=ev,current=initialBody, etag='"v1"', writes=[],calls=[];
 let fetcher=async(u,o)=>{
  u=String(u);calls.push([u,o.method]);
  assert.ok(u.startsWith(root)||u.startsWith(host),'unexpected host '+u);
  assert.ok(o.headers.Authorization.startsWith('Basic '));
  if(u===root && o.method==='PROPFIND'){
   if(redirect) return new Response(null,{status:302,headers:{location:'https://evil.example.invalid/'}});
   return xml(row(root,'<d:current-user-principal><d:href>'+host+'123/principal/</d:href></d:current-user-principal>'));
  }
  if(u.endsWith('/principal/'))return xml(row(u,'<c:calendar-home-set><d:href>'+host+'123/calendars/</d:href></c:calendar-home-set>'));
  if(u.endsWith('/calendars/'))return xml(row(cal,'<d:resourcetype><d:collection/><c:calendar/></d:resourcetype><d:displayname>Test</d:displayname><c:supported-calendar-component-set><c:comp name="VEVENT"/></c:supported-calendar-component-set><d:current-user-privilege-set><d:privilege><d:'+(readonly?'read':'write')+'/></d:privilege></d:current-user-privilege-set>'));
  if(o.method==='REPORT'){
   if(weakGet) assert.ok(o.body.includes('time-range'),'weak GET must use bounded date query');
   if(uidReject && o.body.includes('name="UID"')) return new Response(null,{status:412});
   if(uidReject) assert.ok(o.body.includes('time-range'),'UID fallback must remain range-bounded');
   return xml(current?row(eventUrl,'<d:getetag>'+xmlEscape(etag)+'</d:getetag><c:calendar-data>'+xmlEscape(current)+'</c:calendar-data>'):'')}
  if(o.method==='GET')return current&&u===eventUrl?new Response(current,{status:200,headers:{etag:weakGet?"W/"+etag:etag}}):new Response(null,{status:404});
  if(o.method==='PUT'){writes.push('PUT');if(current)assert.equal(o.headers['If-Match'],etag);else {assert.equal(o.headers['If-None-Match'],'*');eventUrl=u;}current=o.body;etag='"v2"';return new Response(null,{status:204})}
  if(o.method==='DELETE'){writes.push('DELETE');assert.equal(o.headers['If-Match'],etag);if(deleteConflict)return new Response(null,{status:412}); current=null;return new Response(null,{status:204})}
  throw new Error('Unexpected fixture request');
 };
 return {worker:createWorker(fetcher),writes,calls};
}
async function rpc(f,method,args={},env=config,identity='owner-fixture'){
 const headers={'content-type':'application/json','mcp-protocol-version':'2026-07-28'};
 if(identity)headers['oai-authenticated-user-id']=identity;
 const req=new Request('https://fixture.example.invalid/mcp',{method:'POST',headers,body:JSON.stringify({jsonrpc:'2.0',id:1,method,params:args})});
 return (await f.worker.fetch(req,env)).json();
}
const call=(f,name,args={},env=config,identity='owner-fixture')=>rpc(f,'tools/call',{name,arguments:args},env,identity);
const del={calendar_id:cal,event_id:ev,expected_uid:uid,expected_etag:'"v1"'};
const errorCode=r=>r.error?.data?.code??r.result?.structuredContent?.error?.code;
test('latest protocol discovery and all seven tools',async()=>{let f=fixture();let a=await rpc(f,'server/discover');assert.deepEqual(a.result.supportedVersions,['2026-07-28']);let b=await rpc(f,'tools/list');assert.deepEqual(b.result.tools.map(t=>t.name),['get_connection_status','list_calendars','list_events','freebusy','create_event','update_event','delete_event']);assert.equal(f.calls.length,0)});
test('unconfigured or wrong identity blocked before upstream',async()=>{const f=fixture();assert.equal(errorCode(await call(f,'list_calendars',{},config,'intruder')),'FORBIDDEN');assert.equal(errorCode(await call(f,'list_calendars',{},config,'')),'UNAUTHENTICATED');assert.equal(errorCode(await call(f,'list_calendars',{},{...config,OWNER_USER_ID:''})),'OWNER_NOT_CONFIGURED');assert.equal(f.calls.length,0)});
test('China discovery and calendar list, scoped',async()=>{const f=fixture();let r=await call(f,'list_calendars');assert.equal(r.result.structuredContent.calendars[0].calendar_id,cal);assert.equal(r.result.structuredContent.calendars[0].writable,true);assert.equal(f.calls[0][0],root)});
test('no credentials sent to unapproved host',async()=>{const f=fixture({redirect:true});assert.equal(errorCode(await call(f,'list_calendars')),'UNSAFE_URL');assert.equal(f.calls.length,1)});
test('numbered host denied until explicitly configured',async()=>{const f=fixture();assert.equal(errorCode(await call(f,'list_calendars',{}, {...config,CALDAV_ALLOWED_REGIONAL_HOSTS:'[]',CALDAV_ALLOWED_CALENDAR_URLS:'',CALDAV_WRITABLE_CALENDAR_URLS:''})),'UNSAFE_URL');assert.equal(f.calls.length,1)});
test('event query and update retain time',async()=>{const f=fixture();const list=await call(f,'list_events',{calendar_id:cal,start:'2026-12-21T00:00:00+08:00',end:'2026-12-22T00:00:00+08:00'});assert.equal(list.result.structuredContent.instances[0].uid,uid);const r=await call(f,'update_event',{calendar_id:cal,event_id:ev,expected_etag:'"v1"',scope:'event',patch:{summary:'Updated'}});assert.equal(r.result.structuredContent.event.summary,'Updated');assert.equal(r.result.structuredContent.event.start.utc,'2026-12-21T02:00:00.000Z');assert.deepEqual(f.writes,['PUT'])});
test('write gates, separate deletion gate and scope',async()=>{for(const [env,code] of [[{...config,WRITE_ENABLED:'false'},'WRITES_DISABLED'],[{...config,DELETE_ENABLED:'false'},'DELETES_DISABLED'],[{...config,CALDAV_WRITABLE_CALENDAR_URLS:'[]'},'CALENDAR_READ_ONLY']]){let f=fixture();assert.equal(errorCode(await call(f,'delete_event',del,env)),code);assert.deepEqual(f.writes,[])}});
test('read-only calendar blocked even if configured',async()=>{const f=fixture({readonly:true});assert.equal(errorCode(await call(f,'delete_event',del)),'CALENDAR_READ_ONLY');assert.deepEqual(f.writes,[])});
test('delete exact event conditionally with read-back',async()=>{const f=fixture();let r=await call(f,'delete_event',del);assert.equal(r.result.structuredContent.deleted,true);assert.deepEqual(f.writes,['DELETE']);assert.equal(f.calls.at(-1)[1],'GET')});
test('UID mismatch, stale etag, weak etag do not delete',async()=>{for(const args of [{...del,expected_uid:'different'},{...del,expected_etag:'"old"'},{...del,expected_etag:'W/"v1"'}]){let f=fixture();let r=await call(f,'delete_event',args);assert.ok(['ETAG_CONFLICT','ETAG_REQUIRED'].includes(errorCode(r)));assert.deepEqual(f.writes,[])}});
test('recurrence and participant events blocked',async()=>{for(const [extra,code] of [['RRULE:FREQ=DAILY;COUNT=3','RECURRING_DELETE_BLOCKED'],['ATTENDEE:mailto:test@example.invalid','SCHEDULING_SIDE_EFFECT_BLOCKED']]){let f=fixture({initialBody:initial.replace('END:VEVENT',extra+'\r\nEND:VEVENT')});let r=await call(f,'delete_event',del);assert.equal(errorCode(r),code);assert.deepEqual(f.writes,[])}});
test('delete racing update uses If-Match and fails on 412',async()=>{let f=fixture({deleteConflict:true});assert.equal(errorCode(await call(f,'delete_event',del)),'ETAG_CONFLICT');assert.deepEqual(f.writes,['DELETE'])});
test('outside calendar path blocked',async()=>{let f=fixture();let r=await call(f,'delete_event',{...del,event_id:host+'123/calendars/other/other.ics'});assert.equal(errorCode(r),'EVENT_NOT_ALLOWED');assert.deepEqual(f.writes,[])});

test('create new event with deterministic URL, verified read-back and repeat-safe replay',async()=>{
 const f=fixture({initialBody:null});
 const args={calendar_id:cal,uid,summary:'New test event',start:'2026-12-21T10:00:00+08:00',end:'2026-12-21T11:00:00+08:00',all_day:false,timezone:'Asia/Shanghai'};
 let r=await call(f,'create_event',args);assert.equal(r.result.structuredContent.created,true);assert.equal(r.result.structuredContent.event.summary,args.summary);
 r=await call(f,'create_event',args);assert.equal(r.result.structuredContent.idempotent_replay,true);assert.deepEqual(f.writes,['PUT']);
 r=await call(f,'create_event',{...args,summary:'Other title'});assert.equal(errorCode(r),'UID_CONFLICT');assert.deepEqual(f.writes,['PUT']);
});
test('freebusy returns known busy interval',async()=>{const f=fixture();const r=await call(f,'freebusy',{calendar_id:cal,start:'2026-12-21T00:00:00+08:00',end:'2026-12-22T00:00:00+08:00'});assert.deepEqual(r.result.structuredContent.busy,[{start:'2026-12-21T02:00:00.000Z',end:'2026-12-21T03:00:00.000Z'}])});

test('status from trusted identity without owner binding, does not access Apple or leak credentials',async()=>{const f=fixture();const r=await call(f,'get_connection_status',{}, {...config,OWNER_USER_ID:''});assert.equal(r.result.structuredContent.authenticated_subject,'owner-fixture');assert.equal(r.result.structuredContent.owner_bound,false);assert.equal(r.result.structuredContent.credentials_configured,true);assert.equal(r.result.structuredContent.configured,false);assert.ok(!JSON.stringify(r).includes(config.CALDAV_PASSWORD));assert.ok(!JSON.stringify(r).includes(config.CALDAV_USERNAME));assert.equal(f.calls.length,0)});
test('status cannot be used anonymously or by different bound identity, or to pass credentials',async()=>{const f=fixture();assert.equal(errorCode(await call(f,'get_connection_status',{},config,'')),'UNAUTHENTICATED');assert.equal(errorCode(await call(f,'get_connection_status',{},config,'intruder')),'FORBIDDEN');assert.equal((await call(f,'get_connection_status',{password:'bad'},config)).error.code,-32602);assert.equal(f.calls.length,0)});

test('creation tolerates rejected UID filtering using a bounded date query, not historical scan',async()=>{
 const f=fixture({initialBody:null,uidReject:true});
 const args={calendar_id:cal,uid,summary:'Bounded create',start:'2026-12-21T10:00:00+08:00',end:'2026-12-21T11:00:00+08:00',all_day:false,timezone:'Asia/Shanghai'};
 const r=await call(f,'create_event',args);assert.equal(r.result.structuredContent.created,true);assert.equal(f.calls.filter(x=>x[1]==='REPORT').length,2);assert.deepEqual(f.writes,['PUT']);
});

test('weak GET uses complete bounded REPORT body and strong ETag for update and delete',async()=>{
 const f=fixture({weakGet:true});const r=await call(f,'update_event',{calendar_id:cal,event_id:ev,expected_etag:'"v1"',scope:'event',patch:{summary:'Updated'}});
 assert.equal(r.result.structuredContent.updated,true);
 assert.equal((await call(f,'delete_event',{...del,expected_etag:'"v2"'})).result.structuredContent.deleted,true);
 assert.deepEqual(f.writes,['PUT','DELETE']);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { createStudentView } from '../student/extension.mjs';

// 모든 값과 시각은 설명용 모의 응답. 실제 PC 조회, 공격 시험, 설정 변경 없음.
class Element {
  constructor(tag) { this.tagName=tag; this.children=[]; this.value=''; this.handlers={}; this.attrs={}; }
  setAttribute(key,value) { this.attrs[key]=String(value); }
  append(...items) { this.children.push(...items); }
  set textContent(value) { this.value=String(value); this.children=[]; }
  get textContent() { return this.value+this.children.map(x=>x.textContent).join(' '); }
  addEventListener(type,callback) { this.handlers[type]=callback; }
}
const find=(node,predicate)=>predicate(node)?node:node.children.map(child=>find(child,predicate)).find(Boolean);
const now=Date.parse('2026-11-30T05:00:00Z');
const stamp=new Date(now).toISOString();
const since=new Date(now-86400000).toISOString();
const fixture=()=>({ok:true,data:{schema:'aleph.on.pc-status.v1',source:'local-pc',measuredAt:stamp,metrics:{
  cpu:{state:'ok',usagePercent:21},memory:{state:'ok',usedBytes:4*1024**3,totalBytes:16*1024**3},disk:{state:'ok',freeBytes:100*1024**3,totalBytes:200*1024**3},
  network:{state:'ok',interfaceCount:2,ipv4Count:3},
  firewall:{state:'ok',profiles:[{name:'Domain',enabled:true},{name:'Private',enabled:false},{name:'Public',enabled:true}]},
  events:{state:'ok',warningCount:7,errorCount:2,truncated:false,sampleLimit:5000,since}
}}});
function setup(responses=[],mode='disconnected',resources={}) {
  globalThis.document={createElement:tag=>new Element(tag)};
  const calls=[];
  const view=createStudentView({api:{get:async path=>{calls.push(path);const next=responses.shift();return typeof next==='function'?next():next;}},onChange:()=>{},now:()=>now});
  const root=()=>view.renderStatus({mode,...resources});
  const area=()=>{const node=find(root(),n=>n.attrs['aria-label']==='학생 구현 로컬 PC 보호 설정 및 기록');assert.ok(node,'local security panel missing');return node.textContent;};
  const click=()=>find(root(),n=>n.tagName==='button'&&n.textContent==='비교용 PC 측정').handlers.click();
  return {root,area,click,calls};
}
test('initial state has no fabricated values or automatic request',()=>{const s=setup();const t=s.area();assert.match(t,/아직 측정하지 않았습니다/);assert.match(t,/확인 불가/);assert.doesNotMatch(t,/경고: 0건/);assert.equal(s.calls.length,0);});
test('one existing API request supplies all six metrics and SDP remains separate',async()=>{const s=setup([fixture()]);await s.click();const t=s.area();assert.match(t,/인터페이스: 2개/);assert.match(t,/IPv4 구성: 3개/);assert.match(t,/Domain: 켜짐/);assert.match(t,/Private: 꺼짐/);assert.match(t,/Public: 켜짐/);assert.match(t,/경고: 7건/);assert.match(t,/오류: 2건/);assert.match(t,/2026-11-30T05:00:00\.000Z/);assert.match(t,/2026-11-29T05:00:00\.000Z/);assert.match(t,/SDP 미연결/);assert.match(s.root().textContent,/21\.0%/);assert.deepEqual(s.calls,['/api/pc/status']);});
test('warning and error counts explicitly not intrusion or attack detection',async()=>{const s=setup([fixture()]);await s.click();assert.match(s.area(),/침해나 공격 탐지 결과가 아닙니다/);assert.match(s.area(),/System·Application/);});
test('read permission failure preserves independent network and does not invent settings or counts',async()=>{const f=fixture();f.data.metrics.firewall={state:'unavailable',reason:'permission_denied'};f.data.metrics.events={state:'unavailable',reason:'permission_denied'};const s=setup([f]);await s.click();const t=s.area();assert.match(t,/읽기 권한이 없습니다/);assert.match(t,/인터페이스: 2개/);assert.doesNotMatch(t,/Domain: 켜짐|경고: 0건|오류: 0건/);});
test('valid zero counts remain actual zero, not unavailable or security verdict',async()=>{const f=fixture();f.data.metrics.events.warningCount=0;f.data.metrics.events.errorCount=0;const s=setup([f]);await s.click();assert.match(s.area(),/경고: 0건/);assert.match(s.area(),/오류: 0건/);assert.match(s.area(),/침해나 공격 탐지 결과가 아닙니다/);});
test('truncated aggregate clearly not total',async()=>{const f=fixture();f.data.metrics.events.warningCount=4000;f.data.metrics.events.errorCount=1000;f.data.metrics.events.truncated=true;const s=setup([f]);await s.click();const t=s.area();assert.match(t,/일부 집계/);assert.match(t,/전체 건수 확인 불가/);assert.match(t,/5,000건/);assert.match(t,/경고: 4000건/);});
test('non-Windows or timeout displays reason and no fake values',async()=>{const f=fixture();f.data.metrics.firewall={state:'unavailable',reason:'unsupported'};f.data.metrics.events={state:'unavailable',reason:'timeout'};const s=setup([f]);await s.click();assert.match(s.area(),/이 운영체제에서 지원하지 않습니다/);assert.match(s.area(),/조회 시간이 초과되었습니다/);});
test('malformed metrics are rejected independently',async()=>{const f=fixture();f.data.metrics.network.interfaceCount=-1;f.data.metrics.firewall.profiles[1].enabled='false';f.data.metrics.events.warningCount=6000;const s=setup([f]);await s.click();const t=s.area();assert.match(t,/값 또는 단위/);assert.doesNotMatch(t,/인터페이스: -1개|Domain: 켜짐|경고: 6000건/);});
test('failed latest request never displays prior data as current',async()=>{const s=setup([fixture(),{ok:false,error:{code:'TIMEOUT'}}]);await s.click();await s.click();const t=s.area();assert.match(t,/조회 시간이 초과되었습니다/);assert.match(t,/조회 시도/);assert.doesNotMatch(t,/인터페이스: 2개|경고: 7건/);assert.match(t,/SDP 미연결/);});
test('loading hides old protection data',async()=>{let release;const s=setup([fixture(),()=>new Promise(resolve=>{release=resolve;})]);await s.click();const next=s.click();assert.match(s.area(),/측정 중/);assert.doesNotMatch(s.area(),/경고: 7건/);release(fixture());await next;});
test('demo connection does not turn local measurement into example data',async()=>{const s=setup([fixture()],'demo');await s.click();assert.match(s.area(),/예제 연결 — 실제 SDP 연결 아님/);assert.match(s.area(),/로컬 PC 실측/);assert.match(s.area(),/경고: 7건/);});
test('unknown mode or unconfirmed connected mode not a connection success',()=>{assert.match(setup([],'unknown').area(),/SDP 연결 확인 불가/);assert.match(setup([],'connected').area(),/SDP 연결 확인 불가/);});
test('provided confirmed connection displayed independently of PC state',()=>{const s=setup([],'connected',{devices:{status:'ok',mode:'connected',data:[]},sessions:{status:'ok',mode:'connected',data:[]}});assert.match(s.area(),/SDP 연결 확인됨/);assert.match(s.area(),/아직 측정하지 않았습니다/);});
test('invalid source or stale timestamp never used for security records',async()=>{const a=fixture();a.data.source='demo';const b=fixture();b.data.measuredAt=new Date(now-61000).toISOString();for(const f of [a,b]){const s=setup([f]);await s.click();assert.match(s.area(),/확인 불가/);assert.doesNotMatch(s.area(),/경고: 7건/);}});
test('invalid log period cannot show counts',async()=>{const f=fixture();f.data.metrics.events.since='invalid';const s=setup([f]);await s.click();assert.doesNotMatch(s.area(),/경고: 7건/);assert.match(s.area(),/값 또는 단위/);});
test('missing student API shows unavailable not example values',()=>{globalThis.document={createElement:tag=>new Element(tag)};const root=createStudentView().renderStatus({mode:'disconnected'});const a=find(root,n=>n.attrs['aria-label']==='학생 구현 로컬 PC 보호 설정 및 기록');assert.ok(a);assert.match(a.textContent,/제공 조회 API를 사용할 수 없습니다/);});

import test from 'node:test';
import assert from 'node:assert/strict';
import { createStudentView } from '../student/extension.mjs';

// 모든 응답과 수치는 모의 테스트용이며 실제 PC 측정 결과가 아니다.
class Element {
  constructor(tag) { this.tagName=tag; this.children=[]; this.value=''; this.handlers={}; this.disabled=false; }
  setAttribute() {}
  append(...items) { this.children.push(...items); }
  set textContent(value) { this.value=String(value); this.children=[]; }
  get textContent() { return this.value+this.children.map(child=>child.textContent).join(' '); }
  addEventListener(type, callback) { this.handlers[type]=callback; }
}
const find=(node,predicate)=>predicate(node)?node:node.children.map(child=>find(child,predicate)).find(Boolean);
const G=1024**3, now=Date.parse('2026-11-30T05:00:00Z');
const fixture=(at,cpu=20,mem=4,disk=100)=>({ok:true,data:{
  schema:'aleph.on.pc-status.v1',source:'local-pc',measuredAt:new Date(at).toISOString(),
  metrics:{cpu:{state:'ok',usagePercent:cpu},memory:{state:'ok',usedBytes:mem*G,totalBytes:16*G},disk:{state:'ok',freeBytes:disk*G,totalBytes:200*G}}
}});
function setup(responses,mode='disconnected') {
  globalThis.document={createElement:tag=>new Element(tag)};
  const calls=[];
  const view=createStudentView({api:{get:async path=>{calls.push(path);const next=responses.shift();return typeof next==='function'?next():next;}},onChange:()=>{},now:()=>now});
  const render=()=>view.renderStatus({mode});
  const button=()=>{const b=find(render(),n=>n.tagName==='button'&&n.textContent==='비교용 PC 측정');assert.ok(b,'comparison button missing');return b;};
  return {render,button,click:()=>button().handlers.click(),calls};
}
test('initial without fake values or auto requests',()=>{const s=setup([]);s.button();assert.match(s.render().textContent,/아직 측정하지 않았습니다/);assert.equal(s.calls.length,0);});
test('first measurement units and timestamp',async()=>{const s=setup([fixture(now-2000)]);await s.click();const t=s.render().textContent;assert.match(t,/20\.0%/);assert.match(t,/4\.00 GiB/);assert.match(t,/100\.00 GiB/);assert.match(t,/2026-11-30T04:59:58\.000Z/);assert.match(t,/비교 대기/);assert.deepEqual(s.calls,['/api/pc/status']);});
test('two samples signed deltas and timestamps',async()=>{const s=setup([fixture(now-2000),fixture(now-1000,27,4.5,99.75)]);await s.click();await s.click();const t=s.render().textContent;assert.match(t,/\+7\.0%p/);assert.match(t,/\+0\.50 GiB/);assert.match(t,/-0\.25 GiB/);assert.match(t,/04:59:58\.000Z/);assert.match(t,/04:59:59\.000Z/);assert.equal(s.calls.length,2);});
test('partial failure with reason and no false CPU delta',async()=>{const n=fixture(now-1000);n.data.metrics.cpu={state:'unavailable',reason:'permission_denied'};const s=setup([fixture(now-2000),n]);await s.click();await s.click();const t=s.render().textContent;assert.match(t,/읽기 권한이 없습니다/);assert.match(t,/확인 불가/);assert.doesNotMatch(t,/0\.0%p/);assert.match(t,/0\.00 GiB/);});
test('failed latest attempt never substitutes previous',async()=>{const s=setup([fixture(now-2000),{ok:false,error:{code:'TIMEOUT'}}]);await s.click();await s.click();const t=s.render().textContent;assert.match(t,/조회 시간이 초과/);assert.match(t,/최근 값: 확인 불가/);assert.match(t,/최근 조회 시도/);assert.doesNotMatch(t,/0\.0%p/);assert.match(t,/비교 불가/);});
test('reject nonlocal source and invalid or stale time',async()=>{const a=fixture(now);a.data.source='demo';const b=fixture(now);b.data.measuredAt='invalid';for(const f of [a,b,fixture(now-61000)]){const s=setup([f]);await s.click();const t=s.render().textContent;assert.match(t,/확인 불가/);assert.doesNotMatch(t,/20\.0%/);}});
test('invalid values do not become zero',async()=>{const f=fixture(now);f.data.metrics.cpu.usagePercent=101;f.data.metrics.memory.usedBytes=-1;f.data.metrics.disk.freeBytes=300*G;const s=setup([f]);await s.click();const t=s.render().textContent;assert.match(t,/값 또는 단위/);assert.doesNotMatch(t,/101\.0%|-1\.00 GiB|300\.00 GiB/);});
test('local source independent of demo connection',async()=>{const s=setup([fixture(now)],'demo');await s.click();const t=s.render().textContent;assert.match(t,/로컬 PC 실측/);assert.match(t,/20\.0%/);assert.match(t,/예제 연결과 별도/);});
test('single in-flight request',async()=>{let release;const s=setup([()=>new Promise(resolve=>{release=resolve;})]);const first=s.click();assert.equal(s.button().disabled,true);await s.click();assert.equal(s.calls.length,1);release(fixture(now));await first;assert.equal(s.button().disabled,false);});
test('out-of-order samples cannot compare',async()=>{const s=setup([fixture(now-1000),fixture(now-2000)]);await s.click();await s.click();assert.match(s.render().textContent,/측정 시각 순서/);assert.doesNotMatch(s.render().textContent,/0\.0%p/);});
test('rejected API request shows unavailable',async()=>{const s=setup([()=>{throw Error('fixture rejection');}]);await s.click();assert.match(s.render().textContent,/로컬 조회 요청 실패/);assert.match(s.render().textContent,/확인 불가/);});
test('new view clears previous measurements',async()=>{const s=setup([fixture(now)]);await s.click();const fresh=setup([]);assert.doesNotMatch(fresh.render().textContent,/20\.0%/);assert.equal(fresh.calls.length,0);});
test('missing API is disabled with reason',()=>{globalThis.document={createElement:tag=>new Element(tag)};const root=createStudentView().renderStatus({});assert.match(root.textContent,/제공 조회 API를 사용할 수 없습니다/);assert.ok(find(root,n=>n.tagName==='button'&&n.textContent==='비교용 PC 측정').disabled);});
test('loading hides previous as current',async()=>{let release;const s=setup([fixture(now-1000),()=>new Promise(resolve=>{release=resolve;})]);await s.click();const next=s.click();assert.match(s.render().textContent,/측정 중/);assert.match(s.render().textContent,/최근 값: 확인 불가/);release(fixture(now));await next;});
test('changed capacity blocks that metric comparison',async()=>{const f=fixture(now-1000);f.data.metrics.disk.totalBytes=300*G;const s=setup([fixture(now-2000),f]);await s.click();await s.click();assert.match(s.render().textContent,/전체 용량이 달라/);});

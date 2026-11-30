// 이 파일은 학생이 같은 프로젝트에서 이어서 구현합니다.
// 제공 UI를 받은 것만으로 단계 완료를 인정하지 않습니다.
export function createStudentView({ api, onChange, now = Date.now } = {}) {
  // 제공된 읽기 전용 API 재사용. 예제 값, 새 OS 측정, 외부 전송 없음.
  const fields = [['cpu','CPU 사용률','%','%p'],['memory','메모리 사용량','GiB','GiB'],['disk','디스크 남은 공간','GiB','GiB']];
  const reasons = {
    permission_denied: '읽기 권한이 없습니다. 관리자 권한으로 전환하지 마세요.',
    unsupported: '이 운영체제에서 지원하지 않습니다.',
    timeout: '조회 시간이 초과되었습니다.',
    cancelled: '조회가 취소되었습니다.',
    query_failed: '로컬 조회 요청 실패',
    invalid_sample: '측정 표본을 검증할 수 없습니다.',
    invalid_response: '응답의 값 또는 단위를 검증할 수 없습니다.',
  };
  let previous = null, latest = null, busy = false, attemptAt = null;
  const finite = n => typeof n === 'number' && Number.isFinite(n) && n >= 0;
  const missing = reason => ({value:null,reason});
  const protectionKeys = ['network','firewall','events'];
  const protectionMissing = reason => ({state:'unavailable',reason});
  const failure = (at, reason) => ({attemptAt:at,measuredAt:null,
    metrics:Object.fromEntries(fields.map(([key])=>[key,missing(reason)])),
    protection:Object.fromEntries(protectionKeys.map(key=>[key,protectionMissing(reason)]))});
  const counter = n => Number.isSafeInteger(n) && n >= 0;
  const profileNames = ['Domain','Private','Public'];
  function protectionMetric(key, data, measuredAt) {
    if (data?.state !== 'ok') return protectionMissing(Object.hasOwn(reasons,data?.reason) ? reasons[data.reason] : '조회 결과 또는 실패 사유를 확인할 수 없습니다.');
    if (key === 'network' && counter(data.interfaceCount) && counter(data.ipv4Count)) {
      return {state:'ok',interfaceCount:data.interfaceCount,ipv4Count:data.ipv4Count};
    }
    if (key === 'firewall' && Array.isArray(data.profiles) && data.profiles.length === 3
      && profileNames.every(name=>data.profiles.some(p=>p?.name===name&&typeof p.enabled==='boolean'))) {
      return {state:'ok',profiles:profileNames.map(name=>({name,enabled:data.profiles.find(p=>p.name===name).enabled}))};
    }
    if (key === 'events' && counter(data.warningCount) && counter(data.errorCount)
      && data.warningCount+data.errorCount<=5000 && data.sampleLimit===5000 && typeof data.truncated==='boolean'
      && typeof data.since==='string' && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,9})?Z$/.test(data.since)
      && Number.isFinite(Date.parse(data.since)) && Date.parse(data.since)<=Date.parse(measuredAt)) {
      return {state:'ok',warningCount:data.warningCount,errorCount:data.errorCount,truncated:data.truncated,sampleLimit:data.sampleLimit,since:data.since};
    }
    return protectionMissing(reasons.invalid_response);
  }
  function metric(key, data) {
    if (data?.state !== 'ok') return missing(Object.hasOwn(reasons,data?.reason) ? reasons[data.reason] : '조회 결과 또는 실패 사유를 확인할 수 없습니다.');
    if (key === 'cpu' && finite(data.usagePercent) && data.usagePercent <= 100) return {value:data.usagePercent,total:null};
    const value = key === 'memory' ? data.usedBytes : data.freeBytes;
    if (key !== 'cpu' && finite(value) && finite(data.totalBytes) && data.totalBytes > 0 && value <= data.totalBytes) return {value:value / 1024 ** 3,total:data.totalBytes};
    return missing(reasons.invalid_response);
  }
  function normalize(response, at) {
    if (response?.ok !== true) {
      const code = response?.error?.code;
      return failure(at, ['TIMEOUT','REQUEST_TIMEOUT'].includes(code) ? reasons.timeout : ['CANCELLED','REQUEST_CANCELLED'].includes(code) ? reasons.cancelled : code === 'INVALID_RESPONSE' ? reasons.invalid_response : reasons.query_failed);
    }
    const data = response.data;
    if (data?.schema !== 'aleph.on.pc-status.v1' || data.source !== 'local-pc') return failure(at,'제공 API의 로컬 PC 실측 출처를 확인할 수 없습니다.');
    const stamp = data.measuredAt;
    const time = typeof stamp === 'string' && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,9})?Z$/.test(stamp) ? Date.parse(stamp) : NaN;
    if (!Number.isFinite(time) || Math.abs(now()-time)>60000) return failure(at,'측정 시각이 유효하지 않거나 최신 응답이 아닙니다.');
    return {attemptAt:at,measuredAt:stamp,
      metrics:Object.fromEntries(fields.map(([key])=>[key,metric(key,data.metrics?.[key])])),
      protection:Object.fromEntries(protectionKeys.map(key=>[key,protectionMetric(key,data.metrics?.[key],stamp)]))};
  }
  const notify = () => { if (typeof onChange === 'function') onChange(); };
  async function measure() {
    if (busy || typeof api?.get !== 'function') return;
    busy=true; attemptAt=new Date(now()).toISOString(); const at=attemptAt;
    notify();
    let sample;
    try { sample=normalize(await api.get('/api/pc/status'),at); }
    catch { sample=failure(at,reasons.query_failed); }
    previous=latest; latest=sample; busy=false; notify();
  }
  function renderPcComparison(parent) {
    const section=document.createElement('section');
    section.setAttribute('aria-label','학생 구현 PC 자원 변화 비교');
    const add=(target,tag,text)=>{const node=document.createElement(tag);node.textContent=text;target.append(node);return node;};
    add(section,'h3','PC 자원 변화 비교 · 학생 구현');
    add(section,'p','제공된 내 PC 상태 API의 로컬 PC 실측 결과만 사용합니다. 예제 연결과 별도이며 예시 수치는 표시하지 않습니다.');
    add(section,'p','수동 측정 두 번을 비교합니다. 실측 시각은 API 응답의 전체 조회 완료 시각(UTC)이며 항목별 개별 시각이 아닙니다. 새로고침하면 기록이 초기화됩니다.');
    const button=add(section,'button','비교용 PC 측정');
    button.type='button';button.disabled=busy||typeof api?.get!=='function';button.addEventListener('click',measure);
    const status=add(section,'p',typeof api?.get!=='function'?'확인 불가: 제공 조회 API를 사용할 수 없습니다.':busy?'측정 중 · 최근 값: 확인 불가 · 최근 조회 시도(UTC): '+attemptAt:!latest?'아직 측정하지 않았습니다. 두 번 측정하면 비교합니다.':'최근 조회 시도(UTC): '+latest.attemptAt+' · '+(latest.measuredAt?'실측 완료(UTC): '+latest.measuredAt:'확인 불가'));
    status.setAttribute('role','status');
    const a=busy?latest:previous,b=busy?null:latest;
    const format=(value,unit)=>unit==='%'?value.toFixed(1)+'%':value.toFixed(2)+' GiB';
    const describe=(sample,key,unit,isCurrent)=>{
      if (!sample) return '확인 불가 · 단위: '+unit+' · '+(busy&&isCurrent?'측정 중 · 조회 시도(UTC): '+attemptAt:'아직 측정되지 않았습니다.');
      const m=sample.metrics[key];
      const stamp=sample.measuredAt?'전체 조회 완료(UTC): '+sample.measuredAt:'조회 시도(UTC): '+sample.attemptAt;
      return (m.value===null?'확인 불가 · 단위: '+unit+' · 사유: '+m.reason:format(m.value,unit))+' · '+stamp;
    };
    const ordered=a?.measuredAt&&b?.measuredAt&&Date.parse(b.measuredAt)>Date.parse(a.measuredAt);
    for(const [key,label,unit,deltaUnit] of fields) {
      const row=document.createElement('section');add(row,'h4',label);
      add(row,'p','이전 값: '+describe(a,key,unit,false));
      add(row,'p','최근 값: '+describe(b,key,unit,true));
      const x=a?.metrics[key],y=b?.metrics[key];
      let delta='비교 대기: 두 번의 측정이 필요합니다.';
      if(busy)delta='비교 불가: 측정 중입니다.';
      else if(b&&(!b.measuredAt||y?.value===null||(a&&(!a.measuredAt||x?.value===null))))delta='비교 불가: 이전 또는 최근 측정값 확인 불가.';
      else if(a&&b&&!ordered)delta='비교 불가: 측정 시각 순서가 올바르지 않습니다.';
      else if(ordered&&key!=='cpu'&&x.total!==y.total)delta='비교 불가: 전체 용량이 달라 동일 기준으로 비교할 수 없습니다.';
      else if(ordered){
        const digits=key==='cpu'?1:2,change=Number((y.value-x.value).toFixed(digits));
        delta=(change>0?'+':'')+change.toFixed(digits)+(deltaUnit==='%p'?'%p':' GiB')+' · '+(change>0?'증가':change<0?'감소':'표시 정밀도에서 변화 없음');
      }
      add(row,'p','변화량: '+delta);section.append(row);
    }
    add(section,'p','CPU는 짧은 표본이며 변화량은 보안 사고나 안전 여부의 판정이 아닙니다. 관리자 권한, 외부 전송, AI 호출 없이 읽기 전용으로 비교합니다.');
    parent.append(section);
  }
  function renderPcProtection(parent, mode, devices, sessions) {
    const section=document.createElement('section');
    section.setAttribute('aria-label','학생 구현 로컬 PC 보호 설정 및 기록');
    const add=(target,tag,text)=>{const node=document.createElement(tag);node.textContent=text;target.append(node);return node;};
    add(section,'h3','로컬 PC 보호 설정 및 기록 · 학생 구현');
    add(section,'p','제공 API의 로컬 PC 실측 응답을 비교용 PC 측정 버튼과 공유합니다. 가상 값은 표시하지 않으며 자동 조회하지 않습니다.');
    const sdp = mode==='demo' ? '예제 연결 — 실제 SDP 연결 아님'
      : mode==='disconnected' ? 'SDP 미연결'
      : mode==='connected' && [devices,sessions].every(r=>r?.status==='ok'&&r.mode==='connected') ? 'SDP 연결 확인됨'
      : 'SDP 연결 확인 불가';
    add(section,'p','SDP 서버 상태: '+sdp+' · PC 조회 성공과 별개입니다.');
    add(section,'p','Windows 기록의 경고·오류 건수는 침해나 공격 탐지 결과가 아닙니다. 방화벽 상태 역시 PC 전체 안전을 보장하지 않습니다.');
    add(section,'p','최근 24시간 System·Application 기록 합산, 최대 5,000건. 네트워크는 로컬 구성 개수이며 인터넷 연결·SDP 접속 판정이 아닙니다.');
    const sample=busy?null:latest;
    const unavailable=typeof api?.get!=='function'?'제공 조회 API를 사용할 수 없습니다.':busy?'측정 중 · 조회 시도(UTC): '+attemptAt:'아직 측정하지 않았습니다.';
    const stamp=sample?.measuredAt?'전체 조회 완료(UTC): '+sample.measuredAt:sample?'조회 시도(UTC): '+sample.attemptAt:'';
    for(const [key,title,unit] of [['network','네트워크 구성','개'],['firewall','Windows 방화벽 프로필','켜짐/꺼짐'],['events','최근 Windows 기록','건']]) {
      const row=document.createElement('section');add(row,'h4',title);
      const value=sample?.protection?.[key];
      const line=text=>add(row,'p',text+(stamp?' · '+stamp:''));
      if(value?.state!=='ok') {
        line('확인 불가 · 단위: '+unit+' · 사유: '+(value?.reason??unavailable));
      } else if(key==='network') {
        line('인터페이스: '+value.interfaceCount+'개');line('IPv4 구성: '+value.ipv4Count+'개');
      } else if(key==='firewall') {
        for(const p of value.profiles)line(p.name+': '+(p.enabled?'켜짐':'꺼짐'));
        add(row,'p','설정은 읽기만 하며 변경하지 않습니다.');
      } else {
        line('경고: '+value.warningCount+'건');line('오류: '+value.errorCount+'건');
        add(row,'p','조회 시작(UTC): '+value.since+' · '+stamp);
        add(row,'p',value.truncated?'일부 집계 · 최대 5,000건 표본 · 전체 건수 확인 불가':'조회 범위 내 집계 · 최대 5,000건');
      }
      section.append(row);
    }
    parent.append(section);
  }
  return {
    renderIdentity({ me, devices, sessions }) {
      const root = document.createElement('section');
      root.setAttribute('aria-label', '로그인 사용자·기기·세션');

      const addLine = (parent, label, value) => {
        const line = document.createElement('p');
        const title = document.createElement('strong');
        title.textContent = label + ': ';
        const detail = document.createElement('span');
        detail.textContent = String(value ?? '확인 불가');
        line.append(title, detail);
        parent.append(line);
      };
      const deviceStatus = {
        compliant: '보안 기준 충족',
        noncompliant: '보안 기준 미충족',
        unknown: '확인 불가',
      };
      const sessionStatus = {
        active: '활성',
        expired: '만료',
        revoked: '철회됨',
        unknown: '확인 불가',
      };
      const resources = [
        ['로그인 사용자', me],
        ['기기 목록', devices],
        ['세션 목록', sessions],
      ];

      for (const [name, resource] of resources) {
        const section = document.createElement('section');
        const heading = document.createElement('h3');
        heading.textContent = name;
        section.append(heading);

        const mode = resource?.mode ?? resource?.meta?.mode;
        if (mode === 'demo') addLine(section, '연결 모드', '예제 자료');
        else if (mode === 'disconnected') addLine(section, '연결 모드', '연결 없음');
        else if (mode === 'unknown') addLine(section, '연결 모드', '확인 불가');

        if (resource?.status === 'loading') {
          addLine(section, '조회 상태', '불러오는 중');
        } else if (resource?.status === 'error') {
          addLine(section, '조회 상태', '연결 실패: ' + (resource.error?.message || '확인 불가'));
        } else if (resource?.status === 'ok') {
          if (resource === me) {
            const data = resource.data;
            addLine(section, '사용자', data?.user?.label);
            addLine(section, '사용자 ID', data?.user?.id);
            addLine(section, '현재 기기', data?.device?.label);
            addLine(section, '현재 기기 ID', data?.device?.id);
            addLine(section, '기기 보안 상태', deviceStatus[data?.device?.status] || '확인 불가');
            addLine(section, '현재 세션 ID', data?.session?.id);
            addLine(section, '세션 상태', sessionStatus[data?.session?.status] || '확인 불가');
          } else if (resource === devices) {
            if (!Array.isArray(resource.data)) {
              addLine(section, '조회 결과', '확인 불가');
            } else if (resource.data.length === 0) {
              addLine(section, '조회 결과', '기기 없음');
            } else {
              for (const device of resource.data) {
                addLine(section, '기기', device?.label);
                addLine(section, '기기 ID', device?.id);
                addLine(section, '기기 보안 상태', deviceStatus[device?.status] || '확인 불가');
              }
            }
          } else if (!Array.isArray(resource.data)) {
            addLine(section, '조회 결과', '확인 불가');
          } else if (resource.data.length === 0) {
            addLine(section, '조회 결과', '세션 없음');
          } else {
            for (const session of resource.data) {
              addLine(section, '세션 ID', session?.id);
              addLine(section, '세션 상태', sessionStatus[session?.status] || '확인 불가');
            }
          }
        } else {
          addLine(section, '조회 상태', '확인 불가');
        }
        root.append(section);
      }
      return root;
    },
    renderDecision({ status, mode, data, error, appId }) {
      const root = document.createElement('section');
      root.setAttribute('aria-label', '업무 앱 접근 판정');
      const addLine = (label, value) => {
        const line = document.createElement('p');
        const heading = document.createElement('strong');
        heading.textContent = label + ': ';
        const detail = document.createElement('span');
        detail.textContent = String(value ?? '확인 불가');
        line.append(heading, detail);
        root.append(line);
      };

      if (mode === 'demo') addLine('연결 모드', '예제 자료');
      else if (mode === 'disconnected') addLine('연결 모드', '연결 없음');
      else if (mode === 'unknown') addLine('연결 모드', '확인 불가');

      if (status === 'idle') {
        addLine('요청 상태', '앱을 선택하고 접근을 요청하세요.');
      } else if (status === 'loading') {
        addLine('대상 앱', appId);
        addLine('요청 상태', '접근 판정 확인 중');
      } else if (status === 'error') {
        addLine('대상 앱', appId);
        addLine('요청 상태', '접근 요청 실패');
        addLine('오류 메시지', error?.message || '확인 불가');
        addLine('판정 안내', '요청 실패는 접근 거부(deny) 판정이 아닙니다.');
      } else if (status === 'ok') {
        addLine('대상 앱', data?.appId ?? appId);
        const labels = {
          allow: '접근 허용(allow)',
          deny: '접근 거부(deny)',
          challenge: '추가 확인 필요(challenge)',
          unknown: '판정 확인 불가(unknown)',
        };
        const decision = data?.decision;
        addLine('접근 판정', labels[decision] || labels.unknown);
        if (decision === 'allow') addLine('판정 안내', '정책상 접근 허용이며 실제 앱 접속 성공을 보장하지 않습니다.');
        if (decision === 'challenge') addLine('판정 안내', '추가 인증 또는 확인이 필요합니다. 이 앱은 확인 절차를 대신 수행하지 않습니다.');
        if (!Object.hasOwn(labels, decision)) addLine('판정 안내', '알 수 없는 판정값입니다. 접근 허용으로 취급하지 않습니다.');
        addLine('판정 이유', data?.reason);
        addLine('판정 시각', data?.checkedAt);
      } else {
        addLine('요청 상태', '확인 불가');
      }
      return root;
    },
    renderEvents({ status, mode, data, error }) {
      const root = document.createElement('section');
      root.setAttribute('aria-label', '내 접속 기록 및 XDR 경보');
      const addText = (parent, label, value) => {
        const p = document.createElement('p');
        const strong = document.createElement('strong');
        strong.textContent = label + ': ';
        const span = document.createElement('span');
        span.textContent = String(value ?? '확인 불가');
        p.append(strong, span);
        parent.append(p);
      };
      const labels = {
        kind: { access: '접속 기록', xdr: 'XDR 경보' },
        access: { allowed: '허용', denied: '거부', unknown: '확인 불가' },
        session: { active: '활성', expired: '만료', revoked: '철회됨', unknown: '확인 불가' },
        device: { compliant: '보안 기준 충족', noncompliant: '보안 기준 미충족', unknown: '확인 불가' },
      };
      const description = (group, value) => {
        const code = value == null || value === '' ? 'unknown' : String(value);
        return (Object.hasOwn(labels[group], code) ? labels[group][code] : '확인 불가') + '(' + code + ')';
      };
      const appLabel = value => value == null || value === '' ? '앱 확인 불가' : String(value);

      if (mode === 'demo') addText(root, '연결 모드', '예제 자료');
      else if (mode === 'disconnected') addText(root, '연결 모드', '연결 없음');

      if (status === 'idle') {
        addText(root, '조회 상태', '기록 조회 전');
        return root;
      }
      if (status === 'loading') {
        addText(root, '조회 상태', '보안 기록 불러오는 중');
        return root;
      }
      if (status === 'error') {
        addText(root, '조회 상태', error?.code === 'CONTRACT_MISMATCH' ? '확인 불가: 기록을 불러오지 못했습니다' : '기록을 불러오지 못했습니다');
        addText(root, '오류 메시지', error?.message || '확인 불가');
        return root;
      }
      if (status !== 'ok' || !Array.isArray(data)) {
        addText(root, '조회 상태', '확인 불가: 기록을 불러오지 못했습니다');
        return root;
      }

      const events = [...data].sort((a, b) => {
        const left = Date.parse(a?.at);
        const right = Date.parse(b?.at);
        return (Number.isFinite(right) ? right : -Infinity) - (Number.isFinite(left) ? left : -Infinity);
      });
      if (events.length === 0) {
        addText(root, '조회 결과', '표시할 기록이 없습니다');
        return root;
      }

      const filters = document.createElement('div');
      const list = document.createElement('div');
      const count = document.createElement('p');
      const selects = {};
      const filterDefs = [
        ['kind', '기록 종류', event => event.kind],
        ['appId', '업무 앱', event => event.appId ?? ''],
        ['access', '접속 상태', event => event.state?.access],
      ];
      for (const [key, label, getter] of filterDefs) {
        const wrapper = document.createElement('div');
        const fieldLabel = document.createElement('label');
        fieldLabel.textContent = label;
        const select = document.createElement('select');
        fieldLabel.append(select);
        const all = document.createElement('option');
        all.value = 'all';
        all.textContent = '전체';
        select.append(all);
        const values = [...new Set(events.map(getter).filter(value => value != null))];
        for (const value of values) {
          const option = document.createElement('option');
          option.value = String(value);
          option.textContent = key === 'kind' ? description('kind', value)
            : key === 'access' ? description('access', value)
            : appLabel(value);
          select.append(option);
        }
        selects[key] = select;
        wrapper.append(fieldLabel);
        filters.append(wrapper);
      }

      const renderList = () => {
        list.replaceChildren();
        const filtered = events.filter(event =>
          (selects.kind.value === 'all' || String(event.kind) === selects.kind.value)
          && (selects.appId.value === 'all' || String(event.appId ?? '') === selects.appId.value)
          && (selects.access.value === 'all' || String(event.state?.access ?? '') === selects.access.value)
        );
        count.textContent = '표시 기록: ' + filtered.length + '건 / 조회 기록: ' + events.length + '건';
        if (filtered.length === 0) {
          addText(list, '필터 결과', '표시할 기록이 없습니다');
          return;
        }
        for (const event of filtered) {
          const item = document.createElement('section');
          item.setAttribute('data-student-event-id', String(event.id));
          addText(item, '사건 ID', event.id);
          addText(item, '시각', event.at);
          addText(item, '종류', description('kind', event.kind));
          addText(item, '업무 앱', appLabel(event.appId));
          addText(item, '요약', event.summary);
          const button = document.createElement('button');
          button.type = 'button';
          button.textContent = String(event.id) + ' 상세';
          const detail = document.createElement('div');
          detail.setAttribute('data-student-event-detail', String(event.id));
          detail.hidden = true;
          button.setAttribute('aria-expanded', 'false');
          button.addEventListener('click', () => {
            const opening = detail.hidden;
            detail.hidden = !opening;
            button.setAttribute('aria-expanded', String(opening));
          });
          addText(detail, '사건 ID', event.id);
          addText(detail, '업무 앱', appLabel(event.appId));
          for (const [title, entries] of [['근거', event.evidence], ['규칙', event.rules]]) {
            const group = document.createElement('section');
            const heading = document.createElement('h4');
            heading.textContent = title;
            group.append(heading);
            if (!Array.isArray(entries) || entries.length === 0) {
              addText(group, title, '없음');
            } else {
              for (const entry of entries) {
                addText(group, 'ID', entry?.id);
                addText(group, '내용', entry?.text);
              }
            }
            detail.append(group);
          }
          addText(detail, '접속 상태', description('access', event.state?.access));
          addText(detail, '세션 상태', description('session', event.state?.session));
          addText(detail, '기기 상태', description('device', event.state?.device));
          if (Array.isArray(event.supportedActions)) {
            for (const action of event.supportedActions) {
              const unsupported = document.createElement('button');
              unsupported.type = 'button';
              unsupported.disabled = true;
              unsupported.textContent = String(action) + ' 미지원';
              detail.append(unsupported);
              addText(detail, '조치 안내', '조치 실행 연결은 준비 중입니다. 요청을 전송하지 않습니다.');
            }
          }
          item.append(button, detail);
          list.append(item);
        }
      };
      for (const select of Object.values(selects)) select.addEventListener('change', renderList);
      root.append(filters, count, list);
      renderList();
      return root;
    },
    renderStatus({ devices, sessions, notifications, diagnostics, mode }) {
      const root = document.createElement('section');
      root.setAttribute('aria-label', '기기·세션·알림·도움정보');
      const addLine = (parent, name, value) => {
        const p = document.createElement('p');
        const strong = document.createElement('strong');
        strong.textContent = name + ': ';
        const span = document.createElement('span');
        span.textContent = String(value ?? '확인 불가');
        p.append(strong, span);
        parent.append(p);
      };
      const addSection = title => {
        const section = document.createElement('section');
        const heading = document.createElement('h3');
        heading.textContent = title;
        section.append(heading);
        root.append(section);
        return section;
      };
      const deviceLabels = {
        compliant: '보안 기준 충족',
        noncompliant: '보안 기준 미충족',
        unknown: '확인 불가',
      };
      const sessionLabels = {
        active: '활성',
        expired: '만료',
        revoked: '철회됨',
        unknown: '확인 불가',
      };
      const statusLabel = (labels, value) => {
        const code = value == null || value === '' ? 'unknown' : String(value);
        return (Object.hasOwn(labels, code) ? labels[code] : '확인 불가') + '(' + code + ')';
      };
      const retry = section => addLine(section, '다시 시도', '위쪽 다시 불러오기 버튼을 직접 누르세요. 자동으로 재요청하지 않습니다.');
      const renderResource = (title, resource, emptyText, rows, labels) => {
        const section = addSection(title);
        if (resource?.status === 'loading') {
          addLine(section, '조회 상태', '불러오는 중');
        } else if (resource?.status === 'error') {
          const timedOut = /TIMEOUT/i.test(String(resource.error?.code ?? ''));
          addLine(section, '조회 상태', title + (timedOut ? ' 조회 시간 초과' : ' 조회 실패'));
          addLine(section, '오류 메시지', resource.error?.message || '확인 불가');
          retry(section);
        } else if (resource?.status === 'ok') {
          if (!Array.isArray(resource.data)) {
            addLine(section, '조회 상태', '확인 불가: 응답 형식이 올바르지 않습니다.');
          } else if (resource.data.length === 0) {
            addLine(section, '조회 결과', emptyText);
          } else {
            addLine(section, '조회 결과', '조회된 항목 ' + resource.data.length + '건');
            for (const row of resource.data) {
              addLine(section, rows[0], row?.[rows[1]]);
              addLine(section, '상태', statusLabel(labels, row?.status));
            }
          }
        } else {
          addLine(section, '조회 상태', '확인 불가: 아직 조회되지 않았습니다.');
        }
      };

      if (mode === 'demo') addLine(root, '연결 모드', '예제 자료');
      else if (mode === 'disconnected') addLine(root, '연결 모드', '연결 없음');
      renderResource('등록 기기', devices, '등록된 기기가 없습니다.', ['기기', 'label'], deviceLabels);
      const sessionsSection = addSection('세션 조회 범위');
      addLine(sessionsSection, '조회 범위', '현재 검증된 연결 한 개만 조회합니다. 과거 세션 전체 목록이 아닙니다.');
      renderResource('현재 세션', sessions, '현재 연결이 없습니다.', ['세션 ID', 'id'], sessionLabels);

      const alerts = addSection('알림');
      if (!Array.isArray(notifications)) {
        addLine(alerts, '알림 상태', '확인 불가');
      } else if (notifications.length === 0) {
        addLine(alerts, '알림 상태', '주의할 알림이 없습니다.');
      } else {
        for (const notification of notifications) {
          const item = document.createElement('div');
          addLine(item, '자료(resource)', notification?.resource);
          addLine(item, '코드(code)', notification?.code);
          addLine(item, '메시지', notification?.message);
          alerts.append(item);
        }
      }

      const diagSection = addSection('도움정보');
      const diagKeys = [
        ['requestId', '요청 ID'],
        ['component', '구성 요소'],
        ['version', '버전'],
        ['checkedAt', '확인 시각'],
        ['engine.mode', '엔진 모드'],
        ['engine.code', '엔진 코드'],
      ];
      if (diagnostics?.status === 'loading') {
        addLine(diagSection, '조회 상태', '도움정보 불러오는 중');
      } else if (diagnostics?.status === 'error') {
        const timedOut = /TIMEOUT/i.test(String(diagnostics.error?.code ?? ''));
        addLine(diagSection, '조회 상태', timedOut ? '도움정보 조회 시간 초과' : '도움정보 조회 실패');
        addLine(diagSection, '오류 메시지', diagnostics.error?.message || '확인 불가');
        retry(diagSection);
      } else if (diagnostics?.status === 'ok' && diagnostics.data && typeof diagnostics.data === 'object') {
        const safeData = {
          requestId: diagnostics.data.requestId,
          component: diagnostics.data.component,
          version: diagnostics.data.version,
          checkedAt: diagnostics.data.checkedAt,
          'engine.mode': diagnostics.data.engine?.mode,
          'engine.code': diagnostics.data.engine?.code,
        };
        const copyLines = [];
        for (const [key, label] of diagKeys) {
          const value = safeData[key] == null ? '확인 불가' : String(safeData[key]);
          addLine(diagSection, label + ' (' + key + ')', value);
          copyLines.push(key + ': ' + value);
        }
        addLine(diagSection, '복사 안내', '도움 요청에 필요한 위의 점검 정보만 복사합니다.');
        const button = document.createElement('button');
        button.type = 'button';
        button.textContent = '도움정보 복사';
        const feedback = document.createElement('p');
        feedback.setAttribute('role', 'status');
        button.addEventListener('click', async () => {
          try {
            await navigator.clipboard.writeText(copyLines.join('\n'));
            feedback.textContent = '도움정보를 클립보드에 복사했습니다.';
          } catch {
            feedback.textContent = '클립보드 복사에 실패했습니다. 브라우저 권한을 확인하세요.';
          }
        });
        diagSection.append(button, feedback);
      } else {
        addLine(diagSection, '조회 상태', '도움정보 확인 불가');
      }
      renderPcComparison(root);
      renderPcProtection(root, mode, devices, sessions);
      return root;
    },
    renderVulnerabilities({ status, mode, data, error } = {}) {
      const root = document.createElement('section');
      root.setAttribute('aria-label', '설치 패키지 및 OSV 취약점 조회 결과');

      const addLine = (parent, label, value) => {
        if (value === undefined || value === null || value === '') return;
        const line = document.createElement('p');
        const heading = document.createElement('strong');
        heading.textContent = label + ': ';
        const detail = document.createElement('span');
        detail.textContent = String(value);
        line.append(heading, detail);
        parent.append(line);
      };

      const modeNames = {
        demo: '예제 자료',
        connected: '연결됨',
        disconnected: '연결 없음',
        unknown: '확인 불가',
      };
      addLine(root, '연결 모드', modeNames[mode] ?? mode);
      if (mode === 'demo') {
        addLine(root, '자료 구분', '예제 연결 모드(실제 연결 아님). OSV 응답의 조회 범위는 별도로 확인하세요.');
      }
      if (status === 'idle' || status == null) {
        addLine(root, '조회 상태', '조회 전(idle). 아직 설치 패키지 취약점을 조회하지 않았습니다.');
        return root;
      }
      if (status === 'loading') {
        addLine(root, '조회 상태', '조회 중(loading). 이전 조회 결과는 현재 결과가 아닙니다.');
        return root;
      }
      if (status === 'error') {
        addLine(root, '조회 상태', '조회 실패(error). 취약점 없음으로 판단할 수 없습니다.');
        addLine(root, '오류 코드', error?.code);
        addLine(root, '오류 메시지', error?.message ?? '조회 실패 원인을 확인할 수 없습니다.');
        return root;
      }
      if (status !== 'ok') {
        addLine(root, '조회 상태', '확인 불가. 알 수 없는 조회 상태입니다.');
        return root;
      }

      addLine(root, '조회 상태', '조회 응답 수신(ok). 상세 조회 범위를 확인하세요.');
      const resultNames = {
        complete: '모두 조회(complete)',
        partial: '일부 조회 실패(partial). 확인된 결과만 표시하며 미조회 항목은 취약점 없음이 아닙니다.',
        not_checked: '아직 조회 안 함(not_checked). 승인된 공개 조회 대상이 없거나 조회가 진행되지 않았습니다.',
        not_configured: '조회 준비 미완료(not_configured). 조회 대상 프로젝트 설정이 필요합니다.',
        unverifiable: 'lock 파일 확인 불가(unverifiable). 설치 버전 및 조회 결과를 검증할 수 없습니다.',
      };
      addLine(root, '전체 조회 결과', Object.hasOwn(resultNames, data?.status)
        ? resultNames[data.status]
        : '확인 불가. 전체 조회 상태가 전달되지 않았습니다.');
      addLine(root, 'lockfileVersion', data?.lockfileVersion);
      addLine(root, 'lockfileHash', data?.lockfileHash);
      addLine(root, '전체 확인 시각(checkedAt)', data?.checkedAt);
      addLine(root, '상태 코드', data?.code);
      const guidance = {
        not_configured: '담당자에게 조회 대상 프로젝트 설정을 확인하세요.',
        not_checked: '담당자에게 공개 조회 승인 범위를 확인하세요.',
        unverifiable: '담당자와 lock 파일 및 설치 버전을 확인하세요.',
        partial: '미확인 항목이 있으므로 전체 안전 여부를 판단할 수 없습니다.',
      };
      if (Object.hasOwn(guidance, data?.status)) addLine(root, '안내', guidance[data.status]);
      if (Number.isSafeInteger(data?.excluded?.count) && data.excluded.count >= 0) {
        addLine(root, '조회 범위 제외', data.excluded.count);
      }

      const packageStates = {
        known_vulnerabilities: '알려진 취약점 항목 있음(known_vulnerabilities)',
        none_found: '조회 범위에서 알려진 취약점 항목 없음(none_found). 패키지 또는 앱 전체의 안전을 보장하지 않습니다.',
        unverifiable: '조회 확인 불가(unverifiable). 전체 조회 성공으로 판단할 수 없습니다.',
      };
      const packages = Array.isArray(data?.packages) ? data.packages : [];
      if (['complete', 'partial'].includes(data?.status) && packages.length > 0) {
        const summary = document.createElement('h3');
        summary.textContent = '조회 결과 요약';
        root.append(summary);
        const known = packages.filter(item => item?.status === 'known_vulnerabilities').length;
        const none = packages.filter(item => item?.status === 'none_found').length;
        addLine(root, '결과 표시 패키지', packages.length);
        addLine(root, '알려진 취약점 발견 패키지', known);
        addLine(root, '조회 범위 내 미발견 패키지', none);
        addLine(root, '확인 불가', packages.length - known - none);
      }
      if (packages.length === 0) {
        addLine(root, '패키지 목록', '표시할 조회 결과가 없습니다. 미조회 또는 설정되지 않은 상태는 취약점 없음이 아닙니다.');
      }
      for (const item of packages) {
        const row = document.createElement('section');
        row.setAttribute('aria-label', '패키지 조회 항목');
        if (item?.name != null) row.setAttribute('data-student-package-name', String(item.name));
        if (item?.version != null) row.setAttribute('data-student-package-version', String(item.version));
        addLine(row, '패키지 이름', item?.name);
        addLine(row, '설치 버전', item?.version);
        addLine(row, '패키지 조회 상태', packageStates[item?.status] ?? '확인 불가');
        addLine(row, '조회 출처(source)', item?.source);
        addLine(row, '확인 시각(checkedAt)', item?.checkedAt);
        const vulnerabilities = Array.isArray(item?.vulnerabilities) ? item.vulnerabilities : [];
        if (item?.status === 'unverifiable' && vulnerabilities.length > 0) {
          addLine(row, '부분 결과', '일부 확인·전체 조회 확인 불가. 이미 확인된 취약점 ID를 유지합니다.');
        }
        for (const vulnerability of vulnerabilities) {
          const entry = document.createElement('div');
          addLine(entry, '취약점 ID', vulnerability?.id);
          addLine(entry, '취약점 수정 시각(modified)', vulnerability?.modified);
          row.append(entry);
        }
        root.append(row);
      }
      return root;
    },
    renderAiConnection({ status, mode, data, error, checkedAt, explanationAccepted }) {
      const root = document.createElement('section');
      root.setAttribute('aria-label', 'AI 연결 점검 결과');
      const addLine = (label, value) => {
        const line = document.createElement('p');
        const heading = document.createElement('strong');
        heading.textContent = label + ': ';
        const text = document.createElement('span');
        text.textContent = String(value ?? '확인 불가');
        line.append(heading, text);
        root.append(line);
      };
      const errorGuidance = {
        ON_AI_PROVISIONING_PENDING: '담당자에게 계정 연결과 앱 전용 AI 이용 권한 확인을 요청하세요.',
        ON_AI_TRANSPORT_PENDING: 'AI 연결 준비 중입니다. 담당자에게 연결 상태를 확인하세요.',
        ON_AI_AUTHORIZATION_CHANGED: '이용 권한이 변경되었습니다. 담당자에게 현재 권한을 확인한 뒤 직접 다시 점검하세요.',
        WB_CLCO_AUTH_REQUIRED: '계정 연결과 앱 이용 인증 상태를 다시 확인하고 담당자에게 문의하세요.',
        WB_CLCO_ACCESS_BLOCKED: '앱 AI 접근이 제한되었습니다. 담당자에게 이용 권한을 확인하세요.',
        WB_CLCO_COHORT_BUDGET_EXHAUSTED: '반의 AI 사용량이 소진되었습니다. 담당자에게 확인하세요.',
        WB_CLCO_LIMIT_REACHED: 'AI 이용 한도에 도달했습니다. 담당자에게 확인하세요.',
        WB_CLCO_SESSION_CLOSED: '현재 AI 이용 시간이 아닙니다. 이용 가능 시간을 확인하세요.',
        WB_CLCO_RATE_LIMITED: 'AI 요청이 제한되었습니다. 잠시 뒤 버튼을 직접 눌러 다시 점검하세요.',
        WB_CLCO_TIMEOUT: 'AI 요청 시간이 초과되었습니다. 잠시 뒤 직접 다시 점검하세요.',
        REQUEST_TIMEOUT: '요청 처리 시간이 초과되었습니다. 잠시 뒤 직접 다시 점검하세요.',
        WB_CLCO_SERVER_UNAVAILABLE: 'AI 서버에 연결할 수 없습니다. 잠시 뒤 직접 다시 점검하세요.',
        SERVICE_UNAVAILABLE: '서비스 연결 상태를 확인할 수 없습니다. 잠시 뒤 직접 다시 점검하세요.',
        REQUEST_CANCELLED: '점검이 취소되었습니다. 이전 결과는 현재 결과가 아닙니다.',
        WB_CLCO_CANCELLED: '점검이 취소되었습니다. 이전 결과는 현재 결과가 아닙니다.',
        ON_AI_MODEL_LIST_EMPTY: '현재 이용 가능한 AI 모델이 없습니다. 담당자에게 모델 허용 설정을 확인하세요.',
        MODEL_NOT_CONFIGURED: '앱 서버에 허용된 AI 모델이 설정되지 않았습니다. 담당자에게 확인하세요.',
      };
      if (mode === 'demo') addLine('연결 모드', '예제 자료');
      else if (mode === 'disconnected') addLine('연결 모드', '연결 없음');
      else if (mode === 'unknown') addLine('연결 모드', '확인 불가');
      if (status === 'idle') {
        addLine('점검 상태', 'AI 연결 점검 전');
      } else if (status === 'loading') {
        addLine('점검 상태', 'AI 연결 점검 중');
      } else if (status === 'ok') {
        const authorization = data?.audienceAuthorization;
        const authorizationLabel = authorization === 'test'
          ? '시험 연결 점검(test)'
          : authorization === 'verified'
            ? '앱 권한 확인 후 점검(verified)'
            : '권한 확인 불가';
        addLine('점검 상태', 'AI 연결 점검 결과');
        addLine('앱 권한 확인', authorizationLabel);
        addLine('전송 연결 확인', data?.transportChecked === true ? '확인됨' : '확인 불가');
        addLine('모델 수', data?.modelCount);
        addLine('점검 시각', checkedAt);
        addLine('사건 설명', '연결 점검과 사건 설명 실행은 별개입니다. 사건 설명은 아직 실행하지 않았습니다.');
      } else if (status === 'error') {
        const code = typeof error?.code === 'string' ? error.code : 'UNKNOWN';
        addLine('점검 상태', 'AI 연결 점검 실패');
        addLine('오류 코드', code);
        addLine('오류 메시지', error?.message || '확인 불가');
        addLine('안내', Object.hasOwn(errorGuidance, code)
          ? errorGuidance[code]
          : '원인을 확인할 수 없습니다. 담당자에게 오류 코드와 연결 상태를 확인하세요.');
        addLine('사건 설명', 'AI 연결 점검 실패는 사건 설명 실행 결과가 아닙니다.');
      } else {
        addLine('점검 상태', '확인 불가');
      }
      if (status !== 'loading') addLine('수동 재점검', '다시 점검하려면 제공 화면의 점검 버튼을 직접 누르세요. 자동으로 재요청하지 않습니다.');
      return root;
    },
    renderExplanation({ event, explanation, checkedAt }) {
      const root = document.createElement('section');
      root.setAttribute('aria-label', '보안 사건 AI 설명');
      const addLine = (label, value) => {
        const line = document.createElement('p');
        const heading = document.createElement('strong');
        heading.textContent = label + ': ';
        const text = document.createElement('span');
        text.textContent = String(value ?? '확인 불가');
        line.append(heading, text);
        root.append(line);
      };
      if (event != null) {
        const heading = document.createElement('h3');
        heading.textContent = '선택 사건 원천 기록 (AI 생성 아님)';
        root.append(heading);
        addLine('자료 구분', explanation?.mode === 'demo'
          ? '예제 연결 자료 · 실제 보안 사건 아님'
          : '원천 기록 · 실제 연결 여부는 화면 상단에서 확인하세요.');
        addLine('선택 사건 ID', event.id);
        addLine('발생 시각', event.at);
        addLine('업무 앱', event.appId);
        addLine('원천 요약', event.summary);
        for (const [key, label] of [['access', '접속'], ['session', '세션'], ['device', '기기']]) {
          addLine(label + ' 원천 상태', event.state?.[key] ?? '확인 불가');
        }
        for (const [label, entries] of [['원천 근거', event.evidence], ['원천 규칙', event.rules]]) {
          if (!Array.isArray(entries) || entries.length === 0) {
            addLine(label, '표시할 자료 없음');
          } else {
            entries.forEach(item => addLine(label + ' ' + (item?.id ?? '확인 불가'), item?.text));
          }
        }
        const aiHeading = document.createElement('h3');
        aiHeading.textContent = 'AI 설명 결과 (원천 기록과 별도)';
        root.append(aiHeading);
      }
      if (explanation?.status === 'error') {
        addLine('설명 상태', 'AI 사건 설명 요청 실패');
        addLine('오류 코드', explanation.error?.code || 'UNKNOWN');
        addLine('오류 메시지', explanation.error?.message || '확인 불가');
        addLine('실패 사유', explanation.error?.message || '원인을 확인할 수 없습니다.');
        addLine('기록 상태', '기존 보안 기록은 그대로 유지됩니다. AI 설명 실패는 보안 기록 조회 실패를 의미하지 않습니다.');
      } else if (event == null) {
        addLine('설명 상태', '보안 기록에서 기록을 먼저 고르세요.');
      } else if (explanation?.status === 'loading') {
        addLine('설명 상태', 'AI 사건 설명 요청 중');
      } else if (explanation?.status === 'ok' && event.id != null) {
        const data = explanation.data;
        const evidence = Array.isArray(event.evidence) ? event.evidence : [];
        const evidenceIds = Array.isArray(data?.evidenceIds) ? data.evidenceIds : [];
        const matchingEvidence = evidenceIds.map(id => evidence.find(item => item?.id === id));
        const missingEvidence = evidence.length === 0 || evidenceIds.length === 0;
        const invalidEvidence = !Array.isArray(data?.evidenceIds)
          || new Set(evidenceIds).size !== evidenceIds.length
          || matchingEvidence.some(item => !item)
          || evidenceIds.length !== evidence.length;
        const invalidExecution = data?.executed !== false || data?.requiresHumanConfirmation !== true;
        const proposals = Array.isArray(data?.proposals) ? data.proposals : [];
        const invalidProposal = !Array.isArray(data?.proposals)
          || proposals.some(proposal => !proposal || !Array.isArray(proposal.evidenceIds)
            || proposal.evidenceIds.some(id => !evidenceIds.includes(id))
            || !Array.isArray(event.supportedActions)
            || !event.supportedActions.includes(proposal.action));
        if (missingEvidence || invalidEvidence || invalidExecution || invalidProposal) {
          addLine('설명 상태', 'AI 설명을 표시할 수 없습니다.');
          addLine('실패 사유', invalidExecution
            ? 'AI 설명에 실행 완료로 표시되었거나 사람 확인 조건이 일치하지 않아 사용할 수 없습니다.'
            : invalidProposal
              ? '제안한 조치 또는 제안의 근거가 현재 사건과 일치하지 않습니다.'
              : missingEvidence
                ? '설명에 필요한 사건 근거가 부족합니다.'
                : '인용한 근거 ID가 현재 사건의 근거와 일치하지 않습니다.');
          addLine('기록 상태', '기존 보안 기록은 그대로 유지됩니다.');
        } else {
          root.setAttribute('data-student-explanation-event', String(event.id));
          addLine('사건 ID', event.id);
          addLine('AI 설명(참고용)', data.summary);
          addLine('설명 확인 시각', checkedAt);
          matchingEvidence.forEach(item => addLine('인용 근거 ' + item.id, item.text));
          const rules = Array.isArray(event.rules) ? event.rules : [];
          rules.forEach(rule => addLine('규칙 ' + rule.id, rule.text));
          const stateNames = { access: '접속', session: '세션', device: '기기' };
          const unknownStates = Object.entries(stateNames).filter(([key]) => event.state?.[key] === 'unknown');
          if (unknownStates.length === 0) {
            addLine('확인 불가 상태', '없음');
          } else {
            unknownStates.forEach(([key, label]) => addLine(label, '확인 불가(unknown)'));
          }
          if (proposals.length === 0) {
            addLine('조치 제안', Array.isArray(event.supportedActions) && event.supportedActions.length === 0
              ? '연동 시스템이 지원하는 조치가 없어 제안이 없습니다(정상).'
              : 'AI가 제안한 조치가 없습니다.');
          } else {
            proposals.forEach(proposal => {
              addLine('제안 조치', proposal.action);
              addLine('제안 이유', proposal.reason);
              addLine('제안 상태', '사람 확인이 필요하며 실행되지 않았습니다.');
            });
          }
        }
      } else {
        addLine('설명 상태', 'AI 사건 설명 실행 전');
      }
      return root;
    },
    renderAction({ status, event, actionId, target, receipt, observation, message, confirmationExpiresAt, error } = {}) {
      const root = document.createElement('section');
      root.setAttribute('aria-label', '보안 조치 상태');

      const addLine = (label, value) => {
        if (value === undefined || value === null || value === '') return;
        const line = document.createElement('p');
        const heading = document.createElement('strong');
        heading.textContent = label + ': ';
        const detail = document.createElement('span');
        detail.textContent = String(value);
        line.append(heading, detail);
        root.append(line);
      };

      if (event?.id != null) {
        root.setAttribute('data-student-action-event', String(event.id));
      }
      if (receipt?.requestId != null) {
        root.setAttribute('data-student-action-request', String(receipt.requestId));
      }

      const state = status ?? 'idle';
      const effectConfirmed = state === 'succeeded' && observation?.effectApplied === true;
      const states = {
        idle: '아직 미실행(idle)',
        loading: '조치 준비 또는 결과 조회 중(loading). 결과가 아직 확인되지 않았습니다.',
        prepared: '준비됨·미실행(prepared). 실제 조치는 실행되지 않았으며 사람 확인이 필요합니다.',
        executing: '서버에 전달 중(executing). 처리 결과와 효과는 아직 확인되지 않았습니다.',
        pending: '서버 접수·처리 중(pending). 접수 응답(ACK)은 실제 효과 확인이 아닙니다.',
        succeeded: effectConfirmed
          ? '효과 확인(succeeded). 연동 시스템의 관측 결과에서 효과 적용이 확인되었습니다.'
          : '결과 불명(unknown). succeeded 응답만으로 실제 효과를 확인할 수 없습니다. 연동 시스템 결과만 재조회하세요.',
        denied: '거절(denied). 연동 시스템이 조치를 거절했습니다.',
        failed: '실패(failed). 연동 시스템의 조치 처리에 실패했습니다.',
        unknown: '결과 불명(unknown). 성공 또는 효과 없음으로 판단하지 말고 연동 시스템 결과만 재조회하세요.',
        expired: '확인 기한 지남(expired). 조치를 다시 준비하세요.',
        error: '요청 처리 안 됨(error). 요청 처리 상태를 확인하세요.',
      };
      addLine('조치 상태', Object.hasOwn(states, state)
        ? states[state]
        : '결과 불명(unknown). 알 수 없는 상태입니다. 연동 시스템 결과만 재조회하세요.');

      addLine('사건 ID', event?.id);
      if (Array.isArray(event?.evidence)) {
        for (const item of event.evidence) addLine('근거 ID', item?.id);
      }
      addLine('조치 ID', actionId);
      addLine('실제 대상 ID', target?.id);
      addLine('대상 세대(generation)', target?.generation);
      addLine('확인 기한', confirmationExpiresAt);
      addLine('요청 ID', receipt?.requestId);
      addLine('접수증 ID(receiptId)', receipt?.receiptId);
      addLine('접수증 사건 ID', receipt?.eventId);
      addLine('접수증 조치 ID', receipt?.actionId);
      addLine('접수증 상태', receipt?.status);
      addLine('접수증 버전(version)', receipt?.version);
      if (receipt?.replayed !== undefined && receipt?.replayed !== null) {
        addLine('중복 요청 재응답(replayed)', receipt.replayed);
      }

      if (effectConfirmed) {
        addLine('효과 적용', 'effectApplied: true');
        addLine('관측 시각', observation?.observedAt ?? '확인 불가');
        addLine('효과 확인 접수증 ID', receipt?.receiptId ?? '확인 불가');
      }
      if (state === 'denied' || state === 'failed') {
        addLine('처리 메시지', message);
      }
      if (state === 'error') {
        addLine('오류 코드', error?.code);
        addLine('오류 메시지', error?.message);
      }
      if (Array.isArray(event?.supportedActions) && event.supportedActions.length === 0) {
        addLine('지원 조치', '연동 시스템이 지원하는 조치가 없어 조치 준비 버튼이 표시되지 않는 것이 정상입니다.');
      }
      addLine('조작 안내', '조치 준비·사람 확인·결과 재조회·조치 화면 취소는 제공 화면의 버튼을 사용하세요. 조치 화면 취소는 서버에 전달된 효과를 되돌리지 않습니다.');
      return root;
    },
  };
}

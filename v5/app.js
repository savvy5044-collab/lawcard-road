const app=document.querySelector('#app'),page=document.body.dataset.page,C=window.LAWCARD_CONFIG;
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fmt=v=>v==null?'표본 부족':Number(v).toLocaleString('ko-KR');
const notice='<div class="notice">공공기관 업무추진비 기반 개인용 서비스 · 과거 결제 기록이며 실제 방문·맛·현재 가격을 보장하지 않습니다.</div>';
const heading=(t,s)=>`<h1>${esc(t)}</h1><p>${esc(s)}</p>${notice}`;
const detail=r=>`detail.html?id=${encodeURIComponent(r.restaurant_uid)}`;
const card=r=>`<article class="card" data-restaurant="${esc(r.restaurant_uid)}" tabindex="0"><small>${esc(r.region)} ${esc(r.district)} · ${esc(r.category_main)}</small><h3>${esc(r.restaurant_name)}</h3><p>누적 결제 ${fmt(r.payment_count)}건 · 추천 ${fmt(r.recommendation_score)}<br>1인당 ${r.estimated_price_per_person==null?'표본 부족':fmt(r.estimated_price_per_person)+'원'}</p>${actions(r)}</article>`;
const list=rs=>rs.length?rs.map(card).join(''):'<p>조회 결과가 없습니다.</p>';
async function rpc(name,params={},signal){return window.LAWCARD_RPC.rpc(name,params,signal)}
function fail(el,e,retry){el.replaceChildren();const p=document.createElement('p');p.textContent=e.message;el.append(p);const b=document.createElement('button');b.textContent='다시 시도';b.onclick=retry;el.append(b)}
async function home(){app.innerHTML=`<section class="hero"><div class="hero-copy"><small>● 데이터로 찾는 회식 장소</small><h1>좋은 식당을 찾는<br>새로운 <em>기준.</em></h1><p>공개 업무추진비 기록을 바탕으로 우리 팀에 맞는 식당을 탐색하세요.</p><a class="btn" href="planner.html">회식 장소 찾기 ↗</a> <a class="btn secondary" href="map.html">지도 탐색</a></div><div class="hero-visual"><svg viewBox="0 0 600 400" preserveAspectRatio="xMidYMid slice" aria-label="도시 탐색 개념 그래픽"><defs><pattern id="grid" width="32" height="32" patternUnits="userSpaceOnUse"><path d="M32 0H0V32" fill="none" stroke="#dedce8"/></pattern></defs><rect width="600" height="400" fill="url(#grid)"/><g fill="#fff" stroke="#dedce8" stroke-width="1"><path d="M0 75L600 225V245L0 95Z"/><path d="M140 0L165 0L400 400H375Z"/><path d="M450 0L475 0L250 400H225Z"/><path d="M0 280L600 80V105L0 305Z"/></g><path d="M95 230L230 185L315 210L425 115" fill="none" stroke="#6245ed" stroke-width="3" stroke-dasharray="6 7"/><g fill="#6245ed" stroke="white" stroke-width="4"><circle cx="95" cy="230" r="12"/><circle cx="230" cy="185" r="16"/><circle cx="315" cy="210" r="12"/></g><circle cx="425" cy="115" r="38" fill="#f05a30" opacity=".13"/><circle cx="425" cy="115" r="20" fill="#f05a30" stroke="white" stroke-width="4"/><path d="M418 115h14m-7-7v14" stroke="white" stroke-width="2"/><g font-size="12" fill="#666773" font-family="sans-serif"><text x="24" y="32">DISCOVERY / CONCEPT MAP</text><text x="445" y="80">01</text></g></svg><div class="float"><div><span>회식 장소 탐색</span><br><b>인원 × 예산</b></div><a class="btn secondary" href="planner.html">조건 설정 ↗</a></div></div></section>${notice}<div id="stats" class="grid" aria-live="polite">통계 불러오는 중…</div><div class="section-head"><h2>추천 식당 미리보기</h2><a href="map.html">지도 탐색 →</a></div><div class="grid" id="results">불러오는 중…</div>`;const stats=document.querySelector('#stats'),results=document.querySelector('#results');try{const [s,r]=await Promise.all([rpc('get_public_summary_v4'),rpc('search_public_restaurants_v4',{p_limit:3})]);stats.innerHTML=[['전체 식당',s.restaurant_count,'개'],['결제 기록',s.total_payments,'건'],['최근 1년 결제',s.recent_payments,'건']].map(([n,v,u])=>`<article class="card"><small>${n}</small><h2>${fmt(v)}${u}</h2></article>`).join('');results.innerHTML=list(r.rows)}catch(e){stats.textContent='';fail(results,e,home)}}
function loadMap(){return new Promise((resolve,reject)=>{if(!C?.KAKAO_JS_KEY)return reject(Error('카카오 JS 키 설정을 확인하세요.'));if(window.kakao?.maps?.LatLng)return resolve();const s=document.createElement('script');s.src='https://dapi.kakao.com/v2/maps/sdk.js?appkey='+encodeURIComponent(C.KAKAO_JS_KEY)+'&autoload=false&libraries=clusterer';const timer=setTimeout(()=>reject(Error('지도 SDK 응답 지연. 도메인 등록을 확인하세요.')),15000);s.onerror=()=>{clearTimeout(timer);s.remove();reject(Error('지도 SDK 로드 실패. 키와 도메인 등록을 확인하세요.'))};s.onload=()=>{if(!window.kakao?.maps?.load){clearTimeout(timer);reject(Error('지도 SDK 초기화 실패'));return}kakao.maps.load(()=>{clearTimeout(timer);resolve()})};document.head.append(s)})}
async function mapPage(){app.innerHTML='<h2>맛집 지도</h2>'+`<div class="filters"><select id="svc" aria-label="식당 유형">${[['MEAL','식사'],['ALL','전체'],['CAFE','카페'],['BAR','주점'],['SNACK','간식'],['TAKEOUT','포장'],['OTHER','기타']].map(([v,t])=>`<option value="${v}">${t}</option>`).join('')}</select><label><span><input type="checkbox" id="recent"> 최근 1년 10건 이상</span></label><button id="refreshmap">이 지역에서 다시 검색</button></div><div class="maplayout"><div id="map"></div><aside id="maplist" aria-label="현재 영역 상위 30개 식당"></aside></div><p id="status" role="status">지도 불러오는 중…</p><div class="map-legend">클러스터 숫자: 표시된 식당 수 · 보라색 점: 개별 식당 · 목록: 현재 영역 상위 30개</div><div id="selected" aria-live="polite"></div>`;const status=document.querySelector('#status'),selected=document.querySelector('#selected');try{await loadMap();if(!window.kakao?.maps?.Map){throw new Error('카카오 지도 SDK 초기화 실패');}if(!window.kakao.maps.MarkerClusterer){throw new Error('카카오 클러스터 라이브러리 로딩 실패');}}catch(e){console.error('[V5 MAP SDK]',e);fail(status,e,mapPage);return}const center=C.DEFAULT_MAP_CENTER||{lat:37.3422,lon:127.9202};const mapContainer=document.querySelector('#map');mapContainer.style.minHeight='480px';const map=new kakao.maps.Map(mapContainer,{center:new kakao.maps.LatLng(center.lat,center.lon),level:C.DEFAULT_MAP_LEVEL||5});setTimeout(()=>{map.relayout();},200);setTimeout(()=>{map.relayout();},800);const cluster=new kakao.maps.MarkerClusterer({map,averageCenter:true,minLevel:3,gridSize:85,styles:[{width:"42px",height:"42px",background:"white",border:"2px solid #6245ed",borderRadius:"50%",color:"#6245ed",textAlign:"center",lineHeight:"42px",fontWeight:"bold"}]});let timer,controller,seq=0;const svc=document.querySelector('#svc'),recent=document.querySelector('#recent');function schedule(){clearTimeout(timer);controller?.abort();seq++;timer=setTimeout(update,350)}async function update(){const token=++seq;controller?.abort();controller=new AbortController();const b=map.getBounds(),sw=b.getSouthWest(),ne=b.getNorthEast(),limit=Math.min(1000,C.MAP_LIMIT||1000);status.textContent='식당 조회 중…';try{const rows=await rpc('get_public_map_v4',{p_south:sw.getLat(),p_west:sw.getLng(),p_north:ne.getLat(),p_east:ne.getLng(),p_service_type:svc.value,p_recent_only:recent.checked,p_limit:limit},controller.signal);if(token!==seq)return;cluster.clear();selected.replaceChildren();const markers=rows.map(r=>{const level=Math.max(1,Math.min(4,Number(r.marker_level)||1)),size=12,color="#6245ed";const svg=`<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}"><circle cx="${size/2}" cy="${size/2}" r="${size/2-1}" fill="${color}" stroke="white" stroke-width="2"/></svg>`;const marker=new kakao.maps.Marker({position:new kakao.maps.LatLng(r.lat,r.lon),title:r.restaurant_name,image:new kakao.maps.MarkerImage('data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg),new kakao.maps.Size(size,size))});kakao.maps.event.addListener(marker,'click',()=>openRestaurant(r.restaurant_uid));return marker});cluster.addMarkers(markers);document.querySelector("#maplist").innerHTML=rows.slice(0,30).map(r=>`<article class="card" data-restaurant="${esc(r.restaurant_uid)}" tabindex="0"><b>${esc(r.restaurant_name)}</b><p>${fmt(r.payment_count)}건 · 추천 ${fmt(r.recommendation_score)}</p>${actions(r)}</article>`).join('');const total=rows[0]?.total_results||0;status.textContent=total?`현재 영역 ${fmt(total)}개 중 ${fmt(rows.length)}개 표시${total>rows.length?' · 확대하면 더 많은 식당을 확인할 수 있습니다.':''}`:'현재 영역에 조건에 맞는 식당이 없습니다.'}catch(e){if(e.name==='AbortError'||token!==seq)return;cluster.clear();selected.replaceChildren();fail(status,e,update)}}kakao.maps.event.addListener(map,'idle',()=>{status.textContent='지도 이동 완료 · 이 지역에서 다시 검색하세요.'});document.querySelector('#refreshmap').onclick=update;svc.onchange=update;recent.onchange=update;update()}
const options=(items)=>items.map(([v,t])=>`<option value="${esc(v)}">${esc(t)}</option>`).join('');
const field=(label,id,items)=>`<label>${label}<select id="${id}">${options(items)}</select></label>`;
async function discovery(planner=false){
 app.innerHTML=heading(planner?'회식 플래너':'식당 랭킹',planner?'인원과 예산에 맞는 과거 결제 이력을 찾아보세요.':'공개 결제 기록을 기준으로 식당을 탐색하세요.')+`<form id="query" class="filters discovery">${field('지역','region',[['','전체']])}${field('시군구','district',[['','전체']])}${field('업종','category',[['','전체'],...['한식','일식','중식','서양식','동남아시아','주점','비알코올','기타 간이','구내식당'].map(v=>[v,v])])}${planner?numberField('인원','people',10,[5,10,15,20,30])+numberField('1인당 예산','budget',30000,[20000,30000,50000,70000,100000])+'<output id="totalbudget"></output>':`<label>식당명<input id="keyword" maxlength="100" placeholder="식당명 검색"></label>${field('유형','service',[['MEAL','식사'],['ALL','전체'],['CAFE','카페'],['BAR','주점'],['SNACK','간식'],['TAKEOUT','포장'],['OTHER','기타']])}${field('기관','org',[['','전체']])}${field('시작 연도','from',[['','전체']])}${field('종료 연도','to',[['','전체']])}${field('정렬','sort',[['recommendation','추천순'],['popular','결제 횟수순'],['recent','최근 이용순'],['price','가격 낮은순']])}`}<label class="checkline"><span><input type="checkbox" id="recent" ${planner?'checked':''}> 최근 1년</span></label><button type="submit">${planner?'맞춤 추천':'검색'}</button></form><p id="hint" role="status"></p><div class="section-head"><h2>검색 결과</h2><span id="count"></span></div><div id="results" class="grid" aria-live="polite"></div><div class="pager"><button id="prev" class="secondary">이전</button><span id="paging"></span><button id="next" class="secondary">다음</button></div>`;
 const $=id=>document.getElementById(id), form=$('query'),results=$('results');let regions=[],offset=0,seq=0,controller;const size=30;
 if(planner){const calc=()=>{$('totalbudget').textContent='전체 예상 예산 '+fmt(Number($('people').value)*Number($('budget').value))+'원'};form.addEventListener('input',calc);form.addEventListener('click',e=>{const b=e.target.closest('[data-preset]');if(b){$(b.dataset.target).value=b.dataset.preset;calc()}});calc();}
 function districts(){const region=$('region').value;$('district').innerHTML=options([['','전체'],...Array.from(new Set(regions.filter(r=>!region||r.region===region).map(r=>r.district).filter(Boolean))).sort().map(v=>[v,v])]);}
 function sync(){if(planner)return;const scoped=!!($('org').value||$('from').value||$('to').value);$('recent').disabled=scoped;if(scoped){$('recent').checked=false;$('sort').value='popular';}$('sort').disabled=scoped;}
 function row(r,i){return `<article class="card result-row" data-restaurant="${esc(r.restaurant_uid)}" tabindex="0"><span class="rank-num">${offset+i+1}</span><div><small>${esc(r.region)} ${esc(r.district)} · ${esc(r.category_main)}</small><h3>${esc(r.restaurant_name)}</h3><p>${esc(r.address)}</p></div><div><small>${r.scoped?'선택 범위 결제':'누적 결제'}</small><h3>${fmt(r.payment_count)}건</h3></div><div><small>${planner?'확인된 조건 충족 이력':r.scoped?'전체 기준 1인당 결제':'과거 1인당 결제금액'}</small><h3>${planner?esc(r.condition_history_band):r.estimated_price_per_person==null?'표본 부족':fmt(r.estimated_price_per_person)+'원'}</h3>${planner?`<p>인원·예산 동시 충족 확인</p>`:''}</div><div><small>${r.scoped?'전체 추천 점수':'추천 점수'}</small><h3>${r.scoped&&r.recommendation_score==null?'미제공':fmt(planner?r.personalized_score:r.recommendation_score)}</h3>${actions(r)}</div></article>`;}
 async function search(){const token=++seq;controller?.abort();controller=new AbortController();results.textContent='조회 중…';$('prev').disabled=$('next').disabled=true;$('count').textContent='';$('paging').textContent='';$('hint').textContent='';const val=id=>$(id).value.trim()||null;const params={p_region:val('region'),p_district:val('district'),p_category:val('category'),p_recent_only:$('recent').checked,p_limit:size,p_offset:offset};if(planner){const n=Number(val('people')),b=Number(val('budget'));params.p_people=n;params.p_budget=b;if(!params.p_people||!params.p_budget||n<1||!Number.isInteger(n)||!Number.isInteger(b)){results.textContent='인원과 예산을 올바르게 입력해주세요.';return;}}else{Object.assign(params,{p_keyword:val('keyword'),p_service_type:val('service'),p_organization_key:val('org'),p_year_from:val('from')?Number(val('from')):null,p_year_to:val('to')?Number(val('to')):null,p_sort:val('sort')});if(params.p_year_from&&params.p_year_to&&params.p_year_from>params.p_year_to){results.textContent='시작 연도는 종료 연도보다 늦을 수 없습니다.';return;}}
 try{const response=await rpc(planner?'plan_public_dinner_v4':'search_public_restaurants_v4',params,controller.signal);const rows=response.rows;if(token!==seq)return;const scoped=!planner&&(params.p_organization_key||params.p_year_from||params.p_year_to);const total=response.total_results;$('count').textContent=fmt(total)+'개';results.innerHTML=rows.length?rows.map(row).join(''):'<p>조건에 맞는 식당이 없습니다.</p>';$('paging').textContent=total?`${Math.floor(offset/size)+1} / ${Math.ceil(total/size)}`:'0 / 0';$('prev').disabled=offset===0;$('next').disabled=offset+size>=total||offset+size>10000;if(planner&&params.p_recent_only&&total<5){$('hint').textContent='최근 조건 충족 기록이 부족합니다. 전체 기간으로 검색해 보세요. ';const b=document.createElement('button');b.className='secondary';b.textContent='전체 기간 검색';b.onclick=()=>{$('recent').checked=false;offset=0;search()};$('hint').append(b);$('hint').append(` 적용 조건: ${params.p_people}명 이상 · ${fmt(params.p_budget)}원 이하.`);}else if(planner){$('hint').textContent=`적용 조건: ${params.p_people}명 이상 · ${fmt(params.p_budget)}원 이하. 과거 기록이며 현재 수용 인원·가격을 보장하지 않습니다.`;}}catch(e){if(token===seq&&e.name!=='AbortError')fail(results,e,search);}}
 form.onsubmit=e=>{e.preventDefault();sync();offset=0;search()};$('region').onchange=districts;$('prev').onclick=()=>{offset=Math.max(0,offset-size);search()};$('next').onclick=()=>{offset+=size;search()};if(!planner)for(const id of ['org','from','to'])$(id).onchange=sync;
 try{const data=await Promise.all([rpc('get_public_regions_v4'),...(planner?[]:[rpc('get_public_organizations_v4'),rpc('get_public_summary_v4')])]);regions=data[0];$('region').innerHTML=options([['','전체'],...Array.from(new Set(regions.map(r=>r.region))).sort().map(v=>[v,v])]);districts();if(!planner){$('org').innerHTML=options([['','전체'],...data[1].map(r=>[r.organization_key,r.organization_name])]);$('org').value=new URLSearchParams(location.search).get('org')||'';sync();const years=[];for(let y=data[2].first_payment_year;y<=data[2].last_payment_year;y++)years.push([y,y+'년']);for(const id of ['from','to'])$(id).innerHTML=options([['','전체'],...years]);}}catch(e){console.error('[V5 FILTER]',e);fail(results,e,()=>discovery(planner));$('hint').textContent='필터 목록을 불러오지 못했습니다.';return;}search();
}
const saved=()=>{try{return JSON.parse(localStorage.getItem('lawcard-v4-saved')||'[]').filter(x=>typeof x==='string').slice(0,100)}catch{return []}};
function toggleSave(id){try{const a=saved();localStorage.setItem('lawcard-v4-saved',JSON.stringify(a.includes(id)?a.filter(x=>x!==id):[id,...a].slice(0,100)));return saved().includes(id)}catch{throw Error('브라우저 저장소를 사용할 수 없습니다.')}}
const actions=r=>`<div class="actions"><button class="secondary" data-save="${esc(r.restaurant_uid)}">${saved().includes(r.restaurant_uid)?'저장 해제':'저장'}</button></div>`;
app.addEventListener('click',e=>{const b=e.target.closest('[data-save]');if(!b)return;try{b.textContent=toggleSave(b.dataset.save)?'저장 해제':'저장';if(page==='favorites')favorites()}catch(err){alert(err.message)}});
const price=r=>r.estimated_price_per_person==null?'표본 부족':fmt(r.estimated_price_per_person)+'원';
const metric=(n,v)=>`<article class="card"><small>${esc(n)}</small><h2>${esc(v)}</h2></article>`;
function bars(rows,label,value,unit='건'){const max=Math.max(1,...rows.map(r=>Number(r[value])||0));return rows.length?rows.map(r=>`<div class="barrow"><span>${esc(r[label])}</span><div class="bartrack"><div style="width:${Math.max(0,Math.min(100,Number(r[value])/max*100))}%"></div></div><b>${fmt(r[value])}${unit}</b></div>`).join(''):'<p>공개 가능한 표본이 없습니다.</p>'}
function numberField(label,id,value,presets){return `<label>${label}<input id="${id}" type="number" min="1" max="${id==='people'?30:10000000}" step="1" required value="${value}"><span class="presets">${presets.map(n=>`<button type="button" class="secondary" data-target="${id}" data-preset="${n}">${id==='people'?n+'명':n/10000+'만'}</button>`).join('')}</span></label>`}

function restaurantContent(r){

    const d = r.store_details || {};
    const links = r.external_links || {};
    const menus = Array.isArray(r.menus) ? r.menus : [];
    const descriptions = Array.isArray(r.menu_descriptions)
        ? r.menu_descriptions : [];

    const orgs = Array.isArray(r.organizations)
        ? r.organizations : [];

    const orgYears = Array.isArray(r.organization_years)
        ? r.organization_years : [];

    const years = Array.isArray(r.yearly_history)
        ? r.yearly_history : [];

    const known = v =>
        v !== null &&
        v !== undefined &&
        String(v).trim() !== "" &&
        !["null","none","nan","undefined"].includes(
            String(v).trim().toLowerCase()
        );

    const txt = v => known(v) ? esc(String(v)) : "정보 없음";

    const count = v => known(v)
        ? fmt(v) + "건" : "표본 부족";

    const money = v => known(v)
        ? fmt(v) + "원" : "표본 부족";

    const people = v => known(v)
        ? fmt(v) + "명" : "표본 부족";

    const safeUrl = v => {
        try {
            const u = new URL(v);
            return ["https:", "http:"].includes(u.protocol)
                ? esc(u.href) : "";
        } catch {
            return "";
        }
    };

    const infoRow = (label, value) => known(value)
        ? `<div class="v5-info-row">
            <span>${esc(label)}</span>
            <strong>${txt(value)}</strong>
           </div>`
        : "";

    const yesNo = v => v === true
        ? "가능"
        : v === false ? "불가로 등록됨" : null;

    const info = [
        infoRow("전화번호", d.phone),
        infoRow("영업시간", d.business_hours),
        infoRow("휴무일", d.holidays),
        infoRow("주차", d.parking_information ||
            yesNo(d.parking_available)),
        infoRow("예약", d.reservation_information),
        infoRow("온라인 예약", yesNo(d.online_reservation)),
        infoRow("좌석 정보", d.seat_information),
        infoRow("등록 좌석 수", known(d.seat_count)
            ? people(d.seat_count) : null),
        infoRow("포장", d.takeout_information),
        infoRow("유아시설", d.kids_facility_information),
        infoRow("무선 인터넷", yesNo(d.wifi_available)),
        infoRow("접근 편의시설",
            yesNo(d.accessibility_available))
    ].filter(Boolean).join("");

    const q = encodeURIComponent(
        r.restaurant_name + " " + (r.address || "")
    );

    const mapLinks = [
        ["네이버지도 검색", links.naver_map_url ||
            "https://map.naver.com/p/search/" + q],
        [
            /^https:\/\/place\.map\.kakao\.com\/\d+\/?$/
                .test(String(links.kakao_map_url || ""))
                ? "카카오맵 장소 보기"
                : "카카오맵 검색",
            links.kakao_map_url ||
            "https://map.kakao.com/?q=" + q],
        ["구글지도 검색", links.google_map_url ||
            "https://www.google.com/maps/search/?api=1&query=" + q]
    ].map(([label,url]) => {
        const href = safeUrl(url);
        return href
            ? `<a class="btn secondary" href="${href}"
                 target="_blank" rel="noopener noreferrer">
                 ${label} ↗</a>`
            : "";
    }).join("") + `
        <p class="muted">
            지도 검색 결과는 실제 영업 여부를
            보장하지 않습니다.
            방문 전 상호와 주소를 확인하세요.
        </p>`;

    const representative = [...new Set([
        d.representative_menu,
        ...descriptions.map(x => x.representative_menu)
    ].filter(known).map(String))];

    const available = [...new Set([
        d.available_menus,
        ...descriptions.map(x => x.available_menus)
    ].filter(known).map(String))];

    // 화면에서 완전히 동일한 메뉴명·가격만 중복 제거
    // 원본 DB의 메뉴 행은 변경하지 않음

    const menuMap = new Map();

    for (const m of menus) {
        if (!known(m.menu_name)) continue;

        const key = JSON.stringify([
            String(m.menu_name).trim(),
            m.min_menu_price,
            m.max_menu_price,
            m.display_price
        ]);

        if (!menuMap.has(key)) menuMap.set(key,m);
    }

    const displayMenus = [...menuMap.values()].sort(
        (a,b) => String(a.menu_name).localeCompare(
            String(b.menu_name),"ko"
        )
    );

    const menuPrice = m => {
        if (
            known(m.min_menu_price) &&
            known(m.max_menu_price) &&
            Number(m.min_menu_price) !==
                Number(m.max_menu_price)
        ) {
            return money(m.min_menu_price) +
                " ~ " + money(m.max_menu_price);
        }

        const v = m.display_price ??
            m.min_menu_price ?? m.max_menu_price;

        return known(v) ? money(v) : "가격 정보 없음";
    };

    const menuRows = displayMenus.map(m => `
        <div class="v5-menu-row">
            <div>
                <strong>${txt(m.menu_name)}</strong>
                ${m.price_conflict === true
                    ? '<small>수집 가격 차이 있음</small>' : ''}
            </div>
            <b>${esc(menuPrice(m))}</b>
        </div>
    `).join("");

    const orgYearRows = [...orgYears].sort((a,b) =>
        Number(b.stat_year || 0) -
        Number(a.stat_year || 0) ||
        Number(b.payment_count || 0) -
        Number(a.payment_count || 0)
    ).map(x => `
        <tr>
            <td>${txt(x.organization_name)}</td>
            <td>${txt(x.stat_year)}</td>
            <td>${count(x.payment_count)}</td>
            <td>${money(x.median_price_per_person)}</td>
        </tr>
    `).join("");

    const group = r.group_history || {};

    const groupCards = [10,20,30,50].map(n => `
        <div class="v5-mini-metric">
            <small>${n}명 이상</small>
            <strong>${count(
                group[n+"_plus"] ?? r["group_"+n+"_count"]
            )}</strong>
        </div>
    `).join("");

    const priceSamples = known(r.price_sample_count)
        ? fmt(r.price_sample_count) + "건" : "미확인";

    const reliability = ({
        HIGH:"높음",
        MEDIUM:"보통",
        LOW:"낮음",
        NONE:"표본 부족"
    })[r.price_reliability] || "미확인";

    const sourceNames = [...new Set(
        descriptions.map(x => x.source_name).filter(known)
    )];

    const warning = d.closure_review_required === true
        ? `<div class="v5-warning">
            영업 상태에 대한 추가 확인이 필요한 매장입니다.
            방문 전 지도 또는 전화로 확인하세요.
           </div>` : "";

    const conflictWarning = Number(d.conflict_count || 0) > 0
        ? `<p class="v5-note">
            출처 간 정보가 일치하지 않는 일부 항목은
            표시하지 않았습니다.
           </p>` : "";

    return `
    <div class="v5-detail">

        <section class="v5-detail-header">
            <div class="v5-eyebrow">
                ${txt(r.region ?? r.province)}
                ${txt(r.district)}
            </div>
            <h1 class="restaurant-title">
                ${txt(r.restaurant_name)}
            </h1>
            <p class="v5-address">
                ${txt(r.address)} · ${txt(r.category_main)}
            </p>
            <div class="actions v5-map-links">
                ${mapLinks}
                <button class="secondary"
                    data-save="${esc(r.restaurant_uid)}">
                    저장
                </button>
            </div>
        </section>

        ${warning}

        <div class="v5-summary-grid">
            <div class="v5-mini-metric">
                <small>전체 결제 기록</small>
                <strong>${count(r.payment_count)}</strong>
            </div>
            <div class="v5-mini-metric">
                <small>최근 1년 결제</small>
                <strong>${count(
                    r.recent_payments ?? r.recent_payment_count
                )}</strong>
            </div>
            <div class="v5-mini-metric">
                <small>실제 1인당 결제 중앙값</small>
                <strong>${money(
                    r.estimated_price_per_person
                )}</strong>
            </div>
            <div class="v5-mini-metric">
                <small>과거 최대 이용 인원</small>
                <strong>${people(r.max_headcount)}</strong>
            </div>
        </div>

        <p class="v5-note">
            결제 단가 표본 ${priceSamples} ·
            신뢰도 ${reliability} ·
            과거 이용 실적이며 현재 메뉴 가격이나
            매장 수용 인원을 보장하지 않습니다.
        </p>

        <section class="card v5-detail-section">
            <div class="v5-tabs" role="tablist">
                <button type="button" role="tab"
                    aria-selected="true"
                    data-v5-tab="overall">
                    전체 이용 실적
                </button>
                <button type="button" role="tab"
                    aria-selected="false"
                    data-v5-tab="organization">
                    기관·연도별 실적
                </button>
            </div>

            <div data-v5-panel="overall">
                <h3>연도별 결제 기록</h3>
                ${years.length
                    ? bars(years,"year","payment_count")
                    : '<p class="v5-note">연도 정보 없음</p>'}
                <h3>단체 이용 실적</h3>
                <div class="v5-summary-grid">
                    ${groupCards}
                </div>
            </div>

            <div data-v5-panel="organization" hidden>
                <h3>이용 기관별 결제</h3>
                ${orgs.length
                    ? bars(orgs,"organization_name","payment_count")
                    : '<p class="v5-note">기관 정보 없음</p>'}

                <h3>기관·연도별 결제 기록</h3>

                ${orgYearRows ? `
                <div class="v5-table-wrap">
                    <table class="v5-detail-table">
                        <thead>
                            <tr>
                                <th>기관</th>
                                <th>연도</th>
                                <th>결제 건수</th>
                                <th>1인당 결제 중앙값</th>
                            </tr>
                        </thead>
                        <tbody>${orgYearRows}</tbody>
                    </table>
                </div>` : '<p class="v5-note">기록 없음</p>'}
            </div>
        </section>

        <div class="v5-detail-columns">

            <section class="card v5-detail-section">
                <h2>매장 정보</h2>
                ${info || `
                    <p class="v5-note">
                        확보된 매장 정보가 없습니다.
                        외부 지도에서 확인하세요.
                    </p>`}

                ${safeUrl(d.homepage_url) ? `
                    <a href="${safeUrl(d.homepage_url)}"
                       target="_blank"
                       rel="noopener noreferrer">
                        매장 홈페이지 ↗
                    </a>` : ""}

                ${conflictWarning}
            </section>

            <section class="card v5-detail-section">
                <h2>메뉴 및 가격</h2>

                ${representative.length ? `
                    <div class="v5-menu-description">
                        <small>대표 메뉴</small>
                        <p>${representative.map(esc).join(" · ")}</p>
                    </div>` : ""}

                ${available.length ? `
                    <div class="v5-menu-description">
                        <small>등록 메뉴 정보</small>
                        <p>${available.map(esc).join(" · ")}</p>
                    </div>` : ""}

                ${displayMenus.length ? `
                    <details class="v5-menu-details"
                        ${displayMenus.length <= 12 ? "open" : ""}>
                        <summary>
                            가격이 있는 메뉴
                            ${fmt(displayMenus.length)}개
                        </summary>
                        <div class="v5-menu-list">
                            ${menuRows}
                        </div>
                    </details>
                    <p class="v5-note">
                        수집 당시 메뉴 가격입니다.
                        현재 판매 가격과 다를 수 있습니다.
                    </p>` : `
                    <p class="v5-note">
                        확보된 메뉴 가격 정보가 없습니다.
                    </p>`}

                ${sourceNames.length ? `
                    <p class="v5-note">
                        메뉴 설명 출처:
                        ${sourceNames.map(esc).join(", ")}
                    </p>` : ""}

                <p class="v5-note">
                    메뉴 가격과 업무추진비의
                    실제 1인당 결제금액은 별개입니다.
                </p>
            </section>

        </div>

        <p class="v5-note">
            결제 통계 기준일: ${txt(r.reference_date)}
            · 매장 정보는 수집 자료 기준
        </p>

    </div>`;
}

function bindV5RestaurantDetail(el){

    el.querySelectorAll("[data-v5-tab]").forEach(button => {

        button.addEventListener("click", () => {

            const selected = button.dataset.v5Tab;

            el.querySelectorAll("[data-v5-tab]").forEach(b => {
                b.setAttribute(
                    "aria-selected",
                    String(b.dataset.v5Tab === selected)
                );
            });

            el.querySelectorAll("[data-v5-panel]").forEach(p => {
                p.hidden = p.dataset.v5Panel !== selected;
            });

        });
    });
}

async function renderRestaurant(el,id){el.textContent='불러오는 중…';try{const r=await rpc('get_public_detail_v4',{p_restaurant_uid:id});if(!r||r.found===false){el.textContent='식당을 찾을 수 없습니다.';return}el.innerHTML=restaurantContent(r);bindV5RestaurantDetail(el)}catch(e){fail(el,e,()=>renderRestaurant(el,id))}}
function openRestaurant(id){let d=document.querySelector('#restaurant-dialog');if(!d){d=document.createElement('dialog');d.id='restaurant-dialog';d.innerHTML='<div class="dialog-head"><button class="secondary" aria-label="닫기">닫기 ×</button></div><div class="dialog-content"></div>';document.body.append(d);d.querySelector('button').onclick=()=>d.close();d.addEventListener('click',e=>{const b=e.target.closest('[data-save]');if(b){try{b.textContent=toggleSave(b.dataset.save)?'저장 해제':'저장';document.querySelectorAll('[data-save]').forEach(x=>{if(x.dataset.save===b.dataset.save)x.textContent=b.textContent})}catch(err){alert(err.message)}}});}if(!d.open)d.showModal();const el=d.querySelector('.dialog-content');const fresh=document.createElement('div');el.replaceChildren(fresh);renderRestaurant(fresh,id)}
app.addEventListener('click',e=>{if(e.target.closest('button,input,select'))return;const a=e.target.closest('a[href^="detail.html?"]');if(a){e.preventDefault();openRestaurant(new URL(a.href).searchParams.get('id'));return}const c=e.target.closest('[data-restaurant]');if(c)openRestaurant(c.dataset.restaurant)});app.addEventListener('keydown',e=>{if(e.target.matches('[data-restaurant]')&&(e.key==='Enter'||e.key===' ')){e.preventDefault();openRestaurant(e.target.dataset.restaurant)}});
async function detailPage(){app.innerHTML='<div id="content"></div>';const id=new URLSearchParams(location.search).get('id');if(id)renderRestaurant(document.querySelector('#content'),id);else app.textContent='식당을 먼저 선택하세요.'}
async function favorites(){app.innerHTML=heading('저장한 식당','이 브라우저에 저장한 식당을 확인하세요.')+'<a class="btn" href="compare.html">저장 식당 비교</a><div id="content" class="grid">불러오는 중…</div>';const el=document.querySelector('#content');try{const ids=saved();if(!ids.length){el.innerHTML='<p>저장한 식당이 없습니다. 랭킹이나 상세 화면에서 저장하세요.</p>';return}const rows=await Promise.all(ids.map(id=>rpc('get_public_detail_v4',{p_restaurant_uid:id})));el.innerHTML=list(rows.filter(r=>r&&r.found!==false))}catch(e){fail(el,e,favorites)}}
async function comparePage(){app.innerHTML=heading('식당 비교','저장한 식당 중 최대 3개를 비교하세요.')+'<div id="choices" class="filters">불러오는 중…</div><div id="content" class="tablewrap"></div>';const el=document.querySelector('#content'),choices=document.querySelector('#choices');try{const rows=(await Promise.all(saved().map(id=>rpc('get_public_detail_v4',{p_restaurant_uid:id})))).filter(r=>r&&r.found!==false);if(!rows.length){choices.innerHTML='<a href="ranking.html">랭킹에서 식당을 저장하세요.</a>';return}choices.innerHTML=rows.map((r,i)=>`<label><span><input type="checkbox" value="${i}" ${i<3?'checked':''}> ${esc(r.restaurant_name)}</span></label>`).join('');function draw(){const selected=[...choices.querySelectorAll('input:checked')].map(x=>rows[Number(x.value)]);choices.querySelectorAll('input').forEach(x=>x.disabled=!x.checked&&selected.length>=3);el.innerHTML=`<table><thead><tr><th>항목</th>${selected.map(r=>`<th><a href="${detail(r)}">${esc(r.restaurant_name)}</a></th>`).join('')}</tr></thead><tbody>${[['주소',r=>r.address],['누적 결제',r=>fmt(r.payment_count)+'건'],['과거 1인당 결제금액',price],['평균 인원',r=>fmt(r.avg_headcount)],['추천 점수',r=>fmt(r.recommendation_score)]].map(([n,f])=>`<tr><th>${n}</th>${selected.map(r=>`<td>${esc(f(r))}</td>`).join('')}</tr>`).join('')}</tbody></table>`}choices.onchange=draw;draw()}catch(e){fail(choices,e,comparePage)}}
async function institutions(){app.innerHTML=heading('기관 탐색','기관별 공개 업무추진비 이용 식당을 살펴보세요.')+'<div id="content" class="grid">불러오는 중…</div>';const el=document.querySelector('#content');try{const rows=await rpc('get_public_organizations_v4');el.innerHTML=rows.map(r=>`<article class="card"><h2>${esc(r.organization_name)}</h2><p>${fmt(r.restaurant_count)}개 식당 · ${fmt(r.payment_count)}건</p><p>${esc(r.first_year)}~${esc(r.last_year)}</p><a class="btn" href="ranking.html?org=${encodeURIComponent(r.organization_key)}">기관별 랭킹</a></article>`).join('')||'조회 결과가 없습니다.'}catch(e){fail(el,e,institutions)}}
async function insights(){app.innerHTML=heading('데이터 인사이트','공개 업무추진비 데이터로 보는 이용 패턴')+'<div id="content">불러오는 중…</div>';const el=document.querySelector('#content');try{const d=await rpc('get_public_insights_v4'),s=d.summary;el.innerHTML=`<div class="grid">${metric('분석 식당',fmt(s.restaurant_count)+'개')}${metric('분석 결제',fmt(s.total_payments)+'건')}</div>${[['연도별 결제 추이',d.yearly_history,'year','payment_count','건'],['지역별 결제 분포',d.regional_distribution,'district','payment_count','건'],['업종별 결제 분포',d.category_distribution,'category','payment_count','건'],['가격 구간별 식당 분포',d.price_distribution,'price_label','restaurant_count','개'],['서비스 유형별 이용',d.service_type_distribution,'service_type','payment_count','건']].map(([n,r,l,v,u])=>`<section class="card"><h2>${n}</h2>${bars(r||[],l,v,u)}</section>`).join('')}<p>기준일 ${esc(s.reference_date)} · 당해 연도는 부분 집계이며 날짜 미확인 기록은 연도별 집계에서 제외될 수 있습니다. 가격 분포는 고신뢰도 식사 식당의 중앙값 기준입니다.</p>`}catch(e){fail(el,e,insights)}}
async function about(){app.innerHTML=heading('데이터 안내','법카로드의 데이터 출처와 분석 기준')+'<div id="content">불러오는 중…</div>';const el=document.querySelector('#content');try{const d=await rpc('get_public_insights_v4');el.innerHTML=`<section class="card"><h2>데이터 출처</h2>${(d.sources||[]).map(r=>`<p><b>${esc(r.source_name)}</b> · ${esc(r.provider_name)}<br>${esc(r.attribution)}<br>${/^https:\/\//.test(r.source_url)?`<a href="${esc(r.source_url)}" rel="noopener noreferrer">원본 데이터 안내 ↗</a>`:''}</p>`).join('')}</section><section class="card"><h2>분석 기준</h2><p>상권정보와 공개 결제 기록을 매칭하여 식당별 집계 정보를 제공합니다. 가격은 유효한 과거 결제 표본의 중앙값이며 표본 수에 따라 신뢰도가 달라집니다. 추천 점수는 이용 빈도, 최근성, 기관 다양성 등을 반영한 자체 지표입니다.</p><p>현재 확보된 기관의 자료를 분석하며 전국의 모든 식당을 대표하지 않습니다. 결제 기록은 실제 방문, 맛, 현재 영업 여부나 메뉴 가격을 보장하지 않습니다. 데이터 이용 조건은 정식 공개 전 추가 확인 대상입니다.</p></section>`}catch(e){fail(el,e,about)}}

if(page==='index')home();else if(page==='map')mapPage();else if(page==='ranking')discovery();else if(page==='planner')discovery(true);else if(page==='detail')detailPage();else if(page==='favorites')favorites();else if(page==='compare')comparePage();else if(page==='institutions')institutions();else if(page==='insights')insights();else if(page==='about')about();
document.querySelectorAll('nav a').forEach(a=>{if(a.getAttribute('href')===page+'.html'){a.classList.add('active');a.setAttribute('aria-current','page')}});

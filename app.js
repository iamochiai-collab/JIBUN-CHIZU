// =====================================================
//  じぶん地図  — あの人は、この地図のどこにいる？
//  ・1台を回して遊ぶモード
//  ・みんなのスマホで遊ぶモード（Firebase Realtime Database）
// =====================================================
const $ = id => document.getElementById(id);
const app = $("app");
const THEMES = window.THEMES || [];
const THEMES_DEEP = window.THEMES_DEEP || [];
const KINDS = [["normal","ふつう"],["deep","DEEP"],["mix","ミックス"]];
const themeIds = kind => {
  const n=THEMES.map((_,i)=>"n"+i), d=THEMES_DEEP.map((_,i)=>"d"+i);
  return kind==="deep"?d : kind==="mix"?n.concat(d) : n;
};
const themeById = id => {
  const deep=id[0]==="d", t=(deep?THEMES_DEEP:THEMES)[+id.slice(1)];
  return {t:t[0],x:t[1].slice(),y:t[2].slice(),deep,custom:false,id};
};
const kindLabel = k => (KINDS.find(x=>x[0]===k)||KINDS[0])[1];
function kindSegHTML(cur){
  const desc = cur==="deep" ? `🔥 DEEP：恋愛・お金・本音など、仲良しメンバー向けの深めのお題（${THEMES_DEEP.length}題）`
    : cur==="mix" ? `ふつうとDEEPが全部まざって出ます（${THEMES.length+THEMES_DEEP.length}題）`
    : `だれとでも遊べるお題（${THEMES.length}題）`;
  return `<div class="seg kind">${KINDS.map(([k,l])=>`<button data-k="${k}" class="${cur===k?"on":""} ${k}">${l}</button>`).join("")}</div>
  <p class="muted" style="margin:8px 0 0">${desc}</p>`;
}
const MAX_ONLINE = 10;
const MAX_PASS = 8;

// ---- プレイヤーのピン（どうぶつ＋色）----
const ART = window.ART || {};
const EMOJI_ICONS = ["🐶","🐱","🐰","🐻","🐼","🦊","🐯","🦁","🐸","🐵","🐨","🐷","🐮","🐔","🐧","🐙","🦄","🐳","🐢","🦉","🐝","🦖","🐹","🐞"];
const ICONS = (ART.avatars && ART.avatars.length) ? ART.avatars.slice() : EMOJI_ICONS;
// 絵（img/…）なら画像、ちがえば絵文字で出す
const icHTML = ic => /^img\//.test(String(ic||"")) ? `<img src="${esc(ic)}" alt="">` : esc(ic||"🐶");
const PIN_WORD = (ART.avatars&&ART.avatars.length) ? "顔" : "どうぶつ";
const COLS = ["#e63946","#1d6fd8","#2a9d55","#f08c00","#8e44ad","#e84393","#0a9396","#7a4e2d","#b08900","#34495e","#ff7a59","#5c7cfa"];
const colOf = c => COLS[(+c||0)%COLS.length];
const pickFree = (all,used) => { const u=new Set(used); const f=all.filter(a=>!u.has(a)); return shuffle(f.length?f:all)[0]; };
const avaHTML = (p,cls="") => `<span class="ava ${cls}" style="--c:${colOf(p.col)}">${icHTML(p.ic)}</span>`;
const pinHTML = (p,pos,cls="",label) => `<div class="pin ${cls}" style="left:${pos.x}%;top:${pos.y}%;--c:${colOf(p.col)}"><span class="pi">${icHTML(p.ic)}</span>${label?`<span class="pn">${esc(label)}</span>`:""}</div>`;

// アイコンと色をえらぶ画面
function showIconPicker(cur, usedIc, usedCol, onPick){
  const bg=document.createElement("div"); bg.className="modal-bg";
  let ic=cur.ic, col=+cur.col||0;
  const draw=()=>{
    bg.innerHTML=`<div class="modal"><h2>ピンをえらぶ</h2>
      <div class="pickprev">${avaHTML({ic,col},"big")}</div>
      <p class="muted" style="margin:4px 0 6px">${ART.avatars&&ART.avatars.length?"かお":"どうぶつ"}</p>
      <div class="icgrid">${ICONS.map(a=>`<button data-ic="${esc(a)}" class="${a===ic?"on":""}" ${usedIc.includes(a)&&a!==cur.ic?"disabled":""}>${icHTML(a)}</button>`).join("")}</div>
      <p class="muted" style="margin:10px 0 6px">色</p>
      <div class="colgrid">${COLS.map((c,i)=>`<button data-col="${i}" class="${i===col?"on":""}" style="background:${c}" ${usedCol.includes(i)&&i!==+cur.col?"disabled":""}></button>`).join("")}</div>
      <div class="gap"></div><button class="btn" id="okIc">これにする</button>
      <div class="gap"></div><button class="btn ghost small" id="closeIc">やめる</button></div>`;
  };
  draw(); document.body.appendChild(bg);
  bg.addEventListener("click",e=>{
    const a=e.target.closest("[data-ic]"), c=e.target.closest("[data-col]");
    if(a && !a.disabled){ ic=a.dataset.ic; draw(); return; }
    if(c && !c.disabled){ col=+c.dataset.col; draw(); return; }
    if(e.target.id==="okIc"){ bg.remove(); onPick({ic,col}); return; }
    if(e.target===bg||e.target.id==="closeIc") bg.remove();
  });
}

// ===================== 共通 =====================
const esc = s => String(s ?? "").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const shuffle = a => { a=a.slice(); for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]];} return a; };
const clamp = v => Math.max(0,Math.min(100,v));
const store = {
  get(k,d){ try{ const v=localStorage.getItem(k); return v===null?d:JSON.parse(v); }catch(e){ return d; } },
  set(k,v){ try{ localStorage.setItem(k,JSON.stringify(v)); }catch(e){} }
};
function toast(msg){ const t=document.createElement("div"); t.className="toast"; t.textContent=msg; document.body.appendChild(t); setTimeout(()=>t.remove(),2200); }
function scrollTop(){ window.scrollTo(0,0); }

// ---- 得点 ----
const dist = (a,b) => Math.round(Math.hypot(a.x-b.x,a.y-b.y));
const RINGS = [[10,5,"ぴったり！"],[20,3,"ちかい！"],[30,2,"まあまあ"],[40,1,"かすった"]];
function judge(g,a){
  const d=dist(g,a);
  for(const [r,pt,name] of RINGS) if(d<=r) return {d,pt,name};
  return {d,pt:0,name:"とおい…"};
}
// 主役のボーナス：3点以上（ちかい・ぴったり）の人の数だけ
const bonusOf = (guesses,a) => guesses.filter(g=>judge(g,a).pt>=3).length;
// 位置をことばにする
function posWord(v,[a,b]){
  if(v<=15) return `かなり「${a}」`;
  if(v<=38) return `やや「${a}」`;
  if(v<62) return "まんなか";
  if(v<85) return `やや「${b}」`;
  return `かなり「${b}」`;
}
const posText = (pos,th) => `横：${posWord(pos.x,th.x)}　／　縦：${posWord(pos.y,th.y)}`;

function showRules(){
  const bg=document.createElement("div"); bg.className="modal-bg";
  bg.innerHTML=`<div class="modal">
    <h2>🗺️ あそびかた</h2>
    <ol>
      <li>今回の<b>主役</b>がお題を引く。お題は「横の線」と「縦の線」の2本でできた地図です。<br><span class="muted">例：横「朝型⇔夜型」×縦「インドア⇔アウトドア」</span></li>
      <li>主役は、地図の上の<b>自分がいる場所</b>にこっそりピンを置く。</li>
      <li>ほかの人は「あの人はこのへん！」と予想してピンを置く。</li>
      <li>結果発表！みんなの予想 → 横の答え → 縦の答え の順に開いていきます。</li>
      <li>主役のピンに近いほど高得点。全員が主役をやったら合計点で勝負！</li>
    </ol>
    <h2>🎯 得点（主役とのズレ）</h2>
    <table class="pt-table">
      <tr><td>ぴったり！</td><td>ズレ 10 まで</td><td>5点</td></tr>
      <tr><td>ちかい！</td><td>ズレ 20 まで</td><td>3点</td></tr>
      <tr><td>まあまあ</td><td>ズレ 30 まで</td><td>2点</td></tr>
      <tr><td>かすった</td><td>ズレ 40 まで</td><td>1点</td></tr>
    </table>
    <p class="muted">地図の大きさはたて・よこ100。主役も「ちかい！」以上の人の数だけ点がもらえます（わかってもらえたボーナス）。</p>
    <p class="muted">結果が出たら、主役が「なんでそこにしたか」を話すともっと楽しい！</p>
    <button class="btn ghost" id="closeR">とじる</button>
  </div>`;
  document.body.appendChild(bg);
  bg.addEventListener("click",e=>{ if(e.target===bg||e.target.id==="closeR") bg.remove(); });
}

function confetti(){
  const colors=["#f4b400","#e63946","#1d6fd8","#ffffff","#2a9d55","#ff8fab"];
  for(let i=0;i<70;i++){
    const c=document.createElement("div"); c.className="confetti";
    c.style.left=Math.random()*100+"vw"; c.style.background=colors[i%colors.length];
    c.style.animationDuration=(2+Math.random()*2)+"s"; c.style.animationDelay=(Math.random()*.6)+"s";
    c.style.borderRadius=Math.random()<.4?"50%":"2px";
    document.body.appendChild(c); setTimeout(()=>c.remove(),5000);
  }
}

// =====================================================
//  地図
// =====================================================
// o: { pins:[{p,pos,label,cls}], me:{p,pos}, answer:{x,y}, star:{p,label}, showX, showY, rings, lines, edit, id, mini }
function mapHTML(th,o={}){
  const a=o.answer;
  let svg="";
  if(a && o.rings){
    svg+=[40,30,20,10].map((r,k)=>`<circle class="ring r${k}" cx="${a.x}" cy="${a.y}" r="${r}"/>`).join("");
  }
  for(let k=1;k<10;k++){ if(k===5) continue; svg+=`<line class="grid" x1="${k*10}" y1="0" x2="${k*10}" y2="100"/><line class="grid" x1="0" y1="${k*10}" x2="100" y2="${k*10}"/>`; }
  svg+=`<line class="mid" x1="50" y1="0" x2="50" y2="100"/><line class="mid" x1="0" y1="50" x2="100" y2="50"/>`;
  if(a && o.showX) svg+=`<line class="ansl ${o.showY?"":"pop"}" x1="${a.x}" y1="0" x2="${a.x}" y2="100"/>`;
  if(a && o.showY) svg+=`<line class="ansl ${o.rings?"":"pop"}" x1="0" y1="${a.y}" x2="100" y2="${a.y}"/>`;
  if(a && o.lines) (o.pins||[]).forEach(q=>{ svg+=`<line class="conn" x1="${q.pos.x}" y1="${q.pos.y}" x2="${a.x}" y2="${a.y}" style="stroke:${colOf(q.p.col)}"/>`; });
  const pins=(o.pins||[]).map(q=>pinHTML(q.p,q.pos,q.cls||"",q.label)).join("");
  const me=o.me && o.me.pos && o.me.pos.set ? pinHTML(o.me.p,o.me.pos,"me",o.me.label) : "";
  const star=a && o.star ? `<div class="pin star ${o.starPop?"pop":""} ${ART.star?"art":""}" style="left:${a.x}%;top:${a.y}%"><span class="pi">${ART.star?`<img src="${esc(ART.star)}" alt="">`:icHTML(o.star.p.ic||"⭐")}</span>${o.star.label?`<span class="pn">${esc(o.star.label)}</span>`:""}</div>` : "";
  return `<div class="map ${o.edit?"edit":""} ${o.mini?"mini":""}" ${o.id?`id="${o.id}"`:""}>
    <svg class="ov" viewBox="0 0 100 100" preserveAspectRatio="none">${svg}</svg>
    <span class="ax top">▲ ${esc(th.y[0])}</span><span class="ax bottom">▼ ${esc(th.y[1])}</span>
    <span class="ax left">◀ ${esc(th.x[0])}</span><span class="ax right">${esc(th.x[1])} ▶</span>
    ${pins}${me}${star}
  </div>`;
}
function themeHeadHTML(th,tag){
  return `<div class="thead">
    <span class="theme-tag ${th.deep?"deep":""}">${th.deep?"🔥 DEEP":th.custom?"オリジナル":(tag||"お題")}</span>
    <div class="theme-t">${esc(th.t)}</div>
    <div class="axes"><span><b>横</b>${esc(th.x[0])} ⇔ ${esc(th.x[1])}</span><span><b>縦</b>${esc(th.y[0])} ⇔ ${esc(th.y[1])}</span></div>
  </div>`;
}
// ピンを置く・動かす（指でなぞると動く）
const DRAG = { on:false, pending:null };
function bindMap(id, pos, p, label, onEnd){
  const m=$(id); if(!m) return;
  const txt=$(id+"-txt");
  let down=false;
  const put=e=>{
    const r=m.getBoundingClientRect();
    pos.x=clamp(Math.round((e.clientX-r.left)/r.width*100));
    pos.y=clamp(Math.round((e.clientY-r.top)/r.height*100));
    pos.set=true;
    let pin=m.querySelector(".pin.me");
    if(!pin){ m.insertAdjacentHTML("beforeend",pinHTML(p,pos,"me",label)); pin=m.querySelector(".pin.me"); }
    pin.style.left=pos.x+"%"; pin.style.top=pos.y+"%";
    if(txt && _placeTh) txt.textContent=posText(pos,_placeTh);
  };
  m.addEventListener("pointerdown",e=>{ down=true; DRAG.on=true; try{ m.setPointerCapture(e.pointerId); }catch(_){} put(e); e.preventDefault(); });
  m.addEventListener("pointermove",e=>{ if(down) put(e); });
  const up=()=>{ if(!down) return; down=false; DRAG.on=false; onEnd(); if(DRAG.pending){ const f=DRAG.pending; DRAG.pending=null; f(); } };
  m.addEventListener("pointerup",up); m.addEventListener("pointercancel",up);
}
let _placeTh=null;
function placeHTML(th, pos, p, label, note){
  _placeTh=th;
  return `<div class="card">
    ${themeHeadHTML(th)}
    <p class="note">${note}</p>
    <div class="mapbox">${mapHTML(th,{edit:true,id:"pm",me:{p,pos,label}})}</div>
    <p class="postxt" id="pm-txt">${pos.set?esc(posText(pos,th)):"地図をタップしてね"}</p>
  </div>`;
}
// 結果の一覧（ズレと得点）
function resultRowsHTML(list, a, done){
  const rows=list.map(q=>({...q,j:judge(q.pos,a)}));
  if(done) rows.sort((u,v)=>u.j.d-v.j.d);
  return `<div class="card res">${rows.map(q=>`<div class="rrow ${done&&q.j.pt===5?"best":""}">${avaHTML(q.p)}<span class="rn">${esc(q.name)}</span>${done?`<span class="rd">ズレ ${q.j.d}</span><span class="rp ${q.j.pt?"":"zero"}">${q.j.name} ${q.j.pt}点</span>`:`<span class="rd muted">？</span>`}</div>`).join("")}</div>`;
}
// 結果発表の段階：0=ふせ, 1=みんなの予想, 2=横の答え, 3=縦の答え（★）
const REVEAL_STEPS = 3;
const revealLabel = (step,th) => [
  "📍 みんなの予想をオープン！",
  `↔ 横「${th.x[0]}⇔${th.x[1]}」の答えは…？`,
  `↕ 縦「${th.y[0]}⇔${th.y[1]}」の答えは…？`][step];
function revealMapHTML(th, qP, qName, answer, guesses, step){
  return mapHTML(th,{
    pins: step>=1 ? guesses.map(q=>({p:q.p,pos:q.pos,label:q.name,cls:step===1?"drop":""})) : [],
    answer, showX:step>=2, showY:step>=3, rings:step>=3, lines:step>=3,
    star: step>=3 ? {p:qP,label:qName} : null, starPop: true
  });
}

// ---- 画面パーツ ----
function bannerHTML(top, name, sub, p){
  return `<div class="qbanner"><small>${top}</small>${p?avaHTML(p,"bav"):""}<div class="qn">${esc(name)}<span>さん</span></div>${sub?`<div class="sub">${sub}</div>`:""}</div>`;
}
function customFormHTML(prev){
  prev = prev && prev.custom ? prev : {t:"",x:["",""],y:["",""]};
  return `<div class="card">
    <h2>✏️ オリジナルお題</h2>
    <input class="field" id="ct" maxlength="20" placeholder="お題の名前（例：休みの日）" value="${esc(prev.t)}">
    <p class="muted" style="margin:6px 0 4px">横の線</p>
    <div class="cus-row"><input class="field" id="cx0" maxlength="12" placeholder="左（例：朝型）" value="${esc(prev.x[0])}"><span>⇔</span><input class="field" id="cx1" maxlength="12" placeholder="右（例：夜型）" value="${esc(prev.x[1])}"></div>
    <p class="muted" style="margin:6px 0 4px">縦の線</p>
    <div class="cus-row"><input class="field" id="cy0" maxlength="12" placeholder="上（例：インドア）" value="${esc(prev.y[0])}"><span>⇔</span><input class="field" id="cy1" maxlength="12" placeholder="下（例：アウトドア）" value="${esc(prev.y[1])}"></div>
    <p class="muted" style="margin:4px 0 0">どちらのはしも「あるある」になる言葉にすると、もりあがります。</p>
  </div>
  <button class="btn" id="cok">このお題にする</button>
  <div class="gap"></div>
  <button class="btn ghost small" id="ccancel">やめる</button>`;
}
function readCustom(){
  const v=id=>$(id).value.trim();
  const t=v("ct"), x=[v("cx0"),v("cx1")], y=[v("cy0"),v("cy1")];
  if(!t){ toast("お題の名前を入れてね"); return null; }
  if([...x,...y].some(s=>!s)){ toast("線のはしを4つ全部入れてね"); return null; }
  if(new Set([...x,...y]).size!==4){ toast("同じ言葉があります"); return null; }
  return {t,x,y,custom:true,deep:false};
}
// list: [{id,name,p,score,plus?,note?}]
function ranked(list){
  const arr=list.slice().sort((a,b)=>b.score-a.score);
  let rank=0,prev=null; arr.forEach((p,k)=>{ if(p.score!==prev){rank=k+1;prev=p.score;} p.rank=rank; });
  return arr;
}
function scoreTableHTML(r){
  return `<table class="sc">${r.map(p=>`<tr class="${p.rank===1?"lead":""}"><td><span class="rkb ${p.rank<=3?"g"+p.rank:""}">${p.rank}</span>${avaHTML(p.p)}${esc(p.name)}${p.note?` <span class="muted">${p.note}</span>`:""}</td><td class="p">${p.score}<span style="font-size:13px">点</span> ${p.plus?`<small>+${p.plus}</small>`:""}</td></tr>`).join("")}</table>`;
}
function podiumHTML(r){
  const top=[1,0,2].map(k=>r[k]).filter(Boolean);
  return `<div class="hero" style="padding:16px 0 4px"><div class="logo" style="font-size:34px">🏆 最終結果</div></div>
  <div class="podium">${top.map(p=>`<div class="pod p${Math.min(p.rank,3)}"><div class="nm">${p.rank===1?"👑":""}${avaHTML(p.p,"pav")}<br>${esc(p.name)}</div><div class="blk">${p.rank}<small>${p.score}点</small></div></div>`).join("")}</div>
  <div class="card">${scoreTableHTML(r)}</div>`;
}
// 思い出の地図と、ちょっとした賞
// hist: [{q:主役のキー, theme, answer, avg}]  who(q) => {name,p}
function albumHTML(hist, who){
  if(!hist || !hist.length) return "";
  let awards="";
  const per={};
  hist.forEach(h=>{ if(h.avg==null) return; (per[h.q]=per[h.q]||[]).push(h.avg); });
  const avgs=Object.entries(per).map(([q,a])=>({q,v:a.reduce((s,x)=>s+x,0)/a.length}));
  if(avgs.length>=2){
    avgs.sort((a,b)=>a.v-b.v);
    const easy=avgs[0], hard=avgs[avgs.length-1];
    if(easy.v<hard.v){
      const e=who(easy.q), h=who(hard.q);
      awards=`<div class="card awards">
        <div class="aw">${avaHTML(e.p)}<div><small>🔍 いちばん わかりやすい人</small><b>${esc(e.name)}</b><span class="muted">みんなの予想とのズレ 平均${Math.round(easy.v)}</span></div></div>
        <div class="aw">${avaHTML(h.p)}<div><small>🌀 なぞの多い人</small><b>${esc(h.name)}</b><span class="muted">みんなの予想とのズレ 平均${Math.round(hard.v)}</span></div></div>
      </div>`;
    }
  }
  return `${awards}<div class="card"><h2>🗺️ 思い出の地図</h2><div class="album">${hist.map(h=>{ const w=who(h.q); return `<div class="alb">
    ${mapHTML(h.theme,{mini:true,answer:h.answer,star:{p:w.p,label:""}})}
    <div class="alb-t">${avaHTML(w.p)}<b>${esc(w.name)}</b><span>${esc(h.theme.t)}</span></div></div>`; }).join("")}</div></div>`;
}

// ===================== ホーム =====================
function viewHome(){
  scrollTop();
  app.innerHTML=`
  <div class="hero">
    ${ART.hero?`<img class="hero-img" src="${esc(ART.hero)}" alt="">`:`<div class="hero-map">${mapHTML({t:"",x:["",""],y:["",""]},{mini:true,pins:[{p:{ic:ICONS[0],col:1},pos:{x:30,y:35}},{p:{ic:ICONS[1%ICONS.length],col:2},pos:{x:62,y:70}},{p:{ic:ICONS[2%ICONS.length],col:5},pos:{x:72,y:28}}],answer:{x:66,y:34},star:{p:{ic:"⭐"}},rings:true})}</div>`}
    ${ART.logo?`<img class="logo-img" src="${esc(ART.logo)}" alt="じぶん地図">`:`<div class="logo">じぶん<span>地図</span></div>`}
    <div class="tag">あの人は、この地図のどこにいる？</div>
  </div>
  <button class="mode" id="mOnline"><span class="ic">${ART.online?`<img src="${esc(ART.online)}" alt="">`:"📱"}</span><div><b>みんなのスマホで</b><span>部屋を作って、URLを送って集まる（2〜${MAX_ONLINE}人）</span></div></button>
  <button class="mode" id="mPass"><span class="ic">${ART.pass?`<img src="${esc(ART.pass)}" alt="">`:"🤝"}</span><div><b>1台を回して遊ぶ</b><span>スマホ1台を手わたしで（2〜${MAX_PASS}人）</span></div></button>
  <button class="btn ghost" id="rules">あそびかた</button>`;
  $("mOnline").onclick=()=>viewOnlineEntry("");
  $("mPass").onclick=P.viewSetup;
  $("rules").onclick=showRules;
}

// =====================================================
//  1台を回して遊ぶモード
// =====================================================
const P = (()=>{
  const S = { names: store.get("jc_names",["",""]), pins: store.get("jc_pins",[]), kind: store.get("jc_kind","normal"), laps:1,
    players:[], round:0, totalRounds:0, deck:[], theme:null, answer:null, guesses:{}, order:[], gi:0, pos:{}, step:0, roundPts:{}, hist:[] };
  if(!Array.isArray(S.names)||S.names.length<2) S.names=["",""];
  if(!Array.isArray(S.pins)) S.pins=[];
  const fixPins=()=>{
    S.pins.length=Math.min(S.pins.length,S.names.length);
    for(let i=0;i<S.names.length;i++){
      const others=S.pins.filter((_,k)=>k!==i);
      const p=S.pins[i];
      if(!p || !ICONS.includes(p.ic) || others.some(o=>o&&o.ic===p.ic)) S.pins[i]={ic:pickFree(ICONS,others.map(o=>o&&o.ic)),col:(p&&p.col!=null)?p.col:i%COLS.length};
    }
  };
  const qIdx=()=>S.round % S.players.length;
  const qP=()=>S.players[qIdx()];
  const qName=()=>qP().name;
  const header=()=>`<div class="bar"><span class="race">第${S.round+1}ラウンド / 全${S.totalRounds}</span><button class="iconbtn" id="hrules">ルール</button></div>`;
  const bindHeader=()=>{ const h=$("hrules"); if(h) h.onclick=showRules; };

  function viewSetup(){
    scrollTop();
    fixPins();
    const rows=S.names.map((n,i)=>`
      <div class="player-row"><button class="avbtn" data-pi="${i}">${avaHTML(S.pins[i])}</button>
        <input data-i="${i}" maxlength="8" placeholder="プレイヤー${i+1}" value="${esc(n)}">
        ${S.names.length>2?`<button class="del" data-del="${i}">×</button>`:""}</div>`).join("");
    app.innerHTML=`
    <div class="bar"><span class="race">1台モード</span><button class="iconbtn" id="back">← もどる</button></div>
    <div class="card"><h2>プレイヤー</h2>${rows}
      <p class="muted" style="margin:0 0 8px">左のピンをタップすると、${PIN_WORD}と色を変えられます</p>
      ${S.names.length<MAX_PASS?`<button class="btn ghost small" id="add">＋ プレイヤーを追加</button>`:`<p class="muted center">最大${MAX_PASS}人です</p>`}</div>
    <div class="card"><h2>お題の種類</h2>${kindSegHTML(S.kind)}</div>
    <div class="card"><h2>何周する？</h2>
      <div class="seg">${[1,2,3].map(n=>`<button data-l="${n}" class="${S.laps===n?"on":""}">${n}周</button>`).join("")}</div>
      <p class="muted" style="margin:8px 0 0">1周 ＝ 全員が1回ずつ主役（${S.names.length*S.laps}ラウンド）</p></div>
    <button class="btn" id="start">スタート！</button>`;
    $("back").onclick=viewHome;
    app.querySelectorAll("input[data-i]").forEach(inp=>inp.oninput=()=>{S.names[+inp.dataset.i]=inp.value;});
    app.querySelectorAll("[data-del]").forEach(b=>b.onclick=()=>{S.names.splice(+b.dataset.del,1);S.pins.splice(+b.dataset.del,1);viewSetup();});
    app.querySelectorAll("[data-pi]").forEach(b=>b.onclick=()=>{
      const i=+b.dataset.pi, others=S.pins.filter((_,k)=>k!==i);
      showIconPicker(S.pins[i],others.map(o=>o.ic),others.map(o=>o.col),v=>{ S.pins[i]=v; store.set("jc_pins",S.pins); viewSetup(); });
    });
    const add=$("add"); if(add) add.onclick=()=>{S.names.push("");viewSetup(); const ins=app.querySelectorAll("input[data-i]"); ins[ins.length-1].focus();};
    app.querySelectorAll("[data-l]").forEach(b=>b.onclick=()=>{S.laps=+b.dataset.l;viewSetup();});
    app.querySelectorAll("[data-k]").forEach(b=>b.onclick=()=>{S.kind=b.dataset.k;store.set("jc_kind",S.kind);viewSetup();});
    $("start").onclick=()=>{
      const names=S.names.map((n,i)=>n.trim()||`プレイヤー${i+1}`);
      if(new Set(names).size!==names.length){ toast("同じ名前があります"); return; }
      S.names=names; store.set("jc_names",names); store.set("jc_pins",S.pins);
      S.players=names.map((n,i)=>({name:n,score:0,p:S.pins[i]}));
      S.round=0; S.totalRounds=names.length*S.laps; S.deck=shuffle(themeIds(S.kind)); S.hist=[];
      startRound();
    };
  }
  function drawTheme(){
    if(!S.deck.length) S.deck=shuffle(themeIds(S.kind));
    S.theme=themeById(S.deck.pop());
  }
  function startRound(){
    S.answer=null; S.guesses={}; S.pos={}; S.step=0; S.roundPts={};
    const q=qIdx(), n=S.players.length;
    S.order=[]; for(let k=1;k<n;k++) S.order.push((q+k)%n);
    S.gi=0; drawTheme();
    viewCover(q,true,viewTheme);
  }
  function viewCover(pi, isQ, next){
    scrollTop();
    const pl=S.players[pi];
    app.innerHTML=`${header()}
    <div class="cover">${avaHTML(pl.p,"huge")}
      <div class="who"><b>${esc(pl.name)}</b> さん</div>
      <p>${isQ?"今回の主役です。スマホを受け取ってね":`<b class="hl">${esc(qName())}さん</b> がどこにいるか<br>予想する番です`}<br>（ほかの人は画面を見ないでね）</p>
      <div class="gap"></div>
      <button class="btn gold" id="open">${esc(pl.name)}さんです　ひらく</button></div>`;
    bindHeader(); $("open").onclick=next;
  }
  function viewTheme(){
    scrollTop();
    app.innerHTML=`${header()}${bannerHTML("今回の主役",qName(),"お題を決めてね",qP().p)}
    <div class="card">${themeHeadHTML(S.theme,"今回のお題")}<div class="mapbox">${mapHTML(S.theme)}</div></div>
    <button class="btn" id="ok">このお題で決める</button><div class="gap"></div>
    <div class="row"><button class="btn ghost small" id="redraw">🔄 引き直す</button><button class="btn ghost small" id="custom">✏️ 自分で作る</button></div>`;
    bindHeader();
    $("ok").onclick=()=>{ S.pos={}; viewPlace(qIdx(),true); };
    $("redraw").onclick=()=>{ drawTheme(); viewTheme(); };
    $("custom").onclick=viewCustom;
  }
  function viewCustom(){
    scrollTop();
    app.innerHTML=header()+customFormHTML(S.theme);
    bindHeader();
    $("ccancel").onclick=viewTheme;
    $("cok").onclick=()=>{ const t=readCustom(); if(t){ S.theme=t; viewTheme(); } };
  }
  function viewPlace(pi, isQ){
    scrollTop();
    const pl=S.players[pi];
    app.innerHTML=`${header()}
    ${isQ?bannerHTML("主役",qName(),"自分のほんとうの場所にピンを置いてね",qP().p):bannerHTML("この人はどこにいる？",qName(),`予想する人：${avaHTML(pl.p)}${esc(pl.name)}さん`,qP().p)}
    ${placeHTML(S.theme,S.pos,pl.p,isQ?"":pl.name,isQ?"地図をタップして、自分がいる場所にピンを置こう。指でなぞると動かせます。":`<b>${esc(qName())}</b>さんは、どのへんにいると思う？ 地図をタップしてピンを置こう。`)}
    <div class="sticky-btn"><button class="btn" id="ok" ${S.pos.set?"":"disabled"}>${isQ?"ここに決定！":"この予想で勝負！"}</button></div>`;
    bindHeader();
    bindMap("pm",S.pos,pl.p,isQ?"":pl.name,()=>{ $("ok").disabled=!S.pos.set; });
    $("ok").onclick=()=>{
      if(!S.pos.set) return;
      const v={x:S.pos.x,y:S.pos.y};
      if(isQ) S.answer=v; else { S.guesses[pi]=v; S.gi++; }
      S.pos={};
      if(S.gi<S.order.length) viewHandoff(S.order[S.gi]);
      else { S.step=0; scrollTop(); viewReveal(); }
    };
  }
  function viewHandoff(pi){
    scrollTop();
    const pl=S.players[pi];
    app.innerHTML=`${header()}
    <div class="cover"><div class="who">決まりました！</div>${avaHTML(pl.p,"huge")}
      <p>画面をかくして、<br><b style="font-size:20px">${esc(pl.name)}</b> さんにわたしてね</p>
      <div class="gap"></div><button class="btn gold" id="open">わたした！</button></div>`;
    bindHeader();
    $("open").onclick=()=>viewCover(pi,false,()=>{ S.pos={}; viewPlace(pi,false); });
  }
  function viewReveal(){
    const step=S.step, done=step>=REVEAL_STEPS;
    const guesses=S.order.map(pi=>({p:S.players[pi].p,name:S.players[pi].name,pos:S.guesses[pi]}));
    app.innerHTML=`${header()}
    ${step===0?bannerHTML("結果発表！",qName(),"はどこにいる…？",qP().p):""}
    <div class="card">${themeHeadHTML(S.theme)}<div class="mapbox">${revealMapHTML(S.theme,qP().p,qName(),S.answer,guesses,step)}</div>
      ${step>=REVEAL_STEPS?`<p class="postxt">${avaHTML(qP().p)}${esc(qName())}さんは ${esc(posText(S.answer,S.theme))}</p>`:""}</div>
    ${step>=1?resultRowsHTML(guesses,S.answer,done):""}
    <div class="sticky-btn">${done?`<button class="btn" id="next">得点を見る</button>`:`<button class="btn ${step>=1?"gold":""}" id="next">${revealLabel(step,S.theme)}</button>`}</div>`;
    bindHeader();
    if(done){
      let best=0;
      S.order.forEach(pi=>{ const j=judge(S.guesses[pi],S.answer); S.roundPts[pi]=j.pt; best=Math.max(best,j.pt); });
      S.roundPts[qIdx()]=bonusOf(guesses.map(g=>g.pos),S.answer);
      if(best===5) confetti();
      $("next").onclick=()=>{
        Object.entries(S.roundPts).forEach(([pi,pt])=>S.players[pi].score+=pt);
        const ds=guesses.map(g=>dist(g.pos,S.answer));
        S.hist.push({q:qIdx(),theme:S.theme,answer:S.answer,avg:ds.length?ds.reduce((a,b)=>a+b,0)/ds.length:null});
        viewScore();
      };
    } else {
      $("next").onclick=()=>{ const y=window.scrollY; S.step++; viewReveal(); window.scrollTo(0,y); };
    }
  }
  function viewScore(){
    scrollTop();
    const last=S.round+1>=S.totalRounds;
    const nx=S.players[(S.round+1)%S.players.length];
    const r=ranked(S.players.map((p,i)=>({name:p.name,p:p.p,score:p.score,plus:S.roundPts[i],note:i===qIdx()?"(主役ボーナス)":""})));
    app.innerHTML=`${header()}
    <div class="card"><h2>📋 第${S.round+1}ラウンド 終了</h2>${scoreTableHTML(r)}</div>
    ${last?`<button class="btn gold" id="next">🏆 最終結果へ</button>`:
      `<p class="center nextq">次の主役は <span>${avaHTML(nx.p)}${esc(nx.name)}</span> さん</p>
       <button class="btn" id="next">次のラウンドへ</button>`}`;
    bindHeader();
    $("next").onclick=()=>{ if(last) viewFinal(); else { S.round++; startRound(); } };
  }
  function viewFinal(){
    scrollTop();
    app.innerHTML=`${podiumHTML(ranked(S.players.map(p=>({name:p.name,p:p.p,score:p.score}))))}
    ${albumHTML(S.hist,q=>S.players[q])}
    <button class="btn" id="again">同じメンバーでもう一回</button><div class="gap"></div>
    <button class="btn ghost" id="home">タイトルへ</button>`;
    confetti();
    $("again").onclick=()=>{ S.players.forEach(p=>p.score=0); S.round=0; S.hist=[]; S.deck=shuffle(themeIds(S.kind)); startRound(); };
    $("home").onclick=viewHome;
  }
  return { viewSetup };
})();

// =====================================================
//  みんなのスマホで遊ぶモード
// =====================================================
function setPath(o,path,v){
  const ks=path.split("/"); let cur=o;
  for(let i=0;i<ks.length-1;i++){ if(cur[ks[i]]==null||typeof cur[ks[i]]!=="object") cur[ks[i]]={}; cur=cur[ks[i]]; }
  const last=ks[ks.length-1];
  if(v===null||v===undefined) delete cur[last]; else cur[last]=JSON.parse(JSON.stringify(v));
}
function makeBackend(){
  const c=window.FIREBASE_CONFIG||{};
  if(c.databaseURL && window.firebase){
    try{
      firebase.initializeApp(c);
      const db=firebase.database();
      return {
        demo:false,
        async get(id){ const s=await db.ref("rooms/"+id).get(); return s.val(); },
        set(id,v){ return db.ref("rooms/"+id).set(v); },
        update(id,p){ return db.ref("rooms/"+id).update(p); },
        listen(id,cb){ const r=db.ref("rooms/"+id); const h=s=>cb(s.val()); r.on("value",h); return ()=>r.off("value",h); },
        presence(id,pid){
          const con=db.ref(".info/connected"); const me=db.ref(`rooms/${id}/players/${pid}/online`);
          const h=s=>{ if(s.val()===true){ me.onDisconnect().set(false); me.set(true); } };
          con.on("value",h);
          return ()=>{ con.off("value",h); me.onDisconnect().cancel(); };
        }
      };
    }catch(e){ console.error(e); }
  }
  // ---- デモモード（同じブラウザのタブ同士） ----
  const subs={}; const key=id=>"jc_room_"+id;
  const read=id=>store.get(key(id),null);
  const fire=id=>(subs[id]||[]).forEach(cb=>cb(read(id)));
  const bc=("BroadcastChannel" in window)?new BroadcastChannel("jibunchizu"):null;
  if(bc) bc.onmessage=e=>fire(e.data);
  else window.addEventListener("storage",e=>{ if(e.key&&e.key.startsWith("jc_room_")) fire(e.key.slice(8)); });
  const write=(id,v)=>{ if(v===null) localStorage.removeItem(key(id)); else store.set(key(id),v); if(bc) bc.postMessage(id); fire(id); };
  return {
    demo:true,
    async get(id){ return read(id); },
    async set(id,v){ write(id,v); },
    async update(id,p){ const o=read(id); if(!o) return; for(const [k,v] of Object.entries(p)) setPath(o,k,v); write(id,o); },
    listen(id,cb){ (subs[id]=subs[id]||[]).push(cb); setTimeout(()=>cb(read(id)),0); return ()=>{ subs[id]=(subs[id]||[]).filter(x=>x!==cb); }; },
    presence(id,pid){
      const mark=v=>{ const o=read(id); if(o&&o.players&&o.players[pid]){ o.players[pid].online=v; write(id,o); } };
      mark(true); const off=()=>mark(false);
      window.addEventListener("pagehide",off);
      return ()=>window.removeEventListener("pagehide",off);
    }
  };
}

const O = { be:null, id:null, pid:null, room:null, unsub:null, unpres:null, lastHTML:"", lastKey:"",
  L:{ roundKey:"", stage:"theme", draft:null, pos:{}, gpos:{}, gKey:"", editing:false, advKey:"", confKey:"" } };

const genId = (n,chars) => Array.from({length:n},()=>chars[Math.floor(Math.random()*chars.length)]).join("");
const CODE_CHARS="ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

function viewOnlineEntry(prefill){
  scrollTop();
  if(!O.be) O.be=makeBackend();
  const name=store.get("jc_name","");
  app.innerHTML=`
  <div class="bar"><span class="race">みんなのスマホで</span><button class="iconbtn" id="back">← もどる</button></div>
  ${navigator.onLine===false?`<div class="demo-note">📵 いまはネットにつながっていません。みんなのスマホで遊ぶにはネットが必要です。電波がないときは「1台を回して遊ぶ」で遊べます。</div>`:""}
  ${O.be.demo?`<div class="demo-note">⚠️ いまは<b>おためしモード</b>です（オンラインの設定がまだです）。同じブラウザの別タブ同士でだけ遊べます。</div>`:""}
  <div class="card">
    <h2>あなたの名前</h2>
    <input class="field" id="nm" maxlength="8" placeholder="なまえ" value="${esc(name)}" style="font-size:20px;font-weight:900">
  </div>
  ${prefill?`
  <div class="card center">
    <p class="muted" style="margin:0">招待された部屋</p>
    <div class="code-big">${esc(prefill)}</div>
    <button class="btn" id="join">この部屋に入る</button>
  </div>
  <button class="btn ghost small" id="other">べつの部屋にする</button>`:`
  <button class="btn" id="create">🏠 部屋を作る</button>
  <div class="gap"></div>
  <div class="card">
    <h2>部屋に入る</h2>
    <input class="field code-input" id="code" maxlength="4" placeholder="ABCD" autocomplete="off">
    <button class="btn gold" id="join">入る</button>
  </div>`}`;
  $("back").onclick=()=>{ history.replaceState(null,"",location.pathname); viewHome(); };
  const getName=()=>{ const n=$("nm").value.trim(); if(!n){ toast("名前を入れてね"); $("nm").focus(); return null; } store.set("jc_name",n); return n; };
  if(prefill){
    $("join").onclick=()=>{ const n=getName(); if(n) joinRoom(prefill,n); };
    $("other").onclick=()=>{ history.replaceState(null,"",location.pathname); viewOnlineEntry(""); };
  } else {
    $("create").onclick=()=>{ const n=getName(); if(n) createRoom(n); };
    $("join").onclick=()=>{ const n=getName(); if(!n) return; const c=$("code").value.trim().toUpperCase(); if(c.length<4){ toast("4文字の部屋番号を入れてね"); return; } joinRoom(c,n); };
  }
}

// 端末（タブ）ごとのプレイヤーID。再読みこみしても同じIDで入りなおせる
function myPid(id){
  const k="jc_pid_"+id;
  try{ let v=sessionStorage.getItem(k); if(!v){ v=genId(10,"abcdefghijkmnopqrstuvwxyz23456789"); sessionStorage.setItem(k,v); } return v; }
  catch(e){ O._pids=O._pids||{}; return O._pids[id]=O._pids[id]||genId(10,"abcdefghijkmnopqrstuvwxyz23456789"); }
}
function setPid(id,pid){ try{ sessionStorage.setItem("jc_pid_"+id,pid); }catch(e){ O._pids=O._pids||{}; O._pids[id]=pid; } }
const myPin = () => store.get("jc_pin",null);
function freshPin(ps,excludePid){
  const others=Object.entries(ps||{}).filter(([k,p])=>k!==excludePid&&p.online!==false).map(([k,p])=>p);
  const usedIc=others.map(p=>p.ic), usedCol=others.map(p=>+p.col);
  const saved=myPin();
  const ic = saved && ICONS.includes(saved.ic) && !usedIc.includes(saved.ic) ? saved.ic : pickFree(ICONS,usedIc);
  const col = saved && !usedCol.includes(+saved.col) ? +saved.col : pickFree(COLS.map((_,i)=>i),usedCol);
  return {ic,col};
}

async function createRoom(name){
  try{
    let id=""; for(let i=0;i<6;i++){ id=genId(4,CODE_CHARS); if(!(await O.be.get(id))) break; }
    const pid=myPid(id);
    await O.be.set(id,{
      createdAt:Date.now(), host:pid, settings:{laps:1,kind:store.get("jc_kind","normal")},
      players:{[pid]:{name,...freshPin({},pid),joinedAt:Date.now(),online:true}},
      state:{phase:"lobby"}
    });
    enterRoom(id);
  }catch(e){ console.error(e); toast("部屋を作れませんでした"); }
}
async function joinRoom(id,name){
  try{
    const room=await O.be.get(id);
    if(!room){ toast("部屋が見つかりません"); return; }
    let pid=myPid(id);
    const ps=room.players||{};
    // 同じ名前でおやすみ中の人がいたら、その人として入りなおす
    const same=Object.entries(ps).find(([k,p])=>k!==pid&&p.name===name);
    if(same){
      if(same[1].online===false || await askYesNo(`「${esc(name)}」さんは、もう部屋にいることになっています。<br>あなたですか？`,"はい、入りなおす","いいえ、名前を変える")){
        pid=same[0]; setPid(id,pid);
      } else return;
    }
    if(!ps[pid] && Object.keys(ps).length>=MAX_ONLINE){ toast(`満員です（${MAX_ONLINE}人まで）`); return; }
    const patch={};
    if(ps[pid]){ patch[`players/${pid}/name`]=name; patch[`players/${pid}/online`]=true; if(!ps[pid].ic){ const f=freshPin(ps,pid); patch[`players/${pid}/ic`]=f.ic; patch[`players/${pid}/col`]=f.col; } }
    else patch[`players/${pid}`]={name,...freshPin(ps,pid),joinedAt:Date.now(),online:true};
    await O.be.update(id,patch);
    enterRoom(id);
    if(inGame(room)) await joinGame();
  }catch(e){ console.error(e); toast("部屋に入れませんでした"); }
}
async function joinGame(){
  const R=await O.be.get(O.id); if(!R) return;
  const s=ST(R), pid=O.pid;
  if(!inGame(R) || (s.order||[]).includes(pid)) return;
  const laps=(R.settings&&R.settings.laps)||1;
  const order=(s.order||[]).concat(pid);
  const qList=qListOf(s).slice(); for(let l=0;l<laps;l++) qList.push(pid);
  const patch={"state/order":order,"state/qList":qList,"state/total":qList.length};
  if(!(R.scores&&R.scores[pid])) patch[`scores/${pid}`]=0;
  await O.be.update(O.id,patch);
  toast("ゲームに参加しました！");
}
function enterRoom(id){
  O.id=id; O.pid=myPid(id); O.lastHTML=""; O.lastKey="";
  history.replaceState(null,"","?room="+id);
  if(O.unsub) O.unsub(); if(O.unpres) O.unpres();
  O.unsub=O.be.listen(id,room=>{ O.room=room; renderOnline(); });
  O.unpres=O.be.presence(id,O.pid);
}
function leaveRoom(){
  const R=O.room, id=O.id, pid=O.pid;
  if(O.unsub) O.unsub(); if(O.unpres) O.unpres(); O.unsub=O.unpres=null;
  if(R && R.players){
    const patch={[`players/${pid}`]:null};
    if(R.host===pid){
      const next=onlinePlayers(R).find(p=>p.id!==pid);
      if(next) patch.host=next.id;
    }
    const others=Object.keys(R.players).filter(k=>k!==pid);
    if(others.length===0) O.be.set(id,null); else O.be.update(id,patch);
  }
  O.id=null; O.room=null;
  history.replaceState(null,"",location.pathname);
  viewOnlineEntry("");
}

// はい／いいえを聞く小さな画面
function askYesNo(html,yes,no){
  return new Promise(res=>{
    const bg=document.createElement("div"); bg.className="modal-bg";
    bg.innerHTML=`<div class="modal"><p style="font-weight:900;font-size:17px;line-height:1.6;margin:0 0 14px">${html}</p>
      <button class="btn" id="ynYes">${yes}</button><div class="gap"></div><button class="btn ghost" id="ynNo">${no}</button></div>`;
    document.body.appendChild(bg);
    bg.querySelector("#ynYes").onclick=()=>{ bg.remove(); res(true); };
    bg.querySelector("#ynNo").onclick=()=>{ bg.remove(); res(false); };
  });
}

// ---- 部屋データのヘルパー ----
const allPlayers = R => Object.entries(R.players||{}).map(([id,p])=>({id,...p})).sort((a,b)=>a.joinedAt-b.joinedAt);
const onlinePlayers = R => allPlayers(R).filter(p=>p.online!==false);
const nameOf = (R,pid) => (R.players&&R.players[pid]&&R.players[pid].name) || "（退出した人）";
const pinOf = (R,pid) => { const p=R.players&&R.players[pid]; return p?{ic:p.ic||"🐶",col:+p.col||0}:{ic:"👤",col:9}; };
const isOnline = (R,pid) => !!(R.players&&R.players[pid]&&R.players[pid].online!==false);
const ST = R => R.state||{phase:"lobby"};
const qListOf = s => s.qList || (s.order ? Array.from({length:s.total||s.order.length},(_,r)=>s.order[r % s.order.length]) : []);
const qPidOf = R => { const s=ST(R); return qListOf(s)[s.round] || null; };
const inGame = R => { const p=ST(R).phase; return p && p!=="lobby" && p!=="final"; };
const guessersOf = R => { const s=ST(R), q=qPidOf(R); return (s.order||[]).filter(p=>p!==q); };
const histOf = s => Array.isArray(s.hist) ? s.hist : Object.values(s.hist||{});

function onlineHeader(R){
  const s=ST(R);
  const left = s.phase==="lobby" ? "ロビー" : s.phase==="final" ? "最終結果" : `第${s.round+1}ラウンド / 全${s.total}`;
  return `<div class="bar"><span class="race">${left}<span class="online-badge">部屋 ${esc(O.id)}</span>${s.phase!=="lobby"&&s.kind==="deep"?`<span class="online-badge deep">🔥 DEEP</span>`:""}</span><button class="iconbtn" id="hrules">ルール</button></div>`;
}
function scoreList(R, withPlus){
  const s=ST(R), sc=R.scores||{}, last=s.last||{}, q=qPidOf(R);
  return ranked((s.order||[]).map(pid=>({id:pid,name:nameOf(R,pid),p:pinOf(R,pid),score:sc[pid]||0,plus:withPlus?last[pid]:0,note:withPlus&&pid===q?"(主役ボーナス)":(!isOnline(R,pid)?"(おやすみ)":"")})));
}

function renderOnline(){
  if(DRAG.on){ DRAG.pending=renderOnline; return; } // ピンを動かしている間は書きかえない
  const R=O.room;
  if(!R){ app.innerHTML=`<div class="card center"><h2>部屋がなくなりました</h2><button class="btn" id="bk">もどる</button></div>`; $("bk").onclick=()=>{ if(O.unsub) O.unsub(); O.unsub=null; history.replaceState(null,"",location.pathname); viewOnlineEntry(""); }; return; }
  if(!R.players||!R.players[O.pid]){ if(O.unsub) O.unsub(); if(O.unpres) O.unpres(); O.unsub=O.unpres=null; toast("部屋から出ました"); history.replaceState(null,"",location.pathname); viewOnlineEntry(""); return; }
  const s=ST(R);
  const key=`${s.phase}|${s.round??""}`;
  if(O.L.editing && key===O.lastKey) return; // オリジナルお題の入力中は書きかえない
  autoAdvance(R);
  let v;
  switch(s.phase){
    case "answer": v=vAnswer(R); break;
    case "guess":  v=vGuess(R); break;
    case "reveal": v=vReveal(R); break;
    case "score":  v=vScore(R); break;
    case "final":  v=vFinal(R); break;
    default:       v=vLobby(R);
  }
  const outside = inGame(R) && !(s.order||[]).includes(O.pid);
  const html=onlineHeader(R)+(outside?`<div class="card center" style="border:3px solid var(--gold)"><p style="margin:0 0 10px;font-weight:900">いまは見ているだけになっています</p><button class="btn gold" id="joinGame">このゲームに参加する</button></div>`:"")+v.html;
  const cmp=html;
  if(cmp===O.lastHTML && key===O.lastKey) return;
  const sameScreen = key===O.lastKey;
  const y=window.scrollY;
  app.innerHTML=html; O.lastHTML=cmp; O.lastKey=key;
  if(sameScreen) window.scrollTo(0,y); else scrollTop();
  const h=$("hrules"); if(h) h.onclick=showRules;
  const jg=$("joinGame"); if(jg) jg.onclick=()=>{ jg.disabled=true; joinGame(); };
  if(v.bind) v.bind();
}
function rerender(){ O.lastHTML=""; renderOnline(); }

// 全員の予想がそろったら結果発表へ（主役かホストの端末が進める）
function autoAdvance(R){
  const s=ST(R);
  if(s.phase!=="guess") return;
  if(!(qPidOf(R)===O.pid || R.host===O.pid)) return;
  const need=guessersOf(R).filter(p=>isOnline(R,p));
  const g=R.guesses||{};
  const k=`${s.gameId}-${s.round}`;
  if(need.length && need.every(p=>g[p]) && O.L.advKey!==k){
    O.L.advKey=k;
    setTimeout(()=>O.be.update(O.id,{"state/phase":"reveal","state/step":0}),0);
  }
}

// ---- ロビー ----
function vLobby(R){
  const ps=allPlayers(R), host=R.host===O.pid, laps=(R.settings&&R.settings.laps)||1, kind=(R.settings&&R.settings.kind)||"normal";
  const url=location.origin+location.pathname+"?room="+O.id;
  const hostOff=!isOnline(R,R.host);
  return { html:`
  <div class="card center">
    <p class="muted" style="margin:0">部屋番号</p>
    <div class="code-big">${esc(O.id)}</div>
    <div class="share"><input id="url" readonly value="${esc(url)}"><button class="btn small gold" id="copy">コピー</button></div>
    <p class="muted" style="margin:8px 0 0">このURLをみんなに送ってね</p>
  </div>
  <div class="card">
    <h2>参加者（${ps.length}人）</h2>
    <ul class="plist">${ps.map(p=>`<li class="${p.online===false?"off":""}"><span class="dot"></span>${p.id===O.pid?`<button class="avbtn" id="mypin">${avaHTML(pinOf(R,p.id))}</button>`:avaHTML(pinOf(R,p.id))}${R.host===p.id?"👑":""}${esc(p.name)}${p.id===O.pid?`<span class="tag me">あなた</span>`:p.online===false?`<span class="tag">おやすみ</span>${host?`<button class="kick" data-kick="${p.id}">外す</button>`:""}`:""}</li>`).join("")}</ul>
    <p class="muted" style="margin:8px 0 0">自分のピンをタップすると、${PIN_WORD}と色を変えられます</p>
  </div>
  ${host?`
  <div class="card"><h2>お題の種類</h2>${kindSegHTML(kind)}</div>
  <div class="card"><h2>何周する？</h2>
    <div class="seg">${[1,2,3].map(n=>`<button data-l="${n}" class="${laps===n?"on":""}">${n}周</button>`).join("")}</div>
    <p class="muted" style="margin:8px 0 0">1周 ＝ 全員が1回ずつ主役（${ps.length*laps}ラウンド）</p></div>
  <button class="btn" id="start" ${ps.length<2?"disabled":""}>${ps.length<2?"あと1人以上まってね":"スタート！"}</button>`:`
  <div class="ctrl-wait">👑 ${esc(nameOf(R,R.host))}さんがスタートするのを待ってね<br>（お題：${kindLabel(kind)}・${laps}周）</div>
  ${hostOff?`<div class="gap"></div><button class="btn gold small" id="takeover">ホストを引きつぐ</button>`:""}`}
  <div class="gap"></div><button class="btn ghost small" id="leave">部屋を出る</button>`,
  bind(){
    $("copy").onclick=async()=>{ try{ await navigator.clipboard.writeText(url); toast("コピーしました"); }catch(e){ $("url").select(); toast("長押しでコピーしてね"); } };
    $("leave").onclick=leaveRoom;
    $("mypin").onclick=()=>{
      const others=onlinePlayers(R).filter(p=>p.id!==O.pid);
      showIconPicker(pinOf(R,O.pid),others.map(p=>p.ic),others.map(p=>+p.col),v=>{ store.set("jc_pin",v); O.be.update(O.id,{[`players/${O.pid}/ic`]:v.ic,[`players/${O.pid}/col`]:v.col}); });
    };
    const t=$("takeover"); if(t) t.onclick=()=>O.be.update(O.id,{host:O.pid});
    if(host){
      app.querySelectorAll("[data-l]").forEach(b=>b.onclick=()=>O.be.update(O.id,{"settings/laps":+b.dataset.l}));
      app.querySelectorAll("[data-kick]").forEach(b=>b.onclick=()=>O.be.update(O.id,{[`players/${b.dataset.kick}`]:null}));
      app.querySelectorAll("[data-k]").forEach(b=>b.onclick=()=>{ store.set("jc_kind",b.dataset.k); O.be.update(O.id,{"settings/kind":b.dataset.k}); });
      $("start").onclick=()=>{
        // スマホの画面が消えて「おやすみ」になっている人も、部屋にいる人は全員入れる
        const order=allPlayers(R).map(p=>p.id);
        if(order.length<2) return;
        const scores={}; order.forEach(p=>scores[p]=0);
        const qList=[]; for(let l=0;l<laps;l++) qList.push(...order);
        O.be.update(O.id,{
          state:{phase:"answer",round:0,total:qList.length,order,qList,used:[],kind,gameId:Date.now()},
          scores, answer:null, guesses:null
        });
      };
    }
  }};
}

function drawOnlineTheme(R){
  const s=ST(R), used=s.used||[], all=themeIds(s.kind||"normal");
  let pool=all.filter(i=>!used.includes(i));
  if(O.L.draft && !O.L.draft.custom) pool=pool.filter(i=>i!==O.L.draft.id);
  if(!pool.length) pool=all;
  return themeById(pool[Math.floor(Math.random()*pool.length)]);
}
function nextRound(R){
  const s=ST(R), r=s.round+1;
  if(r>=s.total) O.be.update(O.id,{"state/phase":"final"});
  else O.be.update(O.id,{"state/phase":"answer","state/round":r,"state/theme":null,"state/step":null,"state/last":null,answer:null,guesses:null});
}
const cleanTheme = t => ({t:t.t,x:t.x.slice(),y:t.y.slice(),custom:!!t.custom,deep:!!t.deep});

// ---- 主役が自分の場所を決める ----
function vAnswer(R){
  const s=ST(R), q=qPidOf(R), qn=nameOf(R,q);
  if(q!==O.pid){
    const host=R.host===O.pid, qOff=!isOnline(R,q);
    return { html:`
    ${bannerHTML("今回の主役",qn,"お題を選んで、自分の場所を考えています",pinOf(R,q))}
    <div class="card wait"><span class="em">🧭</span><p>${esc(qn)}さんが決めるのを待ってね</p></div>
    <div class="card"><h2>いまの得点</h2>${scoreTableHTML(scoreList(R,false))}</div>
    ${host&&qOff?`<button class="btn ghost small" id="skip">${esc(qn)}さんがいないので とばす</button>`:""}`,
    bind(){ const b=$("skip"); if(b) b.onclick=()=>nextRound(R); } };
  }
  // 自分が主役
  const rk=`${s.gameId}-${s.round}`;
  if(O.L.roundKey!==rk){ O.L.roundKey=rk; O.L.stage="theme"; O.L.pos={}; O.L.draft=drawOnlineTheme(R); O.L.editing=false; }
  const L=O.L, me=pinOf(R,O.pid);
  if(L.stage==="custom"){
    L.editing=true;
    return { html: customFormHTML(L.draft), bind(){
      $("ccancel").onclick=()=>{ L.editing=false; L.stage="theme"; rerender(); };
      $("cok").onclick=()=>{ const t=readCustom(); if(t){ L.draft=t; L.editing=false; L.stage="theme"; rerender(); } };
    }};
  }
  if(L.stage==="place"){
    return { html:`
    ${bannerHTML("主役",qn,"自分のほんとうの場所にピンを置いてね",me)}
    ${placeHTML(L.draft,L.pos,me,"","地図をタップして、自分がいる場所にピンを置こう。指でなぞると動かせます。（ほかの人には見えません）")}
    <button class="btn ghost small" id="bk">お題にもどる</button><div class="gap"></div>
    <div class="sticky-btn"><button class="btn" id="ok" ${L.pos.set?"":"disabled"}>ここに決定！</button></div>`,
    bind(){
      bindMap("pm",L.pos,me,"",()=>{ $("ok").disabled=!L.pos.set; });
      $("bk").onclick=()=>{ L.stage="theme"; rerender(); };
      $("ok").onclick=()=>{
        if(!L.pos.set) return;
        const used=(s.used||[]).slice(); if(!L.draft.custom) used.push(L.draft.id);
        O.be.update(O.id,{"state/theme":cleanTheme(L.draft),answer:{x:L.pos.x,y:L.pos.y},"state/used":used,"state/phase":"guess",guesses:null});
      };
    }};
  }
  return { html:`
  ${bannerHTML("今回の主役はあなた",qn,"お題を決めてね",me)}
  <div class="card">${themeHeadHTML(L.draft,"今回のお題")}<div class="mapbox">${mapHTML(L.draft)}</div></div>
  <button class="btn" id="ok">このお題で決める</button><div class="gap"></div>
  <div class="row"><button class="btn ghost small" id="redraw">🔄 引き直す</button><button class="btn ghost small" id="custom">✏️ 自分で作る</button></div>`,
  bind(){
    $("ok").onclick=()=>{ L.pos={}; L.stage="place"; rerender(); scrollTop(); };
    $("redraw").onclick=()=>{ L.draft=drawOnlineTheme(R); rerender(); };
    $("custom").onclick=()=>{ L.stage="custom"; rerender(); };
  }};
}

// ---- みんなが予想する ----
function vGuess(R){
  const s=ST(R), q=qPidOf(R), qn=nameOf(R,q), g=R.guesses||{};
  const guessers=guessersOf(R);
  const me=O.pid, myP=pinOf(R,me);
  const gk=`${s.gameId}-${s.round}`;
  if(O.L.gKey!==gk){ O.L.gKey=gk; O.L.gpos={}; }
  if(guessers.includes(me) && !g[me]){
    const pos=O.L.gpos;
    return { html:`
    ${bannerHTML("この人はどこにいる？",qn,`予想する人：${avaHTML(myP)}${esc(nameOf(R,me))}さん（あなた）`,pinOf(R,q))}
    ${placeHTML(s.theme,pos,myP,nameOf(R,me),`<b>${esc(qn)}</b>さんは、どのへんにいると思う？ 地図をタップしてピンを置こう。`)}
    <div class="sticky-btn"><button class="btn" id="ok" ${pos.set?"":"disabled"}>この予想で勝負！</button></div>`,
    bind(){
      bindMap("pm",pos,myP,nameOf(R,me),()=>{ $("ok").disabled=!pos.set; });
      $("ok").onclick=()=>{ if(!pos.set) return; O.be.update(O.id,{[`guesses/${me}`]:{x:pos.x,y:pos.y}}); };
    }};
  }
  const done=guessers.filter(p=>g[p]).length;
  const canForce=(R.host===me||q===me) && done>0;
  const who = q===me ? "あなたの場所を、みんなが予想中…" : g[me] ? "予想を出しました！ほかの人を待ってね" : "観戦中です";
  let peek="";
  if(q===me && R.answer) peek=`<div class="card"><p class="muted" style="margin:0 0 6px">あなたが置いた場所（みんなには見えていません）</p><div class="mapbox">${mapHTML(s.theme,{me:{p:myP,pos:{...R.answer,set:true}}})}</div></div>`;
  else if(g[me]) peek=`<div class="card"><p class="muted" style="margin:0 0 6px">あなたの予想</p><div class="mapbox">${mapHTML(s.theme,{me:{p:myP,pos:{...g[me],set:true},label:nameOf(R,me)}})}</div></div>`;
  return { html:`
  ${bannerHTML("今回の主役",qn,`お題：${esc(s.theme.t)}`,pinOf(R,q))}
  <div class="card wait"><span class="em">📍</span><p>${who}</p><p class="muted">${done} / ${guessers.length} 人が予想ずみ</p></div>
  <div class="card"><ul class="plist">${guessers.map(p=>`<li class="${isOnline(R,p)?"":"off"}"><span class="dot"></span>${avaHTML(pinOf(R,p))}${esc(nameOf(R,p))}${g[p]?`<span class="tag ok">✅ 予想ずみ</span>`:isOnline(R,p)?`<span class="tag">⏳ 考え中</span>`:`<span class="tag">おやすみ</span>`}</li>`).join("")}</ul></div>
  ${peek}
  ${canForce&&done<guessers.length?`<button class="btn ghost small" id="force">待たずに結果発表へ</button>`:""}`,
  bind(){ const f=$("force"); if(f) f.onclick=()=>O.be.update(O.id,{"state/phase":"reveal","state/step":0}); } };
}

// ---- 結果発表 ----
function controllerOf(R){ const q=qPidOf(R); return isOnline(R,q)?q:R.host; }
function vReveal(R){
  const s=ST(R), q=qPidOf(R), qn=nameOf(R,q), g=R.guesses||{}, answer=R.answer||{x:50,y:50};
  const step=s.step||0, done=step>=REVEAL_STEPS;
  const players=guessersOf(R).filter(p=>g[p]);
  const guesses=players.map(p=>({p:pinOf(R,p),name:nameOf(R,p)+(p===O.pid?"（あなた）":""),pos:g[p]}));
  const ctrl=controllerOf(R)===O.pid;
  if(done){
    const best=Math.max(0,...guesses.map(x=>judge(x.pos,answer).pt));
    const ck=`${s.gameId}-${s.round}`;
    if(best===5 && O.L.confKey!==ck){ O.L.confKey=ck; setTimeout(confetti,100); }
  }
  let btn;
  if(ctrl) btn = done?`<button class="btn" id="next">得点を見る</button>`:`<button class="btn ${step>=1?"gold":""}" id="next">${revealLabel(step,s.theme)}</button>`;
  else btn = `<div class="ctrl-wait">⏳ ${esc(nameOf(R,controllerOf(R)))}さんが${done?"得点を出すのを":"開くのを"}待ってね</div>`;
  return { html:`
  ${step===0?bannerHTML("結果発表！",qn,"はどこにいる…？",pinOf(R,q)):""}
  <div class="card">${themeHeadHTML(s.theme)}<div class="mapbox">${revealMapHTML(s.theme,pinOf(R,q),qn,answer,guesses,step)}</div>
    ${done?`<p class="postxt">${avaHTML(pinOf(R,q))}${esc(qn)}さんは ${esc(posText(answer,s.theme))}</p>`:""}</div>
  ${step>=1?resultRowsHTML(guesses,answer,done):""}
  <div class="sticky-btn">${btn}</div>`,
  bind(){
    const b=$("next"); if(!b) return;
    b.onclick=()=>{
      if(!done){ O.be.update(O.id,{"state/step":step+1}); return; }
      const sc=R.scores||{}, last={}, patch={};
      players.forEach(p=>{ const pt=judge(g[p],answer).pt; last[p]=pt; patch[`scores/${p}`]=(sc[p]||0)+pt; });
      const bonus=bonusOf(players.map(p=>g[p]),answer);
      last[q]=bonus; patch[`scores/${q}`]=(sc[q]||0)+bonus;
      const ds=players.map(p=>dist(g[p],answer));
      const hist=histOf(s).concat([{q,theme:cleanTheme(s.theme),answer:{x:answer.x,y:answer.y},avg:ds.length?ds.reduce((a,c)=>a+c,0)/ds.length:-1}]);
      patch["state/hist"]=hist; patch["state/last"]=last; patch["state/phase"]="score";
      O.be.update(O.id,patch);
    };
  }};
}

// ---- ラウンド終了 ----
function vScore(R){
  const s=ST(R), host=R.host===O.pid, last=s.round+1>=s.total;
  const nextQ=qListOf(s)[s.round+1];
  return { html:`
  <div class="card"><h2>📋 第${s.round+1}ラウンド 終了</h2>${scoreTableHTML(scoreList(R,true))}</div>
  ${!last?`<p class="center nextq">次の主役は <span>${avaHTML(pinOf(R,nextQ))}${esc(nameOf(R,nextQ))}</span> さん</p>`:""}
  ${host?`<button class="btn ${last?"gold":""}" id="next">${last?"🏆 最終結果へ":"次のラウンドへ"}</button>`:
    `<div class="ctrl-wait">⏳ 👑${esc(nameOf(R,R.host))}さんが進めるのを待ってね</div>
     ${!isOnline(R,R.host)?`<div class="gap"></div><button class="btn gold small" id="takeover">ホストを引きつぐ</button>`:""}`}`,
  bind(){
    const b=$("next"); if(b) b.onclick=()=>nextRound(R);
    const t=$("takeover"); if(t) t.onclick=()=>O.be.update(O.id,{host:O.pid});
  }};
}

// ---- 最終結果 ----
function vFinal(R){
  const s=ST(R), host=R.host===O.pid;
  const fk="final-"+s.gameId;
  if(O.L.confKey!==fk){ O.L.confKey=fk; setTimeout(confetti,100); }
  const hist=histOf(s).map(h=>({...h,avg:h.avg<0?null:h.avg}));
  return { html:`
  ${podiumHTML(scoreList(R,false))}
  ${albumHTML(hist,q=>({name:nameOf(R,q),p:pinOf(R,q)}))}
  ${host?`<button class="btn" id="again">もう一回あそぶ（ロビーへ）</button>`:`<div class="ctrl-wait">👑${esc(nameOf(R,R.host))}さんが「もう一回」を押すと、ロビーにもどります</div>`}
  <div class="gap"></div><button class="btn ghost small" id="leave">部屋を出る</button>`,
  bind(){
    const a=$("again"); if(a) a.onclick=()=>{ O.be.update(O.id,{state:{phase:"lobby"},scores:null,answer:null,guesses:null}); };
    $("leave").onclick=leaveRoom;
  }};
}

// ===================== スタート =====================
// 電波がなくても遊べるように（ホーム画面に追加したときも）
if("serviceWorker" in navigator && location.protocol==="https:"){
  window.addEventListener("load",()=>navigator.serviceWorker.register("sw.js").catch(()=>{}));
}
(function boot(){
  const m=location.search.match(/[?&]room=([A-Za-z0-9]{4,8})/);
  if(m) viewOnlineEntry(m[1].toUpperCase());
  else viewHome();
})();

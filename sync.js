// Progress lives in each browser's localStorage (keys qz-*, hskmap.*).
// Manual: 📤/📥 copy it between devices as a text code.
// Auto: with a GitHub token (stored only on this device), progress is saved to progress.json
// in the private repo <owner>/zhongwen-data and loaded on the other device. Last save wins.
// Loaded at the top of <head>, before the app scripts, so the "changed since last sync" check sees the state as opened.
(function(){
const RE=/^(qz-|hskmap\.)/, LS=localStorage;
const OWNER=location.hostname.endsWith('.github.io')?location.hostname.split('.')[0]:'nghiatranthanh2210-ops';
const API=`https://api.github.com/repos/${OWNER}/zhongwen-data/contents/progress.json`;
const data=()=>{const o={};Object.keys(LS).filter(k=>RE.test(k)).sort().forEach(k=>o[k]=LS.getItem(k));return o};
const hash=s=>{let h=5381;for(let i=0;i<s.length;i++)h=(h*33^s.charCodeAt(i))>>>0;return h.toString(36)};
const enc=s=>btoa(unescape(encodeURIComponent(s))), dec=s=>decodeURIComponent(escape(atob(s.replace(/\s/g,''))));
const apply=o=>{Object.keys(data()).forEach(k=>LS.removeItem(k));for(const k in o)if(RE.test(k))LS.setItem(k,o[k])};
window.syncData=data;

window.syncOut=()=>{const s='ZW1'+enc(JSON.stringify(data()));(navigator.clipboard?navigator.clipboard.writeText(s):Promise.reject()).then(()=>alert('Đã chép mã tiến độ. Mở web trên máy kia → 📥 Nhập tiến độ → dán mã.'),()=>prompt('Chép mã này:',s))};
window.syncIn=()=>{const s=(prompt('Dán mã tiến độ từ máy kia:')||'').trim();if(!s)return;let o;try{if(!s.startsWith('ZW1'))throw 0;o=JSON.parse(dec(s.slice(3)))}catch(e){alert('Mã không đúng, hãy chép lại.');return}
  if(!confirm('Thay toàn bộ tiến độ trên máy này bằng tiến độ trong mã? (tiến độ hiện tại trên máy này sẽ mất)'))return;apply(o);LS.setItem('sync.h',hash(JSON.stringify(data())));location.reload()};

// ---- auto sync ----
const tok=()=>LS.getItem('sync.token');
const hdr=()=>({Authorization:'Bearer '+tok(),Accept:'application/vnd.github+json'});
const openHash=hash(JSON.stringify(data()));   // state when this page opened, before the app writes anything
let sha=null, busy=false;
const label=t=>{const a=document.getElementById('syncauto');if(a)a.lastChild.textContent=t};
const stamp=()=>new Date().toLocaleTimeString('vi-VN',{hour:'2-digit',minute:'2-digit'});

async function pull(){
  const r=await fetch(API,{headers:hdr(),cache:'no-store'});
  if(r.status===404){sha=null;return null}
  if(!r.ok)throw new Error('HTTP '+r.status);
  const j=await r.json();sha=j.sha;return JSON.parse(dec(j.content));
}
async function push(force){
  if(!tok()||busy)return;const s=JSON.stringify(data()),h=hash(s);
  if(!force&&h===LS.getItem('sync.h'))return;
  busy=true;
  try{
    for(let i=0;i<2;i++){
      const t=Date.now(),body={message:'progress '+new Date(t).toISOString(),content:enc(JSON.stringify({t,d:JSON.parse(s)}))};if(sha)body.sha=sha;
      const r=await fetch(API,{method:'PUT',headers:hdr(),body:JSON.stringify(body)});
      if(r.ok){sha=(await r.json()).content.sha;LS.setItem('sync.h',h);LS.setItem('sync.t',t);label('Đồng bộ: '+stamp());return}
      if(r.status===409||r.status===422){await pull();continue}   // stale sha: refresh and retry once
      throw new Error('HTTP '+r.status);
    }
  }catch(e){label('Đồng bộ: lỗi ('+e.message+')')}finally{busy=false}
}
async function start(){
  if(!tok())return;
  try{
    const rem=await pull();
    if(rem&&rem.t>(+LS.getItem('sync.t')||0)){
      const localChanged=openHash!==LS.getItem('sync.h');
      if(!localChanged||confirm('Máy khác có tiến độ mới hơn. Lấy tiến độ đó? (OK = lấy, phần chưa đồng bộ trên máy này sẽ mất; Hủy = giữ máy này và ghi lên)')){
        apply(rem.d);LS.setItem('sync.t',rem.t);LS.setItem('sync.h',hash(JSON.stringify(data())));location.reload();return;
      }
      await push(true);
    }else await push(false);
    label('Đồng bộ: '+stamp());
  }catch(e){label('Đồng bộ: lỗi ('+e.message+')')}
  setInterval(()=>push(false),30000);
  document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='hidden')push(false)});
}
window.syncSetup=()=>{
  if(tok()){if(confirm('Đồng bộ tự động đang bật trên máy này. Tắt?')){LS.removeItem('sync.token');location.reload()}return}
  const t=(prompt('Dán GitHub token (chỉ quyền Contents của repo zhongwen-data). Token chỉ lưu trên máy này:')||'').trim();
  if(!t)return;LS.setItem('sync.token',t);location.reload();
};
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',()=>{if(tok())label('Đồng bộ: đang tải…');start()});else start();
})();

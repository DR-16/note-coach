/* Online version: the same answers as server.py, but inside the browser. Notes stay in localStorage. Sound never leaves the page. */
const KEY='note-coach:',get=(k,d)=>{try{return JSON.parse(localStorage.getItem(KEY+k))??d}catch{return d}};
const put=(k,v)=>{try{localStorage.setItem(KEY+k,JSON.stringify(v))}catch{throw Error('这个浏览器不让保存，可能是无痕模式')}};
const QUESTIONS=["Tell me about a time you failed.","Describe a time you led a group.","Tell me about a disagreement with a teammate.","What makes a good communicator?","How do you handle several deadlines at once?","What are you most proud of at school?","Tell me about a hard decision you made.","Describe a time you left your comfort zone.","Tell me about a mistake you made and how you fixed it.","What makes someone a good teammate?","If you had one extra hour every day, how would you use it?","What role do you usually play in a team?","Tell me about a time other people helped you do better.","Do you think technology makes people think less?","How do you work with someone you do not get along with?","When did your own goals clash with your team's?"];
export let hearing='';let worker,ear=null,matching=false,n=0,started=null,progress=()=>{};const wait=new Map;
function spawn(){worker=new Worker(new URL('./worker.js',import.meta.url),{type:'module'});
 worker.onmessage=({data:d})=>{if(d.progress!==undefined)return progress(d.progress,d.mb);const w=wait.get(d.id);wait.delete(d.id);if(w)d.error?w[1](Error(d.error)):w[0](d.value)};
 worker.onerror=e=>{e.preventDefault?.();for(const w of wait.values())w[1](Error('下载或启动失败，检查一下网络'));wait.clear();worker.terminate();worker=null;started=ear=null;matching=false}}
const ask=(type,data,move=[])=>new Promise((ok,no)=>{if(!worker)spawn();wait.set(++n,[ok,no]);worker.postMessage({id:n,type,data},move)});
/* With the visitor's own key, Claude picks the note and the small model is only fetched if Claude cannot be reached. */
let claude=null,said=new Map;const module=()=>claude??=import('./claude.js').catch(e=>{claude=null;throw Error('Claude 部分没加载出来，刷新一下')});
export const byClaude=()=>!!get('key',''),keyInfo=()=>({end:get('key','').slice(-4),model:get('model','best')});
export async function saveKey(key,model){key=key.trim()||get('key','');if(!/^sk-ant-/.test(key)||/^sk-ant-admin/.test(key))throw Error('要填以 sk-ant- 开头的普通 API key');
 const notes=get('notes',[]);if(!notes.length)throw Error('先把纸条贴进来，再测 key');const t=performance.now(),r=await(await module()).ask(key,model,notes,'Tell me about a time you made a mistake.');
 put('key',key);put('model',model);return{id:r.id,sec:((performance.now()-t)/1000).toFixed(1)}}
export function dropKey(){localStorage.removeItem(KEY+'key')}
export function ready(cb){if(byClaude()){module().catch(()=>{});return Promise.resolve()}return small(cb)}
function small(cb){progress=cb;return started??=ask('load').then(()=>{matching=true;return ask('notes',get('notes',[]))}).catch(e=>{started=null;throw e})}
/* Only desktop Chrome and its relatives get the large speech model: it crashes the page in Safari's engine. */
export function hearReady(cb){progress=cb;return ear??=Promise.resolve().then(()=>ask('loadEar',!navigator.userAgentData||navigator.userAgentData.mobile)).then(k=>{put('mic',true);return hearing=k}).catch(e=>{ear=null;throw e})}
export const usesMic=()=>get('mic',false);
function clean(items){const out=new Map;for(const x of items){const id=+x.id;if(!(id>=1&&id<=999))throw Error('编号要在 1 到 999 之间');if(out.has(id))throw Error(id+' 号重复了');
 out.set(id,{id,title:String(x.title||'').trim().slice(0,120),content:String(x.content||'').trim().slice(0,4000),fits:String(x.fits||'').trim().slice(0,800),sample:false})}return[...out.values()].sort((a,b)=>a.id-b.id)}
export async function call(p,b){
 if(p==='state')return{notes:get('notes',[]),log:get('log',[]),extra:'',questions:QUESTIONS};
 if(p==='notes'){const notes=clean(b.notes);put('notes',notes);if(matching)ask('notes',notes).catch(()=>{});/* still loading: ready() reads the saved notes when it is done */return{notes}}
 if(p==='log'){put('log',[...get('log',[]),b.round].slice(-1000));return{}}
 if(p==='transcribe'){if(!ear)throw Error('还没准备好');await ear;return{text:await ask('transcribe',b)}}
 if(p==='pick'){let warn='';
  if(byClaude())try{const r=await(await module()).ask(get('key',''),get('model','best'),get('notes',[]),b.question,b.used||[]);said.set(b.question,r);return{...r,told:(b.used||[]).includes(r.id),ai:true}}
   catch(e){warn=e.message+'。这题改用本机的小模型'}
  if(!started&&!byClaude())throw Error('还没准备好');await small(()=>{});
  if((b.question.match(/[\u4e00-\u9fff]/g)||[]).length>3)throw Error('线上版只认英文题目。请贴英文原题，中文题用电脑版');
  const s=await ask('pick',b.question),used=b.used||[];if(!s.length)return{fit:'none',id:0,backup:0,warn};
  /* s: best first, id 0 stands for questions no story answers */
  const top=s[0],rest=s.filter(x=>x.id&&x.id!==top.id),next=rest.filter(x=>!used.includes(x.id)).slice(0,2);
  return{fit:!top.id?'none':top.score-s[1].score>=CLEAR?'direct':'bridge',id:top.id,backup:next[0]?.id||0,more:next.slice(1).map(x=>x.id),told:used.includes(top.id),score:top.score,warn}}
 if(p==='cue'){const r=said.get(b.question);return b.fit==='none'?{points:r?.say||[]}:{line:r?.id===b.id&&r.say[0]?.text||'先说一句怎么联系上，再讲这张。'}}
 return{}}
/* Closer than this to the runner-up: the page says it is not sure and points to the alternatives. */
const CLEAR=.7;

/* Online version: the same answers as server.py, but inside the browser. Notes stay in localStorage. Sound never leaves the page. */
const KEY='note-coach:',get=(k,d)=>{try{return JSON.parse(localStorage.getItem(KEY+k))??d}catch{return d}};
const put=(k,v)=>{try{localStorage.setItem(KEY+k,JSON.stringify(v))}catch{throw Error('这个浏览器不让保存，可能是无痕模式')}};
const QUESTIONS=["Tell me about a time you failed.","Describe a time you led a group.","Tell me about a disagreement with a teammate.","What makes a good communicator?","How do you handle several deadlines at once?","What are you most proud of at school?","Tell me about a hard decision you made.","Describe a time you left your comfort zone.","Tell me about a mistake you made and how you fixed it.","What makes someone a good teammate?","If you had one extra hour every day, how would you use it?","What role do you usually play in a team?","Tell me about a time other people helped you do better.","Do you think technology makes people think less?","How do you work with someone you do not get along with?","When did your own goals clash with your team's?"];
export let hearing='';let worker,n=0,started=null,progress=()=>{};const wait=new Map;
function spawn(){worker=new Worker(new URL('./worker.js',import.meta.url),{type:'module'});
 worker.onmessage=({data:d})=>{if(d.progress!==undefined)return progress(d.progress,d.mb);const w=wait.get(d.id);wait.delete(d.id);if(w)d.error?w[1](Error(d.error)):w[0](d.value)};
 worker.onerror=e=>{e.preventDefault?.();for(const w of wait.values())w[1](Error('下载或启动失败，检查一下网络'));wait.clear();worker.terminate();worker=null;started=null}}
const ask=(type,data,move=[])=>new Promise((ok,no)=>{if(!worker)spawn();wait.set(++n,[ok,no]);worker.postMessage({id:n,type,data},move)});
/* Only desktop Chrome and its relatives get the large model: it crashes the page in Safari's engine. */
export function ready(cb){progress=cb;return started??=ask('load',!navigator.userAgentData||navigator.userAgentData.mobile).then(k=>{hearing=k;return ask('notes',get('notes',[]))}).catch(e=>{started=null;throw e})}
function clean(items){const out=new Map;for(const x of items){const id=+x.id;if(!(id>=1&&id<=999))throw Error('编号要在 1 到 999 之间');if(out.has(id))throw Error(id+' 号重复了');
 out.set(id,{id,title:String(x.title||'').trim().slice(0,120),content:String(x.content||'').trim().slice(0,4000),fits:String(x.fits||'').trim().slice(0,400),sample:false})}return[...out.values()].sort((a,b)=>a.id-b.id)}
export async function call(p,b){
 if(p==='state')return{notes:get('notes',[]),log:get('log',[]),extra:'',questions:QUESTIONS};
 if(p==='notes'){const notes=clean(b.notes);put('notes',notes);if(hearing)ask('notes',notes).catch(()=>{});/* still loading: ready() reads the saved notes when it is done */return{notes}}
 if(p==='log'){put('log',[...get('log',[]),b.round].slice(-1000));return{}}
 if(!started)throw Error('还没准备好');await started;
 if(p==='transcribe')return{text:await ask('transcribe',b)};
 if(p==='pick'){const s=await ask('pick',b.question),used=b.used||[];if(!s.length)return{fit:'none',id:0,backup:0};
  /* s: best first, id 0 stands for questions no story answers */
  const top=s[0],rest=s.filter(x=>x.id&&x.id!==top.id),next=rest.find(x=>!used.includes(x.id));
  return{fit:!top.id?'none':top.score>=DIRECT?'direct':'bridge',id:top.id,backup:next?.id||0,told:used.includes(top.id),score:top.score}}
 return{}}
const DIRECT=.3;

import {pipeline,env} from 'https://cdn.jsdelivr.net/npm/@huggingface/transformers@4.3.2/dist/transformers.min.js';
env.allowLocalModels=false;
/* name, size in MB, exact version, where it runs */
const PIN={match:['Xenova/bge-base-en-v1.5',110,'4d6cd88e18e51a5e020c2c305726d76ada9c03cf'],
 big:['onnx-community/whisper-large-v3-turbo',565,'360ebcde2559d60bb474678be3c1de9ef347d01a',{device:'webgpu',dtype:'q4f16'}],small:['onnx-community/moonshine-base-ONNX',62,'b1e9b6aae3c3c7298f10c3798393fdf38e8fbbad']};
/* In an echoey room big got 79 of 84 questions right and small 74, so small is only for phones, Safari and browsers without a usable GPU. */
let ear;
/* Questions that no story answers. */
const OTHER=['your favourite book, film, food, music or subject','your role model or a person you admire','why you want to study at this school, university or program','other schools or programs you applied to','your future career, dream job and where you see yourself in ten years','what you do for fun, your hobbies','introduce yourself','news, politics, the economy, prices'];
const M={};let bytes={},step='match';let N=[],other,all;
const cos=(a,b)=>{let s=0;for(let i=0;i<a.length;i++)s+=a[i]*b[i];return s};
function onFile(p){if(p.status!=='progress'||!p.total)return;bytes[p.name+p.file]=p.loaded;const mb=PIN[step][1];postMessage({step,progress:Math.min(99,Math.round(Object.values(bytes).reduce((a,b)=>a+b,0)/mb/1e4)),mb})}
const open=(task,k)=>pipeline(task,PIN[k][0],{revision:PIN[k][2],dtype:'q8',device:'wasm',...PIN[k][3],progress_callback:onFile});
/* The search sentence in front of a question is how this model was trained. */
const vec=async(t,question)=>(await M.match(t.map(x=>(question?'Represent this sentence for searching relevant passages: ':'')+x),{pooling:'cls',normalize:true})).tolist();
/* Working out the topic phrases takes a while, so they are kept in this browser between visits. */
let kept=null;const BOX='note-coach-phrases',KEEP='https://phrases.invalid/'+PIN.match[2];
async function phrases(t){if(!kept)try{kept=new Map(await(await(await caches.open(BOX)).match(KEEP)).json())}catch{kept=new Map}
 const miss=[...new Set(t.filter(x=>!kept.has(x)))];for(let i=0;i<miss.length;i+=8){const p=miss.slice(i,i+8);(await vec(p)).forEach((v,j)=>kept.set(p[j],v.map(x=>+x.toFixed(5))))}
 return{got:t.map(x=>kept.get(x)),fresh:miss.length}}
async function openEar(k){ear=step=k;bytes={};M.hear=await open('automatic-speech-recognition',k);await hear(new Float32Array(16000))}
async function load(){M.match=await open('feature-extraction','match');all=(await phrases(OTHER)).got}
/* Only when the microphone is used. Typing works without it. */
async function loadEar(small){let gpu=false;if(!small)try{gpu=!!(await navigator.gpu.requestAdapter()).features.has('shader-f16')}catch{}
 try{await openEar(gpu?'big':'small')}catch(e){if(ear==='small')throw e;await openEar('small')}
 return ear}
const hear=async a=>(await M.hear(a,{max_new_tokens:Math.ceil(a.length/16000*6.5)+8,...(ear==='big'?{language:'en',task:'transcribe'}:{})})).text.trim();
/* Typing mistakes: a word the model does not know as a whole becomes the closest topic word, if one is close enough. */
let topic=[];
function apart(a,b){const d=[[...Array(b.length+1).keys()]];for(let i=1;i<=a.length;i++){d[i]=[i];for(let j=1;j<=b.length;j++){d[i][j]=Math.min(d[i-1][j]+1,d[i][j-1]+1,d[i-1][j-1]+(a[i-1]!==b[j-1]));if(i>1&&j>1&&a[i-1]===b[j-2]&&a[i-2]===b[j-1])d[i][j]=Math.min(d[i][j],d[i-2][j-2]+1)}}return d[a.length][b.length]}
const fix=q=>q.replace(/[a-z]{5,}/gi,w=>{const x=w.toLowerCase();if(topic.includes(x)||M.match.tokenizer.tokenize(x).length===1)return w;
 let best=x.length>7?2.5:1.5,hit=w;for(const t of topic){if(Math.abs(t.length-x.length)>2)continue;const d=apart(x,t);if(d<best){best=d;hit=t}}return hit});
const near=(a,b)=>Math.max(...b.map(x=>cos(x,a)));
async function setNotes(notes){topic=[...new Set(notes.flatMap(n=>(n.fits||'').toLowerCase().match(/[a-z]{5,}/g)||[]))];const out=[],use=new Set(OTHER);let fresh=0;
 for(const n of notes){const f=n.fits||n.title+' '+n.content.slice(0,300),t=[f,...f.split(/,\s*/).filter(Boolean)],r=await phrases(t);t.forEach(x=>use.add(x));fresh+=r.fresh;out.push({id:n.id,v:r.got})}N=out;
 if(fresh)try{await(await caches.open(BOX)).put(KEEP,new Response(JSON.stringify([...kept].filter(([k])=>use.has(k)))))}catch{}
 /* A prepared note can cover one of the OTHER questions, for example why this school. Then it is no longer unanswered. */
 other=all.filter(o=>out.every(n=>near(o,n.v.slice(1))<COVERED))}
const COVERED=.75;
/* "What did you learn from it?" after the real question says nothing about which story fits, and pulls towards stories about learning. */
const TAIL=/^\W*(?:and |so )?(?:(?:what|how) (?:did|do|would|was|were) (?:you|the|your|it)\b.{0,45}\b(?:learn|learned|handle|result|outcome|respond|react|feel|do)\b.{0,25}|why|explain (?:your reasoning|why)|what happened)\W*$/i;
/* Pasted along with a question: "Question 2 of 5:", "You have 60 seconds to prepare." */
const LABEL=/^\W*(?:[a-z]+ )?(?:question|q) ?\d*(?: of \d+)?(?: ?\([^)]*\))? ?[:.]\s*/i,RULE=/\b(?:\d+ (?:seconds?|minutes?)|(?:preparation|response) time|time to prepare|only record|camera|good luck|written response)\b/i;
const core=q=>{const all=q.replace(LABEL,'').match(/[^.?!]+[.?!]*/g)||[q],s=all.filter(x=>/\?/.test(x)||!RULE.test(x)),t=(s.length?s:all).filter((x,i)=>!i||!TAIL.test(x)).join('').trim();return t||q};
async function pick(q){if(!N.length)return[];q=fix(core(q));const v=(await vec([q],true))[0],r=[other.length?near(v,other):-1,...N.map(n=>.7*near(v,n.v.slice(1))+.3*cos(n.v[0],v))];
 /* The raw scores sit close together, so count how far each one stands out from the average. */
 const m=r.reduce((a,b)=>a+b)/r.length,s=Math.sqrt(r.reduce((a,b)=>a+(b-m)**2,0)/r.length)||1;
 return r.map((x,i)=>({id:i?N[i-1].id:0,score:(x-m)/s-(i?0:.2)})).sort((a,b)=>b.score-a.score)}
async function transcribe(a){if(a.length<4800)return'';return hear(a)}
const DO={load,loadEar,notes:setNotes,pick,transcribe};let line=Promise.resolve();
const run=async({id,type,data})=>{try{postMessage({id,value:await DO[type](data)})}catch(e){postMessage({id,error:String(e?.message||e).slice(0,200)})}};
/* One job at a time, except the long speech download, so typed questions are answered meanwhile. */
onmessage=({data:d})=>{if(d.type==='loadEar')run(d);else line=line.then(()=>run(d))};

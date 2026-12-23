import {pipeline,env} from 'https://cdn.jsdelivr.net/npm/@huggingface/transformers@4.3.2/dist/transformers.min.js';
env.allowLocalModels=false;
/* name, size in MB, exact version, where it runs */
const PIN={mini:['Xenova/all-MiniLM-L6-v2',23,'751bff37182d3f1213fa05d7196b954e230abad9'],bge:['Xenova/bge-small-en-v1.5',34,'ea104dacec62c0de699686887e3f920caeb4f3e3'],
 big:['onnx-community/whisper-large-v3-turbo',565,'360ebcde2559d60bb474678be3c1de9ef347d01a',{device:'webgpu',dtype:'q4f16'}],small:['onnx-community/moonshine-base-ONNX',62,'b1e9b6aae3c3c7298f10c3798393fdf38e8fbbad']};
/* In an echoey room big got 79 of 84 questions right and small 74, so small is only for phones, Safari and browsers without a usable GPU. */
let ear;
/* Questions that no story answers. */
const OTHER=['your favourite book, film, food, music or subject','your role model or a person you admire','why you want to study at this school, university or program','other schools or programs you applied to','your future career and where you see yourself in ten years','news, politics, the economy, prices'];
const bytes={},M={};let N=[],other;
const cos=(a,b)=>{let s=0;for(let i=0;i<a.length;i++)s+=a[i]*b[i];return s};
function onFile(p){if(p.status!=='progress'||!p.total)return;bytes[p.name+p.file]=p.loaded;const mb=PIN.mini[1]+PIN.bge[1]+PIN[ear][1];postMessage({progress:Math.min(99,Math.round(Object.values(bytes).reduce((a,b)=>a+b,0)/mb/1e4)),mb})}
const open=(task,k)=>pipeline(task,PIN[k][0],{revision:PIN[k][2],dtype:'q8',device:'wasm',...PIN[k][3],progress_callback:onFile});
async function vec(k,t,question){const r=await M[k](t.map(x=>(k==='bge'&&question?'Represent this sentence for searching relevant passages: ':'')+x),{pooling:k==='bge'?'cls':'mean',normalize:true});return r.tolist()}
async function openEar(k){ear=k;M.hear=await open('automatic-speech-recognition',k);await hear(new Float32Array(16000))}
async function load(small){let gpu=false;if(!small)try{gpu=!!(await navigator.gpu.requestAdapter()).features.has('shader-f16')}catch{}
 ear=gpu?'big':'small';[M.mini,M.bge]=await Promise.all([open('feature-extraction','mini'),open('feature-extraction','bge')]);
 try{await openEar(ear)}catch(e){if(ear==='small')throw e;await openEar('small')}
 other={mini:await vec('mini',OTHER),bge:await vec('bge',OTHER)};return ear}
const hear=async a=>(await M.hear(a,{max_new_tokens:Math.ceil(a.length/16000*6.5)+8,...(ear==='big'?{language:'en',task:'transcribe'}:{})})).text.trim();
async function setNotes(notes){const out=[];for(const n of notes){const f=n.fits||n.title+' '+n.content.slice(0,300),p=[f,...f.split(/,\s*/).filter(Boolean)];out.push({id:n.id,mini:await vec('mini',p),bge:await vec('bge',p)})}N=out}
/* "What did you learn from it?" after the real question says nothing about which story fits, and pulls towards stories about learning. */
const TAIL=/^\W*(?:and |so )?(?:(?:what|how) (?:did|do|would|was|were) (?:you|the|your|it)\b.{0,45}\b(?:learn|learned|handle|result|outcome|respond|react|feel|do)\b.{0,25}|why|explain (?:your reasoning|why)|what happened)\W*$/i;
const core=q=>{const s=q.match(/[^.?!]+[.?!]*/g)||[q];return s.filter((x,i)=>!i||!TAIL.test(x)).join('').trim()};
async function pick(q){if(!N.length)return[];q=core(q);const sum=new Array(N.length+1).fill(0);
 for(const k of['mini','bge']){const v=(await vec(k,[q],true))[0];let r=[Math.max(...other[k].map(x=>cos(x,v))),...N.map(n=>.7*Math.max(...n[k].slice(1).map(x=>cos(x,v)))+.3*cos(n[k][0],v))];
  if(k==='bge'){/* bge scores sit close together, so spread them like the other model's */const m=r.reduce((a,b)=>a+b)/r.length,s=Math.sqrt(r.reduce((a,b)=>a+(b-m)**2,0)/r.length)||1;r=r.map(x=>(x-m)/s*.13)}
  r.forEach((x,i)=>sum[i]+=x/2)}
 sum[0]-=.03;return sum.map((score,i)=>({id:i?N[i-1].id:0,score})).sort((a,b)=>b.score-a.score)}
async function transcribe(a){if(a.length<4800)return'';return hear(a)}
const DO={load,notes:setNotes,pick,transcribe};let line=Promise.resolve();
onmessage=({data:{id,type,data}})=>{line=line.then(async()=>{try{postMessage({id,value:await DO[type](data)})}catch(e){postMessage({id,error:String(e?.message||e).slice(0,200)})}})};

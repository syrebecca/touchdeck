// 소리 엔진 점검: node check.mjs [시험할 WAV(16비트 스테레오) 과 BPM ...]
import assert from 'node:assert';
import {readFileSync} from 'node:fs';
const html=readFileSync(new URL('index.html',import.meta.url),'utf8');
for(const [,code] of html.matchAll(/<script>([\s\S]*?)<\/script>/g))new Function(code);      // 문법 오류가 있으면 여기서 멈춤
const pick=(a,z)=>{const i=html.indexOf(a),j=html.indexOf(z,i);assert(i>0&&j>i,a+' 를 찾을 수 없음');return html.slice(i,j)};
const {Player,analyse,keyOf,keyName,tags}=new Function(pick('class Player{','const WORKLET')+'const RATE=200,rest=()=>new Promise(r=>setTimeout(r));'+pick('async function analyse','/* ---- the two waveform rows')+'return{Player,analyse,keyOf,keyName,tags}')();
const sr=48000,tone=(sec,hz)=>Int16Array.from({length:sec*sr},(_,i)=>16000*Math.sin(2*Math.PI*hz*i/sr));
const run=(p,sec,each)=>{const out=[];for(let i=0;i<sec*sr/128;i++){each?.(i*128/sr);const l=new Float32Array(128);p.render(l,new Float32Array(128));out.push(...l)}return out};
const jumpy=o=>{let m=0;for(let i=1;i<o.length;i++)m=Math.max(m,Math.abs(o[i]-o[i-1]));return m};
const fresh=(sec=20,hz=220)=>{const p=new Player(sr),l=tone(sec,hz);p.take({l,r:l.slice()});return p};
const near=(a,b,by,what)=>assert(Math.abs(a-b)<=by,`${what}: ${a} (기대 ${b} ±${by})`);
const smooth=2*Math.PI*220/sr*.5;      // 220 Hz 음이 한 표본에 움직이는 최대 폭

{const p=fresh();assert.equal(Math.max(...run(p,.1)),0,'멈춘 곡은 조용해야 함');
 p.take({on:true});const o=run(p,2);near(p.pos/sr,2,.004,'2초 재생');near(Math.max(...o),16000/32768,.002,'원래 크기');assert(jumpy(o)<smooth*1.1,'재생 시작에 튀는 소리');
 p.take({tempo:1.1});run(p,1);near(p.pos/sr,3.1,.005,'템포 +10%');
 p.take({on:false});const q=run(p,.1);assert(jumpy(q)<smooth*1.3,'멈출 때 튀는 소리');near(p.rate,0,0,'완전히 멈춤')}

for(const [name,speed] of [['앞으로',1.8],['뒤로',-1.8],['빠르게',9]]){      // 60 Hz로 들어오는 손가락, 도착 시각은 들쭉날쭉
  const p=fresh(30);p.take({seek:12});run(p,.05);p.take({on:true});run(p,.1);p.take({held:true});const from=p.pos/sr;let n=0,due=0;
  const o=run(p,1,t=>{if(t>=due){n++;p.take({turn:speed*n/60,dt:1/60*1.15});due=n/60+(n%3)*.0015}});
  run(p,.1);near(p.pos/sr-from,speed*n/60,.02*Math.abs(speed),'스크래치 '+name);assert(jumpy(o)<smooth*Math.abs(speed)*1.35,'스크래치 '+name+' 튀는 소리 '+jumpy(o)/smooth);
  const still=p.pos;run(p,.5);assert.equal(p.pos,still,'잡고 있으면 멈춤');
  p.take({held:false});run(p,.5);near((p.pos-still)/sr,.5,.01,'놓으면 이어서 재생')}

{const p=fresh();p.take({on:true});run(p,1);p.take({nudge:.1});run(p,1);near(p.pos/sr,2.1,.005,'옆면으로 밀기');
 p.take({seek:5});const o=run(p,.05);assert(jumpy(o)<smooth*2.5,'위치 이동 때 튀는 소리 '+jumpy(o)/smooth);near(p.pos/sr,5.05,.006,'위치 이동')}
{const p=fresh(1);p.take({on:true});run(p,1.2);assert(p.report().ended&&!p.on,'끝에서 멈춤');near(Math.max(...run(p,.1).map(Math.abs)),0,1e-6,'끝난 뒤 조용함');
 p.take({seek:0});p.take({on:true});run(p,.5);near(p.pos/sr,.5,.01,'끝난 곡 처음부터 다시 재생')}
{const p=fresh(2);p.take({held:true});p.take({turn:-9,dt:.02});run(p,.2);assert.equal(p.pos,0,'처음보다 앞으로는 못 감')}

// ---- BEAT SYNC: 다른 덱이 시각 3.21초에 박에 있고 0.5초마다 한 박
const beatOff=(p,m)=>{const e=p.time-m.at-(p.pos/sr-m.beat)/p.tempo;return e-m.per*Math.round(e/m.per)};
const clocked=(p,sec)=>{const out=[];for(let i=0;i<sec*sr/128;i++){const l=new Float32Array(128);p.render(l,new Float32Array(128));p.time+=128/sr;out.push(...l)}return out};
for(const [at,tempo] of [[5,1],[5.11,1.1],[5.24,.93],[.02,1]]){const p=fresh(),meet={at:3.21,per:.5,beat:.07};p.take({tempo});p.take({seek:at});clocked(p,.4);p.take({on:true});p.take({meet});const from=p.pos/sr;
 const o=clocked(p,1);p.take({meet});clocked(p,.5);near(beatOff(p,meet),0,.0045,'박 맞춤 '+at);assert(Math.abs(p.pos/sr-from-1.5*tempo)<.26*tempo,'반 박 안에서만 옮김');assert(jumpy(o)<smooth*1.7,'박 맞출 때 튀는 소리')
 p.take({nudge:.02});clocked(p,.4);p.take({meet});clocked(p,.4);near(beatOff(p,meet),0,.0045,'밀어도 다시 맞춤');
 p.take({held:true});clocked(p,.4);const still=p.pos;p.take({meet});clocked(p,.2);assert.equal(p.pos,still,'손으로 잡고 있으면 그대로');p.take({held:false});clocked(p,.1);p.take({meet});clocked(p,.4);near(beatOff(p,meet),0,.0045,'놓으면 다시 맞춤');
 const a=p.pos/sr;p.take({loop:[a,a+.5*tempo*.3]});clocked(p,.1);const q=p.pos,b=p.bend;p.take({meet});assert(p.pos==q&&p.bend==b,'박보다 짧은 루프는 건드리지 않음')}

// ---- 패드
const turns=o=>{let n=0;for(let i=1;i<o.length;i++)if(o[i-1]<0&&o[i]>=0)n++;return n/(o.length/sr)};      // 들리는 음 높이(Hz)
const going=(at=5)=>{const p=fresh();p.take({seek:at});p.take({on:true});run(p,.2);return p};
{const p=going(),a=p.pos/sr;p.take({loop:[a,a+.5]});const o=run(p,3.2);near(p.pos/sr,a+.2,.004,'루프는 정확한 길이로 반복');assert(jumpy(o)<smooth*1.6,'루프 이음매 튀는 소리 '+jumpy(o)/smooth);
 p.take({loop:[a,a+.125]});run(p,.01);assert(p.pos/sr>=a&&p.pos/sr<a+.125,'짧은 루프로 바꾸기');p.take({loop:null});run(p,1);assert(p.pos/sr>a+.9,'루프 끝내고 이어서 재생')}
{const p=going();p.take({loop:[5,6]});run(p,.1);p.take({held:true});p.take({turn:2,dt:.05});run(p,.1);const at=p.pos/sr;assert(at>=5&&at<=6,'루프 안에서 스크래치');p.take({held:false});p.take({seek:9});run(p,1);near(p.pos/sr,10,.01,'옮기면 루프 해제')}
for(const kind of ['roll','brake','spin']){const p=going(),a=p.pos/sr;p.take({fx:{kind,len:.25}});const o=run(p,.9);
 if(kind=='roll')assert(p.pos/sr<a+.26,'롤은 제자리 반복');else near(Math.max(...o.slice(-2000).map(Math.abs)),0,.001,kind+' 뒤 조용함');
 p.take({fx:null});run(p,.1);near(p.pos/sr,a+1,.006,kind+' 뒤 원래 흐름으로');assert(jumpy(o)<smooth*7,kind+' 튀는 소리 '+jumpy(o)/smooth)}
{const p=going();p.take({fx:{kind:'gate',len:.2}});const o=run(p,2),on=o.filter(x=>Math.abs(x)>.02).length/o.length;near(on,.52,.02,'끊기는 절반만 들림(닫히는 데 걸리는 약 10ms 포함)');assert(jumpy(o)<smooth*1.6,'끊기 튀는 소리');p.take({fx:null})}
{const p=going(),a=p.pos/sr;p.take({fx:{kind:'roll',len:.25,depth:1}});run(p,.6);p.take({seek:12});run(p,1);assert(p.pos/sr>=12&&p.pos/sr<12.26,'켜 둔 롤은 옮긴 자리에서 계속');p.take({fx:null});run(p,.1);near(p.pos/sr,13.1,.006,'롤을 끄면 원래 흐름')}
{const p=going();p.take({fx:{kind:'gate',len:.2,depth:.5}});const o=run(p,1),q=o.slice(Math.round(.12*sr),Math.round(.18*sr));near(Math.max(...q),16000/32768/2,.02,'절반 깊이의 끊기');p.take({fx:{kind:'roll',len:.25,depth:.5}});near(Math.max(...run(p,.2)),.49,.03,'효과를 바로 바꾸기');p.take({fx:null});near(p.pos/sr,6.4,.006,'바꿔도 원래 흐름')}
{const p=going(),a=p.pos;p.take({hop:-.75});near((p.pos-a)/sr,-.75,.0001,'박자 점프');p.take({hop:-99});assert.equal(p.pos,0,'처음을 넘지 않음')}
for(const key of [0,3,7]){const p=going(),a=p.pos/sr;p.take({key:2**(key/12)});const o=run(p,2);near(turns(o),220*2**(key/12),220*.02,'키 +'+key);near(p.pos/sr,a+2,.004,'키를 바꿔도 속도는 그대로');assert(Math.max(...o)<.55,'키 소리 크기')}

// ---- 키 고정(MASTER TEMPO), SLIP, 키 찾기, 곡 제목 읽기
for(const tempo of [.9,1.08,1.3]){const p=going(),a=p.pos/sr;p.take({lock:true});p.take({tempo});run(p,.2);const b=p.pos/sr;const o=run(p,2);near(turns(o),220,4,'키 고정 '+tempo);near(p.pos/sr-b,2*tempo,.005,'키를 고정해도 빠르기는 그대로');assert(Math.max(...o)<.55,'키 고정 소리 크기');
 p.take({held:true});p.take({turn:1,dt:.5});near(turns(run(p,.4).slice(4800)),440,12,'스크래치는 손을 따라 음이 바뀜')}
{const p=going();p.take({slippy:true});const a=p.pos/sr;p.take({held:true});p.take({turn:-1,dt:.1});run(p,.8);p.take({held:false});run(p,.2);near(p.pos/sr,a+1,.006,'SLIP: 스크래치 뒤 원래 흐름');
 const b=p.pos/sr;p.take({loop:[b,b+.25]});run(p,1.1);assert(p.pos/sr<b+.26,'SLIP 루프');p.take({loop:null});run(p,.1);near(p.pos/sr,b+1.2,.006,'SLIP: 루프 뒤 원래 흐름');
 p.take({loop:[b,b+.25]});run(p,.3);p.take({seek:12});run(p,.2);near(p.pos/sr,12.2,.006,'옮기면 거기서 계속');p.take({slippy:false});p.take({held:true});run(p,.5);p.take({held:false});run(p,.1);near(p.pos/sr,12.3,.01,'끄면 잡은 자리에서 계속')}
for(const [name,root,minor] of [['C',0,0],['Am',9,1],['F',5,0],['Ebm',3,1],['Bm',11,1],['Ab',8,0]]){      // 으뜸, 버금딸림, 딸림, 으뜸 화음을 되풀이
  const l=new Int16Array(24*sr),third=minor?3:4,chords=[[0,third,7],[5,5+third,12],[7,11,14],[0,third,7]];
  for(let c=0;c<12;c++)for(const n of [...chords[c%4],chords[c%4][0]-12])for(let i=0;i<2*sr;i++){const w=2*Math.PI*440*2**((root+n+60-69)/12)*i/sr;l[c*2*sr+i]+=1500*(Math.sin(w)+.4*Math.sin(2*w))*Math.min(1,i/900,(2*sr-i)/900)}
  assert.equal(keyName(keyOf(l,l,sr)),name,'키 찾기')}
{const text=(id,enc,b)=>[...Buffer.from(id),0,0,0,b.length+1,0,0,enc,...b],mp3=(...f)=>{const b=f.flat();return new File([new Uint8Array([73,68,51,3,0,0,0,0,b.length>>7,b.length&127,...b,0,0,0,0,0,0,0,0,0,0])],'01 파일.mp3')};
 const kr=[0xb9,0xe3,0xc6,0xed,0xc1,0xf6];      // EUC-KR로 "밤편지"
 assert.deepEqual(await tags(mp3(text('TIT2',0,kr),text('TPE1',1,[255,254,...Buffer.from('아이유','utf16le')]))),{title:'밤편지',artist:'아이유'});
 assert.deepEqual(await tags(new File([new Uint8Array(40)],'내 노래.wav')),{title:'내 노래',artist:''});assert.equal((await tags(mp3([84,73,84,50,255,255,255,255,0,0,3,65]))).title.length>0,true,'망가진 태그')}

for(const bpm of [92,128,174.5]){      // 킥과 하이햇을 만든 박자
  const l=new Int16Array(40*sr);for(let b=0;b*60/bpm<40;b++){const a=Math.round(b*60/bpm*sr);for(let i=0;i<6000&&a+i<l.length;i++)l[a+i]+=12000*Math.exp(-i/1500)*Math.sin(2*Math.PI*60*i/sr);const h=a+Math.round(30/bpm*sr);for(let i=0;i<900&&h+i<l.length;i++)l[h+i]+=5000*Math.exp(-i/200)*(Math.random()*2-1)}
  const w=await analyse(l,l,sr);near(w.bpm,bpm,.02,'BPM '+bpm);const per=60/bpm;near((w.beat+per/2)%per-per/2,0,.006,'박 위치 '+bpm)}
{ // 느린 힙합: 킥이 박을 비껴가고 베이스가 출렁여도 빠르기와 박 위치를 찾기
  const l=new Int16Array(40*sr),st=60/90/4,put=(a,n,f)=>{a=Math.round(a*sr);for(let i=0;i<n&&a+i<l.length;i++)l[a+i]+=f(i/sr)};
  for(let n=0;.137+n*st<39;n++){const t0=.137+n*st;
    if('x.....x..x......'[n%16]=='x')put(t0,9000,t=>12000*Math.exp(-t*9)*Math.sin(2*Math.PI*55*t));
    if('....x.......x...'[n%16]=='x')put(t0,6000,t=>5000*Math.exp(-t*20)*(Math.sin(2*Math.PI*190*t)+Math.random()-.5));
    if(!(n%2))put(t0,2000,t=>4000*Math.exp(-t*70)*(Math.random()*2-1));
    if('.xx.xx.x.xx.xx.x'[n%16]=='x')put(t0,st*1.6*sr,t=>5000*Math.sin(2*Math.PI*46*t)*Math.min(1,t*40,(st*1.6-t)*40))}
  const w=await analyse(l,l,sr);near(w.bpm,90,.02,'힙합 BPM');near((w.beat-.137+99*60/90+1/3)%(60/90)-1/3,0,.01,'힙합 박 위치')}
{const l=Int16Array.from({length:30*sr},()=>9000*(Math.random()*2-1));assert.equal((await analyse(l,l,sr)).bpm,0,'박자 없는 소리는 BPM 없음')}
for(const lead of [0,1,2,3]){      // 여린박 lead개 뒤에 1박: 마디마다 화음이 바뀌고 2·4박에 스네어
  const l=new Int16Array(40*sr),per=60/124,put=(t,sec,f)=>{const a=Math.round(t*sr);for(let i=0;i<sec*sr&&a+i<l.length;i++)l[a+i]+=f(i/sr)},chords=[[0,4,7],[9,12,16],[5,9,12],[7,11,14]];
  for(let b=-lead;(b+lead)*per<39;b++){const t=(b+lead)*per+.03,k=(b+4)%4,c=chords[(b>>2)+4&3];
    put(t,.2,x=>9000*Math.exp(-x*16)*Math.sin(2*Math.PI*55*x));if(k%2)put(t,.12,x=>5000*Math.exp(-x*25)*(Math.random()*2-1));
    if(b>=0&&!k)for(const n of c)put(t,4*per,x=>1500*Math.sin(2*Math.PI*220*2**(n/12)*x)*Math.min(1,x*60,(4*per-x)*60))}
  const w=await analyse(l,l,sr),off=(w.beat-.03)/per-lead;near(off-4*Math.round(off/4),0,.05,'첫 박: 앞에 여린박 '+lead+'개')}
for(let i=2;i<process.argv.length;i+=2){const b=readFileSync(process.argv[i]),at=b.indexOf('data')+8,q=new Int16Array(b.buffer.slice(b.byteOffset+at,b.byteOffset+at+((b.length-at)&~3)));
  const l=q.filter((_,i)=>!(i&1)),r=q.filter((_,i)=>i&1),t=performance.now(),w=await analyse(l,r,sr);console.log(process.argv[i].split('/').pop(),w.sec.toFixed(1)+'초','BPM',w.bpm.toFixed(2),'분석',Math.round(performance.now()-t)+'ms');near(w.bpm,+process.argv[i+1],.1,'BPM')}
console.log('통과');

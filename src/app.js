// Mingoose Chess, GPL-3.0-or-later (see LICENSE)
// BASE is '' at a domain root, or e.g. '/mingoose-chess-app' for a GitHub project site (set by bundle.py from the BASE env var).
const BASE=window.MG_BASE||'';
const D={openings:window.MG||{}},$=i=>document.getElementById(i),N={k:'king',q:'queen',r:'rook',b:'bishop',n:'knight',p:'pawn'},F='abcdefgh';
if(window.MINE)MINE.boot(D);
let O,P,S,mist=false;try{mist=localStorage.getItem('mistakes')=='1'}catch(e){}
let LV={};const LV_reset=()=>LV={};
// Lines under a position, so each line is equally likely. Replaces the estimated m.w for now.
const leaves=k=>LV[k]||(LV[k]=1,LV[k]=Object.values(P[k].moves).filter(m=>mist||!m.t).reduce((n,m)=>n+leaves(m.next),0)||1);
// Every root-to-leaf line. Lines that transpose into the same final position count once (the first route found).
const allPaths=(root=focus?focus.key:O.start,pre=focus?focus.pre:[],only=weak)=>{if(sess)return sessPaths();const seen=new Set(),out=[],onp=new Set(),go=(k,p,hit)=>{if(onp.has(k))return;onp.add(k);hit=hit||!!(only&&only.has(k));const c=Object.entries(P[k].moves).filter(([s,m])=>mist||!m.t);if(!c.length){if((!only||hit)&&!seen.has(k)){seen.add(k);out.push(p)}onp.delete(k);return}c.forEach(([s,m])=>go(m.next,[...p,s],hit));onp.delete(k)};go(root,pre.slice(),false);return out};
const scope=()=>focus?' from here':weak?' in your weak spots':'';
// The user's move to teach here when several are in the repertoire: the one with the most unfinished lines
const target=l=>l.reduce((a,x)=>rem(x[0])>rem(a[0])?x:a,l[0]);
const kids=k=>Object.values(P[k].moves).filter(m=>mist||!m.t).length;
const done=()=>S.done||(S.done={});
// undone lines that continue the current line with the opponent's reply s
const rem=s=>{const c=sans.slice(O.base.length),d=done();return allPaths().filter(p=>p.length>c.length&&p[c.length]==s&&c.every((x,i)=>p[i]==x)&&!d[p.join(' ')]).length};
function load(id){LV_reset();focus=weak=null;O=D.openings[id]||D.openings.italian;P=O.positions;S={misses:{},right:0,tried:0};try{S=JSON.parse(localStorage.getItem(O.id))||S}catch(e){}$('op').value=O.id;flip=O.side=='black';opStyle()}
function opStyle(){const e=$('ost'),t=O.style;if(!e)return;e.hidden=!t;if(!t)return;const bar=(n,v,tip)=>`<span class="sb" title="${tip}"><span>${n}<em>${v}</em></span><i><b style="width:${v}%"></b></i></span>`;
 e.innerHTML='<div class="sbs">'+bar('Sharpness',t.sh,'Calm and manoeuvring (low) to sharp, forcing and tactical (high)')+bar('Theory',t.th,'Plans and understanding (low) to precise moves to memorise (high)')+bar('Soundness',t.sd,'Speculative, relies on opponent errors (low) to objectively sound (high)')+'</div><div class="sbg">'+t.b.map(x=>`<em class="tg2 st">${esc(x)}</em>`).join('')+'</div>'}
const save=()=>{try{localStorage.setItem(O.id,JSON.stringify(S))}catch(e){}};
let focus=null,weak=null,sess=false,preSet=new Set(),mode,key,sel,last,hist,future,sans,timer,failed,hint,flip=false,sound=true,arrows=[],reds=new Set(),ac,down,ghost,anim;
const white=()=>key.split(' ')[1]=='w',userTurn=()=>white()==(O.side!='black'),ME=()=>O.side=='black'?'Black':'White',OPP=()=>O.side=='black'?'White':'Black',ms=()=>mode=='a'||mode=='r'||mode=='l'?[]:Object.entries(P[key].moves).filter(([s,m])=>mode=='e'||(sess?inSel(s):mist||!m.t)),mine=()=>mode=='e'||mode=='a'||userTurn()&&ms().length;
function pieces(){const o={};key.split(' ')[0].split('/').forEach((row,r)=>{let f=0;for(const c of row){if(+c)f+=+c;else o[F[f++]+(8-r)]=c}});return o}
const xy=s=>{const x=F.indexOf(s[0]),y=8-s[1];return flip?[7-x,7-y]:[x,y]};
function draw(){
 const B=$('board'),pc=pieces();B.innerHTML='';
 for(let y=0;y<8;y++)for(let x=0;x<8;x++){
  const f=flip?7-x:x,r=flip?y+1:8-y,s=F[f]+r,d=document.createElement('div'),to=sel&&mine()&&LG()[sel+s];
  d.className='sq'+((x+y)%2?' d':'')+(last&&last.includes(s)||s==sel||s==hint?' hl':'')+(reds.has(s)?' red':'')+(NS.has(s)?' ns':NS.has('f:'+s)?' nsf':'')+(to?' dot'+(pc[s]?' cap':''):'');
  d.innerHTML=(x?'':`<i>${r}</i>`)+(y==7?`<b>${F[f]}</b>`:'');
  if(pc[s]){const p=document.createElement('piece');p.className=N[pc[s].toLowerCase()]+(pc[s]<'a'?' white':' black');d.append(p);
   if(anim&&anim[1]==s){const a=xy(anim[0]),b=xy(s);p.animate([{transform:`translate(${(a[0]-b[0])*100}%,${(a[1]-b[1])*100}%)`},{transform:'none'}],160)}}
  B.append(d)}
 anim=null;
 const c=s=>xy(s).map(v=>v*10+5);
 B.insertAdjacentHTML('beforeend','<svg viewBox="0 0 80 80"><defs><marker id="h" viewBox="0 0 4 4" refX="2" refY="2" markerWidth="2.6" markerHeight="2.6" orient="auto"><path d="M0 0L4 2L0 4Z" fill="#12a594"/></marker></defs>'+arrows.map(a=>{const[x1,y1]=c(a.slice(0,2)),[x2,y2]=c(a.slice(2));return`<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="#12a594" stroke-width="1.8" marker-end="url(#h)"/>`}).join('')+'</svg>');
 evShow();
 $('moves').textContent=mode=='r'?'':sans.map((s,i)=>(i%2?'':i/2+1+'. ')+s).join(' ');
 if(mode!='r')$('stats').innerHTML=statsHTML();
 $('opn').textContent=mode=='r'||mode=='l'?'':sess?O.name+(opName()!=O.name?' · '+opName():''):opName();rPlayers();noteShow();
}
// Evaluation bar and number, White's view. Practice and Explore use the stored depth-12 eval; Analysis follows the live engine.
function evShow(){let h=50,t='';
 if(mode=='r'){const e=R&&R.ev[R.idx];if(e){h=50+50*Math.tanh(e.cp/300);t=e.txt}else t='…'}
 else if(mode=='a'){const l=aLines[0],ok=l&&cur==ch.fen();h=aBar();t=ok?l.txt:'…'}
 else{const e=P[key].eval;h=50+50*Math.tanh(e/3);t=(e>0?'+':e<0?'−':'')+Math.abs(e).toFixed(2)}
 $('fill').style.height=h+'%';$('ev').textContent=t;$('evc').style.height=$('board').offsetHeight+'px'}
function beep(f){if(!sound)return;try{ac=ac||new AudioContext();const o=ac.createOscillator(),g=ac.createGain();o.frequency.value=f;g.gain.setValueAtTime(.15,ac.currentTime);g.gain.exponentialRampToValueAtTime(.001,ac.currentTime+.09);o.connect(g).connect(ac.destination);o.start();o.stop(ac.currentTime+.1)}catch(e){}}
const sn=s=>`<strong>${s}</strong>`,tag=t=>` <span class="tg">${t}</span>`;
// headline, optional detail line, and a kind (info, ok, good, bad, win) that sets the colour and icon
function say(h,d='',k='info'){const m=$('msg');m.style.removeProperty('--c');m.className=k;m.innerHTML=`<span class="ic">${{ok:'✓',good:'≈',bad:'✗',info:'♟︎',win:'★'}[k]}</span><div><div class="mh">${h}</div>${d?`<div class="md">${d}</div>`:''}</div>`;
 if(!matchMedia('(prefers-reduced-motion:reduce)').matches)m.animate([{opacity:.3,transform:'translateY(5px)'},{opacity:1,transform:'none'}],{duration:180,easing:'ease-out'})}

// Plan note for the end of a line (notes.py -> notes/<id>.json -> position.note). Hover or click a point to see its squares on the board.
let NS=new Set(),NK='',NP=null;
const noteSq=t=>{const s=new Set();for(const m of t.matchAll(/(?<![a-h1-8])([a-h][1-8])\b/g))s.add(m[1]);
 for(const m of t.matchAll(/\b([a-h])-(?: and ([a-h])-)?files?\b/g))[m[1],m[2]].filter(Boolean).forEach(f=>{for(let r=1;r<=8;r++)s.add('f:'+f+r)});return s};
function setNS(s){if([...s].sort().join()==[...NS].sort().join())return;NS=s;draw()}
function noteShow(){const el=$('nt'),n=(mode=='p'||mode=='e')&&P[key]&&P[key].note;
 if(!n||Object.keys(P[key].moves).length){el.classList.add('nn');NK='';if(NS.size)NS=new Set();return}
 const id=O.id+' '+key;if(NK==id)return;NK=id;NP=null;NS=new Set();el.classList.remove('nn');
 const e=P[key].eval*(O.side=='black'?-1:1),lv=e>=2?['Winning','g']:e>=.6?['Better for you','g']:e>-.6?['Balanced','']:e>-1.5?['Slightly worse','c']:['Worse','c'],fb=JSON.parse(localStorage.nfb||'{}')[id]||0;
 const li=a=>a.map((x,i)=>`<li tabindex="0" class="${i?'mo':''}" data-t="${esc(x)}">${esc(x)}</li>`).join(''),more=n.p.length>1||n.w.length>1,ex=localStorage.nmore=='1';el.classList.toggle('ex',ex);
 el.innerHTML=`<div class="nhd"><p class="eb">After the opening</p><span class="lv ${lv[1]}" title="Engine evaluation from your side, in pawns">${lv[0]} · ${e>0?'+':e<0?'−':''}${Math.abs(e).toFixed(1)}</span></div>
 <p class="nh" tabindex="0" data-t="${esc(n.h)}">${esc(n.h)}</p>
 <div class="ng"><h4>Your plan</h4><ul>${li(n.p)}</ul></div><div class="ng w"><h4>Watch out for</h4><ul>${li(n.w)}</ul></div>
 <div class="ntip" tabindex="0" data-t="${esc(n.t)}"><b>Remember</b>${esc(n.t)}</div>
 <div class="nf"><span>Hover or tap a point to see it on the board.</span><span class="sp"></span>${more?`<button data-m aria-pressed="${ex}">${ex?'Show less':'Show more'}</button>`:''}<span>Useful?</span><button data-f="1" aria-pressed="${fb==1}">Yes</button><button data-f="-1" aria-pressed="${fb==-1}">Looks wrong</button></div>
 <div class="nf" style="margin-top:8px">Written by ${esc(({opus:'Claude Opus',sonnet:'Claude Sonnet'})[n.m]||n.m||'an AI model')} from engine analysis. It can be wrong, so trust the board over the text.</div>`}
$('nt').addEventListener('mouseover',e=>{const x=e.target.closest('[data-t]');if(x&&!NP)setNS(noteSq(x.dataset.t))});
$('nt').addEventListener('focusin',e=>{const x=e.target.closest('[data-t]');if(x&&!NP)setNS(noteSq(x.dataset.t))});
$('nt').addEventListener('mouseleave',()=>{if(!NP)setNS(new Set())});
$('nt').addEventListener('keydown',e=>{if((e.key=='Enter'||e.key==' ')&&e.target.dataset.t){e.preventDefault();e.target.click()}});
$('nt').addEventListener('click',e=>{const mb=e.target.closest('[data-m]');if(mb){const ex=$('nt').classList.toggle('ex');localStorage.nmore=ex?'1':'0';mb.textContent=ex?'Show less':'Show more';mb.setAttribute('aria-pressed',ex);NP=null;setNS(new Set());return}
 const f=e.target.closest('[data-f]');
 if(f){const d=JSON.parse(localStorage.nfb||'{}'),id=O.id+' '+key,v=+f.dataset.f;d[id]=d[id]==v?0:v;localStorage.nfb=JSON.stringify(d);$('nt').querySelectorAll('[data-f]').forEach(b=>b.setAttribute('aria-pressed',d[id]==+b.dataset.f));return}
 const x=e.target.closest('[data-t]');if(!x)return;$('nt').querySelectorAll('.pin').forEach(b=>b.classList.remove('pin'));
 if(NP===x){NP=null;setNS(new Set())}else{NP=x;x.classList.add('pin');setNS(noteSq(x.dataset.t))}});
function btn(t,f){const b=document.createElement('button');b.textContent=t;b.onclick=f;$('ctl').append(b);return b}
function go([san,m],drag){hist.push([key,last,sans.length]);key=m.next;last=[m.uci.slice(0,2),m.uci.slice(2,4)];anim=drag?null:last;sans.push(san);sel=hint=null;arrows=[];reds.clear();failed=false;beep(san.includes('x')?220:330)}
function start(m){clearTimeout(timer);aStop();rStop();setPage(m=='e'?'e':'p');mode=m;if(m=='e'||focus&&!kids(focus.key))focus=null;if(m=='e')weak=null;key=focus?focus.key:O.start;last=sel=hint=anim=null;hist=[];future=[];sans=O.base.concat(focus?focus.pre:[]);arrows=[];reds.clear();failed=false;
 step()}
function back(){if(mode!='e'||!hist.length)return;const h=hist.pop();future.push([key,sans.at(-1)]);[key,last]=h;sans.length=h[2];sel=null;arrows=[];step()}
// Practise only the lines that continue from the position currently shown in Explore.
function practiseHere(){sess=false;
 if(!kids(key)&&!mist){mist=true;try{localStorage.setItem('mistakes','1')}catch(e){}$('mis').setAttribute('aria-pressed',true);LV_reset()}
 focus={key,pre:sans.slice(O.base.length)};start('p')}
function allLines(){goPractice()}
function fwd(){const f=future.pop();if(f)go(ms().find(x=>x[0]==f[1])),step()}
function step(note){
 $('ctl').innerHTML=$('an').innerHTML='';draw();weakUI();if(mode=='e')followTree();treeRender();const l=ms();
 if(mode=='e'){const e=P[key].eval;say(`${white()?'White':'Black'} to move`,`Eval ${e>0?'+':''}${e}${l.length?'':' · End of this line'}`);
  moveTable(l);if(hist.length){btn('Back',back)}if(!l.length)btn('Analysis',()=>openAnalysis());else btn('Practise from here',practiseHere);btn('Restart',()=>start('e'));return}
 if(!l.length){const d=done();d[sans.slice(O.base.length).join(' ')]=1;save();if(sess)return sessFinish(note);const ap=allPaths(),n=ap.filter(q=>d[q.join(' ')]).length,all=n==ap.length;
  say(all?`🎉 All ${ap.length} lines completed${scope()}`:'Line complete',(note?`${sn(note.san)} was right. `:'')+(all?'Nice work. Start over to drill them again.':`${n} of ${ap.length} lines done${scope()}.`),'win');beep(660);btn(all?'Start over':'Next line',()=>{if(all){if(focus||weak)ap.forEach(q=>delete d[q.join(' ')]);else S.done={};save()}start('p')});btn('Analysis',()=>openAnalysis(note));if(focus||weak)btn('All lines',allLines);treeRender();draw();return}
 if(!userTurn()){note&&note.san?say(sn(note.san)+tag('Right move'),OPP()+' is thinking…','ok'):say(OPP()+' is thinking…');timer=setTimeout(()=>{const r=l.map(([s])=>rem(s)),u=r.some(Boolean),w=l.map(([s,m],i)=>(u?r[i]:leaves(m.next))*(1+(S.misses[m.next]||0)));let x=Math.random()*w.reduce((a,b)=>a+b),i=0;while((x-=w[i])>0)i++;go(l[i]);step({...note,b:l[i][0],bt:l[i][1].t})},600);return}
 {const more=l.length>1?` The repertoire has ${l.length} moves here.`:'',bl=note&&note.b?`${OPP()} played ${sn(note.b)}${note.bt?' — a common mistake. Punish it!':'.'} `:'';note&&note.san?say(sn(note.san)+tag('Right move'),bl+'Your move.'+more,'ok'):say(ME()+' to play',bl+'Find the move in the line.'+more)}
 btn('Hint',()=>{miss();const t=target(l),u=t[1].uci;if(hint){arrows=[u.slice(0,4)];say('Hint',`The line plays ${sn(t[0])}.`)}else{hint=u.slice(0,2);say('Hint','Move the highlighted piece.')}draw()});
 btn('Restart',()=>start('p'));if(focus||weak)btn('All lines',allLines);
}
// Explore: the moves at this position with the engine's verdict and how often players choose them (Lichess, 1600+ rated; P[key].f / .ft from build.py).
const fe=e=>Math.abs(e)>=50?(e>0?'+':'−')+'M':(Math.abs(e).toFixed(1)=='0.0'?'':e>0?'+':'−')+Math.abs(e).toFixed(1),fg=n=>n>=1e6?(n/1e6).toFixed(1)+'M':n>=1e3?Math.round(n/1e3)+'k':''+n;
function moveTable(l){const p=P[key],w=white(),f=p.f||{},tot=p.ft||0,seen=new Set(),pov=O.side=='black'?-1:1;
 const mk=(san,uci,m)=>{const lo=p.legal[uci]?p.legal[uci][1]:null;return{san,uci,m,lo,e:m&&P[m.next]?P[m.next].eval:p.eval+(w?-1:1)*(lo||0),g:f[san]||0}};
 const all=l.map(([s,m])=>(seen.add(s),mk(s,m.uci,m)));
 Object.entries(f).filter(([s])=>!seen.has(s)).sort((a,b)=>b[1]-a[1]).slice(0,3).forEach(([s])=>{const u=Object.entries(p.legal).find(([,v])=>v[0]==s);if(u){seen.add(s);all.push(mk(s,u[0],null))}});
 const bs=Object.entries(p.legal).sort((a,b)=>a[1][1]-b[1][1])[0];if(bs&&!seen.has(bs[1][0]))all.push({...mk(bs[1][0],bs[0],null),top:1});
 if(!all.length)return;
 all.sort((a,b)=>b.g-a.g||!a.m-!b.m||(a.lo??9)-(b.lo??9));
 const sib=all.filter(r=>r.m&&r.m.st&&!(r.m.t&&!r.m.main)),shs=sib.map(r=>r.m.st.sh),okst=sib.length>1&&sib.every(r=>r.m.st.n>=5)&&Math.max(...shs)-Math.min(...shs)>=10,styTag=r=>{if(!r.m||!r.m.st||sib.length<2)return'';let o='';const t=r.m.st,tip=`Sharpness ${t.sh} · Soundness ${t.sd} · ${t.n} main line${t.n==1?'':'s'}`;
  if(okst&&t.sh==Math.max(...shs))o+=`<em class="tg2 st" title="${tip}. Sharper than the alternative">sharper</em>`;else if(okst&&t.sh==Math.min(...shs))o+=`<em class="tg2 st" title="${tip}. Calmer than the alternative">calmer</em>`;
  if(t.g&&sib.some(x=>!x.m.st.g))o+=`<em class="tg2 st" title="${tip}. Gives up material">gambit</em>`;return o},mx=Math.max(1,...all.map(r=>r.g)),row=r=>{const rep=!!r.m,q=r.e*pov,c=q>=.6?'pos':q<=-.6?'neg':'eq',lc=r.lo==null?'':r.lo<=.05?'bst':r.lo<=.3?'':r.lo<1?'mid':'bad',pc=tot?r.g/tot*100:0;
  return`<div class="mr${rep?' rep':' oth'}"${rep?' tabindex="0" role="button"':''} data-u="${r.uci}" data-s="${esc(r.san)}" title="${rep?'In your lines: play '+r.san:r.san+' is not in your lines'}"><span class="sy" aria-label="${rep?'In your lines':'Not in your lines'}">${rep?'●':'○'}</span><span class="mv">${esc(r.san)}</span><span class="me ${c}" title="Evaluation after the move, White's view">${fe(r.e)}</span><span class="ml ${lc}" title="Evaluation lost against the engine's best move">${r.lo==null?'':r.lo<=.05?'best':'−'+r.lo.toFixed(1)}</span><span class="mf" title="${tot?`${fg(r.g)} of ${fg(tot)} games`:'No game data for this position'}"><i style="width:${r.g/mx*100}%"></i><b>${tot?(pc<1&&r.g?'<1':Math.round(pc))+'%':'–'}</b></span><span class="tgw">${r.m&&r.m.t?'<em class="tg2">mistake</em>':r.top?'<em class="tg2 t">engine’s top</em>':''}${styTag(r)}</span></div>`};
 $('an').innerHTML=`<div class="mt"><div class="mth"><span></span><span>Move</span><span>Eval</span><span title="Evaluation lost against the engine's best move">Loss</span><span>Played</span></div>${all.map(row).join('')}<div class="mn"><span class="sy on">●</span> in your lines &nbsp; <span class="sy">○</span> not in your lines${tot?`<br>Played: share of ${fg(tot)} Lichess games at 1600+ rating. Eval: White's view, after the move.`:`<br>Eval: White's view, after the move.`}</div></div>`;
 const saved=arrows.slice(),hv=el=>{arrows=el?[el.dataset.u.slice(0,4)]:saved.slice();draw()};
 $('an').querySelectorAll('.mr').forEach(el=>{el.onmouseenter=el.onfocus=()=>hv(el);el.onmouseleave=el.onblur=()=>hv(null);
  if(el.classList.contains('rep')){const go1=()=>{const t=l.find(y=>y[0]==el.dataset.s);arrows=[];future=[];go(t);step()};el.onclick=go1;el.onkeydown=e=>{if(e.key=='Enter'||e.key==' '){e.preventDefault();go1()}}}})}
// Opening name: the latest named position along the current line (names come from names.py)
function opName(){let k=O.start,nm=P[k].n||'';for(const s of sans.slice(O.base.length)){const m=P[k].moves[s];if(!m)break;k=m.next;nm=P[k].n||nm}return nm||O.name}
// Weak spots: positions where you missed your move (S.misses). The drill is every line through one of them.
const weakKeys=()=>Object.keys(S.misses||{}).filter(k=>S.misses[k]>0&&P[k]);
function weakUI(){const w=$('weak');w.innerHTML='';if(mode=='a'||mode=='r'||sess||weak)return;const ks=new Set(weakKeys());if(!ks.size)return;const n=allPaths(O.start,[],ks).length;if(!n)return;
 const b=document.createElement('button');b.textContent=`Drill weak spots (${ks.size} position${ks.size>1?'s':''}, ${n} line${n>1?'s':''})`;b.onclick=()=>{weak=ks;focus=null;start('p')};w.append(b)}
// Repertoire tree: collapsible, with done/total lines under every move. Collapsed by default so Practice isn't spoiled.
const openT=new Set();
function counts(){const c={},d=done();for(const p of allPaths(O.start,[],null)){const ok=!!d[p.join(' ')];for(let i=1;i<=p.length;i++){const q=p.slice(0,i).join(' ');(c[q]||(c[q]={t:0,d:0})).t++;if(ok)c[q].d++}}return c}
function followTree(){const p=sans.slice(O.base.length);for(let i=1;i<p.length;i++)openT.add(p.slice(0,i).join(' '))}
function treeRender(){if(!$('tree').open)return;const c=counts(),cur=sans.slice(O.base.length).join(' '),rows=[];
 const walk=(k,pre,depth,nm)=>{for(const[s,m]of Object.entries(P[k].moves)){if(!mist&&m.t)continue;
  const p=[...pre,s],q=p.join(' '),ply=O.base.length+pre.length,lab=(ply%2?`${(ply+1)/2}…`:`${ply/2+1}.`)+' '+s,leaf=!Object.values(P[m.next].moves).some(x=>mist||!x.t),n=P[m.next].n,g=c[q],o=openT.has(q);
  rows.push(`<div class="row${q==cur?' cur':''}" style="padding-left:${4+depth*12}px">${leaf?'<span class="cv"></span>':`<button class="cv" data-a="t" data-q="${q}" aria-label="${o?'Collapse':'Expand'}">${o?'▾':'▸'}</button>`}<span class="mv">${lab}</span>${m.t?'<span class="mk">mistake</span>':''}${g?`<span class="pg${g.d==g.t?' full':''}">${g.d}/${g.t}</span>`:''}${leaf?'':`<button data-a="p" data-q="${q}">Practise</button>`}<button data-a="v" data-q="${q}">View</button>${n&&n!=nm?`<span class="nm">${n}</span>`:''}</div>`);
  if(o)walk(m.next,p,depth+1,n||nm)}};
 walk(O.start,[],0,P[O.start].n||'');$('tr').innerHTML=rows.join('')}
function gotoPath(p){start('e');for(const s of p){const x=ms().find(y=>y[0]==s);if(!x)break;go(x)}future=[];step()}
$('tr').onclick=e=>{const b=e.target.closest('button');if(!b)return;const q=b.dataset.q,p=q.split(' ');
 if(b.dataset.a=='t'){openT.has(q)?openT.delete(q):openT.add(q);treeRender()}
 else if(b.dataset.a=='v')gotoPath(p);else{gotoPath(p);practiseHere()}};
$('tree').ontoggle=()=>{if($('tree').open){if(mode=='e')followTree();treeRender()}};
// Live analysis: Stockfish 19 (WASM) in a Web Worker for evaluation, chess.js for move rules.
// Entered from the end of a line; you can play moves for either side and the engine follows along.
let CH,eng,ch,snap,aFut=[],aleg={},aLines=[],cur='',busy=false,aRaf=0;
const LG=()=>mode=='a'?aleg:P[key].legal;
const aBar=()=>{const l=aLines[0];return l&&cur==ch.fen()?50+50*Math.tanh(l.sc/3):50};
const pvText=(sv,ply)=>sv.map((s,i)=>{const q=ply+i;return(q%2?i?'':`${(q-1)/2+1}… `:`${q/2+1}. `)+s}).join(' ');
async function openAnalysis(note){
 try{if(!CH){({Chess:CH}=await import(BASE+'/engine/chess.js'));eng=new Worker(BASE+'/engine/stockfish-19-lite-single.js');eng.onmessage=e=>aMsg(String(e.data));eng.postMessage('uci');eng.postMessage('setoption name MultiPV value 3')}}
 catch(e){say('Analysis unavailable','The engine needs the page served over http, e.g. python3 -m http.server.','bad');return}
 snap={mode,key,last,sans:sans.slice(),note};mode='a';clearTimeout(timer);

 ch=new CH();aFut=[];try{for(const m of sans)ch.move(m)}catch(e){ch=new CH(key+' 0 1')}aSync()}
function aSync(){
 key=ch.fen().split(' ').slice(0,4).join(' ');aleg={};
 for(const m of ch.moves({verbose:true}))aleg[m.from+m.to+(m.promotion||'')]=[m.san,0,m.promotion]
 sel=hint=null;arrows=[];reds.clear();aLines=[];
 $('ctl').innerHTML='';btn('Back to line',aExit);btn('◀ Back',aUndo).disabled=!ch.history().length;btn('Forward ▶',aFwd).disabled=!aFut.length;
 const over=ch.isGameOver();
 over?say(ch.isCheckmate()?'Checkmate':'Game over',ch.isCheckmate()?`${ch.turn()=='w'?'Black':'White'} wins.`:'The position is drawn.','win'):say('Analysis','Play moves for either side, or click an engine line to play its first move.');
 draw();aPanel();over?busy&&eng.postMessage('stop'):busy?eng.postMessage('stop'):aBegin()}
function aBegin(){cur=ch.fen();busy=true;aLines=[];eng.postMessage('position fen '+cur);eng.postMessage('go depth 22')}
function aMsg(t){
 if(t.startsWith('bestmove')){busy=false;if(mode=='a'&&cur!=ch.fen()&&!ch.isGameOver())aBegin();else aPanel();return}
 if(mode!='a'||cur!=ch.fen()||/bound/.test(t))return;
 const m=t.match(/^info depth (\d+) .*?multipv (\d+) score (cp|mate) (-?\d+) .*? pv (.+)$/);if(!m)return;
 const v=+m[4]*(ch.turn()=='w'?1:-1),mate=m[3]=='mate',c=new CH(cur),us=m[5].split(' ').slice(0,9),sv=[];
 for(const u of us){try{sv.push(c.move({from:u.slice(0,2),to:u.slice(2,4),promotion:u[4]}).san)}catch(e){break}}
 aLines[m[2]-1]={depth:+m[1],sc:mate?(v>0?20:-20):v/100,txt:mate?`${v>0?'+':'−'}M${Math.abs(v)}`:(v>=0?'+':'−')+Math.abs(v/100).toFixed(2),u:us[0],sv};
 aRaf=aRaf||requestAnimationFrame(()=>{aRaf=0;aPanel()})}
function aPanel(){if(mode!='a')return;const L=aLines.filter(Boolean);
 $('an').innerHTML=`<div class="ah">Stockfish 19 · depth ${L.length?L[0].depth:'…'}${busy?' · thinking':''} (White's view)</div>`+L.map(l=>`<div class="pv" data-u="${l.u}" title="Play ${l.sv[0]}"><span class="sc${l.sc<0?' neg':''}">${l.txt}</span> ${pvText(l.sv,sans.length)}</div>`).join('')+`<a target="_blank" rel="noopener" href="https://lichess.org/analysis/${ch.fen().replace(/ /g,'_')}">Open on Lichess ↗</a>`;
 $('an').querySelectorAll('.pv').forEach(d=>d.onclick=()=>amove(d.dataset.u.slice(0,2),d.dataset.u.slice(2,4),false,d.dataset.u[4]));
 evShow()}
function amove(f,t,drag,pr){sel=null;const h=aleg[f+t+(pr||'')];if(!h){draw();return}
 ch.move({from:f,to:t,promotion:h[2]});aFut=aFut.at(-1)==h[0]?aFut.slice(0,-1):[];sans.push(h[0]);last=[f,t];anim=drag?null:last;beep(h[0].includes('x')?220:330);aSync()}
function aUndo(){const u=ch.undo();if(!u)return;aFut.push(u.san);sans.pop();const h=ch.history({verbose:true});last=h.length?[h.at(-1).from,h.at(-1).to]:snap.last;anim=null;aSync()}
function aFwd(){const m=aFut.pop();if(!m)return;const v=ch.move(m);sans.push(m);last=[v.from,v.to];anim=null;aSync()}
function aStop(){if(busy&&eng)eng.postMessage('stop')}
function aExit(){aStop();mode=snap.mode;key=snap.key;last=snap.last;sans=snap.sans;sel=hint=null;arrows=[];$('an').innerHTML='';
 step(snap.note)}
function miss(){if(!failed){failed=true;S.tried++;S.misses[key]=(S.misses[key]||0)+1;save()}}
// A pawn reaching the last rank asks which piece to promote to; legal moves are keyed from+to+piece (e7e8q).
function promoAsk(from,to,drag){const pc=pieces()[from];if(!pc||pc.toLowerCase()!='p'||(to[1]!='8'&&to[1]!='1'))return false;
 const ok=mode=='a'?['q','r','b','n'].some(p=>aleg[from+to+p]):mine()&&['q','r','b','n'].some(p=>P[key].legal[from+to+p]);if(!ok)return false;
 const w=white(),[x,y]=xy(to),Bx=$('board'),cs=Bx.offsetWidth/8,top=y==0,el=document.createElement('div');el.id='pr';el.className='cg-wrap';
 el.style.cssText=`left:${Bx.offsetLeft+x*cs}px;top:${Bx.offsetTop+(top?0:7*cs-0)}px;width:${cs}px`;
 el.innerHTML=(top?['q','n','r','b']:['b','r','n','q']).map(p=>`<button data-p="${p}" aria-label="Promote to ${N[p]}" style="height:${cs}px"><piece class="${N[p]} ${w?'white':'black'}"></piece></button>`).join('');
 if(!top)el.style.top=Bx.offsetTop+(8*cs-4*cs)+'px';
 const close=()=>{el.remove();removeEventListener('pointerdown',out,true);sel=null;draw()},out=e=>{if(!el.contains(e.target)){e.stopPropagation();close()}};
 el.onclick=e=>{const b=e.target.closest('button');if(!b)return;el.remove();removeEventListener('pointerdown',out,true);move(from,to,drag,b.dataset.p)};
 $('left').append(el);setTimeout(()=>addEventListener('pointerdown',out,true));return true}
function move(from,to,drag,pr){
 if(!pr&&promoAsk(from,to,drag))return;
 if(mode=='a')return amove(from,to,drag,pr);
 const hit=mine()&&P[key].legal[from+to+(pr||'')];sel=null;if(!hit){draw();return}
 const[san,loss]=hit,l=ms(),x=l.find(m=>m[0]==san);
 if(x&&x[0]==san){if(mode=='p'&&!failed){S.tried++;S.right++;if(S.misses[key])S.misses[key]--;save()}future=[];go(x,drag);step({san})}
 else{if(mode=='p'&&loss>.3)miss();beep(130);draw();mode=='e'?say(sn(san)+tag('Not in these lines'),loss<=.3?`The engine rates it about as good (loses ${loss}).`:`It gives up ${loss} pawns against the engine’s best.`,loss<=.3?'good':'bad')
  :loss<=.3?say(sn(san)+tag('Good move'),'Just not the one this line trains. Try again, or see the line’s move.','good')
  :say(sn(san)+tag(`Gives up ${loss} pawns`),'Try again.','bad');
  if(mode=='p'&&loss<=.3&&!$('show')){const b=document.createElement('button');b.id='show';b.textContent='Show line move';b.onclick=()=>{const t=target(l),u=t[1].uci;arrows=[u.slice(0,4)];say(`The line plays ${sn(t[0])}`,`Your ${sn(san)} was fine too. Now play the line’s move.`);b.remove();draw()};$('ctl').prepend(b)}}
}
// Game review: paste a PGN and a second Stockfish worker scores every position. Each move is graded by the win chance it gave up
// (Lichess win-probability curve): best = the engine's move, good <= 5%, inaccuracy <= 10%, mistake <= 20%, blunder above that.
const RC={best:['Best move','★','#12a594'],good:['Good move','✓','#b9a8ff'],inacc:['Inaccuracy','?!','#f2c14e'],mist:['Mistake','?','#f08a3c'],blun:['Blunder','??','#e5484d']};
const wp=cp=>50+50*(2/(1+Math.exp(-.00368208*Math.max(-1500,Math.min(1500,cp))))-1);
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'})[c]);
let R=null,rw=null;
const EX='[White "Paul Morphy"]\n[Black "Duke of Brunswick & Count Isouard"]\n[Event "Paris Opera"]\n\n1. e4 e5 2. Nf3 d6 3. d4 Bg4 4. dxe5 Bxf3 5. Qxf3 dxe5 6. Bc4 Nf6 7. Qb3 Qe7 8. Nc3 c6 9. Bg5 b5 10. Nxb5 cxb5 11. Bxb5+ Nbd7 12. O-O-O Rd8 13. Rxd7 Rxd7 14. Rd1 Qe6 15. Bxd7+ Nxd7 16. Qb8+ Nxb8 17. Rd8# 1-0';
function rPlayers(){const t=$('pt'),b=$('pb');if(mode!='r'||!R){t.innerHTML=b.innerHTML='';return}
 const nm=c=>{const n=R.H[c=='w'?'White':'Black'];return n&&n!='?'?n:c=='w'?'White':'Black'},one=c=>`<span><i class="d ${c}"></i>${esc(nm(c))}</span><span class="ac">${R.acc&&R.acc[c]!=null?R.acc[c].toFixed(0)+'% accuracy':''}</span>`;
 t.innerHTML=one(flip?'w':'b');b.innerHTML=one(flip?'b':'w')}
function rStop(){if(rw){rw.terminate();rw=null}R=null;$('rv').hidden=true;$('rf').innerHTML=$('ro').innerHTML=''}
function openReview(){clearTimeout(timer);aStop();rStop();mode='r';setPage('r');flip=pov=='b';povUI();last=sel=hint=anim=null;arrows=[];reds.clear();sans=[];key='rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq -';
 
 $('ctl').innerHTML=$('an').innerHTML=$('weak').innerHTML='';$('rv').hidden=false;let old='';try{old=localStorage.getItem('pgn')||''}catch(e){}
 $('rf').innerHTML=`<textarea id="rp" placeholder="Paste a PGN or a move list, e.g. 1. e4 e5 2. Nf3 Nc6" aria-label="PGN" spellcheck="false">${esc(old)}</textarea><p><label>Depth <select id="rd"><option value="12">Fast (12)</option><option value="18" selected>Standard (18)</option><option value="22">Deep (22)</option></select></label> <button id="rgo" class="pri">Analyse game</button><button class="lk" id="rex">Try an example</button></p><div id="rer" class="er"></div>`;
 $('rgo').onclick=()=>rStart($('rp').value,+$('rd').value);$('rex').onclick=()=>{$('rp').value=EX};
 say('Game review','Paste a game (PGN) below to see your best moves, inaccuracies, mistakes and blunders.');draw()}
async function rStart(txt,depth){
 const er=m=>$('rer').textContent=m;er('');
 if(!txt.trim())return er('Paste a PGN first.');
 try{if(!CH)({Chess:CH}=await import(BASE+'/engine/chess.js'))}catch(e){return er('The engine needs the page served over http, e.g. python3 -m http.server.')}
 let g=new CH(),h;try{g.loadPgn(txt);h=g.history({verbose:true})}catch(e){return er('Could not read that PGN: '+String(e.message).slice(0,100))}
 if(!h.length)return er('No moves found. Paste a full PGN or a move list.');
 try{localStorage.setItem('pgn',txt)}catch(e){}
 try{rw=new Worker(BASE+'/engine/stockfish-19-lite-single.js')}catch(e){return er('Could not start the engine.')}
 const H=g.getHeaders(),me=R={h,H,n:h.length,depth,fens:[h[0].before,...h.map(m=>m.after)],ev:[],cls:[],loss:[],idx:0,title:`${H.White&&H.White!='?'?H.White:'White'} vs ${H.Black&&H.Black!='?'?H.Black:'Black'}`};
 rw.postMessage('uci');rw.postMessage('setoption name MultiPV value 1');
 $('rf').innerHTML='';rShow(0);
 for(let i=0;i<=me.n;i++){
  const e=await rEval(me.fens[i],depth,me);if(R!==me)return;me.ev[i]=e;if(i>1)rGrade(i-1);if(i==me.n)rGrade(i);rRender(i==me.n);
  if(R===me&&(me.idx==i||me.idx==i-1&&i<me.n||i==me.n))rShow(me.idx)}
 rw&&(rw.terminate(),rw=null);rBook()}
// Score one position: White-view centipawns (mate counts as +-1500), a label, and the engine's best move.
function rEval(fen,depth,me){return new Promise(res=>{
 const c=new CH(fen),w=c.turn()=='w'?1:-1,fmt=cp=>(cp>0?'+':cp<0?'−':'')+Math.abs(cp/100).toFixed(2);
 if(!c.moves().length||c.isDraw()){const cp=c.isCheckmate()?-1500*w:0;return res({cp,txt:c.isCheckmate()?(cp>0?'1-0':'0-1'):fmt(0)})}
 let last=null;rw.onmessage=ev=>{const t=String(ev.data);
  if(t.startsWith('info')&&!/bound/.test(t)){const m=t.match(/score (cp|mate) (-?\d+).* pv (\S+)/);if(m)last=m}
  else if(t.startsWith('bestmove')){if(R!==me)return;const m=last;if(!m)return res({cp:0,txt:fmt(0),u:t.split(' ')[1]});
   const v=+m[2]*w;res(m[1]=='mate'?{cp:v>0?1500:-1500,txt:(v>0?'+':'−')+'M'+Math.abs(m[2]),u:m[3]}:{cp:v,txt:fmt(v),u:m[3]})}};
 rw.postMessage('position fen '+fen);rw.postMessage('go depth '+depth)})}
// A search from the position after the move sees one ply deeper. When the opponent then played the engine's own best reply, trust that deeper score.
function rGrade(i){const R_=R,m=R_.h[i-1],nx=R_.h[i],deep=nx&&R_.ev[i+1]&&R_.ev[i].u==nx.from+nx.to+(nx.promotion||''),a=wp(R_.ev[i-1].cp),b=wp(R_.ev[deep?i+1:i].cp),loss=Math.max(0,m.color=='w'?a-b:b-a),u=m.from+m.to+(m.promotion||'');
 R_.loss[i]=loss;R_.cls[i]=u==R_.ev[i-1].u||loss<.5?'best':loss<=5?'good':loss<=10?'inacc':loss<=20?'mist':'blun'}
const acc=l=>Math.max(0,Math.min(100,103.1668*Math.exp(-.04354*l)-3.1669));
function rRender(fin){if(mode!='r'||!R)return;const r=R,ks=Object.keys(RC),side=c=>{const o={},ls=[];ks.forEach(k=>o[k]=0);r.cls.forEach((k,i)=>{if(k&&r.h[i-1].color==c){o[k]++;ls.push(acc(r.loss[i]))}});o.acc=ls.length?ls.reduce((a,b)=>a+b)/ls.length:null;return o},W=side('w'),B=side('b'),got=r.ev.length;r.acc={w:W.acc,b:B.acc};rPlayers();
 let html=`<div class="ah">Stockfish 19 · depth ${r.depth} · ${fin?'review complete':`analysing ${got} of ${r.n+1}…`}</div>`;
 html+=`<div class="rs"><span class="hd">${esc(r.H.White&&r.H.White!='?'?r.H.White:'White')}</span><span class="hd m">vs</span><span class="hd">${esc(r.H.Black&&r.H.Black!='?'?r.H.Black:'Black')}</span>`+
  ks.map(k=>`<span class="c">${W[k]}</span><span class="l"><span class="bg" style="color:${RC[k][2]}">${RC[k][1]}</span> ${RC[k][0]}</span><span class="c">${B[k]}</span>`).join('')+
  `<span class="c ac">${W.acc==null?'–':W.acc.toFixed(0)+'%'}</span><span class="l ac">Accuracy</span><span class="c ac">${B.acc==null?'–':B.acc.toFixed(0)+'%'}</span></div>`;
 const n=r.n,pts=r.ev.map((e,i)=>`${(i/n*300).toFixed(1)},${(60-wp(e.cp)*.6).toFixed(1)}`);
 html+=`<svg id="rg" viewBox="0 0 300 60" preserveAspectRatio="none" aria-label="Evaluation graph"><path d="M0,60 L${pts.join(' L')} L${((got-1)/n*300).toFixed(1)},60Z" fill="#e9e6f2"/><line x1="0" x2="300" y1="30" y2="30" stroke="#7a6ca8" stroke-width=".6"/><line id="rgm" y1="0" y2="60" stroke="#f08a6c" stroke-width="1.5"/></svg><div id="rl">`;
 for(let i=1;i<=n;i+=2){html+=`<div class="rr"><span class="rn">${(i+1)/2}.</span>`+[i,i+1].map(j=>j>n?'<span class="rb"></span>':`<button class="rb" data-i="${j}"${r.cls[j]?'':' disabled'}>${r.cls[j]?`<span class="bg" style="color:${RC[r.cls[j]][2]}">${RC[r.cls[j]][1]}</span>`:'<span class="bg">·</span>'}${esc(r.h[j-1].san)}</button>`).join('')+'</div>'}
 const st=$('rl')?$('rl').scrollTop:0;$('ro').innerHTML=html+'</div>';$('rl').scrollTop=st;
 $('rg').onclick=e=>{const b=$('rg').getBoundingClientRect();rShow(Math.max(0,Math.min(n,Math.round((e.clientX-b.left)/b.width*n))))};
 $('rl').onclick=e=>{const b=e.target.closest('button');if(b&&!b.disabled)rShow(+b.dataset.i)};rMark()}
function rMark(){if(!R||mode!='r'||!$('rgm'))return;const x=R.idx/R.n*300;$('rgm').setAttribute('x1',x);$('rgm').setAttribute('x2',x);
 document.querySelectorAll('#rl .rb').forEach(b=>b.classList.toggle('cur',+b.dataset.i==R.idx));const c=document.querySelector('#rl .cur');if(c&&!$('rl').matches(':hover'))c.scrollIntoView({block:'nearest'})}
function rSay(h,d,c,sym){const m=$('msg');m.className='';m.style.setProperty('--c',c);m.innerHTML=`<span class="ic">${sym}</span><div><div class="mh">${h}</div>${d?`<div class="md">${d}</div>`:''}</div>`}
function rShow(i){if(!R)return;const r=R;i=Math.max(0,Math.min(r.n,i));r.idx=i;const m=i?r.h[i-1]:null;
 key=r.fens[i].split(' ').slice(0,4).join(' ');last=m?[m.from,m.to]:null;sel=hint=null;reds.clear();anim=null;arrows=[];
 const k=r.cls[i],pre=i?`${Math.ceil(i/2)}${i%2?'.':'…'} `:'',bu=i&&r.ev[i-1]&&r.ev[i-1].u;
 if(k&&k!='best'&&bu)arrows=[bu];
 $('ctl').innerHTML='';btn('◀ Back',()=>rShow(r.idx-1)).disabled=!i;btn('Forward ▶',()=>rShow(r.idx+1)).disabled=i>=r.n;
 const nx=r.cls.findIndex((c,j)=>j>i&&(c=='mist'||c=='blun'));btn('Next mistake',()=>rShow(nx)).disabled=nx<0;btn('New review',openReview);
 if(!m)rSay('Start of the game',r.ev.length<=r.n?'Analysing…':'Use Forward or click a move to step through.','#7a6ca8','♟︎');
 else if(!k)rSay(`${pre}${sn(esc(m.san))}`,'Analysing…','#7a6ca8','…');
 else{let bs='';if(k!='best'&&bu){try{const c=new CH(r.fens[i-1]);bs=c.move({from:bu.slice(0,2),to:bu.slice(2,4),promotion:bu[4]}).san}catch(e){}}
  rSay(`${pre}${sn(esc(m.san))}${tag(RC[k][0])}`,(k=='best'?'The engine’s top choice. ':bs?`Best was ${sn(esc(bs))} (${r.ev[i-1].txt}). `:'')+(k=='best'||k=='good'&&r.loss[i]<2?'':`Cost about ${r.loss[i].toFixed(0)}% win chance. `)+`Eval ${r.ev[i].txt}.`,RC[k][2],RC[k][1])}
 draw();rMark()}
// ---- Repertoire selection across all openings ----
// A "line" is a root-to-leaf path. Main lines end where no non-mistake reply is left; mistake lines run on through the opponent's mistakes.
const OIDS=Object.keys(D.openings),LINES={},SEL={},NAV={l:'tl',p:'tp',e:'te',r:'br'};
// Clean URLs (/practice, /repertoire, /explore, /review) via the History API; the server answers every one of them with index.html.
const ROUTE={l:'/repertoire',p:'/practice',e:'/explore',r:'/review'},TITLE={l:'Repertoire',p:'Practice',e:'Explore',r:'Game review'};let ROUTING=false;
const rel=()=>location.pathname.slice(BASE.length).replace(/\/+$/,'')||'/';
function route(){const p=rel(),pg=Object.keys(ROUTE).find(k=>ROUTE[k]==p);ROUTING=true;
 try{pg=='l'?showList():pg=='e'?goExplore():pg=='r'?openReview():pg=='p'?goPractice():(selCount()?goPractice():showList());if(!pg)history.replaceState(null,'',BASE+ROUTE[document.body.dataset.pg]+location.search+location.hash)}finally{ROUTING=false}}
addEventListener('popstate',route);
function setPage(pg){document.body.dataset.pg=pg;document.title=TITLE[pg]+' · Mingoose Chess';if(!ROUTING&&rel()!=ROUTE[pg])history[rel()=='/'?'replaceState':'pushState'](null,'',BASE+ROUTE[pg]+(rel()=='/'?location.search+location.hash:''));for(const k in NAV)$(NAV[k]).setAttribute('aria-pressed',k==pg);document.querySelectorAll('[data-on]').forEach(e=>e.hidden=!e.dataset.on.includes(pg))}
function linesOf(id){if(LINES[id])return LINES[id];const Q=D.openings[id].positions,seen=new Set(),out=[],onp=new Set();
 const add=(tag,k,p,t)=>{if(!seen.has(tag+k)){seen.add(tag+k);out.push({p,t,q:p.join(' ')})}};
 const go=(k,p,t)=>{if(onp.has(k))return;onp.add(k);const c=Object.entries(Q[k].moves);
  if(!t&&!c.some(([s,m])=>!m.t))add('M',k,p,false);else if(t&&!c.length)add('X',k,p,true);
  c.forEach(([s,m])=>go(m.next,[...p,s],t||!!m.t));onp.delete(k)};
 go(D.openings[id].start,[],false);return LINES[id]=out}
const prog=id=>{if(id==O.id)return S;try{return JSON.parse(localStorage.getItem(id))||{}}catch(e){return{}}};
function loadSel(){let v=null;try{v=JSON.parse(localStorage.getItem('sel'))}catch(e){}
 for(const id of OIDS){const ls=linesOf(id),ok=new Set(ls.map(l=>l.q));SEL[id]=new Set(v?(v[id]||[]).filter(q=>ok.has(q)):ls.filter(l=>!l.t).map(l=>l.q))}
 try{const pd=JSON.parse(localStorage.getItem('pend'));localStorage.removeItem('pend');if(pd&&SEL[pd.id]){prefixLines(pd.id,pd.rel).forEach(l=>SEL[pd.id].add(l.q));saveSel()}}catch(e){}}
const saveSel=()=>{try{const o={};for(const id of OIDS)o[id]=[...SEL[id]];localStorage.setItem('sel',JSON.stringify(o))}catch(e){}};
// Openings the user made (mine.js) are added to and removed from the running page without a reload.
const opLabel=o=>o.name+(o.side=='black'?' (as Black)':'');
function registerOpening(o){const id=o.id,old=new Set((LINES[id]||[]).map(l=>l.q)),isNew=!D.openings[id];D.openings[id]=o;delete LINES[id];
 if(isNew){OIDS.push(id);OPENO.add(id);SEL[id]=new Set();$('op').add(new Option(opLabel(o),id))}else{const x=[...$('op').options].find(x=>x.value==id);if(x)x.text=opLabel(o)}
 const ls=linesOf(id),ok=new Set(ls.map(l=>l.q));for(const q of [...SEL[id]])if(!ok.has(q))SEL[id].delete(q);
 ls.forEach(l=>{if(!old.has(l.q))SEL[id].add(l.q)});saveSel();if(O&&O.id==id){O=o;P=o.positions}
 mineFill();if(document.body.dataset.pg=='l')listRender()}
function unregisterOpening(id){delete D.openings[id];delete LINES[id];delete SEL[id];OPENO.delete(id);const i=OIDS.indexOf(id);if(i>=0)OIDS.splice(i,1);
 [...$('op').options].forEach(x=>x.value==id&&x.remove());try{localStorage.removeItem(id)}catch(e){}saveSel();if(O&&O.id==id)load(OIDS[0]);mineFill();if(document.body.dataset.pg=='l')listRender()}
const selCount=()=>OIDS.reduce((n,id)=>n+SEL[id].size,0);
// Practice scope: null = the whole repertoire (the saved selection SEL); otherwise a temporary override {id?, name, temp?, lines:{openingId:Set(line)}} that never touches SEL.
let SC=null;const ss=id=>SC?SC.lines[id]:SEL[id],scIds=()=>SC?Object.keys(SC.lines):OIDS;
const scopeSet=id=>SEL[id].size?SEL[id]:new Set(linesOf(id).filter(l=>!l.t).map(l=>l.q));
const sessPaths=()=>{const set=ss(O.id);return set?linesOf(O.id).filter(l=>set.has(l.q)).map(l=>l.p):[]};
const inSel=s=>preSet.has(sans.slice(O.base.length).concat(s).join(' '));
function sessSetup(){preSet=new Set();const set=ss(O.id)||new Set;for(const l of linesOf(O.id))if(set.has(l.q))for(let i=1;i<=l.p.length;i++)preSet.add(l.p.slice(0,i).join(' '))}
function sessTotals(){let t=0,d=0,ops=0;for(const id of scIds()){const set=ss(id);if(!set||!set.size)continue;ops++;const dn=prog(id).done||{};for(const l of linesOf(id))if(set.has(l.q)){t++;if(dn[l.q])d++}}return{t,d,ops}}
function sessPick(){const c=[];for(const id of scIds()){const set=ss(id);if(!set||!set.size)continue;const dn=prog(id).done||{},n=linesOf(id).filter(l=>set.has(l.q)&&!dn[l.q]).length;if(n)c.push([id,n])}return c}
function sessReset(){for(const id of scIds()){const set=ss(id);if(!set||!set.size)continue;const p=prog(id);if(!p.done)continue;for(const q of set)delete p.done[q];if(id==O.id)save();else try{localStorage.setItem(id,JSON.stringify(p))}catch(e){}}}
// Pick the next opening in proportion to its unfinished selected lines, then start a line there.
function sessNext(){let c=sessPick();if(!c.length){sessReset();c=sessPick()}if(!c.length)return showList();
 let x=Math.random()*c.reduce((a,b)=>a+b[1],0),i=0;while((x-=c[i][1])>0)i++;
 if(c[i][0]!=O.id)load(c[i][0]);sess=true;focus=weak=null;sessSetup();start('p')}
function sessFinish(note){const T=sessTotals(),all=T.d==T.t;
 say(all?`🎉 All ${T.t} selected lines completed`:'Line complete',(note&&note.san?`${sn(note.san)} was right. `:'')+(all?'Nice work. Start over to drill them again.':`${T.d} of ${T.t} selected lines done.`),'win');beep(660);
 btn(all?'Start over':'Next line',()=>{if(all)sessReset();sessNext()});btn('Analysis',()=>openAnalysis(note));if(SC)btn('Whole repertoire',()=>goPractice());draw()}
function goPractice(keep){if(keep!==true)SC=null;sess=true;focus=weak=null;scopeUI();SC||selCount()?sessNext():showList()}
function setScope(id){SC={id,name:D.openings[id].name,lines:{[id]:scopeSet(id)}}}
function scopeUI(){const s=$('psc');if(!s)return;const o=[`<option value="">Whole repertoire · ${selCount()} lines</option>`];
 for(const id of OIDS){const n=scopeSet(id).size;o.push(`<option value="${id}">${esc(D.openings[id].name)} · ${n} line${n==1?'':'s'}</option>`)}
 if(SC&&SC.temp)o.push(`<option value="t">${esc(SC.name)} · 1 line</option>`);
 s.innerHTML=o.join('');s.value=SC?SC.temp?'t':SC.id:''}
$('psc').onchange=e=>{const v=e.target.value;if(v=='t')return;v?setScope(v):SC=null;goPractice(true)};
function goExplore(){sess=false;start('e')}
function statsHTML(){let n,t,x;if(sess){const T=sessTotals();n=T.d;t=T.t;x=SC?` lines completed · ${esc(SC.name)}`:` selected lines completed across ${T.ops} opening${T.ops==1?'':'s'}`}else{const ap=allPaths();t=ap.length;n=ap.filter(q=>done()[q.join(' ')]).length;x=` lines completed${scope()}`}
 return `<div class="pbar"><span style="width:${t?n/t*100:0}%"></span></div><strong>${n} of ${t}</strong>${x}${S.tried?` · ${S.right} of ${S.tried} moves found first try`:''}`}
// ---- Repertoire page ----
const LF={q:'',k:'all'};
const fmtMoves=(a,off)=>a.map((s,i)=>{const ply=off+i;return ply%2==0?`${ply/2+1}. ${s}`:i==0?`${(ply+1)/2}… ${s}`:s}).join(' ');
const labels=id=>{const o=D.openings[id],t=o.style;return(o.name+' '+(o.side=='black'?'black':'white')+' '+(t?t.b.join(' '):'')+(o.mine?' mine':'')).toLowerCase()};
const labHit=id=>{if(!LF.q)return false;const L=labels(id);return LF.q.split(/\s+/).every(w=>L.includes(w))};
const shown=id=>{const o=D.openings[id],lh=labHit(id);return linesOf(id).map((l,i)=>{if(!l.tx){l.b=fmtMoves(o.base,0);l.tx=fmtMoves(l.p,o.base.length);l.low=(l.b+' '+l.tx).toLowerCase()}return[l,i]}).filter(([l])=>(LF.k=='all'||(LF.k=='sel'?SEL[id].has(l.q):(LF.k=='mist')==l.t))&&(!LF.q||lh||l.low.includes(LF.q)))};
function showList(){clearTimeout(timer);aStop();rStop();mode='l';setPage('l');listRender()}
// The Repertoire page is a collapsible tree per opening. A row is a stretch of moves up to the next branching point;
// ticking a row selects every line below it (a partly ticked row shows a dash). While searching or filtering, everything is expanded.
const fmtH=(a,off)=>a.map((s,i)=>{const ply=off+i,n=ply%2==0?`${ply/2+1}.`:i==0?`${(ply+1)/2}…`:'';return(n?`<span class="mn">${n}</span> `:'')+`<span class="ms">${esc(s)}</span>`}).join(' ');
const pctBar=(n,t)=>`<span class="cb"><span style="width:${t?n/t*100:0}%"></span></span>`;
const OPENO=new Set(),OPENR=new Set();let NODES={},NID=0;
function buildTrie(id,sh){const o=D.openings[id],Q=o.positions,root={k:new Map(),idx:[],own:0,q:'',d:0,key:o.start};
 for(const[l,i]of sh){let n=root;n.idx.push(i);l.p.forEach((s,d)=>{let c=n.k.get(s);if(!c){const m=n.key&&Q[n.key].moves[s];c={s,k:new Map(),idx:[],own:0,d:d+1,q:n.q?n.q+' '+s:s,key:m?m.next:null,uci:m?m.uci:null};n.k.set(s,c)}c.idx.push(i);n=c});n.own++}return root}
function listRows(id,node,depth,auto,out,nm){const o=D.openings[id],L=linesOf(id),set=SEL[id],dn=prog(id).done||{};
 const kids=[...node.k.values()].sort((a,b)=>(a.idx.every(i=>L[i].t)-b.idx.every(i=>L[i].t))||b.idx.length-a.idx.length);
 for(const c of kids){let e=c;const seg=[c.s];while(e.k.size==1&&!e.own){e=e.k.values().next().value;seg.push(e.s)}
  const leaf=!e.k.size,key=id+'|'+e.q,open=auto||OPENR.has(key),n=e.idx.filter(i=>set.has(L[i].q)).length,nid='n'+NID++,
   name=(e.key&&o.positions[e.key].n)||'',allT=e.idx.every(i=>L[i].t);NODES[nid]={o:id,idx:e.idx,key,pk:e.key,uci:e.uci,q:e.q,name};
  out.push(`<div class="tn${n==e.idx.length?' sel':''}${depth?' in':''}" style="margin-left:${depth?8+depth*16:0}px"><button class="tx${open?' o':''}" data-a="x" data-n="${nid}" aria-label="${open?'Collapse':'Expand'}"${leaf?' style="visibility:hidden"':''}>▸</button><input type="checkbox" class="tc" data-n="${nid}"${n==e.idx.length?' checked':n?' data-ind="1"':''} aria-label="Select these lines"><span class="tl" data-a="${leaf?'s':'x'}" data-n="${nid}"><span class="mv">${fmtH(seg,o.base.length+c.d-1)}</span>${name&&name!=nm?`<span class="nm">${esc(name)}</span>`:''}</span>${allT?'<span class="mk">mistake</span>':''}${leaf&&dn[L[e.idx[0]].q]?'<span class="dn" title="Completed">✓</span>':''}${leaf?'':`<span class="cn">${pctBar(n,e.idx.length)}${n}/${e.idx.length}</span>`}</div>`);
  if(!leaf&&open)listRows(id,e,depth+1,auto,out,name||nm)}}
function listRender(){const auto=!!LF.q||LF.k!='all',y=scrollY;let h='';NODES={};NID=0;lastPrev='';
 let side0='';const ord=[...OIDS].sort((a,b)=>((D.openings[a].side=='black')-(D.openings[b].side=='black'))||D.openings[a].name.localeCompare(D.openings[b].name)),cnt={white:0,black:0};ord.forEach(id=>{if(shown(id).length)cnt[D.openings[id].side=='black'?'black':'white']++});
 if(!auto&&ord.length>1)h+='<div class="lex"><button data-a="xall">Expand all openings</button><button data-a="call">Collapse all</button></div>';
 for(const id of ord){const sh=shown(id);if(!sh.length)continue;{const sd=D.openings[id].side=='black'?'black':'white';if(sd!=side0){side0=sd;h+=`<h2 class="sg">Playing ${sd=='black'?'Black':'White'} <em>${cnt[sd]} opening${cnt[sd]==1?'':'s'}</em></h2>`}}const o=D.openings[id],L=linesOf(id),set=SEL[id],idx=sh.map(x=>x[1]),n=idx.filter(i=>set.has(L[i].q)).length,open=auto||OPENO.has(id),rows=[];
  NODES['o'+id]={o:id,idx,pk:o.start,uci:null,q:'',name:''};if(open)listRows(id,buildTrie(id,sh),0,auto,rows,'');
  h+=`<div class="og"><div class="oh"><button class="tx${open?' o':''}" data-a="o" data-o="${id}" aria-label="${open?'Collapse':'Expand'}">▸</button><input type="checkbox" class="tc" data-n="o${id}"${n==idx.length?' checked':n?' data-ind="1"':''} aria-label="Select the whole opening"><h3 data-a="o" data-o="${id}">${esc(o.name)}${o.side=='black'?' <span class="sd">Black</span>':''}${o.mine?' <span class="sd mi">Mine</span>':''}</h3>${o.style?`<span class="ol">${o.style.b.map(x=>`<button class="tg2 st" data-a="tag" data-t="${esc(x.toLowerCase())}" title="Search ${esc(x)} openings">${esc(x)}</button>`).join('')}</span><span class="os" title="Sharpness / Theory load / Soundness">${o.style.sh} · ${o.style.th} · ${o.style.sd}</span>`:''}<span class="oc">${pctBar(n,idx.length)}${n} of ${idx.length} selected</span><span class="ob"><button data-a="prac" data-o="${id}" title="Practise only this opening; your selection stays as it is">Practise</button><button data-a="all" data-o="${id}">Select all</button><button data-a="none" data-o="${id}">Clear</button><button data-a="main" data-o="${id}">Add main lines</button>${o.mine?`<button data-a="ren" data-o="${id}">Rename</button><button data-a="del" data-o="${id}">Delete</button>`:''}</span></div>${open?`<div class="ob2">Starts after ${o.base.length?fmtH(o.base,0):'the initial position'}</div>`+rows.join(''):''}</div>`}
 $('ll').innerHTML=h||'<p class="empty">No lines match.</p>';$('ll').querySelectorAll('input[data-ind]').forEach(c=>c.indeterminate=true);
 const n=selCount(),m=OIDS.filter(id=>SEL[id].size).length;$('lc').textContent=`${n} line${n==1?'':'s'}${m?` · ${m} opening${m==1?'':'s'}`:''} selected`;$('lgo').disabled=!n;{let t=0,c=0;OIDS.forEach(id=>shown(id).forEach(([l])=>{t++;if(SEL[id].has(l.q))c++}));const m=$('lma');m.checked=t>0&&c==t;m.indeterminate=c>0&&c<t}$('lgo').disabled=!n;scrollTo(0,y);if(!$('lpb').firstChild){const k=Object.keys(NODES)[0];k&&setPrev(k)}}
const listSync=listRender;
const FILES='abcdefgh';let lastPrev='';
function miniBoard(pk,uci,fl){const pc={};pk.split(' ')[0].split('/').forEach((row,r)=>{let f=0;for(const c of row){if(+c)f+=+c;else pc[FILES[f++]+(8-r)]=c}});
 const hl=uci?[uci.slice(0,2),uci.slice(2,4)]:[];let h='';
 for(let y=0;y<8;y++)for(let x=0;x<8;x++){const f=fl?7-x:x,r=fl?y+1:8-y,q=FILES[f]+r;h+=`<div class="sq${(x+y)%2?' d':''}${hl.includes(q)?' hl':''}">${x?'':`<i>${r}</i>`}${y==7?`<b>${FILES[f]}</b>`:''}${pc[q]?`<piece class="${N[pc[q].toLowerCase()]} ${pc[q]<'a'?'white':'black'}"></piece>`:''}</div>`}
 return h}
function setPrev(nid){const x=NODES[nid];if(!x||!x.pk||nid==lastPrev&&$('lpb').firstChild)return;lastPrev=nid;const o=D.openings[x.o];
 $('lpb').innerHTML=miniBoard(x.pk,x.uci,o.side=='black');
 const w=x.pk.split(' ')[1]=='w';$('lpc').innerHTML=`${x.name?`<div class="nm2">${esc(x.name)}</div>`:`<div class="nm2">${esc(o.name)}</div>`}<div class="pm">${fmtH(o.base.concat(x.q?x.q.split(' '):[]),0)}</div><div class="bm"><span class="tdot ${w?'w':'b'}"></span>${w?'White':'Black'} to move</div>`}
const prevOf=e=>{const r=e.target.closest&&e.target.closest('.tn,.oh');const c=r&&r.querySelector('.tc');return c&&c.dataset.n};
$('ll').onmouseover=e=>{const n=prevOf(e);n&&setPrev(n)};$('ll').onfocusin=e=>{const n=prevOf(e);n&&setPrev(n)};
function toggleNode(nid){setPrev(nid);const x=NODES[nid];if(!x)return;const L=linesOf(x.o),set=SEL[x.o],all=x.idx.every(i=>set.has(L[i].q));x.idx.forEach(i=>all?set.delete(L[i].q):set.add(L[i].q));saveSel();listRender()}
$('ll').onchange=e=>{if(e.target.classList.contains('tc'))toggleNode(e.target.dataset.n)};
$('ll').onclick=e=>{const t=e.target.closest('[data-a]');if(!t)return;const a=t.dataset.a,pn=prevOf(e);pn&&setPrev(pn);
 if(a=='s')return toggleNode(t.dataset.n);
 if(a=='xall'){OIDS.forEach(id=>OPENO.add(id));return listRender()}
 if(a=='call'){OPENO.clear();OPENR.clear();return listRender()}
 if(a=='tag'){const q=t.dataset.t;LF.q=LF.q==q?'':q;$('lq').value=LF.q;return listRender()}
 if(a=='x'){const x=NODES[t.dataset.n];if(!x)return;OPENR.has(x.key)?OPENR.delete(x.key):OPENR.add(x.key);return listRender()}
 if(a=='o'){const id=t.dataset.o;OPENO.has(id)?OPENO.delete(id):OPENO.add(id);return listRender()}
 if(a=='all'||a=='none'){const id=t.dataset.o;shown(id).forEach(([l])=>a=='all'?SEL[id].add(l.q):SEL[id].delete(l.q));saveSel();return listRender()}
 if(a=='prac'){setScope(t.dataset.o);return goPractice(true)}
 if(a=='ren'){const id=t.dataset.o,n=prompt('Name of this opening',D.openings[id].name);if(n&&n.trim())MINE.rename(id,n);return}
 if(a=='del'){const id=t.dataset.o;if(confirm(`Delete "${D.openings[id].name}" and its ${linesOf(id).length} lines? Your progress in it is deleted too.`))MINE.remove(id);return}
 if(a=='main'){const id=t.dataset.o;linesOf(id).filter(l=>!l.t).forEach(l=>SEL[id].add(l.q));saveSel();listRender()}};
$('lma').onchange=e=>{const on=e.target.checked;OIDS.forEach(id=>shown(id).forEach(([l])=>on?SEL[id].add(l.q):SEL[id].delete(l.q)));saveSel();listSync()};
$('lsa').onclick=()=>{OIDS.forEach(id=>shown(id).forEach(([l])=>SEL[id].add(l.q)));saveSel();listSync()};
$('lca').onclick=()=>{OIDS.forEach(id=>shown(id).forEach(([l])=>SEL[id].delete(l.q)));saveSel();listSync()};
$('lq').oninput=e=>{LF.q=e.target.value.trim().toLowerCase();listRender()};$('lk').onchange=e=>{LF.k=e.target.value;listRender()};$('lgo').onclick=goPractice;
// ---- Add your own lines (mine.js)
function mineFill(){const s=$('mside').value,v=$('mto').value,o=['<option value="">A new opening</option>'];for(const id of OIDS){const x=D.openings[id];if(x.mine&&x.side==s)o.push(`<option value="${id}">${esc(x.name)}</option>`)}
 $('mto').innerHTML=o.join('');$('mto').value=[...$('mto').options].some(x=>x.value==v)?v:'';$('mname').hidden=!!$('mto').value}
$('mside').onchange=$('mto').onchange=mineFill;mineFill();
$('madd').onclick=async()=>{const st=$('mst'),b=$('madd');st.className='st';b.disabled=true;$('mcx').hidden=false;st.textContent='Reading the moves…';
 try{const r=await MINE.addText({id:$('mto').value||null,name:$('mname').value,side:$('mside').value,text:$('mtxt').value,progress:(a,n)=>st.textContent=`Analysing position ${a} of ${n}…`});
  if(r.same)st.textContent='Those lines are already there.';
  else{const c=r.checks,sd=r.rec.side;st.innerHTML=`Added ${r.added.length} line${r.added.length==1?'':'s'} to <strong>${esc(r.rec.name)}</strong>, selected for practice.`+(c.length?`<br>The engine thinks ${c.length==1?'one of your moves is':c.length+' of your moves are'} weak (more than 0.3 of a pawn worse than the best move): `+esc(c.slice(0,3).map(x=>`${fmtMoves(x.path.concat(x.san),0).split(' ').slice(-2).join(' ')} (${x.best} is better, −${x.loss.toFixed(1)})`).join('; '))+(c.length>3?'…':'')+'.':'');$('mtxt').value='';$('mname').value=''}}
 catch(e){st.className='st er';st.textContent=e.message}finally{b.disabled=false;$('mcx').hidden=true}};
$('mcx').onclick=()=>MINE.cancel();
// ---- Add the reviewed game's opening line to the repertoire ----
// The line is the game's moves up to a cut-off, except that the first inaccuracy-or-worse by you is replaced by the engine's move
// and the line stops there. If the line is not in the database yet, the local server (serve.py) expands it with discover.py.
let pov='w',SRV=false,sel2=null;try{pov=localStorage.getItem('pov')||'w'}catch(e){}
(['localhost','127.0.0.1'].includes(location.hostname)?fetch(BASE+'/api/ping',{headers:{'X-Mingoose':'1'}}):Promise.reject()).then(r=>r.ok&&r.json()).then(j=>{SRV=!!(j&&j.ok);R&&R.fin&&rBook()}).catch(()=>{});
const nk=k=>k.split(' ').slice(0,3).join(' '),BADC=['inacc','mist','blun'];
function povUI(){document.querySelectorAll('#pov button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.c==pov))}
$('pov').onclick=e=>{const b=e.target.closest('button');if(!b)return;pov=b.dataset.c;try{localStorage.setItem('pov',pov)}catch(x){}flip=pov=='b';povUI();draw();R&&R.fin&&rBook()};
function rPlan(){const r=R,c=new CH(),moves=[],ucis=[],keys=[c.fen().split(' ').slice(0,4).join(' ')];let fix=0;const kept=[],side=pov=='w'?'white':'black',inRep=(k,uc)=>OIDS.some(id=>{const o=D.openings[id];if((o.side||'white')!=side)return false;const p=o.positions[k];return p&&Object.values(p.moves).some(x=>x.uci==uc)});
 if(r.fens[0].split(' ').slice(0,3).join(' ')!=c.fen().split(' ').slice(0,3).join(' '))return null;
 for(let i=1;i<=Math.min(r.n,r.cutMoves*2);i++){const m=r.h[i-1],u=r.ev[i-1].u;let san=m.san,uc=m.from+m.to+(m.promotion||'');
  if(m.color==pov&&BADC.includes(r.cls[i])&&inRep(keys.at(-1),uc))kept.push({i,san:m.san});
  else if(m.color==pov&&BADC.includes(r.cls[i])&&u){try{const mm=c.move({from:u.slice(0,2),to:u.slice(2,4),promotion:u[4]});moves.push(mm.san);ucis.push(u);keys.push(c.fen().split(' ').slice(0,4).join(' '));fix={i,played:m.san,cls:r.cls[i]};break}catch(e){}}
  c.move(san);moves.push(san);ucis.push(uc);keys.push(c.fen().split(' ').slice(0,4).join(' '))}
 return{moves,ucis,keys,fix,kept}}
// Which of your openings (same side) contains this line, and how far does the database follow it?
function rMatch(pl){let best=null;const side=pov=='w'?'white':'black';
 for(const id of OIDS){const o=D.openings[id];if((o.side||'white')!=side)continue;const j=pl.keys.findIndex(k=>nk(k)==nk(o.start));if(j<0)continue;
  let cur=o.start,cov=0;for(let t=j;t<pl.ucis.length;t++){const e=Object.values(o.positions[cur].moves).find(m=>m.uci==pl.ucis[t]);if(!e)break;cur=e.next;cov++}
  if(!best||cov>best.cov||cov==best.cov&&j>best.j)best={id,j,cov,full:j+cov==pl.ucis.length,rel:pl.moves.slice(j)}}
 return best}
const prefixLines=(id,rel)=>{const q=rel.join(' ');return linesOf(id).filter(l=>l.q==q||l.q.startsWith(q+' '))};
const mvNo=p=>`${Math.floor(p/2)+1}${p%2?'…':'.'}`;
function rBook(){if(!R||!R.n||mode!='r')return;const r=R;r.fin=true;if(!r.cutMoves)r.cutMoves=Math.min(8,Math.ceil(r.n/2));
 const box=$('rrep'),pl=rPlan();if(!pl){box.innerHTML='<div class="rrep"><p class="eb">Add to my repertoire</p><p class="st">Games that start from a custom position can’t be added.</p></div>';return}
 const m=rMatch(pl),end=pl.moves.length,txt=fmtMoves(pl.moves,0),side=pov=='w'?'white':'black';
 let st='';
 if(m){const dev=m.j+m.cov;st+=`<p>Opening: <strong>${esc(D.openings[m.id].name)}</strong></p>`+(m.full?'<p class="st">Every move of this line is already in your database.</p>':`<p class="st">Your database has no ${mvNo(dev)} <strong>${esc(pl.moves[dev])}</strong> (${dev%2==(pov=='w'?0:1)?'your move':'your opponent’s move'}) here. It will be generated.</p>`)}
 else st+=`<p class="st">None of your ${side} openings covers this game yet. A new opening will be created from its first moves.</p>`;
 if(pl.kept.length)st+=`<p class="st">${pl.kept.map(k=>`Your ${esc(k.san)} at move ${Math.floor((k.i-1)/2)+1}`).join(' and ')} ${pl.kept.length>1?'were':'was'} flagged by the engine, but ${pl.kept.length>1?'are':'is'} already in your repertoire, so the line keeps ${pl.kept.length>1?'them':'it'}.</p>`;
 if(pl.fix)st+=`<p class="st">Your ${esc(pl.fix.played)} at move ${Math.floor((pl.fix.i-1)/2)+1} was ${pl.fix.cls=='inacc'?'an':'a'} ${RC[pl.fix.cls][0].toLowerCase()}, so the line uses <em style="background:var(--go);color:#1b1020;border-radius:4px;padding:0 4px;font-style:normal">${esc(pl.moves.at(-1))}</em> instead and continues from there.</p>`;
 const covered=m&&m.full&&m.rel.length>0,need=!covered;
 box.innerHTML=`<div class="rrep"><p class="eb">Add to my repertoire</p>${st}<div class="ln2">${esc(txt)}</div><p><label>Line length <input type="number" id="rcut" min="2" max="${Math.ceil(r.n/2)}" value="${r.cutMoves}"> moves</label> <label title="Moves the script adds beyond the end of the line. Each extra move multiplies the time.">then expand <input type="number" id="rdep" min="1" max="6" value="${r.depth2||4}"> more</label></p>
  <button id="rprac" title="Practise just this line now, without adding it to your repertoire">Practise this line only</button> <button class="pri" id="radd">${covered?`Select ${prefixLines(m.id,m.rel).length} line${prefixLines(m.id,m.rel).length==1?'':'s'} to practise`:SRV?'Add to my lines':'Save to My lines'}</button>${need&&!SRV?'<p class="st">Saved as one line in your own openings and analysed in this browser. Expanding it with more replies needs the local server (<code>python3 serve.py</code>).</p>':''}<div id="rjob" class="st"></div></div>`;
 $('rdep').onchange=e=>{r.depth2=Math.max(1,Math.min(6,+e.target.value||4))};$('rcut').onchange=e=>{r.cutMoves=Math.max(1,Math.min(Math.ceil(r.n/2),+e.target.value||1));rBook()};
 $('rprac').onclick=()=>rPractice(side,pl.moves);$('radd').onclick=()=>covered?rSelect(m.id,m.rel):SRV?rExpand(side,pl.moves,m&&m.id,Math.max(1,Math.min(6,+$('rdep').value||4))):rMine(side,pl.moves)}
const seedPos=()=>Object.assign({},...Object.values(D.openings).map(o=>o.positions));
async function rPractice(side,moves){const out=$('rjob'),b=$('rprac');b.disabled=true;out.className='st';out.textContent='Preparing the line…';
 try{const o=await MINE.temp({side,moves,seed:seedPos(),progress:(a,n)=>out.textContent=`Analysing position ${a} of ${n}…`});
  delete LINES['t-game'];D.openings['t-game']=o;try{localStorage.removeItem('t-game')}catch(e){}
  SC={temp:1,name:'Game line',lines:{'t-game':new Set([moves.join(' ')])}};goPractice(true);b.disabled=false;out.textContent=''}
 catch(e){out.className='er';out.textContent='Could not start: '+e.message;b.disabled=false}}
async function rMine(side,moves){const out=$('rjob'),btn=$('radd');btn.disabled=true;out.className='st';out.textContent='Analysing…';
 try{const t=MINE.live().filter(r=>r.side==side).sort((a,b)=>b.u-a.u)[0],r=await MINE.addRows({id:t&&t.id,side,rows:[moves],progress:(a,n)=>out.textContent=`Analysing position ${a} of ${n}…`});
  out.innerHTML=r.same?'This line is already in your lines.':`Saved to <strong>${esc(r.rec.name)}</strong> and selected. <button class="lk" id="rgo2">Practise now</button> <button class="lk" id="rls">See it in the Repertoire</button>`;
  if($('rgo2')){$('rgo2').onclick=goPractice;$('rls').onclick=showList}}
 catch(e){out.className='er';out.textContent='Could not save the line: '+e.message;btn.disabled=false}}
function rSelect(id,rel){const ls=prefixLines(id,rel);ls.forEach(l=>SEL[id].add(l.q));saveSel();$('radd').disabled=true;
 $('rjob').innerHTML=`Selected ${ls.length} line${ls.length==1?'':'s'}. <button class="lk" id="rgo2">Practise now</button> <button class="lk" id="rls">See them in the Repertoire</button>`;$('rgo2').onclick=goPractice;$('rls').onclick=showList}
async function rExpand(side,moves,opening,depth){const out=$('rjob'),btn=$('radd');btn.disabled=true;out.className='st';out.textContent='Starting…';
 try{const r=await fetch(BASE+'/api/extend',{method:'POST',headers:{'X-Mingoose':'1','Content-Type':'application/json'},body:JSON.stringify({side,moves,opening,depth})});const j=await r.json();if(!r.ok)throw Error(j.error||r.status);
  for(;;){await new Promise(x=>setTimeout(x,1500));const s=await (await fetch(BASE+'/api/job?id='+j.id,{headers:{'X-Mingoose':'1'}})).json();
   if(s.state=='error')throw Error(s.error);
   if(s.state=='done'){try{localStorage.setItem('pend',JSON.stringify({id:s.result.opening,rel:s.result.rel}))}catch(e){}out.innerHTML=`Added ${s.result.added} line${s.result.added==1?'':'s'} to <strong>${esc(s.result.name)}</strong>.${s.result.checks.length?` ${s.result.checks.length} move${s.result.checks.length==1?'':'s'} flagged by the engine check (see AGENTS.md, CHECK).`:''} Reloading…`;setTimeout(()=>location.reload(),1200);return}
   out.textContent=s.stage+` · ${s.secs}s`}}
 catch(e){out.className='er';out.textContent='Could not add the line: '+e.message;btn.disabled=false}}
const B=$('board'),at=e=>{const r=B.getBoundingClientRect();let x=Math.floor((e.clientX-r.left)/r.width*8),y=Math.floor((e.clientY-r.top)/r.height*8);if(x<0||x>7||y<0||y>7)return null;if(flip){x=7-x;y=7-y}return F[x]+(8-y)};
const drop=()=>{ghost&&ghost.remove();ghost=down=null};
B.oncontextmenu=e=>e.preventDefault();
B.onpointerdown=e=>{const s=at(e);if(!s||!e.isPrimary)return;B.setPointerCapture(e.pointerId);
 if(e.button==2){down={s,mark:true};return}
 arrows=[];reds.clear();const p=pieces()[s],own=p&&(p<'a')==white();
 if(sel&&sel!=s&&!own){move(sel,s);return}
 if(own&&mine()){down={s,was:sel==s,x:e.clientX,y:e.clientY};sel=s}else sel=null;draw()};
B.onpointermove=e=>{if(!down||down.mark)return;
 if(!ghost){if(Math.hypot(e.clientX-down.x,e.clientY-down.y)<5)return;const p=B.querySelectorAll('.sq')[xy(down.s)[1]*8+xy(down.s)[0]].querySelector('piece');if(!p)return;
  ghost=p.cloneNode();const w=B.clientWidth/8;ghost.style.cssText=`position:fixed;inset:auto;width:${w}px;height:${w}px;z-index:9`;B.append(ghost);p.style.opacity=.3}
 ghost.style.left=e.clientX-ghost.offsetWidth/2+'px';ghost.style.top=e.clientY-ghost.offsetHeight/2+'px'};
B.onpointerup=e=>{if(!down)return;const d=down,t=at(e),dragged=!!ghost;drop();
 if(d.mark){if(t==d.s)reds.has(t)?reds.delete(t):reds.add(t);else if(t){const a=d.s+t,i=arrows.indexOf(a);i<0?arrows.push(a):arrows.splice(i,1)}draw()}
 else if(t&&t!=d.s)move(d.s,t,true);else{if(!dragged&&d.was)sel=null;draw()}};
B.onpointercancel=()=>{drop();draw()};
onkeydown=e=>{if(['TEXTAREA','SELECT','INPUT'].includes(e.target.tagName))return;if(mode=='r'){if(R&&e.key=='ArrowLeft')rShow(R.idx-1);if(R&&e.key=='ArrowRight')rShow(R.idx+1);return}if(mode=='a'){if(e.key=='ArrowLeft')aUndo();if(e.key=='ArrowRight')aFwd();return}if(e.key=='ArrowLeft')back();if(e.key=='ArrowRight'&&mode=='e')fwd()};
for(const id in D.openings)$('op').add(new Option(opLabel(D.openings[id]),id));
let saved=null;try{saved=localStorage.getItem('opening')}catch(e){}
$('op').onchange=e=>{try{localStorage.setItem('opening',e.target.value)}catch(x){}load(e.target.value);start('e')};
$('br').onclick=openReview;$('tl').onclick=showList;$('sce').onclick=showList;$('tp').onclick=()=>goPractice(true);$('te').onclick=goExplore;
onresize=evShow;
$('theme').value=document.documentElement.dataset.theme||'';$('theme').onchange=e=>{const v=e.target.value;v?document.documentElement.dataset.theme=v:delete document.documentElement.dataset.theme;try{localStorage.setItem('theme',v)}catch(x){}};
$('flip').onclick=()=>{flip=!flip;draw()};
$('mis').setAttribute('aria-pressed',mist);
$('mis').onclick=e=>{mist=!mist;try{localStorage.setItem('mistakes',mist?'1':'0')}catch(x){}e.target.setAttribute('aria-pressed',mist);LV_reset();mode=='p'?start('p'):(draw(),treeRender())};
let evOn=true;try{evOn=localStorage.getItem('evbar')!='0'}catch(e){}
const evApply=()=>{$('evc').classList.toggle('off',!evOn);$('evb').setAttribute('aria-pressed',evOn)};evApply();
$('evb').onclick=()=>{evOn=!evOn;try{localStorage.setItem('evbar',evOn?'1':'0')}catch(e){}evApply()};
$('snd').onclick=e=>e.target.setAttribute('aria-pressed',sound=!sound);
loadSel();load(saved);route();

// ---- Styled dropdowns. Every <select> stays in the page (hidden) and keeps working as before: value, options, onchange. The visible
// control is a themed button plus a list that follows the colour theme; selects added later (e.g. Game review) are picked up too.
(function(){
 const dv=Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype,'value');let cur=null;
 const CH='<svg viewBox="0 0 12 8" width="11" height="8" aria-hidden="true"><path d="M1 1.5l5 5 5-5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>';
 function shut(focus){if(!cur)return;const c=cur;cur=null;c.ul.remove();c.b.setAttribute('aria-expanded','false');removeEventListener('pointerdown',c.out,true);removeEventListener('scroll',c.sc,true);removeEventListener('resize',c.sc);if(focus)c.b.focus()}
 function dd(sel){
  if(sel._dd)return;sel._dd=1;
  const w=document.createElement('div');w.className='dd'+(sel.id=='theme'?' pill':'');const b=document.createElement('button');b.type='button';b.className='ddb';
  b.setAttribute('aria-haspopup','listbox');b.setAttribute('aria-expanded','false');const al=sel.getAttribute('aria-label');if(al)b.setAttribute('aria-label',al);
  b.innerHTML='<span class="ddt"></span>'+CH;w.append(b);sel.after(w);sel.classList.add('dd-native');
  const sync=()=>{const o=sel.options[sel.selectedIndex];b.firstChild.textContent=o?o.text:'';b.disabled=sel.disabled};
  Object.defineProperty(sel,'value',{get(){return dv.get.call(this)},set(v){dv.set.call(this,v);sync()},configurable:true});
  new MutationObserver(sync).observe(sel,{childList:true,subtree:true,characterData:true,attributes:true,attributeFilter:['disabled']});sync();
  const choose=o=>{if(o.disabled)return;const ch=sel.value!==o.value;dv.set.call(sel,o.value);sync();shut(true);if(ch)sel.dispatchEvent(new Event('change',{bubbles:true}))};
  function openList(){
   shut();const ul=document.createElement('ul');ul.className='ddl';ul.setAttribute('role','listbox');ul.tabIndex=-1;if(al)ul.setAttribute('aria-label',al);
   const items=[];const add=(o,p)=>{const li=document.createElement('li');li.setAttribute('role','option');li.setAttribute('aria-selected',o.selected);li.innerHTML=`<span>${esc(o.text)}</span><i aria-hidden="true">${o.selected?'✓':''}</i>`;
    if(o.disabled)li.classList.add('off');li.onpointerup=e=>{e.preventDefault();choose(o)};p.append(li);items.push([li,o])};
   for(const c of sel.children){if(c.tagName=='OPTGROUP'){const h=document.createElement('li');h.className='ddg';h.setAttribute('role','presentation');h.textContent=c.label;ul.append(h);[...c.children].forEach(o=>add(o,ul))}else add(c,ul)}
   document.body.append(ul);const r=b.getBoundingClientRect(),room=innerHeight-r.bottom-12,up=room<160&&r.top>room;
   ul.style.minWidth=r.width+'px';ul.style.left=Math.max(8,Math.min(r.left,innerWidth-ul.offsetWidth-8))+'px';ul.style.maxHeight=Math.max(140,Math.min(320,(up?r.top:room)-8))+'px';
   if(up)ul.style.bottom=innerHeight-r.top+4+'px';else ul.style.top=r.bottom+4+'px';
   let ai=Math.max(0,items.findIndex(x=>x[1].selected));const mark=()=>items.forEach(([li],i)=>li.classList.toggle('act',i==ai));
   const move=d=>{let n=ai;do{n=(n+d+items.length)%items.length}while(items[n][1].disabled&&n!=ai);ai=n;mark();items[ai][0].scrollIntoView({block:'nearest'})};mark();items[ai]&&items[ai][0].scrollIntoView({block:'nearest'});
   ul.onkeydown=e=>{const k=e.key;if(k=='ArrowDown'){e.preventDefault();move(1)}else if(k=='ArrowUp'){e.preventDefault();move(-1)}else if(k=='Home'){e.preventDefault();ai=0;mark()}else if(k=='End'){e.preventDefault();ai=items.length-1;mark()}
    else if(k=='Enter'||k==' '){e.preventDefault();choose(items[ai][1])}else if(k=='Escape'||k=='Tab'){e.preventDefault();shut(true)}
    else if(k.length==1){const q=k.toLowerCase(),n=items.findIndex((x,i)=>i>ai&&x[1].text.toLowerCase().startsWith(q)),m=n>=0?n:items.findIndex(x=>x[1].text.toLowerCase().startsWith(q));if(m>=0){ai=m;mark();items[ai][0].scrollIntoView({block:'nearest'})}}};
   ul.onmousemove=e=>{const li=e.target.closest('li[role=option]');const i=items.findIndex(x=>x[0]==li);if(i>=0&&i!=ai){ai=i;mark()}};
   const out=e=>{if(!ul.contains(e.target)&&!b.contains(e.target))shut()},sc=e=>{if(!ul.contains(e.target))shut()};
   addEventListener('pointerdown',out,true);addEventListener('scroll',sc,true);addEventListener('resize',sc);cur={ul,b,out,sc};b.setAttribute('aria-expanded','true');ul.focus({preventScroll:true})}
  b.onclick=()=>cur&&cur.b==b?shut(true):openList();
  b.onkeydown=e=>{if(e.key=='ArrowDown'||e.key=='ArrowUp'){e.preventDefault();openList()}};
 }
 document.querySelectorAll('select').forEach(dd);
 new MutationObserver(ms=>{for(const m of ms)for(const n of m.addedNodes)if(n.nodeType==1)(n.matches('select')?[n]:[...n.querySelectorAll('select')]).forEach(dd)}).observe(document.body,{childList:true,subtree:true});
})();

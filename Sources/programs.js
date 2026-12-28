// The browser of programs in Sequence. Looking at one changes nothing; “Use in the draft” puts it in the place of the draft's queue.
let seqSeenOf='';
// What a program brings besides its queue, or for −1 what was set by hand.
function progMotion(l,i){
 const p=seqLayers[l].programs[i];
 if(l==='tree'){const m=profile<0?grabManual():tMan;return p?{motion:p[1],period:p[2],depth:p[3],fade:p[5],punch:p[6]}:{motion:m.motion,period:+m.period,depth:+m.depth,fade:+m.fade,punch:+m.punch}}
 const a=back.auto,m=a.profile<0?a:a.man;return p?{motion:p[1],period:p[2],depth:p[3],fade:p[6]}:{motion:m.motion,period:m.period,depth:m.depth,fade:m.fade}
}
const progName=(l,i)=>seqLayers[l].programs[i]?.[0]||'No program';
// A queue in a few words: how many scenes, how long a round takes.
function seqBrief(l,d){
 if(d.link==='scene')return 'with the tree';if(d.link==='manual')return 'only by hand';
 const n=seqPlaces(l,d).length,L=seqLayers[l];return n?n+' '+(n===1?L.one:L.many)+' · '+beatsTime(roundBeats(l,d)):'empty'
}
function openPrograms(){seqSeen=seqNow(seqLayer).profile;seqDraw();$('sqPrograms').children[seqSeen+1].scrollIntoView({block:'nearest'})}
function closePrograms(){if(seqSeen===null)return;seqSeen=null;seqDraw();$('sqProg').focus({preventScroll:true})}
// The motion on air, in the same words.
function airMotion(l){const a=back.auto,m=l==='tree'?grabManual():a,o={motion:m.motion,period:+m.period,depth:+m.depth,fade:+m.fade};return l==='tree'?{...o,punch:+m.punch}:o}
// The program on air was changed by hand: it has to be brought in again to be as it comes, although the show has it already.
const progAgain=(l,i)=>i>=0&&seqLayers[l].live().profile===i&&((l==='tree'?tDirty:back.auto.dirty)||!sameSeq(airMotion(l),progMotion(l,i)));
const sameQueue=(a,b)=>{const x=seqSays(a),y=seqSays(b);return Object.keys({...x,...y}).every(k=>k==='again'||sameSeq(x[k],y[k]))};
// Whether using it would change nothing: the draft is this program as it comes.
const progSame=(l,i)=>{const d=seqNow(l);return d.profile===i&&sameQueue(d,seqProgram(l,i))&&(!!d.again||!progAgain(l,i))};
function useProgram(l,i){
 if(progSame(l,i))return;const again=progAgain(l,i);
 seqEdit(d=>{const p=seqProgram(l,i);for(const k in d)delete d[k];Object.assign(d,p,again?{again:true}:{})},l);seqAt=-1
}
const progPics=(l,ids,named)=>ids.map(id=>{
 const f=document.createElement('figure'),c=document.createElement('canvas');c.width=192;c.height=108;c.setAttribute('aria-hidden','true');stillOn(c,(l==='tree'?0:names.length)+sceneOf(id));f.append(c);f.title=seqLayers[l].names[sceneOf(id)];
 if(named){const t=document.createElement('figcaption');t.textContent=f.title;f.append(t)}return f
});
function seqBrowser(){
 const open=seqSeen!==null,l=seqLayer,L=seqLayers[l],tree=l==='tree',now=seqNow(l);
 $('seqBox').classList.toggle('browsing',open);$('seqTools').classList.toggle('browsing',open);$('sqProg').setAttribute('aria-expanded',open);if(!open)return;
 if(seqSeenOf!==l){
  seqSeenOf=l;seqSeen=now.profile;$('sqPrograms').replaceChildren(...[null,...L.programs].map((p,k)=>{
   const b=document.createElement('button');b.className='progCard';b.innerHTML='<span class="progHead"><b></b><em></em></span><i class="inDraft" hidden>IN DRAFT</i><span class="progPics"></span><span class="progLine"><span class="progSum"></span><i class="flashes" hidden>FLASHES</i></span><span class="progSay"></span>';
   b.querySelector('b').textContent=progName(l,k-1);const say=p?p[tree?8:9]:'The queue and motion you set by hand.';b.querySelector('.progSay').textContent=say;b.querySelector('.flashes').hidden=!/It flashes/.test(say);
   b.title=say;b.onclick=()=>{seqSeen=k-1;seqDraw()};return b
  }))
 }
 [...$('sqPrograms').children].forEach((b,k)=>{
  const i=k-1,d=seqProgram(l,i),m=progMotion(l,i),q=seqPlaces(l,d),key=d.link+' '+q.join();
  b.classList.toggle('active',i===seqSeen);b.setAttribute('aria-pressed',i===seqSeen);
  b.querySelector('.inDraft').hidden=now.profile!==i;b.querySelector('em').textContent=q.length?beatsTime(roundBeats(l,d)):'';
  const pics=b.querySelector('.progPics');if(pics.dataset.of!==key){pics.dataset.of=key;if(q.length)pics.replaceChildren(...progPics(l,q.slice(0,8)));else pics.textContent=d.link==='manual'?'Changes only by hand':d.link==='scene'?'Goes with the tree':'Empty'}
  b.querySelector('.progSum').textContent=(q.length?q.length+' × '+d.span+' · '+optSay('sqOrder',d.order)+' · ':'')+optSay('motion',m.motion)
 });
 const i=seqSeen,d=seqProgram(l,i),m=progMotion(l,i),q=seqPlaces(l,d),same=progSame(l,i),beats=roundBeats(l,d);
 $('sqLookName').textContent=progName(l,i);$('sqLookSay').textContent=i<0?'The queue and motion you set by hand, without a program.':L.programs[i][tree?8:9];
 $('sqLookPics').replaceChildren(...progPics(l,q.slice(0,5),true));
 const rows=(id,list)=>$(id).replaceChildren(...list.flatMap(([a,b,c])=>{const t=document.createElement('dt'),x=document.createElement('dd');t.textContent=a;if(c)t.className=c;x.textContent=b;return [t,x]})),lens=d.order!=='all'&&Object.keys(d.own||{}).some(id=>d.own[id].len);
 rows('sqLookFacts',[['Queue',q.length?q.length+' '+(q.length===1?L.one:L.many)+', a change every '+dol(d.span)+(lens?', some with a length of their own':''):d.link==='scene'?'the background goes with the tree':d.link==='manual'?'changes only by hand':'empty'],
  ...(q.length?[['A round',dol(beats)+' · '+beatsTime(beats)+' at '+num('tempo')+' BPM'],['Order',optSay('sqOrder',d.order)]]:[]),
  ['Motion',optSay('motion',m.motion)+', cycle '+m.period+', depth '+m.depth+'%'],['Transition',m.fade?m.fade===.5?'half a beat':dol(m.fade):'none'],...(tree?[['Impulse',m.punch?'every '+dol(m.punch):'none']]:[])]);
 const live=L.live(),pend=seq[l].pend,drafted=seqDrafts().includes(l),line=x=>(progSay(l,x)||'No program')+' · '+seqBrief(l,x);
 rows('sqLookStates',[['PLAYING',line(live),'on'],['SCHEDULED',pend?line(pend):'Nothing','wait'],['DRAFT',drafted?line(now):'Nothing changed','draft'],['LOOKING AT',progName(l,i)+' · '+seqBrief(l,d),'look']]);
 // What goes: the pairs of the scenes stay, whatever program the background has.
 const n=drafted?seqDiff([l]).filter(x=>x[0]!=='='&&(tree||x[1].startsWith('Background: '))).length:0,was=roundBeats(l,now),out=[];
 if(same)out.push(['=','The draft has this program already.']);
 else{
  if(n)out.push(['−',(n===1?'The change':'The '+n+' changes')+' in the draft of the '+(tree?'tree':'background')+' '+(n===1?'goes':'go')+'. Undo brings '+(n===1?'it':'them')+' back.']);
  else if(drafted&&pend)out.push(['−','The later edits in the draft go. Undo brings them back.']);
  if(was&&beats&&was!==beats)out.push(['~','The draft’s round: '+beatsTime(was)+' → '+beatsTime(beats)]);
  // What applying does besides the queue, see runTree and runBack. A draft like the show has nothing to apply, unless it takes the place of a queue that waits.
  const anew=live.profile!==i||progAgain(l,i),on=anew||pend||!sameQueue(d,live)?[...((tree?!tSeq:!back.auto.seq&&d.link!=='manual')?['“Change”']:[]),...(i>=0&&anew&&!(tree?tMod:back.auto.mod)?['“Motion”']:[])]:[];
  if(on.length)out.push(['~','Applying it turns on '+on.join(' and ')+' of the '+(tree?'tree':'background')+'.']);
  out.push(['=','The output keeps its queue until you apply.'])
 }
 $('sqLookDiff').replaceChildren(...out.map(([k,text])=>{const x=document.createElement('li');x.dataset.k=k;x.textContent=text;return x}));
 $('sqUse').disabled=same
}
// Keys while the browser is open: the arrows look at the next one, the queue under it takes none.
function seqBrowseKey(e){
 if(e.code==='Escape'){if(!e.repeat&&!document.querySelector('dialog[open],.projPanel:not([hidden])'))closePrograms();return true}
 if(e.metaKey||e.ctrlKey||e.altKey)return false;
 const cols=getComputedStyle($('sqPrograms')).gridTemplateColumns.split(' ').length,step={ArrowLeft:-1,ArrowRight:1,ArrowUp:-cols,ArrowDown:cols}[e.code];
 if(step){const field=e.target?.matches?.('input[type=text],input[type=number],select');if(field)return true;e.preventDefault();const to=seqSeen+step;if(to>=-1&&to<seqLayers[seqLayer].programs.length){seqSeen=to;seqDraw();const b=$('sqPrograms').children[to+1];b.focus({preventScroll:true});b.scrollIntoView({block:'nearest'})}return true}
 return e.code==='Delete'||e.code==='Backspace'
}
$('sqProg').onclick=openPrograms;$('sqProgClose').onclick=$('sqLookCancel').onclick=closePrograms;
$('sqUse').onclick=()=>{useProgram(seqLayer,seqSeen);closePrograms()};

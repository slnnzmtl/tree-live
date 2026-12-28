// The Sequence tab edits a copy of what changes by itself: a layer's program, queue, order and length. The show takes the copy only when it is applied, at once or at its next change, so nothing here touches the scene on the output or the countdown.
// seq[layer]: draft (null: as the show has it), what waits for the next change (pend), and the steps back and forward.
const seqLayers={
 tree:{names,colors:palette,one:'scene',many:'scenes',full:allScenes,programs,live:()=>({profile,route:route.slice(),order:vals.order,span:num('auto')})},
 back:{names:backNames,colors:backColors,one:'background',many:'backgrounds',full:backAll,programs:backPrograms,live:()=>{const a=back.auto;return {profile:a.profile,route:a.route.slice(),order:a.order,span:a.span,link:a.seq?a.link:'manual',pairs:a.pairs.slice(),shifts:a.shifts.slice()}}}
};
const seq={tree:{draft:null,pend:null,past:[],future:[]},back:{draft:null,pend:null,past:[],future:[]}};
let sequencing=false,seqLayer='tree',seqAt=-1,seqShown='';
// The queues that came in while Map was open. Their bar stays there until it is closed: going by itself, it would move the picture under the hand.
let seqIn=[];
const sameSeq=(a,b)=>JSON.stringify(a)===JSON.stringify(b),seqNow=l=>seq[l].draft||seqLayers[l].live();
// An edit: change gets a copy to work on.
function seqEdit(change,l=seqLayer){
 const s=seq[l],was=seqNow(l),d=copy(was);change(d);if(sameSeq(d,was))return;
 s.past.push(was);if(s.past.length>70)s.past.shift();s.future=[];seqPut(l,d)
}
function seqPut(l,d){seq[l].draft=sameSeq(d,seqLayers[l].live())?null:d;seqDraw()}
function seqStep(a,b){const s=seq[seqLayer];if(!s[a].length)return;s[b].push(seqNow(seqLayer));seqPut(seqLayer,s[a].pop())}
function seqForget(){dropCues();for(const s of Object.values(seq))Object.assign(s,{draft:null,pend:null,past:[],future:[]});seqIn=[];seqDraw()}
// A program as a queue. −1 is “No program”: the queue set by hand comes back.
function seqProgram(l,i){
 if(l==='tree'){
  const p=programs[i],man=profile<0?seqLayers.tree.live():{route:tMan.route,order:tMan.order,span:+tMan.auto};
  return p?{profile:i,route:p[7].map(x=>x-1),order:p[9]||'set',span:p[4]}:{profile:-1,route:man.route.slice(),order:man.order,span:man.span}
 }
 const a=back.auto,p=backPrograms[i],o=a.profile<0?seqLayers.back.live():{...a.man},own={pairs:seqNow('back').pairs,shifts:seqNow('back').shifts};
 return p?{profile:i,route:p[7].length?p[7].map(x=>x-1):seqNow('back').route,order:p[8],span:p[5],link:p[4],...own}:{profile:-1,route:o.route.slice(),order:o.order,span:o.span,link:o.link,...own}
}
const seqEdited=(l,d)=>{if(d.profile<0)return false;const p=seqProgram(l,d.profile);return !sameSeq({...d,again:undefined,pairs:0,shifts:0},{...p,...(p.link==='scene'?{route:d.route,order:d.order,span:d.span}:{}),pairs:0,shifts:0})};
// The motion belongs to the program on air, not to its queue: a program is “edited” when either was changed. again marks one that was chosen once more, to bring its motion back.
const progEdited=(l,d)=>seqEdited(l,d)||!d.again&&d.profile>=0&&d.profile===seqLayers[l].live().profile&&(l==='tree'?tDirty:back.auto.dirty);
// Whose queue it is not says nothing about it: a queue is only used in an order that goes by it.
const seqUses=d=>d.order!=='all'&&d.link!=='scene'&&d.link!=='manual';
const seqEmpty=d=>seqUses(d)&&!d.route.length;

// Into the show. The scene, the background and both countdowns stay as they are; the caller goes on from there.
function runTree(d){
 if(d.profile!==profile||d.again){
  if(profile<0)tMan=grabManual();
  const p=programs[d.profile];phase=0;
  if(p){const [,motion,period,depth,,fade,punch]=p;for(const [k,v] of Object.entries({motion,period,depth,fade,punch}))setControl(k,v);tMod=true}
  else putSettings(tMan);
  tDirty=false
 }
 profile=d.profile;route=d.route.slice();setControl('order',d.order);setControl('auto',d.span);tSeq=true;tDirty=profile>=0&&tDirty||seqEdited('tree',d);
 direction=1;bag=[];ord={left:[],at:0};displayAuto()
}
function runBack(d){
 const a=back.auto;
 if(d.profile!==a.profile||d.again){
  if(a.profile<0)a.man=backGrab();
  const p=backPrograms[d.profile];backPhase=0;
  if(p){const [,motion,period,depth,,,fade]=p;Object.assign(a,{motion,period,depth,fade,mod:true})}else Object.assign(a,copy(a.man));
  a.dirty=false
 }
 Object.assign(a,{profile:d.profile,route:d.route.slice(),order:d.order,span:d.span,seq:d.link!=='manual',pairs:d.pairs.slice(),shifts:d.shifts.slice()});
 if(a.seq)a.link=d.link;a.dirty=a.profile>=0&&a.dirty||seqEdited('back',d);
 backDir=1;backBag=[];backOrd={left:[],at:0};backShow()
}
function seqRun(l,d){
 const s=seq[l],all=s.draft&&sameSeq(s.draft,d);(l==='tree'?runTree:runBack)(d);if(editing&&s.pend)seqIn=['tree','back'].filter(x=>x===l||seqIn.includes(x));s.pend=null;
 // What was edited after “Apply” stays a draft.
 if(all){s.draft=null;s.past=[];s.future=[]}
 else if(d.again)for(const x of [s.draft,...s.past,...s.future])if(x)delete x.again
}
// Is there a next change for this layer to wait for, and in how many beats?
const seqWithTree=()=>back.auto.link==='scene';
const seqCan=l=>l==='tree'?tSeq:back.on&&back.auto.seq&&(!seqWithTree()||tSeq);
const seqHeld=l=>seqCan(l)&&(onHold[l]||l==='back'&&seqWithTree()&&onHold.tree);
// What waits, in words.
function seqWaits(l){return 'The new '+(l==='tree'?'tree':'background')+' queue '+(holding()?'waits until the output is back on Program.':seqHeld(l)?'comes in with “Go”.':seqCan(l)?'comes in at the next change, in '+dol(seqLeft(l))+'.':l==='back'&&!back.on?'waits: the layer is off.':'waits for “Go”: “Change” is off.')}
function seqLeft(l){const [n,at]=l==='tree'||seqWithTree()?[num('auto'),phrase]:[back.auto.span,backPhrase];return Math.max(1,Math.ceil(n-at%n))}
function applyNext(l=seqLayer){const d=seq[l].draft;if(!d||seqEmpty(d)||!seqCan(l))return;seq[l].pend=copy(d);seqDraw()}
// At once. A scene that is in the new queue stays and its count runs on; another one gives way to the first of the queue.
function applyNow(l=seqLayer){
 const d=seq[l].draft;if(!d||seqEmpty(d))return;letGo(l);seqRun(l,copy(d));
 // A shorter length than what has passed must not make it change at once.
 if(l==='tree')phrase%=num('auto');else backPhrase%=back.auto.span;
 if(l==='tree'){if(seqUses(d)&&!d.route.includes(scene))select(route[0])}
 else if(d.link==='scene')backFollowScene(scene);else if(seqUses(d)&&!d.route.includes(back.mode))backSelect(d.route[0]);
 seqDraw()
}
// The scene or the background changes by itself now: what waited for this comes in first.
function seqBoundary(l){
 const own=seq.back.pend&&(l==='back'||backWithTree()),ran=own||l==='tree'&&seq.tree.pend;
 if(l==='tree'&&seq.tree.pend)seqRun('tree',seq.tree.pend);
 if(own)seqRun('back',seq.back.pend);
 if(ran)seqDraw();
 return own
}
function openSequence(l){if(l)seqLayer=l;setEditing(false);sequencing=true;seqAt=-1;showSpace();seqDraw()}
function showSpace(){
 $('seqBox').hidden=$('seqTools').hidden=!sequencing;$('mixer').hidden=editing||sequencing;document.body.classList.toggle('sequencing',sequencing);
 active('tabLive',!editing&&!sequencing);active('tabSeq',sequencing);active('edit',editing);seqShown='';showLayout()
}
$('tabSeq').onclick=()=>openSequence();$('tSetup').onclick=()=>openSequence('tree');$('bSetup').onclick=()=>openSequence('back');
const seqPick=i=>seqEdit(d=>{
 // “By hand” with a queue made earlier: it comes back, with this one in it.
 if(d.link==='manual'&&d.order!=='all'&&d.route.length){d.link='queue';if(!d.route.includes(i))d.route=[...d.route,i];seqAt=d.route.indexOf(i);return}
 // “In order” has no queue of its own: the first click starts one.
 if(!seqUses(d)){if(d.link)d.link='queue';if(d.order==='all')d.order='set';d.route=[]}
 d.route=d.route.includes(i)?d.route.filter(x=>x!==i):[...d.route,i];seqAt=d.route.indexOf(i)
});
const seqMove=(from,to)=>seqEdit(d=>{if(!(from in d.route)||to<0||to>=d.route.length)return;d.route.splice(to,0,...d.route.splice(from,1));seqAt=to});
const seqDrop=()=>seqEdit(d=>{d.route.splice(seqAt,1);seqAt=Math.min(seqAt,d.route.length-1)});
let seqBankOf='',seqDrag=-1;
function seqDraw(){
 seqShown='';$('tabSeq').classList.toggle('dot',!!(seq.tree.draft||seq.back.draft));if(!sequencing)return;
 const l=seqLayer,L=seqLayers[l],s=seq[l],d=seqNow(l),uses=seqUses(d),hex=i=>'#'+L.colors[i];
 for(const b of document.querySelectorAll('[data-layer]')){b.classList.toggle('active',b.dataset.layer===l);b.setAttribute('aria-pressed',b.dataset.layer===l)}
 $('sqTitle').textContent=l==='tree'?'Tree queue':'Background queue';$('sqCount').textContent=uses?d.route.length+' '+(d.route.length===1?L.one:L.many):'';
 if(seqBankOf!==l){
  seqBankOf=l;$('sqBank').replaceChildren(...L.names.map((n,i)=>{const b=document.createElement('button');b.style.setProperty('--c',hex(i));b.innerHTML='<i class="bar"></i><span class="txt"><b></b><span class="num">'+two(i+1)+'</span></span><i class="q" hidden></i>';b.querySelector('b').textContent=n;b.onclick=()=>{seqPick(i);b.blur()};return b}));
  $('sqPrograms').replaceChildren();[null,...L.programs].forEach((p,i)=>button('sqPrograms',p?p[0]:'No program',e=>{const now=seqNow(l),same=now.profile===i-1,edited=progEdited(l,now),to=same&&!edited?-1:i-1;seqEdit(d=>{for(const k in d)delete d[k];Object.assign(d,seqProgram(l,to),same&&edited?{again:true}:{})});e.currentTarget?.blur()}))
 }
 [...$('sqBank').children].forEach((b,i)=>{const n=uses?d.route.indexOf(i):-1,q=b.querySelector('.q');q.hidden=n<0;q.textContent=n+1;b.setAttribute('aria-pressed',n>=0);b.title=n<0?'Add to the queue':'Take out of the queue'});
 if(!uses)seqAt=-1;seqAt=Math.min(seqAt,d.route.length-1);
 $('sqList').replaceChildren(...(uses?d.route:[]).map((x,i)=>{
  const b=document.createElement('button');b.draggable=true;b.className='sqItem'+(i===seqAt?' active':'');b.setAttribute('aria-pressed',i===seqAt);b.style.setProperty('--c',hex(x));b.innerHTML='<i class="bar"></i><small></small><b></b>';b.querySelector('small').textContent=i+1;b.querySelector('b').textContent=L.names[x];
  b.onclick=()=>{seqAt=seqAt===i?-1:i;seqDraw()};
  b.ondragstart=e=>{seqDrag=i;e.dataTransfer.effectAllowed='move';e.dataTransfer.setData('text/plain',L.names[x])};b.ondragover=e=>{if(seqDrag>=0)e.preventDefault()};b.ondrop=e=>{e.preventDefault();if(seqDrag>=0&&seqDrag!==i)seqMove(seqDrag,i);seqDrag=-1};b.ondragend=()=>seqDrag=-1;
  return b
 }));
 $('sqHint').textContent=d.link==='manual'?'The background changes only by hand. Choose “Own count” to use a queue.':d.link==='scene'?'The background changes with the tree scene, by the pairs on the right.':!uses?'All '+L.names.length+' '+L.many+' in order. Click one below to start a queue of your own.':d.route.length?'Drag to reorder, or click one and use the buttons or Shift+← →.':'The queue is empty. Click '+L.many+' below in the order you want.';
 $('sqEarlier').disabled=seqAt<1;$('sqLater').disabled=seqAt<0||seqAt>=d.route.length-1;$('sqRemove').disabled=seqAt<0;$('sqClear').disabled=!uses||!d.route.length;
 $('sqUndo').disabled=!s.past.length;$('sqRedo').disabled=!s.future.length;
 [...$('sqPrograms').children].forEach((b,i)=>{b.classList.toggle('active',d.profile===i-1);b.setAttribute('aria-pressed',d.profile===i-1)});
 $('sqProgState').textContent=d.profile<0?'':L.programs[d.profile][0]+(progEdited(l,d)?' · edited':'');
 $('sqExplain').textContent=d.profile<0?'Your own queue. By default, every '+L.one+' in order.':L.programs[d.profile][l==='tree'?8:9]+' It brings its own motion and transition length.';
 $('sqAuto').value=String(d.span);$('sqSpan').value=String(d.span);$('sqOrder').value=d.order;$('sqLink').value=d.link||'queue';
 $('sqLinkRow').hidden=l==='tree';const own=l==='tree'||d.link==='queue';$('sqAutoRow').hidden=l!=='tree';$('sqSpanRow').hidden=l==='tree'||!own;$('sqOrderRow').hidden=!own;$('sqPairs').hidden=l==='tree'||d.link!=='scene';
 if(l==='back')seqPairs.forEach(([a,h],i)=>{a.selectedIndex=d.pairs[i];if(h!==document.activeElement)h.value=d.shifts[i]});
 syncChips()
}
// The layer the bar speaks of, and that “Open Sequence” opens: what waits comes before what came in.
const seqTold=()=>seq.tree.pend?'tree':seq.back.pend?'back':seqIn[0]||'tree';
// The bar under the header, and the state of the show in the tab. Once a frame.
function seqShow(){
 if(!editing)seqIn=[];
 const l=sequencing?seqLayer:seqTold(),s=seq[l],what=l==='tree'?'tree':'background',can=seqCan(l),left=can?seqLeft(l):0;
 const both=!sequencing&&seq.tree.pend&&seq.back.pend,show=sequencing||!!s.pend||seqIn.length>0,empty=!!s.draft&&seqEmpty(s.draft);
 const key=[l,show,both,seqIn.join('+'),holding(),onHold.tree,onHold.back,both&&seqWaits('back'),!!s.draft,!!s.pend,sameSeq(s.draft,s.pend),can,left,empty,sequencing&&nextSaid.tree+nextSaid.back+scene+back.mode].join();if(key===seqShown)return;seqShown=key;
 $('seqBar').hidden=!show;$('seqBar').dataset.state=s.pend?'follow':s.draft?'draft':'same';if(!show)return;
 const newer=s.draft&&(s.pend?!sameSeq(s.draft,s.pend):seqIn.length>0);
 $('seqText').textContent=s.pend||seqIn.length?['tree','back'].flatMap(x=>seq[x].pend&&(!sequencing||x===l)?seqWaits(x):seqIn.includes(x)?'The new '+(x==='tree'?'tree':'background')+' queue plays now.':[]).join(' ')+(newer?' Later edits are only in the draft.':''):empty?'The queue is empty: add '+seqLayers[l].many+' before you apply it.':s.draft?'Draft: the '+what+' still plays the earlier queue.'+(can?'':l==='back'&&!back.on?' The layer is off, so there is no next change.':' “Change” is off, so there is no next change to wait for.'):'The '+what+' plays this queue. Edits stay here until you apply them.';
 $('seqCancel').hidden=!s.pend;$('seqClose').hidden=!!s.pend||!seqIn.length;$('seqGo').hidden=sequencing;for(const id of ['seqDiscard','seqNow','seqNext'])$(id).hidden=!sequencing;
 $('seqDiscard').disabled=!s.draft;$('seqNow').disabled=!s.draft||empty;$('seqNext').disabled=!s.draft||empty||!can||!!s.pend&&!newer;$('seqNext').title=can?'':'It does not change by itself now. Use “Apply now”';
 if(sequencing){$('sqNow').textContent=names[scene]+' · '+nextSaid.tree;$('sqBackNow').textContent=back.on?backNames[back.mode]+' · '+nextSaid.back:back.auto.seq||back.auto.mod?'The background layer is off, so its auto has nothing to change.':'Layer off'}
}
for(const [id,run] of [['seqCancel',()=>{for(const k of sequencing?[seqLayer]:['tree','back'])seq[k].pend=null;seqIn=[];seqDraw()}],['seqClose',()=>{seqIn=[];seqDraw()}],['seqGo',()=>openSequence(seqTold())],['seqNow',()=>applyNow()],['seqNext',()=>applyNext()],
 ['seqDiscard',()=>{const s=seq[seqLayer];s.past.push(s.draft);s.future=[];s.draft=null;seqDraw()}],['sqUndo',()=>seqStep('past','future')],['sqRedo',()=>seqStep('future','past')],['sqEarlier',()=>seqMove(seqAt,seqAt-1)],['sqLater',()=>seqMove(seqAt,seqAt+1)],['sqRemove',seqDrop],
 ['sqClear',()=>seqEdit(d=>d.route=[])],['sqAll',()=>seqEdit(d=>{d.route=seqLayers[seqLayer].full.slice();if(d.link)d.link='queue';if(d.order==='all')d.order='set'})],['sqPairsReset',()=>seqEdit(d=>{d.pairs=backPairs0.slice();d.shifts=backShifts0.slice()})]])$(id).onclick=()=>{$(id).blur();run()};
for(const b of document.querySelectorAll('[data-layer]'))b.onclick=()=>{b.blur();openSequence(b.dataset.layer)};
for(const [id,key] of [['sqAuto','span'],['sqSpan','span'],['sqOrder','order'],['sqLink','link']])$(id).onchange=()=>{const v=$(id).value;seqEdit(d=>d[key]=key==='span'?+v:v)};
// One row a tree scene: its background and how far that background's colour is turned while the pair is on screen.
const seqPairs=names.map((n,i)=>{
 const l=document.createElement('div'),t=document.createElement('span'),s=document.createElement('select'),h=document.createElement('input');
 t.textContent=two(i+1)+' '+n;s.setAttribute('aria-label','Background for scene '+n);s.append(...backNames.map(x=>new Option(x)));
 s.onchange=()=>{const v=s.selectedIndex;seqEdit(d=>d.pairs[i]=v,'back');s.blur()};
 h.type='number';h.min=-180;h.max=180;h.step=5;h.title='Colour shift of the background in this pair, from −180° to 180°';h.setAttribute('aria-label','Background colour shift for scene '+n+', degrees');
 h.onchange=()=>{const v=Math.max(-180,Math.min(180,Math.round(+h.value||0)));h.value=v;seqEdit(d=>d.shifts[i]=v,'back');h.blur()};
 l.append(t,s,h);$('sqPairRows').append(l);return [s,h]
});
// The keys of this tab. Digits, brackets and arrows never launch anything here; the ones for time, impulse, strobe and Blackout work as in Live.
function seqKey(e){
 const field=e.target?.type==='text'||e.target?.type==='number'||e.target?.tagName==='SELECT';
 if((e.metaKey||e.ctrlKey)&&e.code==='KeyZ'){if(!field){e.preventDefault();seqStep(...(e.shiftKey?['future','past']:['past','future']))}return}
 if(e.code==='ArrowLeft'||e.code==='ArrowRight'){
  if(field||e.metaKey||e.ctrlKey||e.altKey||!seqUses(seqNow(seqLayer)))return;const to=seqAt+(e.code==='ArrowLeft'?-1:1);e.preventDefault();
  if(e.shiftKey)seqMove(seqAt,to);else{seqAt=Math.max(0,Math.min(seqNow(seqLayer).route.length-1,to));seqDraw()}return
 }
 if(e.code==='Delete'||e.code==='Backspace'){if(!field&&seqAt>=0){e.preventDefault();seqDrop()}return}
 if(['Space','KeyT','KeyD','KeyS','KeyF','KeyB'].includes(e.code)&&!(e.shiftKey&&e.code!=='KeyB')||e.code==='Slash'&&e.shiftKey)shortcut(e)
}

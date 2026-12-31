// The next change, whoever makes it: the count, or “Go”. A cue is a scene or a background chosen to be the next one; hold keeps what was chosen by hand until “Go”. Neither is saved.
const cue={tree:-1,back:-1},onHold={tree:false,back:false};
function dropCues(){cue.tree=cue.back=-1;onHold.tree=onHold.back=false}
// The count starts again where a hold ends.
function letGo(l){if(!onHold[l])return;onHold[l]=false;if(l==='tree')phrase=0;else backPhrase=0}
// Again takes it back. What plays now cannot be the next one.
function setCue(l,i){
 if(i===(l==='tree'?scene:back.mode)&&(l==='tree'||back.on))return;
 cue[l]=cue[l]===i?-1:i
}
// The background changes with the tree, by the count or by “Go”: then what waits for its change comes in there too.
const backWithTree=()=>back.on&&back.auto.seq&&seqWithTree()&&!onHold.back;
// True while the tree makes its change. Only that uses up the cue of a background that follows it, not a click or a lane that is turned on.
let turning=false;
// What “Go” would play, as in treeNext: -1 for a random one, -2 when there is nothing to go to.
const goPeek=l=>sceneOf(goItem(l));
// The same as an item of the queue. A cue stands for the item that is due anyway when that has its scene, or else for the next one with it, in the queue that waits when there is one.
const cuedItem=()=>{const p=seq.tree.pend,q=p?p.route:route,due=peekNext();return sceneOf(due)===cue.tree?due: (p?p.order:vals.order)==='all'?cue.tree:itemFor(q,q.includes(item)?item:itemFor(q,-1,scene),cue.tree)};
function goItem(l){
 if(holding()||l==='tree'&&kitOn())return -2;
 if(cue[l]>=0)return l==='tree'?cuedItem():cue[l];
 if(l==='tree')return seq.tree.pend||!usesQueue()||route.length?peekNext():-2;
 if(!back.on)return -2;
 const a=back.auto;
 if(a.seq&&a.link==='scene'){if(kitOn())return -2;const t=goItem('tree');return t<0?t:backComes(t,true).back}
 if(seq.back.pend)return backComes().back;
 return a.order==='all'||a.route.length?backNext(false)??-1:-2
}
// The tree's change: a queue that waits comes in first, then the cue plays, or else what the queue has next.
function turnTree(){
 const turn=seqBoundary('tree'),c=cue.tree,a=back.auto;
 // The scene that was due anyway counts as its turn in the order.
 const next=c<0||c===sceneOf(peekNext())?nextScene():cuedItem();
 bag=bag.filter(x=>x!==next);onHold.tree=false;
 turning=true;select(sceneOf(next),next);turning=false;
 if(turn&&!(a.seq&&a.link==='scene')){if(cue.back>=0)playBackCue();else if(a.seq&&a.link==='queue')backGoOn(backNext(true))}
}
function playBackCue(){const c=cue.back;cue.back=-1;if(c===sceneOf(backNext(false)??-1))backGoOn(backNext(true));else backSelect(c)}
const backGoOn=id=>backSelect(sceneOf(id),id);
function goTree(){
 if(goPeek('tree')<-1)return;
 const was=[tSeq,tMod];turnTree();
 // A queue that comes in by “Go” does not turn on what was off.
 if(!was[0]){tSeq=false;tMod=was[1]}
 displayAuto()
}
function goBack(){
 const a=back.auto,follows=a.seq&&a.link==='scene'&&cue.back<0;
 // The scene has to be known to know its background: then the round of the tree is drawn now.
 if(follows&&goPeek('tree')===-1&&!seq.tree.pend)fillBag();
 const n=goPeek('back');if(n<-1)return;
 const was=[a.seq,a.mod],p=seq.back.pend;onHold.back=false;
 if(p){seqRun('back',p);if(!was[0]){a.seq=false;a.mod=was[1]}seqDraw()}
 back.on=true;
 if(cue.back>=0)playBackCue();
 else if(p?p.link==='queue':!follows)backGoOn(backNext(true));else backSelect(n>=0?n:p?.link==='manual'?back.mode:pairNow().back)
}
for(const [id,run] of [['goTree',goTree],['goBack',goBack],['uncueTree',()=>cue.tree=-1],['uncueBack',()=>cue.back=-1]])$(id).onclick=()=>{$(id).blur();run()};

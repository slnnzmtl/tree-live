// The next change, whoever makes it: the count, or “Go”. A cue is a scene or a background chosen to be the next one; hold keeps what was chosen by hand until “Go”. Neither is saved.
const cue={tree:-1,back:-1},held={tree:false,back:false};
function dropCues(){cue.tree=cue.back=-1;held.tree=held.back=false}
// The count starts again where a hold ends.
function letGo(l){if(!held[l])return;held[l]=false;if(l==='tree')phrase=0;else backPhrase=0}
// Again takes it back. What plays now cannot be the next one.
function setCue(l,i){
 if(i===(l==='tree'?scene:back.mode)&&(l==='tree'||back.on))return;
 cue[l]=cue[l]===i?-1:i
}
// What waits for the background's change comes in with the tree's: only while it follows the tree and is not held.
const backWithTree=()=>seqWithTree()&&seqCan('back')&&!held.back;
// What “Go” would play, as in treeNext: -1 for a random one, -2 when there is nothing to go to.
function goPeek(l){
 if(holding())return -2;
 if(cue[l]>=0)return cue[l];
 if(l==='tree')return seq.tree.pend||!usesQueue()||route.length?peekNext():-2;
 if(!back.on)return -2;
 const a=back.auto;
 if(seq.back.pend)return backComes().back;
 if(a.seq&&a.link==='scene'){const t=goPeek('tree');return t<0?-2:backComes(t,true).back}
 return a.order==='all'||a.route.length?backNext(false)??-1:-2
}
// The tree's change: a queue that waits comes in first, then the cue plays, or else what the queue has next.
function turnTree(){
 const turn=seqBoundary('tree'),c=cue.tree;
 if(c>=0)bag=bag.filter(x=>x!==c);
 held.tree=false;select(c>=0?c:nextScene());
 if(turn&&back.auto.link==='queue'&&back.auto.seq)backSelect(cue.back>=0?cue.back:backNext(true))
}
function goTree(){
 if(goPeek('tree')<-1)return;
 const was=[tSeq,tMod];turnTree();
 // A queue that comes in by “Go” does not turn on what was off.
 if(!was[0]&&tSeq){tSeq=false;tMod=was[1]}
 displayAuto()
}
function goBack(){
 const n=goPeek('back');if(n<-1)return;
 const a=back.auto,was=[a.seq,a.mod],p=seq.back.pend,c=cue.back;held.back=false;
 if(p){seqRun('back',p);if(!was[0]&&a.seq){a.seq=false;a.mod=was[1]}seqDraw()}
 back.on=true;backSelect(c>=0||n>=0&&(p?p.link!=='queue':a.seq&&a.link==='scene')?n:backNext(true))
}
for(const [id,run] of [['goTree',goTree],['goBack',goBack],['uncueTree',()=>cue.tree=-1],['uncueBack',()=>cue.back=-1]])$(id).onclick=()=>{$(id).blur();run()};

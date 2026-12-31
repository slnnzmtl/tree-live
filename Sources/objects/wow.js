// WOW: now and then one story by surprise, when the music calls for it. It is off until somebody turns it on, and that is not saved. It lies over the look that plays and changes nothing of it: the look goes on by its own clock, and comes back where it is by then. Plain functions, as in score.js.
// Which moment calls which: a break that begins, a return that is certain, once it has been seen in full, and percussion that comes up in a groove. Sleeping Gods is never one of them.
const WOW_CALLS={break:[31,25],back:[33,27,28],groove:[30,26,29,24]},WOW_REST=[180,420],WOW_OPEN=60,WOW_SPAN=[5,15];
/** id: the story that plays, −1 for none; last: the one before; passes: how many of it. rest: seconds of quiet that are left; open: seconds the window still waits for a moment. why: what it waits for, in words. fast, slow: the high tones of the last beats and of the last bars; heard: there was sound. dice: 0 to 1, for a test to load. */
const newWow=()=>({on:false,id:-1,last:-1,passes:0,rest:0,open:0,why:'',fast:0,slow:0,heard:false,dice:Math.random});
function wowRest(W){W.rest=WOW_REST[0]+(WOW_REST[1]-WOW_REST[0])*W.dice();W.open=0}
/** How often a story plays to last 5 to 15 seconds, in whole passes, and how long that is; null when no number of them fits. slow: 2 at half speed. */
function wowFit(id,bpm,slow){
 const beats=taleBeats(id)*slow,s=beats*60/bpm;if(!s)return null;const passes=Math.max(1,Math.ceil(WOW_SPAN[0]/s-1e-6));return passes*s<=WOW_SPAN[1]+1e-6?{passes,beats:passes*beats,seconds:passes*s}:null
}
/** Back to the look. now: within half a beat, whatever the story does; otherwise the pass is over. */
function wowLeave(C,now=false){
 const W=C.wow,F=C.fx;if(W.id<0)return;W.last=W.id;W.id=-1;if(W.on)wowRest(W);F.back=now?.5:2;
 // In the middle of coming in it turns round where it is.
 if(F.fade<1&&F.to===W.last){[F.from,F.to]=[F.to,F.from];F.fade=1-F.fade;F.takes=F.back;F.back=0}
}
/** The button: on, off, and early back while a story plays. */
function wowTurn(C){const W=C.wow;if(W.id>=0){wowLeave(C,true);return}W.on=!W.on;W.why='';if(W.on)wowRest(W);else W.rest=W.open=0}
/** Why no window opens now, or ''. */
function wowWhy(C,show,f){
 return !show.auto?'Auto off':f.stop?f.stop:!f.heard?'no audio':C.solo>=0?'Solo':C.focus?'Focus':Object.values(C.hold).some(v=>v)?'Hold':told(C.fx.target)?'a story':C.stage?.some(o=>o.crown)?'':'no crowns'
}
/** What the music calls for now: a key of WOW_CALLS, or ''. */
function wowMoment(C,f){
 const V=C.voice,S=V.since,W=C.wow;if(f.mood==='break'&&S.break<8)return 'break';if(S.sure>=8&&S.sure<16&&f.mood!=='break'&&f.mood!=='build')return 'back';
 return f.mood==='groove'&&S.sure>=16&&W.fast>.05&&W.fast>1.35*W.slow?'groove':''
}
/** One step, before the show takes its own. f as in canopyStep, and: treble (the high tones as they are), fire (the New Year, a rehearsal or fireworks), stop (why the page wants none), until (seconds to the New Year), left (beats to the next change). */
function wowStep(C,show,f,db){
 const W=C.wow,F=C.fx,V=C.voice,dt=f.dt||0,bpm=f.bpm??(dt>0?db/dt*60:120),h=f.treble??f.high;// Sound that begins, or comes back, is no percussion that comes up.
 if(f.heard){W.slow=W.heard?canopyGo(W.slow,h,db*.04):Math.max(W.slow,h);W.fast=W.heard?canopyGo(W.fast,h,db*.5):W.slow}W.heard=!!f.heard;
 if(W.id>=0){
  const l=taleBeats(W.id),c=V.told[W.id]??-1;
  if(f.fire||f.confirmed)wowLeave(C,true);
  // While the show waits for a draft it goes on, and ends with a pass after that.
  else if(f.held)W.passes=Math.max(W.passes,Math.floor(c/l)+1);
  else{
   // Without sound the pass that plays is the last one.
   if(!f.heard)W.passes=Math.min(W.passes,Math.max(1,Math.ceil((c+.01)/l)));if(c>=W.passes*l)wowLeave(C)
  }
  return
 }
 if(!W.on)return;W.why=f.fire?'New Year':wowWhy(C,show,f);
 if(W.rest>0){W.rest-=dt;if(W.rest<=0)W.open=WOW_OPEN;return}
 if(W.why)return;W.open-=dt;if(W.open<=0){wowRest(W);return}
 // It comes up over the last beat of a bar and begins with the next.
 const q=((f.at??V.beat)%4+4)%4;if(q<3.2||q>3.9||F.fade<1||F.to!==F.target)return;
 const l=(WOW_CALLS[wowMoment(C,f)]??[]).filter(id=>id!==W.last).map(id=>({id,...wowFit(id,bpm,V.slow)})).filter(o=>o.passes&&o.beats+3<=(f.left??show.bars-F.age)&&o.seconds+3<=(f.until??1e9));if(!l.length)return;
 const o=l[Math.min(l.length-1,Math.floor(W.dice()*l.length))];W.id=o.id;W.passes=o.passes
}

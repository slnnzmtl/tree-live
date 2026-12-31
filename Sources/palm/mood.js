// One musical decision for the whole grove. mood: what the music does, out of what the ear says. direct: which look follows from it. Both are plain functions of what they are given, so a test can play them any music.
// ambient: nothing to trust. groove: steady kicks. break: they went away. build: tension rises after a break. return: the kick is back after a real break.
const MOODS={ambient:'Ambient',groove:'Groove',break:'Break',build:'Build',return:'Return'};
// beats: since the mood began. groove: how long the last groove was. back: beats since the last return. release: the same for its wave of light. firm: more kicks followed it.
const newMood=()=>({state:'ambient',beats:0,groove:0,back:1e9,release:1e9,firm:false,hits:[],still:0,lost:0,doubt:0,cut:false,base:0,rise:0,top:0,fall:0,build:0,returned:false});
/** db beats and dt seconds later. f: alive (the input sends), kick (one begins now), miss (beats since the last), sure, run, signal (music, not only the room), up (the loudness of the high tones in dB). */
function moodStep(M,f,db,dt){
 const go=s=>{M.state=s;M.beats=0;M.rise=M.fall=M.doubt=0;M.hits=[];M.base=M.top=f.up};
 // After an input that was away nobody knows what the music did: the next kick is no return.
 if(!f.alive)M.cut=true;else if(M.state==='groove'&&M.groove>8)M.cut=false;
 M.returned=false;M.beats+=db;M.back+=db;M.release+=db;M.lost=f.signal?Math.max(0,M.lost-2*dt):M.lost+dt;M.doubt=f.sure<.3?M.doubt+dt:0;
 // still: how long there was no kick when this one came. steady: the last kicks are whole beats apart, and few others are between them.
 const ago=f.kick?Math.min(1,f.miss):0,still=(M.still+=db)-ago;if(f.kick)M.still=ago;M.hits=M.hits.map(b=>b+db).filter(b=>b<5.5);if(f.kick)M.hits.push(ago);
 const on=M.hits.filter(b=>Math.abs(hearWrap(b-M.hits.at(-1)))<.15).length,steady=on>=4&&on>=.75*M.hits.length;
 if(M.state==='ambient'){if(f.sure>.6&&f.run>=6&&M.beats>=4){go('groove');M.groove=0}}
 else if(M.state==='groove'){M.groove+=db;if(f.miss>=3)go('break');else if(M.doubt>8)go('ambient')}
 else if(M.state==='return'){
  // The first kick already shows. Only when others follow does it become more than that.
  if(steady)M.firm=true;
  if(!M.firm&&M.beats>=5)go('break');else if(M.beats>=8){go('groove');M.groove=0}
 }else if(M.lost>8||M.beats>256)go('ambient');
 // After a real groove and two bars without a kick, and not every phrase, the first one counts at once. Otherwise it takes four.
 else if(f.kick&&!M.cut&&M.groove>=16&&still>=7.5&&M.back>=32){go('return');M.hits=[ago];M.back=M.release=0;M.firm=false;M.returned=true}
 else if(steady){const long=M.groove;go('groove');M.groove=long}
 else if(M.state==='break'){
  // A rise goes on and on. Something that is louder once, and then stays, is caught up with.
  M.base=Math.min(M.base+(f.up-M.base)*(1-Math.exp(-db/16)),f.up);M.rise=f.up-M.base>5?M.rise+db:Math.max(0,M.rise-2*db);
  if(M.rise>=4&&M.beats>=4){const base=M.base;go('build');M.base=base}
 }else{
  M.top=Math.max(M.top,f.up);M.fall=f.up<M.top-6?M.fall+db:0;if(M.fall>=2)go('break')
 }
 const to=M.state==='build'?hearClamp((f.up-M.base)/15):0;M.build+=(to-M.build)*(1-Math.exp(-db/(to>M.build?1:.5)));
 // While the kicks are away the ear remembers how hard they were.
 return M.state==='break'||M.state==='build'
}

// The places in the round of cues.js that a mood plays, in turn. Those past 128 are led by the right trunk.
const PLAYS={ambient:[[8,26],[114,122],[136,154],[80,100]],groove:[[38,66],[78,102],[166,194],[206,230]],break:[[114,122]],build:[[78,104]],return:[[40,60]]};
const ENERGY={ambient:.78,groove:.9,break:.55,build:.62,return:1};
// layers: what is on the palms, each over the one before it: at is its place in the round, g how far it has come up. A new one always comes up over what is there, so nothing jumps.
const newDirector=()=>({layers:[{at:0,end:26,g:1,takes:4}],mood:'ambient',turn:0,parts:0,energy:1,kick:0,cut:false,heard:false});
/** One step of the show. M is the mood, or null when nobody listens: then the round simply runs. held: the look stays. */
function direct(D,M,f,db,held=false){
 const now=D.layers.at(-1);D.cut=false;D.heard=!!M;
 if(!held)for(const l of D.layers)l.at+=db;for(const l of D.layers)l.g=Math.min(1,l.g+db/l.takes);
 while(D.layers.length>1&&D.layers[1].g>=1)D.layers.shift();
 const e=M?ENERGY[M.state]+(M.state==='build'?.35*M.build:0):1;D.energy+=(e-D.energy)*(1-Math.exp(-db*(e>D.energy?1.6:.6)));
 // Heard, the kick is the one that is there; the clock makes none up. Where nothing is steady it stays dark.
 const trust=M&&(M.state==='groove'||M.state==='return')?1:0;if(M)D.kick=Math.max(D.kick*Math.exp(-5*db),f.kick?trust:0);
 if(!M||held)return;
 const changed=M.state!==D.mood,over=now.at>=now.end;
 if(!changed&&M.state==='break'){now.at=Math.min(now.at,now.end);return}
 if(!changed&&!over)return;
 // Changes wait until the last one is done, but not the return. The kick coming back unproven leaves the look as it was.
 if(D.layers.length>1&&M.state!=='return')return;
 if(changed){D.mood=M.state;D.parts=0}
 const plays=PLAYS[M.state];let [at,end]=plays[D.turn++%plays.length];
 // A groove goes on from helix to canopy and back, from the other side; without high tones there is nothing for the canopy to show. Now and then the grove rests for two bars.
 if(M.state==='groove'){if(at%128>70&&f.dull)[at,end]=plays[D.turn++%plays.length];if(++D.parts%6===0)[at,end]=PLAYS.break[0]}
 D.layers.push({at,end,g:0,takes:M.state==='return'?1:4});D.cut=true
}
/** The palms of all layers together, as palmState gives them for one. */
function directed(D,beat,palms){
 const all=D.layers.map(l=>palmState(l.at,beat,palms)),mix=(a,b,g)=>a+(b-a)*g;let s=all[0];
 all.slice(1).forEach((t,k)=>{const g=ease(0,1,D.layers[k+1].g);s={...t,looks:s.looks.map((v,i)=>mix(v,t.looks[i],g)),palms:t.palms.map((p,i)=>{const q=s.palms[i];return {...p,level:mix(q.level,p.level,g),lag:mix(q.lag,p.lag,g),blow:mix(q.blow,p.blow,g)}})}});
 // With music a look can begin from either side at any time, so each trunk keeps the way it turns, or its bands would jump.
 return {...s,palms:s.palms.map(p=>({...p,way:!D.heard?p.way:p.role==='right'||p.role==='echo'?-1:1,level:p.level*D.energy,...palmRuns(p,beat)}))}
}
/** The wave of light of a return, for each palm: the trunks and the first crowns at once, the rest once more kicks have followed. */
const releaseOf=(M,role,firm)=>M&&M.release<8?Math.exp(-.35*M.release)*(role==='far'?firm:1):0;

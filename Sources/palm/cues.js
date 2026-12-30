// What the palms do at a given beat. Everything here is a plain function of the beat, so the same beat is always the same picture, whatever the frame rate: the show can be rehearsed, and a test can look at any moment of it.
// One round is 128 beats, about a minute: sap rises, the trunks turn, the crowns take over, and the grove rests. The next round starts from the other trunk.
const CUES=[['Sap',0,32],['Double helix',32,72],['Canopy',72,112],['Rest',112,128]],ROUND=128;
// Of hear.js and mood.js: v kept within a and b, and v as the way to the nearest whole beat.
const hearClamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v)),hearWrap=v=>v-Math.round(v);
const inRound=t=>((t%ROUND)+ROUND)%ROUND,cueName=t=>CUES.find(([,from,to])=>inRound(t)>=from&&inRound(t)<to)[0];
const ease=(a,b,x)=>{const u=Math.max(0,Math.min(1,(x-a)/(b-a)));return u*u*(3-2*u)};
// How much of each look there is, together always one. A change takes four beats and is over when the next look begins. The show itself comes up out of black.
function cueLooks(t){const b=inRound(t),up=ease(0,4,t),turn=i=>ease(CUES[i][2]-4,CUES[i][2],b),[a,c,d,e]=[0,1,2,3].map(turn);return [1-a+e,a-c,c-d,d-e].map(v=>v*up)}
// How far a front has come that starts at beat lag of every so many: 0 at the start of its way, 1 at the end, and on until its tail is gone too.
const runFrom=(t,every,lag,takes)=>inRoundOf(t-lag,every)/takes,inRoundOf=(t,n)=>((t%n)+n)%n;
// Where the fronts of a palm are: they start lag beats after the beat, the wind blow beats after it.
const palmRuns=(p,beat)=>({front:runFrom(beat,8,p.lag,3.4),wind:runFrom(beat,16,p.blow,5)-1,phrase:Math.floor((beat-p.lag)/8)});
// One entry for each palm of the map of the light, by its role. cue is the place in the show, beat the clock of the movement: they part while a look is held.
// front runs for sap and helix, wind for the canopy, phrase counts the fronts of this palm.
function palmState(cue,beat,palms){
 const b=inRound(cue),lead=Math.floor(cue/ROUND)%2?-1:1,looks=cueLooks(cue),[sap,helix,canopy,rest]=looks,s=b>ROUND/2?b-ROUND:b;
 return {looks,lead,palms:palms.map((p,i)=>{
  // The first trunk leads and the other answers half a beat later; the crowns come after them, the smaller one last and turned the other way. Far palms follow from the leading side to the other.
  const first=p.role===(lead>0?'left':'right'),second=p.role===(lead>0?'right':'left'),trunk=first||second,near=p.role==='reveal',small=p.role==='echo',x=lead>0?p.mid/1920:1-p.mid/1920;
  const lag=first?0:second?.5:near?3:small?5:4+3*x,over=ease(84,90,b),out=ease(100,106,b);
  // Sap: the crown wakes with the second pulse, and dims when the small one wakes.
  const level=sap*(trunk?1:near?ease(6,12,s)*(1-.55*ease(20,26,s)):small?ease(20,26,s):.35*ease(14,28,s))
  // Helix: out of the first crown, then the other, then all of them.
   +helix*(trunk?1:near?ease(36,41,b):small?ease(42,47,b)*(1-.6*ease(64,68,b)):.55*ease(50,58,b))
  // Canopy: the crowns hand the light on, one dimming while the next wakes; at the end it is the grove around them.
   +canopy*(trunk?.4:near?1-.72*over:small?.22+.78*over-.6*out:.16+.24*over+.5*out)
   +rest*(first?.8:second?.25:near?.5:small?.7:i%2?.35:0);
  const q={level:Math.max(0,Math.min(1,level)),lag,blow:8*x,way:small||second?-1:1,phase:i*2.399};return {...q,...palmRuns(q,beat)}
 })}
}

// A project of palms: which contours are palms and may be lit, next to the mask. The table is player in the file; a project without one is a tree, and nothing here touches it.
// Pure functions. mapsOf runs in the map worker, with sample, polygon, field and grove.
/** What a map is made of, and what it is shown with: one belongs to the other, so a map carries this table along and is never drawn with a later one. Names and the intensity are left out. */
const tableShape=t=>t&&{palms:t.palms.map(({id,hub,role,canopy})=>({id,hub,role,...(canopy?{canopy}:{})})),surfaces:t.surfaces,guides:t.guides,fit:t.fit,wind:t.wind};
/** A mask and its table as the text of one request: they are always computed together. */
const jobText=(m,table)=>JSON.stringify({m:JSON.parse(mapText(m)),table:tableShape(table)??null,sway:table?windSway[table.wind]:0});
/** Everything the output needs to know about one mask, made at once. For palms the wood is what may be lit, full up to its edge: the soft edge is put on once, by the gate, after every layer. */
function mapsOf({m,table,sway}){
 if(!table)return field(m);
 const g=grove(m,table,sway),map=field({...m,on:[true,true,true]}),b=map.buf,W=1920,N=W*1080;let far=0;
 for(let i=0;i<N;i++){
  const lit=g.permit[i];b[4*i]=lit?255:0;b[4*i+1]=0;
  if(lit){const j=4*(N+(i%W>>1)+((i/W|0)>>1)*W),d=b[j]<<8|b[j+1];if(d>far)far=d}
 }
 // Palms stand apart: their way from the root goes on across the gaps, and none of them is loose.
 const {permit,look,info,palms,ids,missing,lit,total,lost,dark}=g;return {...map,reach:far/16,broken:[],table,zoom:m.zoom,grove:{permit,look,info,palms,ids,missing,lit,total,lost,dark}}
}
/** The bindings of a map, resolved once. */
const boundOf=map=>map?.grove?map.bound??=Object.defineProperty(resolveObjects({zoom:map.zoom},map.table,map.grove),'g',{value:map.grove}):null;
/** What could not be resolved in it, by the names the palms have now. */
const boundFaults=(map,names)=>boundOf(map)?.faults.length?resolveObjects({zoom:map.zoom},map.table,map.grove,names??undefined).faults:[];
/**
 * The table of a draft that brings none, from an older version, for a project that has one. Its outlines may be others under the same names, and then the table says nothing about them:
 * a surface stays on only when its contour is the same in both masks. What was turned off is named.
 */
function draftTable(mask,table,draft){
 const find=(m,n)=>{const l=m.groups.filter(s=>s.n===n);return l.length===1?mapText(l[0]):null},doubt=[];
 const surfaces=table.surfaces.map(r=>{const a=find(mask,r.contour);if(!r.on||a&&a===find(draft,r.contour))return r;doubt.push(r.contour);return {...r,on:false}});
 return {table:{...copy(table),surfaces:copy(surfaces)},doubt}
}
/** What is wrong with the bindings, in words, by surface or guide. Such an item gets no light, and nothing else takes its place. */
function tableFaults(mask,table){
 const out=[],seen=new Set,say=(id,text)=>out.push({id,text});
 const check=(r,n,ok,what)=>{const l=mask.groups.filter(s=>s.n===n);if(!l.length)say(r.id,'“'+n+'” is not in the mask');else if(l.length>1)say(r.id,l.length+' contours are called “'+n+'”');else if(!ok(l[0]))say(r.id,'“'+n+'” is '+what)};
 for(const r of table.surfaces){check(r,r.contour,s=>s.g===0,'not an outline of light');if(seen.has(r.contour))say(r.id,'“'+r.contour+'” is bound twice');seen.add(r.contour)}
 for(const r of table.guides)check(r,r.line,s=>s.g===1&&!s.poly,'not a rib');
 return out
}

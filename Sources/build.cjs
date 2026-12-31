// Builds Tree-Live.html from page.template.html and Palm-Live.html from palm/page.html. Usage: node build.cjs [out-dir]
// /*include:file*/ stands for the file without its last line break, and may be
// used inside included files too. "as json" and "as base64" put the raw file in
// as a JavaScript string or as base64.
// Every file of a page is listed here, so that a lost or misspelt marker, which
// would only be a comment in the page, stops the build.
const PAGES=[['Tree-Live.html','page.template.html',`shell/base.css live.css shell/header.html panel.html mask-stage.html mixer.html mask-tools.html
 paths.js atlas.js lists.js objects/table.js palm/grove.js palm/shape.js palm/cues.js palm/mood.js palm-map.js project.js map-geometry.js map-draw.js map-selection.js mask-editor.js geometry.json tree.glsl optical.glsl creature.glsl creature-parts.glsl palm/gate.glsl palm/palm.glsl objects/effects.glsl objects/tales.glsl objects/kits.glsl objects/nye.glsl objects/score.js objects/voice.js objects/tales.js objects/wow.js objects/nye.js objects/cast.js objects/canopy.js objects/nye-live.js kit/palm-kit.js kit/palm-kit.css kit/palm-cue.html kit/palm-panel.html kit/palm-bank.html frame.gen.js live.js music.js sound.js state.js stills.js look.js layouts.js bars.js quickmix.js banks.js sequence.js programs.js sequence.html sequence-tools.html draft.js cue.js auto.js back.js fx.js orbs.js output.js creature-draw.js palm-draw.js palm-edit.js palm-show.js creature-sim.js creature-mesh.js creature-art.js creatures.js stage.js projects.js documents.js ref.jpg`],
 ['Palm-Live.html','palm/page.html',`palm/app.css paths.js atlas.js lists.js project.js objects/table.js palm/grove.js palm/shape.js palm/cues.js palm/hear.js palm/mood.js frame.gen.js creature-draw.js creature-sim.js creature-mesh.js creature-art.js creature.glsl creature-parts.glsl
 palm/gate.glsl palm/palm.glsl palm/app.js palm/output.js palm/sound.js palm/creature.js palm/editor.js ../Palms/Palms.treelive`]];
const fs=require('fs'),path=require('path');
const read=f=>fs.readFileSync(path.join(__dirname,f));
let used;
function include(from,text){
 return text.replace(/\/\*include:(.*?)\*\//g,(marker,what)=>{
  const [,file,as]=/^([\w./-]+?)(?: as (json|base64))?$/.exec(what)||[];
  if(!file)throw Error(from+': cannot read '+marker);
  if(used.has(file))throw Error(from+': '+file+' is included twice');
  used.add(file);
  if(!fs.existsSync(path.join(__dirname,file)))throw Error(from+': there is no '+file);
  if(as==='base64')return read(file).toString('base64');
  if(as==='json')return JSON.stringify(read(file).toString('utf8'));
  return include(file,read(file).toString('utf8').replace(/\n$/,''))
 })
}
const built=PAGES.map(([name,template,list])=>{
 const files=list.split(/\s+/);used=new Set();
 const page=include(template,read(template).toString('utf8'));
 for(const f of files)if(!used.has(f))throw Error('no include marker for '+f+' was found');
 for(const f of used)if(!files.includes(f))throw Error(f+' is included but not listed in PAGES in build.cjs');
 if(page.includes('/*include'))throw Error('an include marker was left in the page');
 if(page.match(/<script>/g)?.length!==1)throw Error(template+': one <script> is needed');
 new Function(page.split('<script>')[1].split('</script>')[0]);
 return [name,page]
});
// Both or none: a build that fails writes nothing.
for(const [name,page] of built)fs.writeFileSync(path.join(process.argv[2]||path.join(__dirname,'../../outputs'),name),page);

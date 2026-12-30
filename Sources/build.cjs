// Builds Tree-Live.html from page.template.html. Usage: node build.cjs [out-dir]
// /*include:file*/ stands for the file without its last line break, and may be
// used inside included files too. "as json" and "as base64" put the raw file in
// as a JavaScript string or as base64.
// Every file of the page is listed here, so that a lost or misspelt marker, which
// would only be a comment in the page, stops the build.
const FILES=`shell/base.css live.css shell/header.html panel.html mask-stage.html mixer.html mask-tools.html
 paths.js atlas.js lists.js grove.js project.js map-geometry.js map-draw.js map-selection.js mask-editor.js geometry.json tree.glsl optical.glsl creature.glsl creature-parts.glsl gate.glsl palm.glsl frame.gen.js live.js state.js stills.js look.js layouts.js bars.js quickmix.js banks.js sequence.js programs.js sequence.html sequence-tools.html draft.js cues.js player.js player.html cue.js auto.js back.js fx.js orbs.js output.js creature-sim.js creature-mesh.js creature-art.js creatures.js projects.js documents.js ref.jpg`.split(/\s+/);
const fs=require('fs'),path=require('path');
const read=f=>fs.readFileSync(path.join(__dirname,f)),used=new Set();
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
const page=include('page.template.html',read('page.template.html').toString('utf8'));
for(const f of FILES)if(!used.has(f))throw Error('no include marker for '+f+' was found');
for(const f of used)if(!FILES.includes(f))throw Error(f+' is included but not listed in FILES in build.cjs');
if(page.includes('/*include'))throw Error('an include marker was left in the page');
if(!page.includes('const initial=')||page.match(/<script>/g)?.length!==1)throw Error('page.template.html: one <script> with the mask editor in it is needed');
new Function(page.split('<script>')[1].split('</script>')[0]);
fs.writeFileSync(path.join(process.argv[2]||path.join(__dirname,'../../outputs'),'Tree-Live.html'),page);

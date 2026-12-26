const fs=require('fs');
const fun=new Function(fs.readFileSync('paths.js','utf8')+fs.readFileSync('atlas.js','utf8')+';return field')();
const data=JSON.parse(fs.readFileSync('geometry.json'));
console.time('field');let {buf,zones}=fun(data);console.timeEnd('field');
console.log(zones);fs.writeFileSync('atlas.bin',buf);fs.writeFileSync('zones.txt',zones.flat().join(' '));
data.groups[1].p[5][1]+=40;data.dx=10;
console.time('change');let updated=fun(data);console.timeEnd('change');console.log('changed',!Buffer.from(updated.buf).equals(buf));

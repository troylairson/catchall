// Packs the app's screens into ../tv-update.json, which TVs download from main. Raise the number in assets/version.js first.
// Anything in AndroidManifest.xml, res/ or src/ still needs a new install.
const fs=require('fs'),d=__dirname+'/assets/',v=+fs.readFileSync(d+'version.js','utf8').match(/\d+/)[0],out=process.argv[2]||__dirname+'/../tv-update.json';
const html=fs.readFileSync(d+'app.html','utf8').trim().replace(/<script src="([\w.]+)"><\/script>/g,(m,f)=>{const s=fs.readFileSync(d+f,'utf8');if(/<\/script/i.test(s))throw Error(f);return '<script>'+(f=='version.js'?`window.BUILT=${v};window.UPDATED=true;`:s)+'</script>'});
fs.writeFileSync(out,JSON.stringify({v,shell:1,html}));console.log('update',v,html.length);

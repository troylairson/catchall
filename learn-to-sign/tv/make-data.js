// Pulls the lessons, letter notes and number notes out of the web page, so the TV app and the page stay the same.
const fs=require('fs'),p=process.argv[2],s=fs.readFileSync(p+'/index.html','utf8');
const cut=(a,b)=>{const i=s.indexOf(a),j=s.indexOf(b,i);if(i<0||j<0)throw Error('missing '+a);return s.slice(i,j)};
const D=cut('const D=[','\nconst S='),L=cut('const L={','\nconst T='),N=cut('const DG=[','\nconst range=');
fs.writeFileSync('assets/data.js','// Made by make-data.js from the web page. Do not edit by hand.\nconst cap=w=>w[0].toUpperCase()+w.slice(1);\n'+D.replace(/\nconst LAST=[^\n]*/,'')+'\n'+L+'\n'+N+'\n');
for(const f of['hands.js','signs.js'])fs.copyFileSync(p+'/'+f,'assets/'+f);

// Draws the signer's moving parts with the graphics chip. It offers the few canvas commands signs.js uses, and turns every
// thick round line into rectangles that a tiny shader rounds off, all sent in one go. Returns null where WebGL is missing.
const GLPEN=cv=>{
const gl=cv.getContext('webgl',{alpha:true,antialias:false,depth:false,stencil:false,premultipliedAlpha:true});if(!gl)return null;
const N=9,MAX=2400,buf=new Float32Array(MAX*4*N);let n=0,ok=false,W=0,S=1,X=0,Y=0,path=[],cols={},shut=false;
const init=()=>{const sh=(t,s)=>{const o=gl.createShader(t);gl.shaderSource(o,s);gl.compileShader(o);return o},p=gl.createProgram();
gl.attachShader(p,sh(gl.VERTEX_SHADER,'attribute vec2 a;attribute vec4 s;attribute vec3 c;uniform float w;varying vec4 v;varying vec3 k;void main(){v=s;k=c;gl_Position=vec4(a.x/w*2.-1.,1.-a.y/w*2.,0.,1.);}'));
gl.attachShader(p,sh(gl.FRAGMENT_SHADER,'#ifdef GL_FRAGMENT_PRECISION_HIGH\nprecision highp float;\n#else\nprecision mediump float;\n#endif\nvarying vec4 v;varying vec3 k;void main(){float d=length(vec2(v.x-clamp(v.x,0.,v.z),v.y));float o=clamp((1.-d)*v.w+.5,0.,1.);gl_FragColor=vec4(k*o,o);}'));
gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS))return false;gl.useProgram(p);
gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ARRAY_BUFFER,buf.byteLength,gl.DYNAMIC_DRAW);
const ix=new Uint16Array(MAX*6);for(let i=0;i<MAX;i++)ix.set([0,1,2,2,1,3].map(j=>i*4+j),i*6);gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,ix,gl.STATIC_DRAW);
[['a',2,0],['s',4,2],['c',3,6]].forEach(([m,z,o])=>{const l=gl.getAttribLocation(p,m);gl.enableVertexAttribArray(l);gl.vertexAttribPointer(l,z,gl.FLOAT,false,N*4,o*4)});
pen.w=gl.getUniformLocation(p,'w');gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);gl.clearColor(0,0,0,0);return true};
const col=c=>cols[c]||(cols[c]=c.length==4?[1,2,3].map(i=>parseInt(c[i]+c[i],16)/255):[1,3,5].map(i=>parseInt(c.substr(i,2),16)/255));
const put=(x,y,a,b,l,r,c)=>{const o=n*N;buf[o]=x;buf[o+1]=y;buf[o+2]=a;buf[o+3]=b;buf[o+4]=l;buf[o+5]=r;buf[o+6]=c[0];buf[o+7]=c[1];buf[o+8]=c[2];n++};
const bar=(p,q,r,c)=>{if(n>MAX*4-4)return;let dx=q[0]-p[0],dy=q[1]-p[1];const L=Math.hypot(dx,dy);if(L>1e-4){dx/=L;dy/=L}else{dx=1;dy=0}const e=r+1,l=L/r,h=e/r;
put(p[0]-dx*e+dy*e,p[1]-dy*e-dx*e,-h,-h,l,r,c);put(p[0]-dx*e-dy*e,p[1]-dy*e+dx*e,-h,h,l,r,c);put(q[0]+dx*e+dy*e,q[1]+dy*e-dx*e,l+h,-h,l,r,c);put(q[0]+dx*e-dy*e,q[1]+dy*e+dx*e,l+h,h,l,r,c)};
const pen={body:'',strokeStyle:'#000',fillStyle:'#000',lineWidth:1,
clear(w){W=w;n=0;if(cv.height!=w)cv.width=cv.height=w},place(s,x,y){S=s;X=x;Y=y},
beginPath(){path=[];shut=false},moveTo(x,y){path.push([x*S+X,y*S+Y])},lineTo(x,y){path.push([x*S+X,y*S+Y])},closePath(){shut=true},
stroke(){const c=col(pen.strokeStyle),r=pen.lineWidth*S/2;for(let i=1;i<path.length;i++)bar(path[i-1],path[i],r,c);if(shut&&path.length)bar(path[path.length-1],path[0],r,c)},
fill(){const c=col(pen.fillStyle),m=path.reduce((a,p)=>[a[0]+p[0]/path.length,a[1]+p[1]/path.length],[0,0]);path.forEach((p,i)=>{const q=path[(i+1)%path.length];if(n>MAX*4-8)return;put(m[0],m[1],0,0,0,1,c);put(p[0],p[1],0,0,0,1,c);put(q[0],q[1],0,0,0,1,c);put(q[0],q[1],0,0,0,1,c);bar(p,q,.5,c)})},
show(){if(!ok||gl.isContextLost())return;gl.viewport(0,0,W,W);gl.uniform1f(pen.w,W);gl.clear(gl.COLOR_BUFFER_BIT);gl.bufferSubData(gl.ARRAY_BUFFER,0,buf.subarray(0,n*N));gl.drawElements(gl.TRIANGLES,n/4*6,gl.UNSIGNED_SHORT,0)}};
cv.addEventListener('webglcontextlost',e=>{e.preventDefault();ok=false});cv.addEventListener('webglcontextrestored',()=>{ok=init();pen.body='';pen.again&&pen.again()});
ok=init();return ok?pen:null};
// two stacked canvases: the body underneath, drawn once per sign, and the moving parts on top
const RIG=()=>{const el=document.createElement('div'),under=document.createElement('canvas'),over=document.createElement('canvas');el.className='rig';el.append(under);let pen=null;try{pen=GLPEN(over)}catch(e){}if(pen)el.append(over);
return{el,fast:!!pen,pen,size(w){if(under.height!=w){under.width=under.height=w;if(pen)pen.body=''}},draw(u,t,arrow){SIGNER.draw(under,u,t,false,arrow,false,pen||undefined);if(pen)pen.show()}}};

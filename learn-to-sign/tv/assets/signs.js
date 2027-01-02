// A small signer drawn on canvas. Space: x to the viewer's right, y up, z toward the viewer. The signer's right hand is at negative x.
const SIGNER=(()=>{
const HS=1.32,ang=c=>Array.isArray(c)?c:[85*c,100*c,60*c];
// thumb as three points in hand space [along fingers, toward thumb side, out of palm]
const TH={side:[[4,7,1],[13,10,2],[21,9,3]],out:[[4,7,1],[10,15,2],[14,23,3]],up:[[5,7,3],[9,16,4],[10,25,4]],over:[[4,7,4],[13,7,11],[16,-3,14]],opp:[[4,7,4],[11,9,13],[20,6,20]],tee:[[4,7,4],[14,7,9],[25,2,11]],oh:[[4,7,4],[13,8,12],[23,5,17]]};
const sh=(i,m,r,p,t,s=0)=>({c:[i,m,r,p].map(ang),t:TH[t],s});
const H={flat:sh(0,0,0,0,'side'),open:sh(0,0,0,0,'out',1),fist:sh(1,1,1,1,'over'),A:sh(1,1,1,1,'side'),up:sh(1,1,1,1,'up'),T:sh([75,95,60],1,1,1,'tee'),
one:sh(0,1,1,1,'over'),L:sh(0,1,1,1,'out'),Lx:sh([25,75,45],1,1,1,'out'),X:sh([20,95,60],1,1,1,'over'),H:sh(0,0,1,1,'over'),n1:sh(0,0,1,1,'out',.4),n2:sh([48,25,10],[48,25,10],1,1,'oh'),
grip:sh([38,25,8],[38,25,8],[38,25,8],[38,25,8],'oh'),roll:sh([72,24,10],[72,24,10],[72,24,10],[72,24,10],'side'),arch:sh([48,34,16],[48,34,16],[48,34,16],[48,34,16],'side'),bent:sh([75,5,5],[75,5,5],[75,5,5],[75,5,5],'side'),claw:sh([25,45,30],[25,45,30],[25,45,30],[25,45,30],'opp',.9),C:sh([30,45,30],[30,45,30],[30,45,30],[30,45,30],'opp'),
O:sh([55,22,8],[55,22,8],[55,22,8],[55,22,8],'oh'),F:sh([52,40,15],0,0,0,'oh',.7),Fo:sh([30,20,8],0,0,0,'out',.8),Y:sh(1,1,1,0,'out',.6),I:sh(1,1,1,0,'over'),dg:sh(0,[50,42,18],1,1,'oh'),dg2:sh([18,8,4],[88,100,60],1,1,'side'),W:sh(0,0,0,1,'opp',.8),G:sh(0,1,1,1,'side'),G2:sh([45,20,8],1,1,1,'oh'),B:sh(0,0,0,0,'over'),m:sh(0,[52,8,5],0,0,'out',.8),mc:sh(0,[52,42,15],0,0,'oh',.8),
w1:sh(0,[28,20,10],0,[28,20,10],'out',.8),w2:sh([28,20,10],0,[28,20,10],0,'out',.8)};
const add=(a,b,k=1)=>a.map((v,i)=>v+b[i]*k),dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],len=a=>Math.hypot(...a),nm=a=>{const l=len(a)||1;return a.map(v=>v/l)},cr=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],mixv=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t);
const AX={u:[0,1,0],d:[0,-1,0],f:[0,0,1],b:[0,0,-1],l:[1,0,0],r:[-1,0,0]};
const dir=s=>nm(typeof s=='string'?[...s].reduce((a,c)=>add(a,AX[c]),[0,0,0]):s);
// frame -> quaternion and back, so turns look natural
const m2q=(x,y,z)=>{const t=x[0]+y[1]+z[2];let q;if(t>0){const s=.5/Math.sqrt(t+1);q=[(y[2]-z[1])*s,(z[0]-x[2])*s,(x[1]-y[0])*s,.25/s]}else if(x[0]>y[1]&&x[0]>z[2]){const s=2*Math.sqrt(1+x[0]-y[1]-z[2]);q=[.25*s,(y[0]+x[1])/s,(z[0]+x[2])/s,(y[2]-z[1])/s]}else if(y[1]>z[2]){const s=2*Math.sqrt(1+y[1]-x[0]-z[2]);q=[(y[0]+x[1])/s,.25*s,(z[1]+y[2])/s,(z[0]-x[2])/s]}else{const s=2*Math.sqrt(1+z[2]-x[0]-y[1]);q=[(z[0]+x[2])/s,(z[1]+y[2])/s,.25*s,(x[1]-y[0])/s]}return q};
const rot=(q,v)=>{const u=q.slice(0,3),t=cr(u,v).map(n=>2*n);return add(add(v,t,q[3]),cr(u,t))};
const slerp=(a,b,t)=>{let d=a.reduce((s,v,i)=>s+v*b[i],0);if(d<0){b=b.map(v=>-v);d=-d}if(d>.999)return nm(mixv(a,b,t));const o=Math.acos(d),k=Math.sin(o);return a.map((v,i)=>(v*Math.sin((1-t)*o)+b[i]*Math.sin(t*o))/k)};
const LEN=[[9.5,7,5.5],[10.5,7.5,6],[9.5,7,5.5],[7.5,5.5,5]];
// joints of one hand, given wrist, rotation and shape. side: 1 right hand, -1 left hand
const joints=(w,q,s,side)=>{const f=rot(q,[1,0,0]),n=rot(q,[0,1,0]),t=cr(f,n).map(v=>v*side),at=(a,b,c)=>add(add(add(w,f,a*HS),t,b*HS),n,c*HS);
const fin=s.c.map((c,i)=>{let p=at([20,21,20,18][i],7.5-5*i,0),a=0;const sp=s.s*[.22,.05,-.14,-.34][i],o=[p];LEN[i].forEach((l,j)=>{a+=c[j]*Math.PI/180;const d=nm(add(add(f.map(v=>v*Math.cos(a)),n,Math.sin(a)),t,sp*Math.max(0,Math.cos(a))));p=add(p,d,l*HS);o.push(p)});return o});
return{w,f,n,t,fin,th:s.t.map(p=>at(...p)),at}};
const part=(j,k)=>k=='t'?j.fin[1][3]:k=='i'?j.fin[0][3]:k=='h'?j.th[2]:k=='w'?j.w:k=='k'?j.at(21,0,0):j.at(12,0,0);
const key=(h,side)=>{const [s,x,y,z,p,f,n]=h,S=H[s],fd=dir(f);let nd=dir(n);nd=nm(add(nd,fd,-dot(nd,fd)));const q=m2q(fd,nd,cr(fd,nd)),j=joints([0,0,0],q,S,side);return{w:add([x,y,z],part(j,p),-1),q,s:S}};
const mir=h=>{const m=v=>{v=dir(v);return[-v[0],v[1],v[2]]};return[h[0],-h[1],h[2],h[3],h[4],m(h[5]),m(h[6])]};
const mixs=(a,b,t)=>({c:a.c.map((c,i)=>mixv(c,b.c[i],t)),t:a.t.map((p,i)=>mixv(p,b.t[i],t)),s:a.s+(b.s-a.s)*t});
// ---- the signs. Each step: [right hand, left hand ('m' = mirror of right, 0 = down), seconds to reach it]
// hand: [shape, x, y, z, which part is at that point, finger direction, palm direction]
const PU=(x=14,y=-24,z=42)=>['flat',x,y,z,'p',[-.5,0,.9],'u'];
const per=[[['flat',-20,2,44,'p','f','l'],'m',.5],[['flat',-20,-32,44,'p','f','l'],'m',.5]];
const learn=[[['claw',14,-12,46,'t',[.4,-.9,.1],'b'],PU(18),.5],[['O',-4,80,30,'t',[.3,.7,-.5],[0,-.5,-.8]],PU(18),.6]];
const circ=(s,f,n,x=-2,y=-14,z=20,r=8)=>[0,1,2,3,4].map(i=>[[s,x+r*Math.sin(i*Math.PI/2),y+r*Math.cos(i*Math.PI/2),z,'p',f,n],0,.28]);
const twice=(a,b)=>[a,b,a,b];
const G={
'h/hey':[[['open',-64,38,32,'p',[-.4,1,0],'f'],0,.3],[['open',-58,38,32,'p',[.4,1,0],'f'],0,.3],[['open',-64,38,32,'p',[-.4,1,0],'f'],0,.3],[['open',-58,38,32,'p',[.4,1,0],'f'],0,.3]],
'i/ix':[[['one',-10,-6,46,'i',[.75,0,-.65],[-.65,0,-.75]],0,.4],[['one',-2,-10,21,'i',[.75,0,-.65],[-.65,0,-.75]],0,.45]],
'y/you':[[['one',-24,-6,56,'i',[.1,.25,1],'d'],0,.4],[['one',-20,-8,88,'i',[.1,0,1],'d'],0,.45]],
'm/my':[[['flat',-8,-12,44,'p',[1,.25,0],'b'],0,.4],[['flat',-4,-12,20,'p',[1,.25,0],'b'],0,.4]],
'y/your':[[['flat',-32,-12,32,'p','u','f'],0,.4],[['flat',-30,-10,66,'p','u','f'],0,.45]],
'n/name':twice([['H',12,6,50,'i','lf','lb'],['H',-8,-10,50,'i','rf','rb'],.25],[['H',12,-5,50,'i','lf','lb'],['H',-8,-10,50,'i','rf','rb'],.22]),
'w/what':twice([['open',-40,-18,44,'p',[-.3,.1,1],'u'],'m',.28],[['open',-28,-18,44,'p',[-.3,.1,1],'u'],'m',.28]),
'y/yes':twice([['fist',-32,6,42,'p',[0,1,.2],'f'],0,.28],[['fist',-32,-1,50,'p',[0,.1,1],'d'],0,.28]),
'n/no':twice([['n1',-30,6,48,'p',[.4,.7,.5],[.3,-.5,.8]],0,.28],[['n2',-30,6,48,'p',[.4,.7,.5],[.3,-.5,.8]],0,.2]),
't/thankyou':[[['flat',0,31,28,'t',[.4,1,-.1],'b'],0,.5],[['flat',-6,-4,76,'p',[.2,.5,.9],[0,.9,-.5]],0,.7]],
'n/nice':[[['flat',-6,-13,30,'p',[.8,0,.6],'d'],['flat',6,-24,42,'p',[.3,0,1],'u'],.5],[['flat',14,-13,78,'p',[.8,0,.6],'d'],['flat',6,-24,42,'p',[.3,0,1],'u'],.7]],
'm/meet':[[['one',-44,-2,48,'p','u','l'],['one',10,-2,44,'p','u','r'],.4],[['one',-7,-2,46,'p','u','l'],['one',10,-2,44,'p','u','r'],.6]],
'a/again':[[['bent',-28,-16,46,'p',[.4,0,1],'u'],PU(20),.5],[['bent',16,-20,46,'t',[1,.3,0],'d'],PU(20),.55]],
's/slow':[[['flat',-16,-8,56,'p',[.8,0,.5],'d'],['flat',8,-18,48,'p',[-.9,0,.5],'d'],.5],[['flat',28,-8,34,'p',[.8,0,.5],'d'],['flat',8,-18,48,'p',[-.9,0,.5],'d'],1.4]],
'u/understand':[[['fist',-34,64,24,'p',[.2,1,0],'b'],0,.45],[['fist',-34,64,24,'p',[.2,1,0],'b'],0,.3],[['one',-34,66,24,'p',[.2,1,0],'b'],0,.18]],
's/sign':[0,1,2,3,4,5,6,7,8].map(i=>{const p=k=>['one',-10,-4+11*Math.cos(k*Math.PI/2),46-11*Math.sin(k*Math.PI/2),'i',[.8,.45,.35],[0,-.6,.8]];return[p(i),mir(p(i+2)),.24]}),
'l/learn':learn,
'h/how':[[['roll',-9,2,42,'k',[.9,.35,0],[.3,-.8,-.5]],'m',.5],[['roll',-9,2,42,'k',[.9,.35,0],[.3,-.8,-.5]],'m',.25],[['roll',-9,-3,54,'k',[.85,.12,.4],[.25,.28,-.9]],'m',.4],[['arch',-11,-14,60,'k',[.35,-.1,.95],[.05,1,.12]],'m',.45]],
's/spell':[0,1,2,3,4,5].map(i=>[[i%2?'w1':'w2',-14-i*8,2,48,'p',[0,.35,1],'d'],0,.25]),
'd/deaf':[[['one',-28,54,10,'i',[.7,.5,-.4],[0,.3,1]],0,.45],[['one',-28,54,10,'i',[.7,.5,-.4],[0,.3,1]],0,.25],[['one',-10,36,27,'i',[.7,.5,-.4],[0,.3,1]],0,.4]],
'h/hearing':[0,1,2,3,4,5,6,7,8].map(i=>[['one',10,38+6*Math.cos(i*Math.PI/2),36+7*Math.sin(i*Math.PI/2),'i','l','b'],0,.2]),
's/student':[...learn,...per],
't/teacher':[[['O',-24,72,28,'t',[.35,.6,.6],[.2,-.7,.6]],'m',.45],[['O',-24,70,58,'t',[.35,.6,.6],[.2,-.7,.6]],'m',.45],...per],
'w/who':twice([['L',0,31,29,'h',[.2,.5,.85],'l'],0,.3],[['Lx',0,31,29,'h',[.2,.5,.85],'l'],0,.22]),
'w/where':twice([['one',-34,4,48,'p',[-.4,1,0],'f'],0,.25],[['one',-34,4,48,'p',[.4,1,0],'f'],0,.25]),
'w/why':[[['flat',-8,78,27,'t',[.5,.8,-.3],'b'],0,.5],[['Y',-24,28,50,'p',[.2,1,0],'b'],0,.55]],
'p/please':circ('flat',[1,.2,0],'b'),
's/sorry':circ('A',[1,.2,0],'b'),
'l/live':[[['up',-22,-42,22,'p',[1,.2,0],'b'],'m',.4],[['up',-22,0,24,'p',[1,.2,0],'b'],'m',.8]],
'c/city':[14,14,2,2,-10].map((x,i)=>[['flat',x-(i%2?8:1),8,46,'t',[.7,.75,0],[.75,-.7,0]],['flat',x+(i%2?8:1),8,46,'t',[-.7,.75,0],[-.75,-.7,0]],.26]),
'f/from':[[['X',2,4,50,'p',[.2,1,0],'l'],['one',16,0,50,'p','u','r'],.45],[['X',2,4,50,'p',[.2,1,0],'l'],['one',16,0,50,'p','u','r'],.2],[['X',-18,0,28,'p',[.2,1,0],'l'],['one',16,0,50,'p','u','r'],.4]],
'w/work':twice([['fist',2,4,50,'p',[.6,0,.8],'d'],['fist',4,-18,50,'p',[-.8,0,.6],'d'],.26],[['fist',2,-6,50,'p',[.6,0,.8],'d'],['fist',4,-18,50,'p',[-.8,0,.6],'d'],.2]),
's/school':twice([['flat',6,0,46,'p',[.8,0,.6],'d'],PU(),.28],[['flat',8,-17,46,'p',[.8,0,.6],'d'],PU(),.2]),
'h/house':[[['flat',-1,24,44,'t',[.7,.7,0],[.7,-.7,0]],'m',.45],[['flat',-22,8,44,'t',[.7,.7,0],[.7,-.7,0]],'m',.45],[['flat',-30,2,44,'p','u','l'],'m',.25],[['flat',-30,-28,44,'p','u','l'],'m',.4]],
'h/here':circ('flat',[-.1,0,1],'u',-28,-18,44,6).map(k=>[k[0],'m',.3]),
'b/big':[[['L',-12,-6,46,'p',[.1,.35,1],'l'],'m',.4],[['L',-52,-4,42,'p',[-.1,.35,1],'l'],'m',.6]],
's/small':twice([['flat',-28,-8,46,'p','f','l'],'m',.3],[['flat',-13,-8,46,'p','f','l'],'m',.3]),
'f/family':[[['F',-14,0,42,'p','u','f'],'m',.5],[['F',-40,0,54,'p','u','l'],'m',.45],[['F',-14,0,66,'p','u','b'],'m',.45]],
'm/mom':twice([['open',-4,30,42,'h',[-.1,1,.2],[.8,0,.6]],0,.28],[['open',0,30,28,'h',[-.1,1,.2],[.8,0,.6]],0,.2]),
'd/dad':twice([['open',-4,78,40,'h',[-.1,1,.2],[.8,0,.6]],0,.28],[['open',0,78,26,'h',[-.1,1,.2],[.8,0,.6]],0,.2]),
'b/brother':[[['L',-4,78,27,'h',[0,.6,.8],'l'],['one',10,-24,48,'p','f','r'],.5],[['one',2,-9,52,'p','f','l'],['one',10,-22,48,'p','f','r'],.6]],
's/sister':[[['L',-14,38,25,'h',[0,.6,.8],'l'],['one',10,-24,48,'p','f','r'],.5],[['one',2,-9,52,'p','f','l'],['one',10,-22,48,'p','f','r'],.6]],
'c/child':twice([['flat',-38,-14,46,'p',[.2,.2,1],'d'],0,.28],[['flat',-38,-26,46,'p',[.2,0,1],'d'],0,.26]),
'h/have':[[['bent',-14,-8,42,'t',[.9,.3,0],'b'],'m',.4],[['bent',-12,-8,20,'t',[.9,.3,0],'b'],'m',.4]],
'h/how-many':[[['fist',-18,-24,46,'p',[.1,.3,1],'u'],'m',.45],[['fist',-18,-24,46,'p',[.1,.3,1],'u'],'m',.2],[['open',-22,-4,46,'p',[-.1,.5,.9],[0,.9,-.5]],'m',.3]],
'm/marriage':[[['C',-26,2,44,'p',[.8,0,.6],'d'],['C',26,-22,44,'p',[-.8,0,.6],'u'],.45],[['C',0,-10,46,'p',[.8,0,.6],'d'],['C',2,-22,46,'p',[-.8,0,.6],'u'],.5]],
'f/friend':[[['X',-10,0,48,'p',[1,0,.2],'d'],['X',16,-10,48,'p',[-1,0,.2],'u'],.45],[['X',-10,0,48,'p',[1,0,.2],'d'],['X',16,-10,48,'p',[-1,0,.2],'u'],.3],[['X',-24,0,48,'p',[1,0,.2],'b'],['X',28,-2,48,'p',[-1,0,.2],'b'],.3],[['X',-16,-10,48,'p',[1,0,.2],'u'],['X',10,0,48,'p',[-1,0,.2],'d'],.35]],
'l/like':[[['open',-4,-10,24,'p',[1,.3,0],'b'],0,.45],[['mc',-4,-8,70,'p',[1,.3,0],'b'],0,.6]],
'd/dont-like':[[['open',-4,-10,24,'p',[1,.3,0],'b'],0,.45],[['mc',-8,-8,46,'p',[1,.3,0],'b'],0,.45],[['open',-28,-16,60,'p',[.4,-.1,1],'d'],0,.35]],
'w/want':[[['open',-24,-14,64,'p',[0,.1,1],'u'],'m',.45],[['claw',-24,-16,42,'p',[0,.1,1],'u'],'m',.45]],
'n/need':twice([['X',-30,6,46,'p',[0,1,.1],'f'],0,.28],[['X',-30,0,52,'p',[0,.1,1],'d'],0,.28]),
'g/good':[[['flat',0,31,28,'t',[.5,1,-.1],'b'],PU(12,-28),.5],[['flat',8,-18,46,'p',[.7,0,.7],'u'],PU(12,-28),.6]],
'b/bad':[[['flat',0,31,28,'t',[.5,1,-.1],'b'],0,.5],[['flat',-14,-14,54,'p',[.4,-.1,1],'d'],0,.6]],
'f/favorite':twice([['m',-2,31,40,'t',[.5,.9,0],'b'],0,.26],[['m',0,31,28,'t',[.5,.9,0],'b'],0,.2]),
'l/love':[[['fist',-28,-8,40,'p',[.6,.8,0],'b'],'m',.4],[['fist',18,2,30,'p',[.6,.8,0],'b'],['fist',-18,2,24,'p',[-.6,.8,0],'b'],.5]],
'm/more':twice([['O',-14,-4,48,'t',[1,0,.2],[0,-.5,-.8]],'m',.26],[['O',-1,-4,48,'t',[1,0,.2],[0,-.5,-.8]],'m',.22]),
'f/feel':[[['m',0,-28,20,'t',[.9,.4,0],'b'],0,.45],[['m',0,-4,21,'t',[.9,.4,0],'b'],0,.6]],
'f/fine':twice([['open',-4,-10,38,'h',[-.1,1,.2],[.8,0,.6]],0,.28],[['open',-2,-10,20,'h',[-.1,1,.2],[.8,0,.6]],0,.22]),
'h/happy':twice([['flat',-4,-22,22,'p',[1,.3,0],'b'],0,.32],[['flat',-4,0,26,'p',[1,.5,0],'b'],0,.32]),
's/sad':[[['open',-17,58,38,'p',[.1,1,0],'b'],'m',.5],[['open',-17,20,40,'p',[.1,1,0],'b'],'m',.9]],
's/so-so':twice([['open',-32,-6,50,'p','f',[-.6,-1,0]],0,.32],[['open',-32,-6,50,'p','f',[.6,-1,0]],0,.32]),
'h/hungry':[[['C',-4,10,32,'p',[1,.2,0],'b'],0,.45],[['C',-4,-26,32,'p',[1,.2,0],'b'],0,.8]],
'h/help':[[['up',8,-13,46,'p',[.5,0,.8],'l'],PU(12,-27,44),.5],[['up',8,8,46,'p',[.5,0,.8],'l'],PU(12,-6,44),.6]],
'b/bathroom':twice([['T',-36,6,48,'p',[-.1,1,.1],'f'],0,.2],[['T',-27,6,48,'p',[.1,1,.1],'f'],0,.2]),
'k/know':twice([['bent',-37,72,32,'t',[.2,.95,.1],[.75,-.1,-.6]],0,.28],[['bent',-24,72,19,'t',[.2,.95,.1],[.75,-.1,-.6]],0,.22]),
'd/dont-know':[[['bent',-24,72,19,'t',[.2,.95,.1],[.75,-.1,-.6]],0,.45],[['bent',-24,72,19,'t',[.2,.95,.1],[.75,-.1,-.6]],0,.25],[['flat',-50,46,52,'p',[-.3,.6,.75],[-.1,-.75,.65]],0,.45]],
'd/dont-want':[[['claw',-24,-12,44,'p',[0,.1,1],'u'],'m',.45],[['claw',-24,-12,44,'p',[0,.1,1],'u'],'m',.2],[['open',-36,-26,60,'p',[-.2,-.2,1],'d'],'m',.4]],
'n/not':[[['up',0,28,30,'h',[.35,.1,.9],'l'],0,.45],[['up',0,28,30,'h',[.35,.1,.9],'l'],0,.2],[['up',2,24,68,'h',[.35,.1,.9],'l'],0,.35]],
't/think':[[['one',-40,72,30,'i',[.7,.5,-.4],[0,.3,1]],0,.4],[['one',-25,74,16,'i',[.7,.5,-.4],[0,.3,1]],0,.35]],
// ---- after January 2
'h/husband':[[['C',-2,80,34,'t',[.6,.6,-.4],'b'],['C',4,-22,46,'p',[-.8,0,.6],'u'],.5],[['C',0,-10,46,'p',[.8,0,.6],'d'],['C',2,-22,46,'p',[-.8,0,.6],'u'],.6]],
'w/wife':[[['C',-2,32,34,'t',[.6,.6,-.4],'b'],['C',4,-22,46,'p',[-.8,0,.6],'u'],.5],[['C',0,-10,46,'p',[.8,0,.6],'d'],['C',2,-22,46,'p',[-.8,0,.6],'u'],.6]],
's/son':[[['flat',-2,78,28,'t',[.7,.7,-.2],'d'],['flat',-10,-28,30,'p',[-1,.1,.2],'u'],.5],[['flat',14,-20,40,'p',[1,.1,.1],'u'],['flat',-10,-28,30,'p',[-1,.1,.2],'u'],.6]],
'd/daughter':[[['A',-10,34,27,'h',[.4,.8,0],[.8,0,-.3]],['flat',-10,-28,30,'p',[-1,.1,.2],'u'],.5],[['flat',14,-20,40,'p',[1,.1,.1],'u'],['flat',-10,-28,30,'p',[-1,.1,.2],'u'],.6]],
'b/baby':twice([['flat',20,-20,40,'p',[1,.2,.1],'u'],['flat',-4,-28,30,'p',[-1,0,.2],'u'],.5],[['flat',6,-24,40,'p',[1,0,.1],'u'],['flat',-18,-24,30,'p',[-1,.2,.2],'u'],.5]),
'b/boy':twice([['C',-4,78,40,'t',[.6,.4,.4],'d'],0,.28],[['O',-4,76,48,'t',[.6,.4,.4],'d'],0,.24]),
'g/girl':twice([['A',-21,48,16,'h',[.2,1,0],[.8,0,-.4]],0,.3],[['A',-10,34,26,'h',[.2,1,0],[.8,0,-.4]],0,.35]),
'm/man':[[['open',0,78,26,'h',[-.1,1,.2],[.8,0,.6]],0,.5],[['open',0,-10,20,'h',[-.1,1,.2],[.8,0,.6]],0,.7]],
'w/woman':[[['open',0,30,28,'h',[-.1,1,.2],[.8,0,.6]],0,.5],[['open',0,-10,20,'h',[-.1,1,.2],[.8,0,.6]],0,.6]],
'g/grandma':[[['open',0,30,28,'h',[-.1,1,.2],[.8,0,.6]],0,.5],[['open',0,34,44,'h',[-.1,1,.2],[.8,0,.6]],0,.25],[['open',0,28,52,'h',[-.1,1,.2],[.8,0,.6]],0,.2],[['open',0,32,64,'h',[-.1,1,.2],[.8,0,.6]],0,.25],[['open',0,24,72,'h',[-.1,1,.2],[.8,0,.6]],0,.2]],
'g/grandpa':[[['open',0,78,26,'h',[-.1,1,.2],[.8,0,.6]],0,.5],[['open',0,80,42,'h',[-.1,1,.2],[.8,0,.6]],0,.25],[['open',0,73,50,'h',[-.1,1,.2],[.8,0,.6]],0,.2],[['open',0,75,62,'h',[-.1,1,.2],[.8,0,.6]],0,.25],[['open',0,67,70,'h',[-.1,1,.2],[.8,0,.6]],0,.2]],
'd/day':[[['one',-24,16,44,'p',[-.1,1,.1],'l'],['flat',-16,-24,40,'p',[-1,0,.2],'d'],.5],[['one',18,-12,44,'p',[1,.1,0],'d'],['flat',-16,-24,40,'p',[-1,0,.2],'d'],.8]],
'n/night':twice([['bent',2,8,48,'p',[.7,0,.7],'d'],['flat',-2,-16,46,'p',[-1,0,.3],'d'],.3],[['bent',4,-6,48,'p',[.7,0,.7],'d'],['flat',-2,-16,46,'p',[-1,0,.3],'d'],.28]),
'w/week':[[['one',-8,-13,30,'p',[.8,0,.6],'d'],['flat',6,-24,42,'p',[.3,0,1],'u'],.5],[['one',12,-13,76,'p',[.8,0,.6],'d'],['flat',6,-24,42,'p',[.3,0,1],'u'],.7]],
'm/month':[[['one',4,18,50,'p',[1,.1,0],'b'],['one',10,-4,46,'p','u','f'],.5],[['one',4,-10,50,'p',[1,.1,0],'b'],['one',10,-4,46,'p','u','f'],.7]],
'y/year':[[['fist',0,6,46,'p','lf','lb'],['fist',4,-14,46,'p','rf','rb'],.45],[['fist',0,-6,64,'p','lf','lb'],['fist',4,-14,46,'p','rf','rb'],.3],[['fist',0,-28,48,'p','lf','lb'],['fist',4,-12,46,'p','rf','rb'],.3],[['fist',0,-6,30,'p','lf','lb'],['fist',4,-14,46,'p','rf','rb'],.3],[['fist',0,4,46,'p','lf','lb'],['fist',4,-14,46,'p','rf','rb'],.3]],
'f/future':[[['flat',-32,46,16,'p',[0,1,.1],'l'],0,.5],[['flat',-32,42,64,'p',[0,.7,.7],'l'],0,.6]],
'p/past':[[['flat',-34,24,40,'p',[.1,1,0],'b'],0,.45],[['flat',-42,22,8,'p',[0,.8,-.6],[0,-.6,-.8]],0,.5]],
'f/finish':[[['open',-18,2,40,'p',[.1,1,0],'b'],'m',.5],[['open',-28,-2,50,'p',[-.1,.5,.9],[0,-.9,.5]],'m',.28]],
'w/when':[[['one',13,30,34,'i',[.65,-.45,-.1],[-.3,-.7,-.6]],['one',16,-6,46,'p',[-.1,1,0],'r'],0.45],[['one',25,30,46,'i',[.65,-.45,-.1],[-.3,-.7,-.6]],['one',16,-6,46,'p',[-.1,1,0],'r'],0.22],[['one',13,30,58,'i',[.65,-.45,-.1],[-.3,-.7,-.6]],['one',16,-6,46,'p',[-.1,1,0],'r'],0.22],[['one',3,30,46,'i',[.65,-.45,-.1],[-.3,-.7,-.6]],['one',16,-6,46,'p',[-.1,1,0],'r'],0.22],[['one',13,30,34,'i',[.65,-.45,-.1],[-.3,-.7,-.6]],['one',16,-6,46,'p',[-.1,1,0],'r'],0.22],[['one',13,22,46,'i',[.65,-.45,-.1],[-.3,-.7,-.6]],['one',16,-6,46,'p',[-.1,1,0],'r'],0.3]],
'g/go':[[['one',-20,6,36,'p',[.1,1,.2],'f'],['one',12,6,30,'p',[.1,1,.2],'f'],.45],[['one',-26,-2,62,'p',[-.1,.1,1],'d'],['one',8,-2,52,'p',[-.1,.1,1],'d'],.4]],
'c/come':[[['one',-24,-6,66,'p',[.1,.1,1],'u'],['one',18,-6,60,'p',[-.1,.1,1],'u'],.45],[['one',-18,0,38,'p',[.2,1,0],'b'],['one',18,0,34,'p',[-.2,1,0],'b'],.45]],
'w/water':twice([['W',-2,32,42,'i',[.2,1,0],'l'],0,.28],[['W',0,32,29,'i',[.2,1,0],'l'],0,.2]),
'm/milk':twice([['C',-30,0,48,'p',[.2,.3,1],'l'],0,.28],[['fist',-30,0,48,'p',[.2,.3,1],'l'],0,.24]),
'f/food':[[["O",-4,32,46,"t",[0.35,0.7,-0.6],[0,-0.6,-0.7]],0,0.28],[["O",-1,38,30,"t",[0.35,0.7,-0.6],[0,-0.6,-0.7]],0,0.22],[["O",-4,32,46,"t",[0.35,0.7,-0.6],[0,-0.6,-0.7]],0,0.28],[["O",-1,38,30,"t",[0.35,0.7,-0.6],[0,-0.6,-0.7]],0,0.22]],
'd/drink':[[['C',-14,20,44,'p',[.3,.3,1],'l'],0,.45],[['C',-10,40,40,'p',[.3,.9,.2],[.9,-.2,-.3]],0,.55]],
'a/apple':twice([['X',-20,48,24,'p',[.7,.5,-.4],[0,-.4,1]],0,.28],[['X',-20,48,24,'p',[.7,.2,-.5],[.2,-1,0]],0,.28]),
'c/cookie':twice([['claw',8,-8,46,'t',[.9,.2,.4],'d'],PU(),.3],[['claw',18,-8,50,'t',[.3,.2,1],'d'],PU(),.3]),
'c/cheese':twice([['flat',2,-6,46,'p',[.9,0,.4],'d'],PU(4),.3],[['flat',2,-6,46,'p',[.4,0,.9],'d'],PU(4),.3]),
'h/hamburger':[[['C',0,-4,46,'p',[.8,0,.6],'d'],['C',2,-18,46,'p',[-.8,0,.6],'u'],.45],[['C',0,-4,46,'p',[.8,0,.6],'d'],['C',2,-18,46,'p',[-.8,0,.6],'u'],.25],[['C',0,-18,46,'p',[.8,0,.6],'u'],['C',2,-4,46,'p',[-.8,0,.6],'d'],.5]],
'c/cup':[[['C',10,0,46,'p',[.4,.1,1],'l'],PU(12,-28),.45],[['C',10,-12,46,'p',[.4,.1,1],'l'],PU(12,-28),.35]],
'c/candy':twice([['one',-19,42,22,'i',[.7,.5,-.5],[0,-.3,1]],0,.28],[['one',-19,42,22,'i',[.7,.3,-.5],[.3,-1,0]],0,.28]),
'e/egg':[[['H',-2,10,48,'p',[.9,.2,.4],[.4,0,-.9]],['H',2,-6,48,'p',[-.9,.2,.4],[-.4,0,-.9]],.45],[['H',-2,0,48,'p',[.9,.2,.4],[.4,0,-.9]],['H',2,-6,48,'p',[-.9,.2,.4],[-.4,0,-.9]],.25],[['H',-34,-20,48,'p',[.7,-.6,.4],[.4,0,-.9]],['H',34,-20,48,'p',[-.7,-.6,.4],[-.4,0,-.9]],.4]],
'h/home':[[['O',-6,36,29,'t',[.6,.7,-.3],'b'],0,.45],[['O',-14,46,40,'t',[.6,.7,-.3],'b'],0,.22],[['O',-24,56,12,'t',[.6,.7,-.3],'b'],0,.3]],
'c/cardrive':twice([['fist',-20,4,48,'p',[.4,.2,.9],[.9,0,-.4]],['fist',20,-10,48,'p',[-.4,.2,.9],[-.9,0,-.4]],.35],[['fist',-20,-10,48,'p',[.4,.2,.9],[.9,0,-.4]],['fist',20,4,48,'p',[-.4,.2,.9],[-.9,0,-.4]],.35]),
's/store':twice([['O',-16,-6,42,'t',[.1,-.9,.2],'b'],'m',.32],[['O',-20,-2,58,'t',[.1,-.3,1],'d'],'m',.32]),
's/sleep':[[['open',0,74,40,'p',[.2,1,0],'b'],0,.5],[['O',0,34,38,'p',[.2,1,0],'b'],0,.8]],
'b/bed':[[['flat',-44,30,20,'p',[.2,1,0],'l'],0,.4],[['flat',-29,46,12,'p',[.2,1,-.1],'l'],0,.4]],
'w/with':[[['A',-28,-4,46,'p',[0,.3,1],'l'],'m',.45],[['A',-9,-4,46,'p',[0,.3,1],'l'],'m',.4]],
'w/wash':twice([['A',-4,-6,48,'p',[.8,0,.6],'d'],['A',4,-20,48,'p',[-.8,0,.6],'u'],.28],[['A',12,-6,48,'p',[.8,0,.6],'d'],['A',4,-20,48,'p',[-.8,0,.6],'u'],.28]),
'b/brushteeth':twice([['one',-6,40,32,'i',[1,.1,0],'d'],0,.2],[['one',10,40,32,'i',[1,.1,0],'d'],0,.2]),
's/stop':[[['flat',8,16,46,'p',[.4,.2,.9],'l'],PU(),.45],[['flat',10,-10,46,'p',[.4,0,.9],'l'],PU(),.22]],
'h/hurt':twice([['one',-20,-4,48,'i','l','b'],'m',.28],[['one',-3,-4,48,'i','l','b'],'m',.2]),
'c/cry':twice([['one',-11,54,27,'i',[.2,1,0],'b'],['one',11,42,27,'i',[-.2,1,0],'b'],.32],[['one',-11,42,27,'i',[.2,1,0],'b'],['one',11,54,27,'i',[-.2,1,0],'b'],.32]),
'a/angry':[[['open',0,50,42,'p',[.2,1,0],'b'],0,.45],[['claw',0,44,60,'p',[.2,1,0],'b'],0,.3]],
'b/blue':twice([['B',-34,4,46,'p','u',[.6,0,.8]],0,.22],[['B',-34,4,46,'p','u',[1,0,-.1]],0,.22]),
'g/green':twice([['G',-30,2,48,'p',[.8,.3,.5],[.5,-.2,-.8]],0,.22],[['G',-30,2,48,'p',[.4,.3,.9],[.9,-.2,-.4]],0,.22]),
'y/yellow':twice([['Y',-34,2,46,'p','u',[.6,0,.8]],0,.22],[['Y',-34,2,46,'p','u',[1,0,-.2]],0,.22]),
'r/red':twice([['one',0,41,30,'i',[.2,1,.1],'b'],0,.3],[['X',-2,24,34,'p',[.2,1,.1],'b'],0,.3]),
'b/brown':[[['B',-27,58,20,'p',[.1,1,0],[.6,0,.8]],0,.45],[['B',-26,32,24,'p',[.1,1,0],[.6,0,.8]],0,.6]],
'o/orange':twice([['C',-2,30,38,'p',[.6,.4,.5],[.5,0,-.8]],0,.28],[['fist',-2,30,38,'p',[.6,.4,.5],[.5,0,-.8]],0,.24]),
'c/cat':twice([['Fo',-13,44,29,'i',[.2,1,0],[.6,0,.8]],0,.28],[['F',-34,46,29,'i',[-.05,1,0],[.6,0,.8]],0,.32]),
'd/dog':[0,1].flatMap(()=>[[['dg',-34,0,48,'p',[.25,.9,.35],[.75,-.2,.6]],0,.34],[['dg',-34,0,48,'p',[.25,.9,.35],[.75,-.2,.6]],0,.3],[['dg2',-34,-3,50,'p',[.45,.7,.5],[.75,-.3,.55]],0,.1]]),
'b/bird':twice([['G',-6,38,32,'w',[0,.1,1],'l'],0,.25],[['G2',-6,38,32,'w',[0,.1,1],'l'],0,.22]),
'h/horse':twice([['H',-28,74,16,'h',[0,1,.1],'f'],0,.25],[['H',-28,74,16,'h',[0,.5,1],[0,-1,.5]],0,.25]),
'c/cow':twice([['Y',-27,74,14,'h',[-.2,.9,.3],'f'],0,.3],[['Y',-27,74,14,'h',[-.2,.4,1],[0,-1,.4]],0,.3]),
'p/pig':twice([['flat',2,24,30,'p',[1,.1,.1],'d'],0,.25],[['bent',2,24,30,'p',[1,.1,.1],'d'],0,.22]),
's/same':twice([['one',-20,-6,56,'p','f','d'],'m',.32],[['one',-9,-6,56,'p','f','d'],'m',.24]),
'a/all':[[['flat',0,10,38,'p',[.62,.75,.2],'f'],['flat',12,-12,48,'p',[-.97,.18,.1],[0,.25,-.97]],0.45],[['flat',-6,34,62,'p',[.7,.55,.45],[.1,-.3,.95]],['flat',12,-12,48,'p',[-.97,.18,.1],[0,.25,-.97]],0.26],[['flat',-30,30,80,'p',[.72,.1,.7],[.35,-.75,.5]],['flat',12,-12,48,'p',[-.97,.18,.1],[0,.25,-.97]],0.2],[['flat',-50,0,70,'p',[.55,-.05,.83],[.75,.3,-.55]],['flat',12,-12,48,'p',[-.97,.18,.1],[0,.25,-.97]],0.2],[['flat',-48,-16,38,'p',[.92,.1,.1],[.1,.4,-.9]],['flat',12,-12,48,'p',[-.97,.18,.1],[0,.25,-.97]],0.2],[['flat',4,-7,36,'p',[.97,.18,0],[0,.25,-.97]],['flat',12,-12,48,'p',[-.97,.18,.1],[0,.25,-.97]],0.34]],
'o/only':[[['one',-26,4,44,'p',[0,1,.1],'f'],0,.45],[['one',-26,4,44,'p',[0,1,.1],'l'],0,.3],[['one',-26,4,44,'p',[0,1,.1],'b'],0,.3]],
'c/class':[[['C',-14,0,42,'p','u','f'],'m',.5],[['C',-36,0,54,'p','u','l'],'m',.45],[['C',-14,0,66,'p','u','b'],'m',.45]],
'a/ask':[[['flat',-3,0,60,'p',[0,.8,.6],'l'],'m',.5],[['flat',-3,2,38,'p',[0,1,0],'l'],'m',.5]],
'i/idea':[[['I',-24,72,18,'p',[.4,.9,-.1],'b'],0,.45],[['I',-28,88,42,'p',[.1,1,.3],'b'],0,.5]],
'd/dollar':(L=>twice([['grip',-9,3,66,'k',[.9,.25,-.3],[-.05,-.8,-.55]],L,.4],[['O',-46,-1,74,'k',[.9,.25,-.3],[-.05,-.8,-.55]],L,.35]))(['flat',20,-10,40,'p',[-.88,0,.48],[-.48,.1,-.88]]),
'c/cost':[[['X',4,12,46,'p',[.7,.2,.6],[.6,0,-.7]],['flat',14,-6,46,'p',[-.4,.4,.8],'r'],.45],[['X',4,-14,46,'p',[.7,-.2,.6],[.6,0,-.7]],['flat',14,-6,46,'p',[-.4,.4,.8],'r'],.35]],
's/shoes':twice([['fist',-26,-12,50,'p','f','d'],'m',.28],[['fist',-11,-12,50,'p','f','d'],'m',.2]),
'e/excuse':twice([['bent',6,-14,42,'p',[.7,0,.7],'d'],PU(),.32],[['bent',2,-14,62,'p',[.7,0,.7],'d'],PU(),.32]),
'w/welcome':[[['flat',-44,2,58,'p',[-.1,.1,1],'u'],0,.5],[['flat',-10,-16,38,'p',[.9,0,.4],'u'],0,.65]]};
const WH=['w/when','w/what','w/who','w/where','w/why','h/how','h/how-many'],SM=['h/hey','y/yes','n/nice','h/happy','l/love','l/like','g/good','f/fine','t/thankyou','f/friend','b/baby','w/welcome'],FR=['c/cry','a/angry','h/hurt','s/sad','s/sorry','b/bad','d/dont-like','n/no','d/dont-know','d/dont-want','n/not'];
// ---- eyebrows: part of the grammar. Down for question words, up for yes or no questions, otherwise relaxed.
const BROW={'a/angry':'down'},brow=u=>BROW[u]||(WH.includes(u)||/^x\/(who|whose|whom|what|which|where|when|why|how)(-|$)/.test(u)?'down':'relaxed');
const setBrow=(u,v)=>{if(['up','down','relaxed'].includes(v))BROW[u]=v;else delete BROW[u]};
// the same for a whole sentence, from its signs and its English
const ask=(signs,eng='')=>!/\?/.test(signs+eng)?'relaxed':/\b(who|whose|what|what's|which|where|when|why|how)\b/i.test(signs+' '+eng)?'down':'up';
const browIcon=b=>`<svg class="bi" viewBox="0 0 40 26" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="3.6" stroke-linecap="round"><path d="${{up:'M5 8Q11 1 17 6M23 6Q29 1 35 8',down:'M5 7L17 13M35 7L23 13',relaxed:'M5 10H17M23 10H35'}[b]}"/></g><circle cx="11" cy="21" r="3.2" fill="currentColor"/><circle cx="29" cy="21" r="3.2" fill="currentColor"/></svg>`;
const REST=['flat',-50,-104,4,'p','d','l'];
const paths=new Map,cache={},comp=u=>cache[u]||(cache[u]=(()=>{let t=0;const ks=G[u].map((k,i)=>{t+=i?k[2]:0;const l=k[1]=='m'?mir(k[0]):k[1]||mir(REST);return{t,r:key(k[0],1),l:key(l,-1)}});return{ks,end:t,total:t+1.7}})());
const ROUND=['p/please','s/sorry','s/sign','h/hearing','h/here','y/year'];
const pose=(u,t,still)=>{const c=comp(u),ks=c.ks;t%=c.total;t=Math.max(0,t-.45);let a=ks.at(-1),b=ks[0],p=0;if(t<c.end){let i=0;while(ks[i+1].t<=t)i++;a=ks[i];b=ks[i+1];p=(t-a.t)/(b.t-a.t)}else if(t>c.end+.8)p=(t-c.end-.8)/.45;if(still)p=0;const rd=ROUND.includes(u)&&t<c.end&&!still,ia=ks.indexOf(a),n1=ks.length-1;if(!rd)p=p*p*(3-2*p);
// circles glide: a curve through the neighbouring steps instead of straight lines
const cat=(sd)=>{const w=i=>ks[((i%n1)+n1)%n1][sd].w,[A,B,C,D]=[w(ia-1),w(ia),w(ia+1),w(ia+2)];return B.map((v,i)=>.5*(2*v+(C[i]-A[i])*p+(2*A[i]-5*v+4*C[i]-D[i])*p*p+(3*v-A[i]-3*C[i]+D[i])*p*p*p))};
const h=(x,y,side)=>joints(rd?cat(side>0?'r':'l'):mixv(x.w,y.w,p),slerp(x.q,y.q,p),mixs(x.s,y.s,p),side);return{r:h(a.r,b.r,1),l:h(a.l,b.l,-1)}};
const rest=(u,t)=>{const c=comp(u),m=t%c.total-.45;return m<0?(t<TURN&&side(u)?'':'start'):m>c.end+.3&&m<c.end+.8?'end':''};
const YF=.3,YS=1.12,PI=.24;
// ---- turning sideways: signs that move straight toward or away from you are shown from the side. Measured, not listed by hand,
// so drafted and downloaded signs get it too; FORCE holds the exceptions.
const FORCE={'f/food':1,'x/food':1,'x/eat':1,'d/drink':1,'x/drink':1,'i/ix':0,'a/all':0},sides=new Map;
const flat=(p,y)=>[p[0]*Math.cos(y)+p[2]*Math.sin(y),p[1]*Math.cos(PI)-(p[2]*Math.cos(y)-p[0]*Math.sin(y))*Math.sin(PI)];
const side=u=>{if(u.startsWith('num/'))return false;if(u in FORCE)return !!FORCE[u];if(sides.has(u))return sides.get(u);const c=comp(u);let L=0,F=0,D=0;const gap=(a,b)=>Math.hypot(...a.map((v,i)=>v-b[i]));
['r','l'].forEach(h=>{let q=null;for(let i=0;i<=40;i++){const j=pose(u,.45+c.end*i/40*.999)[h],ps=[j.fin[1][3],j.at(12,0,0)];if(q)ps.forEach((v,k)=>{L+=gap(v,q[k])/2;F+=gap(flat(v,YF),flat(q[k],YF))/2;D+=gap(flat(v,YS),flat(q[k],YS))/2});q=ps}});
const v=D-F>=13&&F/L<.6;sides.set(u,v);return v};
// how far round the signer is: starts facing you, then turns once while the hands wait
const TURN=.42,yaw=(u,t,still)=>{if(!side(u))return YF;if(still||t>=TURN)return YS;const p=Math.max(0,t/TURN);return YF+(YS-YF)*p*p*(3-2*p)};
const draw=(cv,u,t,still,arrow=true,neg=false,top)=>{const YA=yaw(u,t,still),tf=(YA-YF)/(YS-YF);const hx=neg?(arrow?Math.sin(t*7)*8:7):0;const W=cv.width,k=W/196,bk=u+W+'|'+YA.toFixed(3),body=!top||top.body!=bk;let g=body?cv.getContext('2d'):top;const at=(a,b,c)=>{if(body)g.setTransform(a,0,0,a,b,c);if(top)top.place(a,b,c)};if(top)top.clear(W);at(k*(1-.09*tf),W/2-(2+15*tf)*k,cv.height*.6);if(body){g.clearRect(-200,-300,400,600);g.lineCap=g.lineJoin='round'}
const Z=p=>p[2]*Math.cos(YA)-p[0]*Math.sin(YA),P=p=>{const z=Z(p),s=1+z/480;return[(p[0]*Math.cos(YA)+p[2]*Math.sin(YA))*s,-(p[1]*Math.cos(PI)-z*Math.sin(PI))*s,s]};
const zoom=u.startsWith('num/');if(zoom){const q=W/118,c=P([-26,14,46]);at(q,W/2-c[0]*q,cv.height*.46-c[1]*q)}
const line=(ps,w,c)=>{g.strokeStyle=c;g.lineWidth=w;g.beginPath();ps.forEach((p,i)=>{const q=P(p);i?g.lineTo(q[0],q[1]):g.moveTo(q[0],q[1])});g.stroke()};
const el=(p,a,b,c)=>{const q=P(p);g.fillStyle=c;g.beginPath();g.ellipse(q[0],q[1],a,b,0,0,7);g.fill()};
const SK='#b06a43',PM='#e0a27c',OL='#3d1a0e',SH='#5b2f78',SD='#3f1d56';
// body, turned: the same parts placed on a rounder head and chest, with a nose and the hair at the back
const wide=(x,y,d)=>Math.hypot(x*Math.cos(YA),d*Math.sin(YA)),turned=()=>{const c=Math.cos(YA),n=Math.sin(YA);
g.fillStyle=SH;g.beginPath();[[-44,8,19],[-38,-100,21],[38,-100,21],[44,8,19],[14,16,12],[-14,16,12]].forEach(([x,y,d],i)=>{const q=[Math.sign(x)*wide(x,y,d),-y*Math.cos(PI)];i?g.lineTo(q[0],q[1]):g.moveTo(q[0],q[1])});g.fill();
el([0,58,-10],33,38,'#2b140c');line([[0,34,-2],[0,10,0]],18,'#94552f');el([0,13,2],13-2*tf,5,'#94552f');
g.fillStyle=SK;{const a=P([0,58,26]),b=P([0,47.5,26+9.5*tf]),d=P([0,44.5,27]);g.beginPath();g.moveTo(a[0],a[1]);g.lineTo(b[0],b[1]);g.lineTo(d[0],d[1]);g.closePath();g.strokeStyle=SK;g.lineWidth=3;g.stroke();g.fill()}
el([0,56,4],26.5,33,SK);
g.save();const o=P([0,56,4]);g.beginPath();g.ellipse(o[0],o[1],27,33.5,0,0,7);g.clip();el([0,98,6],38,20,'#2b140c');const hb=P([0,70,4]);g.fillStyle='#2b140c';g.beginPath();g.ellipse(hb[0]-27-10*(1-tf),hb[1],17,34,0,0,7);g.fill();g.restore();
el([-27,54,-2],4+2.5*tf,7.5,SK);{const q=P([-27,54,-2]);g.strokeStyle='#7d4324';g.lineWidth=1.5;g.beginPath();g.arc(q[0]+.5,q[1],3.6,-2.2,1.6);g.stroke()}
const on=(x,y)=>[x,y,4+Math.sqrt(Math.max(0,(1-((y-56)/33)**2)*26.5**2-x*x))*.94],see=x=>Math.cos(YA+Math.asin(x/25));
[-10,10].forEach(x=>{const v=see(x);if(v>.12){el(on(x+hx,60),2.7*Math.min(1,v+.12),3.3,'#24100a')}const b=brow(u),s=Math.sign(x),y=i=>b=='down'?(i==s?69.3:66):b=='up'?(i==s?73:75):69,ps=[-5.5,-2,2,5.5].map(a=>[x+a,y(a<0?-1:1)*(1-(Math.abs(a)==2?.5:0))+(Math.abs(a)==2?(y(-1)+y(1))/4:0)]).filter(a=>see(a[0])>(x>0?.12+.25*tf:.1));if(ps.length>1)line(ps.map(a=>on(a[0]+hx,a[1])),2.7,'#24100a')});
const c0=neg?3:SM.includes(u)?-3.5:FR.includes(u)?3:0,mp=[-8,-4,0,4,8].filter(x=>see(x)>.1).map(x=>on(x+hx,41+c0*(1-(x/8)**2)*(.8-.35*tf)));line(mp,2.4,'#5e2216')};
if(body){
if(tf)turned();else{
g.fillStyle=SH;g.beginPath();[[-44,8,0],[-38,-100,0],[38,-100,0],[44,8,0],[14,16,0],[-14,16,0]].forEach((p,i)=>{const q=P(p);i?g.lineTo(q[0],q[1]):g.moveTo(q[0],q[1])});g.fill();
el([0,58,-10],33,38,'#2b140c');line([[0,34,0],[0,10,2]],18,'#94552f');el([0,13,4],13,5,'#94552f');el([0,56,4],26.5,33,SK);el([-27,56,-2],4,7,SK);
g.save();const top=P([0,56,4]);g.beginPath();g.ellipse(top[0],top[1],27,33.5,0,0,7);g.clip();el([0,98,6],38,20,'#2b140c');g.restore();
[-10,10].forEach(x=>{el([x+hx,60,25],2.7,3.3,'#24100a');const b=brow(u),o=Math.sign(x),y=i=>b=='down'?(i==o?69.3:66):b=='up'?(i==o?73:75):69;line([[x-5.5+hx,y(-1),25],[x+5.5+hx,y(1),25]],2.7,'#24100a')});
line([[hx,56,29],[1+hx*1.2,50,31],[-1.5+hx*1.2,49.5,30]],1.6,'#7d4324');const c=neg?3:SM.includes(u)?-3.5:FR.includes(u)?3:0;g.strokeStyle='#5e2216';g.lineWidth=2.4;g.beginPath();const m1=P([-7+hx,41,26]),m2=P([7+hx,41,26]),mc=P([hx,41+c*1.6,28]);g.moveTo(m1[0],m1[1]);g.quadraticCurveTo(mc[0],mc[1],m2[0],m2[1]);g.stroke();
}}if(top){top.body=bk;g=top}
// arms and hands
const J=pose(u,t,still),items=[];[[J.r,-1],[J.l,1]].forEach(([h,o])=>{const HC=o<0?'#f58a1f':'#3b86d8',HP=o<0?'#ffc98a':'#b5d8fb',OL=o<0?'#5a2500':'#0c2c52';const S=[42*o,0,0],a=52,b=52;let v=add(h.w,S,-1),d=Math.min(len(v),a+b-1);const e=nm(v);let pole=[o*.7,-1,-.25];pole=nm(add(pole,e,-dot(pole,e)));const ca=(a*a+d*d-b*b)/(2*a*d),E=add(add(S,e,a*ca),pole,a*Math.sqrt(Math.max(0,1-ca*ca)));
const hid=tf>.35&&o>0;if(hid&&h.w[1]<-80)return;if(hid){const lim=wide(40,0,19)-7,X=p=>P(p)[0],cut=(A,B)=>{if(X(A)>=lim)return A;if(X(B)<lim)return null;let a=0,b=1;for(let i=0;i<12;i++){const m=(a+b)/2;X(mixv(A,B,m))<lim?a=m:b=m}return mixv(A,B,b)},s1=cut(S,E),s2=s1?E:cut(E,h.w);
if(s1)items.push([-60,()=>{line([s1,E],23,SD);line([s1,E],20,SH)}]);if(s2)items.push([Math.min(Z(E),Z(h.w))-6,()=>{line([s2,h.w],15,OL);line([s2,h.w],12.4,SK);if(s1){line([E,mixv(E,h.w,.35)],19,SD);line([E,mixv(E,h.w,.35)],16.5,SH)}}])}else items.push([-60,()=>{line([S,E],23,SD);line([S,E],20,SH)}],[Math.min(Z(E),Z(h.w))-6,()=>{line([E,h.w],15,OL);line([E,h.w],12.4,SK);line([E,mixv(E,h.w,.35)],19,SD);line([E,mixv(E,h.w,.35)],16.5,SH)}]);
const nz=rotZ(h.n,YA),face=nz>0,col=face?HP:HC,av=ps=>ps.reduce((s,p)=>s+Z(p),0)/ps.length;
const pal=[h.at(1,5,0),h.at(8,8,0),h.at(20,8,0),h.at(21,-1,0),h.at(18,-8.5,0),h.at(4,-6,0)];
items.push([av(pal),()=>{g.beginPath();pal.forEach((p,i)=>{const q=P(p);i?g.lineTo(q[0],q[1]):g.moveTo(q[0],q[1])});g.closePath();g.strokeStyle=OL;g.lineWidth=7*HS;g.stroke();g.strokeStyle=g.fillStyle=col;g.lineWidth=4.4*HS;g.stroke();g.fill()}]);
h.fin.forEach((f,i)=>{for(let s=2;s>=0;s--){const ps=[f[s],f[s+1]],sd=add(f[s+1],f[s],-1);items.push([av(ps)+.4,()=>{line(ps,8.2*HS,OL)}, 0],[av(ps)+.5,()=>{line(ps,5.8*HS,col);if(s)line([f[s-1],f[s]].map((p,j)=>j?p:mixv(f[s],p,.25)),5.8*HS,col);else line([h.at(17,7.5-5*i,0),f[0]],5.4*HS,col)}])}});
items.push([av(h.th)+.6,()=>{line(h.th,9.4*HS,OL);line(h.th,6.8*HS,col);line([h.at(5,3,0),h.th[0]],6.6*HS,col)}])});
items.sort((a,b)=>a[0]-b[0]).forEach(i=>i[1]());
if(u=='d/dog'&&J.r.fin[1][3]&&(()=>{const m=(t%comp(u).total)-.45,k=comp(u).ks;return[2,5].some(i=>still?Math.abs(m-k[i].t)<.01:m>=k[i].t-.06&&m<k[i].t+.3)||(!arrow&&[2,5].some(i=>Math.abs(m-k[i].t)<.01))})()){const p=P(J.r.at(16,16,14));[-.9,-.35,.2].forEach(a=>{[[5,'#fff'],[2.6,'#d1003f']].forEach(([w,c])=>{g.strokeStyle=c;g.lineWidth=w;g.beginPath();g.moveTo(p[0]+Math.cos(a)*7,p[1]+Math.sin(a)*7);g.lineTo(p[0]+Math.cos(a)*17,p[1]+Math.sin(a)*17);g.stroke()})})}
if(neg){const a=[[-20,98,20],[-10,101,24],[0,102,25],[10,101,24],[20,98,20]].map(P);[[5.5,'#fff'],[2.6,'#d1003f']].forEach(([w,c])=>{g.strokeStyle=g.fillStyle=c;g.lineWidth=w;g.beginPath();a.forEach((p,i)=>i?g.lineTo(p[0],p[1]):g.moveTo(p[0],p[1]));g.stroke();[[a[0],-1],[a[4],1]].forEach(([p,o])=>{g.beginPath();g.moveTo(p[0]+o*7,p[1]+2);g.lineTo(p[0]-o*1,p[1]-5);g.lineTo(p[0]-o*1,p[1]+6);g.closePath();g.fill();if(w>5)g.stroke()})})}
// arrows: the path each hand travels; a repeated movement gets a head at both ends
if(!arrow||zoom||(side(u)&&tf<1)||u=='y/you'||u=='d/dog'||u=='h/how')return;const cc=comp(u),K=cc.ks,same=(a,b)=>JSON.stringify(a)==JSON.stringify(b),now=(t%cc.total)-.45,rep=K.length>3&&(K.length==4||now<K[3].t)&&same(K[0].r,K[2].r)&&same(K[1].r,K[3].r),round=ROUND.includes(u),noisy=round||u=='s/spell'||u=='h/how'||u=='a/all';let from=0,stop=cc.end;if(rep)stop=K[1].t;else if(!noisy){const m=now;let i=0;while(i<K.length-2&&K[i+1].t<=m)i++;if(m>cc.end+.3)return;from=K[i].t;stop=K[i+1].t}
['r','l'].forEach(sd=>{const ck=u+'|'+YA+'|'+sd+'|'+from+'|'+stop;let pt=paths.get(ck),N;if(pt===undefined){pt=(()=>{N=26;let pt=[];for(let i=0;i<=N;i++){const h=pose(u,.45+from+(stop-from)*i/N*.999)[sd];pt.push(P(noisy?h.at(16,0,0):h.fin[1][3]))}
let L=0;for(let i=1;i<=N;i++)L+=Math.hypot(pt[i][0]-pt[i-1][0],pt[i][1]-pt[i-1][1]);if(L<9)return null;
const loop=round;if(loop){const turn=K.length>7?.5:1;N=Math.round(N*.82*turn);pt=pt.slice(0,N+1)}
const xs=pt.map(p=>p[0]),ys=pt.map(p=>p[1]),mx=(Math.min(...xs)+Math.max(...xs))/2,my=(Math.min(...ys)+Math.max(...ys))/2,ext=Math.max(Math.max(...xs)-Math.min(...xs),Math.max(...ys)-Math.min(...ys)),want=loop?32:26;if(ext<want)pt=pt.map(p=>[mx+(p[0]-mx)*want/ext,my+(p[1]-my)*want/ext]);
if(u=='a/all')for(let n=0;n<14;n++)pt=pt.map((p,i)=>i&&i<N?[0,1].map(k=>(pt[i-1][k]+2*p[k]+pt[i+1][k])/4):p);if(u=='d/dollar')pt=pt.map(p=>[p[0]-6,p[1]+27]);return pt})();paths.set(ck,pt)}if(!pt)return;N=pt.length-1;const c=sd=='r'?'#d1003f':'#0a4fa3',path=(w,col)=>{g.strokeStyle=col;g.lineWidth=w;g.beginPath();pt.forEach((p,i)=>i?g.lineTo(p[0],p[1]):g.moveTo(p[0],p[1]));g.stroke()};
const head=(a,b,grow,col)=>{const an=Math.atan2(a[1]-b[1],a[0]-b[0]),q=(d,o)=>[a[0]+Math.cos(an)*d-Math.sin(an)*o,a[1]+Math.sin(an)*d+Math.cos(an)*o];g.fillStyle=g.strokeStyle=col;g.lineWidth=grow;g.beginPath();[q(7,0),q(-2,5.5),q(-2,-5.5)].forEach((p,i)=>i?g.lineTo(p[0],p[1]):g.moveTo(p[0],p[1]));g.closePath();g.fill();if(grow)g.stroke()};
const far=(e,st)=>{let i=e;while(i+st>=0&&i+st<=N&&Math.hypot(pt[i][0]-pt[e][0],pt[i][1]-pt[e][1])<5)i+=st;return pt[i]};
path(6,'#fff');head(pt[N],far(N,-1),4,'#fff');if(rep&&u!='d/dollar')head(pt[0],far(0,1),4,'#fff');path(2.8,c);head(pt[N],far(N,-1),0,c);if(rep&&u!='d/dollar')head(pt[0],far(0,1),0,c)})};
// the distinct poses of a sign, at most four, as times to draw
const steps=u=>{const c=comp(u),seen=new Set,o=[];c.ks.forEach((k,i)=>{const j=JSON.stringify(G[u][i].slice(0,2));if(!seen.has(j)){seen.add(j);o.push(k.t+.45)}});return o.length<5?o:[0,1,2,3].map(i=>o[Math.round(i*(o.length-1)/3)])};
const rotZ=(n,YA)=>n[2]*Math.cos(YA)-n[0]*Math.sin(YA)+n[1]*.25;
// signs drafted at run time: check every value before it can reach the drawing code
const okDir=v=>typeof v=='string'?/^[udfblr]{1,3}$/.test(v)&&len([...v].reduce((a,c)=>add(a,AX[c]),[0,0,0]))>.1:Array.isArray(v)&&v.length==3&&v.every(Number.isFinite)&&len(v)>.1;
const okHand=h=>Array.isArray(h)&&h.length==7&&Object.hasOwn(H,h[0])&&h.slice(1,4).every(Number.isFinite)&&Math.abs(h[1])<=75&&h[2]>=-60&&h[2]<=100&&h[3]>=8&&h[3]<=90&&['t','i','h','p','w'].includes(h[4])&&okDir(h[5])&&okDir(h[6])&&Math.abs(dot(dir(h[5]),dir(h[6])))<.9;
const add_=(u,st)=>{if(!Array.isArray(st)||st.length<2||st.length>8||!st.every(k=>Array.isArray(k)&&k.length==3&&okHand(k[0])&&(k[1]===0||k[1]=='m'||okHand(k[1]))&&Number.isFinite(k[2])&&k[2]>=.1&&k[2]<=2))return false;G[u]=st;delete cache[u];paths.clear();return true};
// ---- numbers 0 to 999, built from digit shapes
const T4=[[4,7,4],[12,3,8],[17,-2,8]],tch=(x,y,z)=>[[4,7,4],[12.5,(7+y)/2,z*.7],[x,y,z]];Object.assign(TH,{zero:[[4,7,4],[8,7,13],[16.5,4,20]],four:T4,six:tch(19,-7,16),sev:tch(24,-2.5,20),eig:tch(25,2.5,20)});
const all4=(c,t,s)=>sh(c,c,c,c,t,s),NB=[72,8,5];
Object.assign(H,{N0:all4([52,50,26],'zero'),N1:H.one,N2:sh(0,0,1,1,'over',1.6),N3:sh(0,0,1,1,'out',1.3),N4:sh(0,0,0,0,'four',1),N5:H.open,N6:sh(0,0,0,[60,50,18],'six',1),N7:sh(0,0,[52,42,15],0,'sev',1),N8:sh(0,[52,42,15],0,0,'eig',1),N9:H.F,
b3:sh(NB,NB,1,1,'out',.8),b4:all4(NB,'four',.6),b5:all4(NB,'out',.6),p3:sh([55,25,8],[55,25,8],1,1,'oh'),L2:sh(0,1,1,1,'side'),Lc:sh([55,25,8],1,1,1,'oh'),w3:sh(0,[45,20,8],1,1,'out',1.3),w5:sh(0,[48,15,8],0,0,'out',1)});
const num=n=>{const u='num/'+n;if(G[u])return u;const o=(s,x=-26,y=0,p='f',f='u')=>[s,x,y,46,'p',f,p];
const seq=(...ks)=>ks.flatMap(([h,d=.3,hold=.3])=>[[h,0,d],[h,0,hold]]),tw=(a,b)=>[...seq([a,.25,.18],[b,.2,.18]),...seq([a,.2,.18],[b,.2,.18])];
const small=(n,x=-26)=>{const D=d=>'N'+d,Z=(d,xx)=>o(D(d),xx,0,d?'f':[.9,0,.42]),a=n/10|0,b=n%10;
if(n<6)return seq([n?o(D(n),x,0,'b'):Z(0,x),.4,.6]);if(n<10)return seq([o(D(n),x),.4,.6]);
if(n==10)return tw(o('up',x,0,'l',[-.35,0,1]),o('up',x,0,'l',[.35,0,1]));
if(n<16){const q={11:['fist','N1'],12:['fist','N2'],13:['N3','b3'],14:['N4','b4'],15:['N5','b5']}[n];return tw(o(q[0],x,0,'b'),o(q[1],x,0,'b'))}
if(n<20)return tw(o(D(b),x,0,[.75,0,-.65]),o(D(b),x,0,'f'));
if(n==20)return tw(o('L',x),o('Lc',x));if(n==21)return tw(o('L',x,0,'b'),o('L2',x,0,'b'));if(n==23)return tw(o('N3',x),o('w3',x));if(n==25)return tw(o('N5',x),o('w5',x));
if(a==b){const d=(xx,y)=>['N'+a,xx,y,50,'p',[-.3,.75,.6],[0,-.62,.78]];return[[d(x+6,8),0,.4],[d(x+6,-2),0,.2],[d(x-6,8),0,.25],[d(x-6,-2),0,.2],[d(x-6,-2),0,.3]]}
if(a==2)return seq([o('L',x+5),.4,.25],[o(D(b),x-7),.3,.5]);if(n==30)return seq([o('N3',x),.4,.25],[o('p3',x),.25,.5]);
return seq([o(D(a),x+5),.4,.25],[Z(b,x-7),.3,.5])};
const h=n/100|0,rest=n%100;G[u]=h?[...seq([o('N'+h,-18),.4,.2],[o('C',-24,0,[.5,0,.85]),.3,.35]),...(rest?rest<10?seq([o('N'+rest,-36),.35,.5]):small(rest,-36):[])]:small(n);return u};
// one digit as used in a phone number: palm always out
const dig=d=>{const u='num/d'+d;if(!G[u]){const k=['N'+d,-26,0,46,'p','u',d?'f':[.9,0,.42]];G[u]=[[k,0,.4],[k,0,.4]]}return u};
// $1 to $9: the number, palm out, twisted to face the signer
const usd=d=>{const u='num/usd'+d;if(!G[u]){const k=n=>['N'+d,-26,0,46,'p','u',n];G[u]=[[k([.3,0,.95]),0,.4],[k([.3,0,.95]),0,.4],[k('b'),0,.28],[k('b'),0,.4]]}return u};
return{rest,side,brow,setBrow,ask,browIcon,draw,steps,num,dig,usd,add:add_,shapes:Object.keys(H),has:u=>!!G[u],G,time:u=>comp(u)}})();

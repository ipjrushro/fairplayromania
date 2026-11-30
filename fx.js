(()=>{
const RM=matchMedia('(prefers-reduced-motion:reduce)').matches,FINE=matchMedia('(pointer:fine)').matches;
const $=(s,r=document)=>[...r.querySelectorAll(s)],lerp=(a,b,t)=>a+(b-a)*t;
let mx=0,my=0,sx=0,sy=0;
addEventListener('pointermove',e=>{mx=e.clientX/innerWidth*2-1;my=e.clientY/innerHeight*2-1},{passive:true});

/* titlu: litere animate */
const h1=document.querySelector('.hero h1');let n=0;
(function split(el){[...el.childNodes].forEach(nd=>{
 if(nd.nodeType===3){const f=document.createDocumentFragment();
  nd.textContent.split(/(\s+)/).forEach(t=>{if(!t)return;if(/^\s+$/.test(t)){f.append(' ');return}
   const w=document.createElement('span');w.className='w';
   [...t].forEach(c=>{const s=document.createElement('span');s.className='ch';s.style.setProperty('--i',n++);s.textContent=c;w.append(s)});f.append(w)});
  nd.replaceWith(f)}else if(nd.nodeType===1&&nd.tagName!=='BR')split(nd)})})(h1);

/* progress + topbar + cursor */
const bar=document.createElement('div');bar.className='progress';document.body.append(bar);
const glow=document.createElement('div');glow.className='cursor-glow';if(FINE&&!RM)document.body.append(glow);
const top=document.querySelector('.topbar');
addEventListener('scroll',()=>{const h=document.documentElement;bar.style.transform=`scaleX(${scrollY/(h.scrollHeight-innerHeight||1)})`;top.classList.toggle('small',scrollY>40)},{passive:true});

/* reveal la scroll */
const R=[['.section-heading,.events-top,.events-column>h2','head'],['.platform-card,.mafia-feature,.news-featured,.events-column,.mini-stats article,.info-panel,.steps-panel,.join-banner','card'],['.news-row,.event-item,.step-row','row']];
const io=new IntersectionObserver(es=>es.forEach(e=>{if(e.isIntersecting){e.target.classList.add('in');io.unobserve(e.target)}}),{threshold:.15});
R.forEach(([s,t])=>$(s).forEach((el,i)=>{el.dataset.r=t;el.style.setProperty('--d',(i%4)*.09+'s');io.observe(el)}));

/* tilt 3D + glare */
if(FINE&&!RM)$('.platform-card,.mafia-feature,.event-card,.events-column,.news-featured,.mini-stats article,.info-panel').forEach(el=>{
 el.classList.add('tilt');const g=document.createElement('span');g.className='glare';el.append(g);
 const lift=el.matches('.platform-card')?-8:0;
 el.addEventListener('pointermove',e=>{const r=el.getBoundingClientRect(),x=(e.clientX-r.left)/r.width,y=(e.clientY-r.top)/r.height;
  el.classList.add('on');el.style.transform=`perspective(900px) rotateY(${(x-.5)*14}deg) rotateX(${(.5-y)*12}deg) translateY(${lift}px) scale(1.02)`;
  el.style.setProperty('--gx',x*100+'%');el.style.setProperty('--gy',y*100+'%')});
 el.addEventListener('pointerleave',()=>{el.classList.remove('on');el.style.transform=''})});

/* butoane magnetice */
if(FINE&&!RM)$('.btn-large,.brand').forEach(b=>{
 b.addEventListener('pointermove',e=>{const r=b.getBoundingClientRect();b.style.transform=`translate(${(e.clientX-r.left-r.width/2)*.18}px,${(e.clientY-r.top-r.height/2)*.3}px)`});
 b.addEventListener('pointerleave',()=>b.style.transform='')});

/* contor statistici */
const cio=new IntersectionObserver(es=>es.forEach(e=>{if(!e.isIntersecting)return;cio.unobserve(e.target);
 const el=e.target,end=+el.textContent;let t0;const step=t=>{t0??=t;const p=Math.min((t-t0)/1400,1);el.textContent=Math.round(end*(1-Math.pow(1-p,3)));p<1&&requestAnimationFrame(step)};requestAnimationFrame(step)}));
$('.mini-stats article>b').forEach(b=>/^\d+$/.test(b.textContent)&&cio.observe(b));

/* fundal hero + glow: parallax cu inertie */
const hero=document.querySelector('.hero');
(function loop(){sx=lerp(sx,mx,.06);sy=lerp(sy,my,.06);hero.style.setProperty('--mx',sx.toFixed(3));hero.style.setProperty('--my',sy.toFixed(3));
 glow.style.transform=`translate(${(mx+1)/2*innerWidth}px,${(my+1)/2*innerHeight}px)`;requestAnimationFrame(loop)})();

/* THREE.js */
if(!window.THREE||RM)return;
const mk=(canvas,host,fov,z)=>{const r=new THREE.WebGLRenderer({canvas,alpha:true,antialias:true});r.setPixelRatio(Math.min(devicePixelRatio,1.75));
 const s=new THREE.Scene(),c=new THREE.PerspectiveCamera(fov,1,.1,100);c.position.z=z;
 const rs=()=>{const w=host.clientWidth,h=host.clientHeight;r.setSize(w,h,false);c.aspect=w/h;c.updateProjectionMatrix()};
 new ResizeObserver(rs).observe(host);rs();let vis=true;new IntersectionObserver(e=>vis=e[0].isIntersecting).observe(host);
 return{r,s,c,get vis(){return vis}}};
const dot=(()=>{const c=document.createElement('canvas');c.width=c.height=64;const x=c.getContext('2d'),g=x.createRadialGradient(32,32,0,32,32,32);
 g.addColorStop(0,'#fff');g.addColorStop(.3,'rgba(255,255,255,.5)');g.addColorStop(1,'rgba(255,255,255,0)');x.fillStyle=g;x.fillRect(0,0,64,64);return new THREE.CanvasTexture(c)})();

/* hero: particule 3D + ploaie neon */
const cv=document.createElement('canvas');cv.id='fxHero';hero.prepend(cv);
const H=mk(cv,hero,60,9),N=innerWidth<800?350:900,pos=new Float32Array(N*3),col=new Float32Array(N*3),spd=new Float32Array(N);
const pal=[[0,.89,.81],[0,.89,.81],[0,.89,.81],[1,.16,.3],[.16,.42,1]];
for(let i=0;i<N;i++){pos.set([(Math.random()-.5)*26,(Math.random()-.5)*14,(Math.random()-.5)*16],i*3);col.set(pal[Math.random()*5|0],i*3);spd[i]=.3+Math.random()*.9}
const pg=new THREE.BufferGeometry();pg.setAttribute('position',new THREE.BufferAttribute(pos,3));pg.setAttribute('color',new THREE.BufferAttribute(col,3));
const pts=new THREE.Points(pg,new THREE.PointsMaterial({size:.22,map:dot,vertexColors:true,transparent:true,opacity:.85,depthWrite:false,blending:THREE.AdditiveBlending}));H.s.add(pts);
const RN=innerWidth<800?60:180,rp=new Float32Array(RN*6);
for(let i=0;i<RN;i++){const x=(Math.random()-.5)*28,y=(Math.random()-.5)*16,z=(Math.random()-.5)*14;rp.set([x,y,z,x,y-.7,z],i*6)}
const rg=new THREE.BufferGeometry();rg.setAttribute('position',new THREE.BufferAttribute(rp,3));
H.s.add(new THREE.LineSegments(rg,new THREE.LineBasicMaterial({color:0x5ff4e8,transparent:true,opacity:.22,blending:THREE.AdditiveBlending})));

/* join: nod 3D wireframe */
const jb=document.querySelector('.join-banner'),jc=document.createElement('canvas');jc.id='fxJoin';jb.prepend(jc);
const J=mk(jc,jc,45,5.2),kg=new THREE.TorusKnotGeometry(1.15,.32,180,24,2,3),
 knot=new THREE.Mesh(kg,new THREE.MeshBasicMaterial({color:0x00e2cf,wireframe:true,transparent:true,opacity:.35})),
 core=new THREE.Points(kg,new THREE.PointsMaterial({size:.07,map:dot,color:0xffffff,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending}));
const grp=new THREE.Group();grp.add(knot,core);J.s.add(grp);

const t0=performance.now();
(function frame(now){const t=(now-t0)/1000;
 if(H.vis){const p=pg.attributes.position.array;for(let i=0;i<N;i++){p[i*3+1]+=spd[i]*.008;p[i*3]+=Math.sin(t*.5+i)*.0015;if(p[i*3+1]>7)p[i*3+1]=-7}pg.attributes.position.needsUpdate=true;
  const q=rg.attributes.position.array;for(let i=0;i<RN;i++){const d=.22;q[i*6+1]-=d;q[i*6+4]-=d;if(q[i*6+4]<-8){q[i*6+1]=8;q[i*6+4]=7.3}}rg.attributes.position.needsUpdate=true;
  H.c.position.x=sx*1.2;H.c.position.y=-sy*.8;H.c.lookAt(0,0,0);pts.rotation.y=t*.02;H.r.render(H.s,H.c)}
 if(J.vis){grp.rotation.y=t*.4+sx*.8;grp.rotation.x=t*.2-sy*.6;const k=1+Math.sin(t*1.6)*.04;grp.scale.setScalar(k);J.r.render(J.s,J.c)}
 requestAnimationFrame(frame)})(t0);
})();

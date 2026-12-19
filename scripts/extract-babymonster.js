// BABYMONSTER outfit: recolours the Denim Bunny slots (outfit 2, front view). in: costume/babymonster/front_src.png (ChatGPT edit of denim_front.png, same outlines)
// red felt horns (ear slots), black cap w/ red stitching + horn patch (hat), baseball cups (cup_L/R), black bandana w/ red piping, stars, cream heart "7" (scarf + knot)
// out: costume/babymonster/rive_front/denim_front_*.png — same size as the slots they replace at render time (render.js --skin <dir>)
// usage: node scripts/extract-babymonster.js   (also writes the fixed headphones via scripts/fix-headphones.js)
const sharp=require('sharp'),fs=require('fs'),{execFileSync}=require('child_process');const C='character/layers/costume/',D=C+'denim/',O=C+'babymonster/rive_front/';
fs.mkdirSync(O,{recursive:true});
const rd=async f=>{const{data,info}=await sharp(f).ensureAlpha().raw().toBuffer({resolveWithObject:true});return{d:data,w:info.width,h:info.height}};
const save=(im,f)=>sharp(Buffer.from(im.d),{raw:{width:im.w,height:im.h,channels:4}}).png().toFile(f);
const samp=(S,x,y)=>{const x0=Math.max(0,Math.min(S.w-2,Math.floor(x))),y0=Math.max(0,Math.min(S.h-2,Math.floor(y))),u=Math.min(1,Math.max(0,x-x0)),v=Math.min(1,Math.max(0,y-y0)),r=[];for(let k=0;k<3;k++){const p=(a,b)=>S.d[((y0+b)*S.w+x0+a)*4+k];r.push((p(0,0)*(1-u)+p(1,0)*u)*(1-v)+(p(0,1)*(1-u)+p(1,1)*u)*v)}return r};
const bb=(im,t=20)=>{let a=1e9,b=1e9,c=-1,e=-1;for(let y=0;y<im.h;y++)for(let x=0;x<im.w;x++)if(im.d[(y*im.w+x)*4+3]>t){a=Math.min(a,x);c=Math.max(c,x);b=Math.min(b,y);e=Math.max(e,y)}return[a,b,c,e]};
// colour tests for black / red / cream
const red=([r,g,b])=>r>95&&r-g>45&&r-b>35;
const black=([r,g,b])=>Math.max(r,g,b)<125&&!red([r,g,b]);
const cloth=c=>black(c)||red(c);            // cap + bandana fabric (cream band / plush / white are not cloth)
const bg=c=>Math.min(...c)>=241;            // white background (plush cream min channel is ~200-225)
(async()=>{const S=await rd(C+'babymonster/front_src.png'),R=JSON.parse(fs.readFileSync(D+'_registration.json')).front;
 const [[rx1,ry1],[rx2,ry2]]=R.eyesRig,[[sx1,sy1],[sx2,sy2]]=R.eyesSrc;
 const th=Math.atan2(sy2-sy1,sx2-sx1)-Math.atan2(ry2-ry1,rx2-rx1),k=Math.hypot(sx2-sx1,sy2-sy1)/Math.hypot(rx2-rx1,ry2-ry1);
 const toSrc=(x,y)=>{const a=(x+57-rx1)*k,b=(y+2-ry1)*k;return[sx1+a*Math.cos(th)-b*Math.sin(th),sy1+a*Math.sin(th)+b*Math.cos(th)]};
 const fillHoles=(im,ok)=>{const A=im.d,w=im.w,h=im.h;let todo=1,it=0;while(todo&&it++<160){todo=0;const n=ok.slice();for(let y=0;y<h;y++)for(let x=0;x<w;x++){const i=y*w+x;if(ok[i]||!A[i*4+3])continue;let c=0,s=[0,0,0];for(let dy=-1;dy<2;dy++)for(let dx=-1;dx<2;dx++){const X=x+dx,Y=y+dy;if(X<0||Y<0||X>=w||Y>=h)continue;const j=Y*w+X;if(ok[j]){c++;for(let q=0;q<3;q++)s[q]+=A[j*4+q]}}if(c){for(let q=0;q<3;q++)A[i*4+q]=s[q]/c;n[i]=1}else todo=1}ok=n}};
 // ---- hat, scarf, knot: same outlines as denim, sample the source at the registered position
 for(const n of['hat','scarf','knot']){const slot=await rd(D+`rive_crop/denim_front_${n}.png`),full=await rd(D+`front/${n}.png`),a=bb(full),b=bb(slot),ox=a[0]-b[0],oy=a[1]-b[1];
  if(n==='hat'){const A0=Buffer.from(slot.d);{const w=slot.w,h=slot.h,lab=new Int32Array(w*h);let best=0,bs=0,L=0;for(let i0=0;i0<w*h;i0++){if(lab[i0]||A0[i0*4+3]<200)continue;L++;let c=0;const st=[i0];while(st.length){const i=st.pop();if(lab[i]||A0[i*4+3]<200)continue;lab[i]=L;c++;const x=i%w;if(x>0)st.push(i-1);if(x<w-1)st.push(i+1);if(i>=w)st.push(i-w);if(i<w*(h-1))st.push(i+w)}if(c>bs){bs=c;best=L}}for(let i=0;i<w*h;i++)if(lab[i]!==best&&Math.floor(i/w)<140){A0[i*4+3]=0;slot.d[i*4+3]=0}for(let y=0;y<140;y++)for(let x=0;x<w;x++)if(x<40+ (140-y)*.3||x>w-40-(140-y)*.3){A0[(y*w+x)*4+3]=0}}for(let y=0;y<140;y++)for(let x=0;x<slot.w;x++){let m=A0[(y*slot.w+x)*4+3];for(let dy=-20;dy<=20&&m<255;dy++)for(let dx=-20;dx<=20;dx++){if(dx*dx+dy*dy>400)continue;const X=x+dx,Y=y+dy;if(X<0||Y<0||X>=slot.w||Y>=slot.h)continue;m=Math.max(m,A0[(Y*slot.w+X)*4+3])}slot.d[(y*slot.w+x)*4+3]=m>128?255:m}}
  // scarf: close the small notches of the denim outline (on black they read as cream slivers); radius-4 closing of the alpha
  if(n==='scarf'){const w=slot.w,h=slot.h,R=4,on=i=>slot.d[i*4+3]>128,dil=new Uint8Array(w*h);for(let y=0;y<h;y++)for(let x=0;x<w;x++){let f=0;for(let dy=-R;dy<=R&&!f;dy++)for(let dx=-R;dx<=R;dx++){if(dx*dx+dy*dy>R*R)continue;const X=x+dx,Y=y+dy;if(X>=0&&Y>=0&&X<w&&Y<h&&on(Y*w+X)){f=1;break}}dil[y*w+x]=f}
   for(let y=0;y<h;y++)for(let x=0;x<w;x++){const i=y*w+x;if(on(i))continue;let all=1;for(let dy=-R;dy<=R&&all;dy++)for(let dx=-R;dx<=R;dx++){if(dx*dx+dy*dy>R*R)continue;const X=x+dx,Y=y+dy;if(X<0||Y<0||X>=w||Y>=h||!dil[Y*w+X]){all=0;break}}if(all)slot.d[i*4+3]=255}
   // old soft edges now inside the cloth: make them opaque
   const a0=Buffer.from(slot.d);for(let y=1;y<h-1;y++)for(let x=1;x<w-1;x++){const i=y*w+x;if(!a0[i*4+3]||a0[i*4+3]===255)continue;let inner=1;for(const j of[i-1,i+1,i-w,i+w,i-w-1,i-w+1,i+w-1,i+w+1])if(a0[j*4+3]<=128){inner=0;break}if(inner)slot.d[i*4+3]=255}}
  const ok=new Uint8Array(slot.w*slot.h);for(let y=0;y<slot.h;y++)for(let x=0;x<slot.w;x++){const i=y*slot.w+x;if(!slot.d[i*4+3])continue;const c=samp(S,...toSrc(x+ox,y+oy));for(let q=0;q<3;q++)slot.d[i*4+q]=c[q];ok[i]=cloth(c)?1:0}
  // cream heart patch inside the bandana: a non-cloth pixel with cloth on all four sides is a badge, keep it
  const w=slot.w,h=slot.h;if(n==='scarf')for(let y=0;y<h;y++)for(let x=0;x<w;x++){const i=y*w+x;if(ok[i]||!slot.d[i*4+3])continue;const hit=(dx,dy)=>{for(let t=1;t<80;t++){const X=x+dx*t,Y=y+dy*t;if(X<0||Y<0||X>=w||Y>=h)return 0;if(ok[Y*w+X]===1)return 1}return 0};if(x>w*.3&&x<w*.7&&hit(1,0)&&hit(-1,0)&&hit(0,1)&&hit(0,-1))ok[i]=2}
  // pull the ok-mask in 1 px so cream fringe never shows
  const er=ok.slice();for(let y=1;y<h-1;y++)for(let x=1;x<w-1;x++){const i=y*w+x;if(ok[i]===1&&(!ok[i-1]&&slot.d[(i-1)*4+3]||!ok[i+1]&&slot.d[(i+1)*4+3]||!ok[i-w]&&slot.d[(i-w)*4+3]||!ok[i+w]&&slot.d[(i+w)*4+3]))er[i]=0}
  fillHoles(slot,er);
  // the rig's headband rim covers the top ~13 px of the cap: move the red horn patch down and shrink it a little so both horn tips show
  if(n==='hat'){const A=slot.d,P=Buffer.from(A),cx0=Math.round(w/2),M=new Uint8Array(w*h);let p=[1e9,1e9,-1,-1];
   for(let y=0;y<76;y++)for(let x=cx0-80;x<cx0+80;x++){const i=y*w+x;if(A[i*4+3]>200&&red([A[i*4],A[i*4+1],A[i*4+2]])){M[i]=1;p=[Math.min(p[0],x),Math.min(p[1],y),Math.max(p[2],x),Math.max(p[3],y)]}}
   {const vis=new Uint8Array(w*h),st=[];for(let x=p[0]-1;x<=p[2]+1;x++)st.push((p[1]>0?p[1]-1:0)*w+x,(p[3]+1)*w+x);for(let y=Math.max(0,p[1]-1);y<=p[3]+1;y++)st.push(y*w+p[0]-1,y*w+p[2]+1);
    while(st.length){const i=st.pop(),x=i%w,y=(i-x)/w;if(vis[i]||M[i]||x<p[0]-1||x>p[2]+1||y<Math.max(0,p[1]-1)||y>p[3]+1)continue;vis[i]=1;st.push(i-1,i+1,i-w,i+w)}
    for(let y=p[1];y<=p[3];y++)for(let x=p[0];x<=p[2];x++)if(!vis[y*w+x])M[y*w+x]=1}
   // grow the mask by 2 px so the patch's soft dark edge goes (and later comes along) with it
   const S2=0.85,top=16,pcx=(p[0]+p[2])/2,pcy=p[1],G=M.slice();for(let y=1;y<h-1;y++)for(let x=1;x<w-1;x++)if(!M[y*w+x])for(let dy=-2;dy<=2;dy++)for(let dx=-2;dx<=2;dx++)if(M[(y+dy)*w+x+dx])G[y*w+x]=1;
   // erase the old patch with cap texture from beside it
   const pw=p[2]-p[0]+1,E=M.slice();{let cur=M.slice();for(let r=0;r<9;r++){const n2=cur.slice();for(let y=1;y<h-1;y++)for(let x=1;x<w-1;x++){const i=y*w+x;if(!cur[i]&&(cur[i-1]||cur[i+1]||cur[i-w]||cur[i+w]))n2[i]=1}cur=n2}E.set(cur)}const Gp=G;{const G=E;
   const sxOf=x=>x<cx0?x-pw-8:x+pw+8,ring=[0,0,0,0],tex=[0,0,0,0];
   for(let y=0;y<h;y++)for(let x=2;x<w-2;x++){const i=y*w+x;if(G[i]){const j=y*w+sxOf(x);for(let q=0;q<3;q++)tex[q]+=P[j*4+q];tex[3]++}else if(A[i*4+3]>250&&(G[i-2]||G[i+2]||(y>1&&G[i-2*w])||(y<h-2&&G[i+2*w]))){for(let q=0;q<3;q++)ring[q]+=P[i*4+q];ring[3]++}}
   // copy cap texture from the same row beside the patch: first clean source (opaque, black cloth, outside the erase area)
   for(let y=0;y<h;y++)for(let x=0;x<w;x++){const i=y*w+x;if(!G[i])continue;for(const dx of[-(pw+24),pw+24,-(pw+60),pw+60,-(pw+100),pw+100]){const X=x+dx;if(X<0||X>=w)continue;const j=y*w+X;if(G[j]||P[j*4+3]<250||!black([P[j*4],P[j*4+1],P[j*4+2]]))continue;for(let q=0;q<3;q++)A[i*4+q]=P[j*4+q];G[i]=2;break}}
   // rows too narrow for a clean source (top rim, hidden by the band anyway): take the cleaned pixel 10 rows below
   for(let y=h-11;y>=0;y--)for(let x=0;x<w;x++){const i=y*w+x;if(G[i]!==1)continue;for(let q=0;q<3;q++)A[i*4+q]=A[(i+10*w)*4+q];G[i]=2}}
   for(let y=top;y<top+(p[3]-p[1]+3)*S2;y++)for(let x=Math.floor(pcx-pw*S2/2-3);x<pcx+pw*S2/2+3;x++){const sx=Math.round(pcx+(x-pcx)/S2),sy=Math.round(pcy+(y-top)/S2);if(sx<0||sy<0||sx>=w||sy>=h||!G[sy*w+sx])continue;const i=y*w+x,j=sy*w+sx;for(let q=0;q<3;q++)A[i*4+q]=P[j*4+q]}
   console.log('hat patch',p,'-> top',top,'scale',S2)}
  await save(slot,O+`denim_front_${n}.png`);console.log(n,'ok')}
 // ---- cups: keep the denim pad outline, fill it with the baseball at the registered position
 for(const n of['cup_L','cup_R']){const slot=await rd(D+`rive_crop/denim_front_${n}.png`),full=await rd(D+`front/${n}.png`),a=bb(full),b=bb(slot),ox=a[0]-b[0],oy=a[1]-b[1];
  const ok=new Uint8Array(slot.w*slot.h);for(let y=0;y<slot.h;y++)for(let x=0;x<slot.w;x++){const i=y*slot.w+x;if(!slot.d[i*4+3])continue;const c=samp(S,...toSrc(x+ox,y+oy));for(let q=0;q<3;q++)slot.d[i*4+q]=c[q];ok[i]=bg(c)?0:1}
  const w=slot.w,h=slot.h,er=ok.slice();for(let i=w;i<w*(h-1);i++)if(ok[i]&&(!ok[i-1]||!ok[i+1]||!ok[i-w]||!ok[i+w]))er[i]=0;fillHoles(slot,er);await save(slot,O+`denim_front_${n}.png`);console.log(n,'ok')}
 // ---- horns into the ear slots: cut each horn (cream tip + red felt) down to where it meets the headband, fit into the slot bottom-anchored
 for(const[n,x0,x1]of[['ear_L',250,560],['ear_R',670,980]]){const s0=await rd(D+`rive_crop/denim_front_${n}.png`),out={w:s0.w,h:s0.h,d:Buffer.alloc(s0.w*s0.h*4)};
  const px=(x,y)=>{const i=(y*S.w+x)*4;return[S.d[i],S.d[i+1],S.d[i+2]]};
  // per column: the horn reaches down to its last red pixel (below that is the cream headband)
  const last=new Int32Array(S.w).fill(-1),first=new Int32Array(S.w).fill(-1);
  for(let x=x0;x<x1;x++){for(let y=40;y<360;y++)if(red(px(x,y)))last[x]=y;if(last[x]<0)continue;for(let y=40;y<=last[x];y++)if(!bg(px(x,y))){first[x]=y;break}}
  let m=[1e9,1e9,-1,-1];for(let x=x0;x<x1;x++)if(last[x]>0){m=[Math.min(m[0],x),Math.min(m[1],first[x]),Math.max(m[2],x),Math.max(m[3],last[x])]}
  const al=c=>Math.max(0,Math.min(1,(246-Math.min(...c))/16));
  // horn bottom must sit 'BASE' px above the slot bottom: that strip is where the bunny ear met the band (band piece drawn in the slot)
  const kx=Math.min(1/k,(s0.w-4)/(m[2]-m[0]),(s0.h-4)/(m[3]-m[1])),ox=(s0.w-(m[2]-m[0])*kx)/2,oy=s0.h-2-(m[3]-m[1])*kx;console.log(n,'horn src bbox',m,'scale',kx.toFixed(3));
  for(let y=0;y<out.h;y++)for(let x=0;x<out.w;x++){const X=m[0]+(x-ox)/kx,Y=m[1]+(y-oy)/kx,xi=Math.round(X);if(xi<x0||xi>=x1||last[xi]<0||Y>last[xi]+.5||Y<30)continue;const c=samp(S,X,Y),a=al(c),i=(y*out.w+x)*4;if(a<=0)continue;for(let q=0;q<3;q++)out.d[i+q]=Math.max(0,Math.min(255,(c[q]-253*(1-a))/Math.max(a,.15)));out.d[i+3]=a*255}
  // solid inside: anything not reachable from the border through clear pixels is opaque
  {const w=out.w,h=out.h,vis=new Uint8Array(w*h),st=[];for(let x=0;x<w;x++)st.push(x);for(let y=0;y<h;y++)st.push(y*w,y*w+w-1);while(st.length){const i=st.pop();if(vis[i]||out.d[i*4+3]>120)continue;vis[i]=1;const x=i%w;if(x>0)st.push(i-1);if(x<w-1)st.push(i+1);if(i>=w)st.push(i-w);if(i<w*(h-1))st.push(i+w)}for(let i=0;i<w*h;i++)if(!vis[i]&&out.d[i*4+3]<255){const c=samp(S,m[0]+(i%w-ox)/kx,m[1]+(Math.floor(i/w)-oy)/kx);for(let q=0;q<3;q++)out.d[i*4+q]=c[q];out.d[i*4+3]=255}}
  await save(out,O+`denim_front_${n}.png`)}
 // ---- headphones without the see-through notch (must be in every skin folder)
 execFileSync(process.execPath,['scripts/fix-headphones.js',O+'denim_front_headphones.png'],{stdio:'inherit'});console.log('headphones ok');
})();

import * as T from 'three';
const {sin,cos,PI}=Math;
const black=0x241932, milk=0xfff3ca;

// Paint one half of a swallowtail. Both sides of the same curved wing carry the veins.
function wingMap(){
  const c=document.createElement('canvas');c.width=c.height=512;
  const ctx=c.getContext('2d');
  function dot(x,y,r,color){
    ctx.fillStyle=color;ctx.beginPath();ctx.arc(x,y,r,0,2*PI);ctx.fill();
  }
  function lobe(outline,rays,colors){
    const path=new Path2D(outline);
    ctx.save();ctx.clip(path);
    const wash=ctx.createRadialGradient(24,245,4,24,245,443);
    colors.forEach((col,i)=>wash.addColorStop(i/(colors.length-1),col));
    ctx.fillStyle=wash;ctx.fillRect(0,0,512,512);
    for(const [x,y] of rays){
      ctx.beginPath();ctx.moveTo(18,240);
      ctx.quadraticCurveTo(x*.58,234+(y-240)*.23,x,y);
      ctx.lineWidth=5;ctx.strokeStyle='#142855be';ctx.stroke();
    }
    ctx.lineWidth=46;ctx.strokeStyle='#142144';ctx.stroke(path);
    ctx.lineWidth=5;ctx.strokeStyle='#f9cb76';ctx.stroke(path);
    ctx.restore();
  }
  lobe('M10 217 Q182 161 365 242 C399 309 337 375 283 382 Q241 389 220 473 Q204 512 189 464 L176 417 C77 433 35 358 10 217Z',
    [[75,392],[165,424],[215,461],[245,397],[289,392],[345,346],[390,295]],['#182957','#28dcc4','#127cad','#141c3c']);
  lobe('M10 237 C104 122 247 18 455 12 Q505 7 474 94 Q460 149 405 168 Q407 204 352 222 Q335 260 279 261 Q184 301 10 253Z',
    [[152,95],[254,38],[370,17],[467,55],[453,130],[403,183],[333,243],[222,286]],['#18193b','#1e77d5','#45daff','#1371ce','#16183f']);
  for(const [x,y] of [[448,50],[431,112],[378,151],[357,191],[308,223],[253,246],[110,378],[157,395],[300,350]])dot(x,y,7,milk);
  for(const [x,y,r] of [[223,340,36],[344,101,28]]){
    dot(x,y,r,black);dot(x,y,r*.79,'#ffad36');dot(x,y,r*.49,'#342046');dot(x-4,y-4,5,milk);
  }
  const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;return map;
}

export function wildlife(scene){
  const root=new T.Object3D(),brush=new T.Object3D(),color=new T.Color();
  const axis=new T.Vector3(0,1,0),dir=new T.Vector3();
  const batches=[];
  function batch(geo,mat,n){
    const m=new T.InstancedMesh(geo,mat,n);
    m.count=0;m.frustumCulled=false;scene.add(m);batches.push(m);return m;
  }
  const shell=new T.MeshPhongMaterial({shininess:19,specular:0x292031});
  const balls=batch(new T.SphereGeometry(1,12,9),shell,300);
  const sticks=batch(new T.CylinderGeometry(.72,1,1,7),shell,200);
  const foil=new T.PlaneGeometry(2.15,2.45,10,6);
  const attr=foil.attributes.position;
  for(let i=0;i<attr.count;i++){
    const x=attr.getX(i)+1.075,z=-attr.getY(i);
    attr.setXYZ(i,x,.18*sin(x*1.55)-.08*z*z,z);
  }
  const wings=batch(foil,new T.MeshBasicMaterial({map:wingMap(),alphaTest:.42,side:T.DoubleSide}),6);
  const floor=batch(new T.CircleGeometry(1,24).rotateX(-PI/2),
    new T.MeshBasicMaterial({color:0x182f24,transparent:true,opacity:.22,depthWrite:false}),8);
  function put(m,c){
    brush.updateMatrix();m.setMatrixAt(m.count,brush.matrix.premultiply(root.matrix));
    if(c!==null)m.setColorAt(m.count,color.set(c));
    m.count++;
  }
  function ball(c,x,y,z,w,h=w,d=w,roll=0,pitch=0,yaw=0){
    brush.position.set(x,y,z);brush.scale.set(w,h,d);brush.rotation.set(pitch,yaw,roll,'YXZ');put(balls,c);
  }
  function rod(c,x,y,z,u,v,w,r){
    dir.set(u-x,v-y,w-z);
    brush.position.set((x+u)/2,(y+v)/2,(z+w)/2);
    brush.scale.set(r,dir.length()+r*.4,r);
    brush.quaternion.setFromUnitVectors(axis,dir.normalize());put(sticks,c);
  }
  function start(x,y,z,a,s=1){
    root.position.set(x,y,z);root.rotation.set(0,a,0);root.scale.setScalar(s);root.updateMatrix();
  }
  function shadow(w,h,d){
    brush.position.set(0,h,0);brush.rotation.set(0,0,0);brush.scale.set(w,1,d);put(floor,null);
  }
  let time;
  function ant(e){
    const {p,a,stun,stride}=e;
    start(p.x,0,p.z,a);
    shadow(1.07,.042,1.62);
    const phase=stun>0?0:stride*1.9, h=.84+.036*sin(phase*2);
    const copper=stun>0?0x806087:0xc85029;
    ball(0x672737,0,h+.12,1.09,.67,.61,.98,0,-.16);
    ball(0x81303a,0,h,.42,.29,.32,.46);
    ball(copper,0,h,0,.48,.49,.6);
    ball(copper,0,h+.04,-.92,.63,.55,.57);
    for(const s of [-1,1]){
      // Alternating tripod gait. The middle foot moves with the opposite pair.
      for(let i=-1;i<=1;i++){
        const k=phase+(i===0?-s:s)*PI/2;
        const knee=1.1+.08*cos(k),foot=.055+(stun>0?0:.24*Math.max(0,sin(k)));
        const z=i*1.22+.32*cos(k),x=s*(1.17+(i===0?.36:0));
        rod(0x732632,s*.29,h,i*.18,s*.96,knee,i*.65,.103);
        ball(0x522036,s*.96,knee,i*.65,.096);
        rod(0x462139,s*.96,knee,i*.65,x,foot,z,.084);
        rod(black,x,foot,z,x+s*.18,foot,z-.18,.046);
      }
      ball(black,s*.44,h+.16,-1.26,.162,.204,.13);
      ball(milk,s*.46,h+.23,-1.36,.044);
      rod(0x572536,s*.28,h-.19,-1.27,s*.37,h-.25,-1.56,.098);
      rod(0x572536,s*.37,h-.25,-1.56,s*.16,h-.29,-1.73,.074);
      const u=s*(.77+.14*sin(time*3+s));
      rod(black,s*.21,h+.43,-1.06,s*.44,h+.94,-1.16,.034);
      rod(black,s*.44,h+.94,-1.16,u,h+.83,-1.72,.03);
      ball(0xf69949,u,h+.83,-1.72,.061);
    }
  }
  function frog(f,x,z){
    const t=time+f.x, hop=.54*Math.max(0,sin(t*1.8))**4;
    const blink=1-.96*Math.max(0,cos(t*1.53))**160;
    start(f.x,0,f.z,Math.atan2(f.x-x,f.z-z));shadow(1.64,.125,1.23);
    const h=1+hop;
    ball(0x54ad4c,0,h,.25,1.34,.86,1.37);
    ball(0xffe9a8,0,h-.22,-.49,1.15,.62+.047*sin(t*3),1);
    ball(0x388640,0,h+.11,-.67,1.25,.31,1.02);
    ball(0x7bc642,0,h+.37,-.58,1.33,.62,1.08);
    for(const s of [-1,1]){
      ball(0x439739,s*1.25,h-.3,.52,.69,.52,1.04,s*.23);
      ball(0x9dcc48,s*1.35,h-.57,.54,.39,.33,1.14,0,-.17);
      ball(0x5cb143,s*.87,h-.4,-.81,.25,.51,.28,-s*.44,.35);
      ball(0x74b93d,s*1.02,h-.7,-.96,.19,.22,.21);
      ball(0x90b93d,s*1.1,h-.795,-1.15,.225,.09,.23);
      for(let j=-1;j<=1;j++){
        const u=s*(1.13+j*.25),v=-1.54+.09*j*j;
        rod(0x90b93d,s*1.08,h-.79,-1,u,h-.84,v,.069);
        ball(0xf2ae35,u,h-.84,v,.11,.063,.12);
      }
      ball(0x70b63a,s*.77,h+.78,-.72,.52,.55,.48);
      ball(0xeeb63a,s*.75,h+.84,-1.02,.4,.398*blink,.26);
      ball(0x1b2631,s*.75,h+.84,-1.16,.33,.237*blink,.19);
      if(blink>.35)ball(0xfff8da,s*.68,h+.94,-1.31,.071);
      ball(0x38592c,s*.31,h+.47,-1.6,.047,.037,.054);
      for(let k=0;k<4;k++)ball(0xbfe353,s*(.68+.135*k),h+.35+.08*sin(k*3),-1.5+.14*k,.065);
    }
  }
  function butterfly(x,y,z,a,s){
    start(x,y,z,a,s);
    const phase=time*4.35+a;
    root.rotation.x=.15*sin(phase*.46)+.17;
    root.rotation.z=.14*sin(phase*.53);
    root.updateMatrix();
    ball(black,0,0,.22,.113,.11,.57);
    ball(0x173650,0,0,-.18,.17,.15,.31);
    ball(black,0,.036,-.46,.145);
    for(const sign of [-1,1]){
      rod(black,sign*.06,.06,-.51,sign*.32,.36,-.83,.019);
      ball(0xffbc49,sign*.32,.36,-.83,.042);
      brush.position.set(.075*sign,0,0);
      brush.rotation.set(0,0,sign*(.39+.75*sin(phase)));
      brush.scale.set(sign,1,1);put(wings,null);
    }
  }
  return {ant,frog,butterfly,begin(t){time=t;for(const m of batches)m.count=0;},
    finish(){for(const m of batches){m.instanceMatrix.needsUpdate=true;if(m.instanceColor)m.instanceColor.needsUpdate=true;}}};
}

import * as T from 'three';

const {sin,cos,PI}=Math;
const V=T.Vector3;
const ivory=0xffe0a6, dark=0x302537;
const sides=24, steps=54;

// Each section describes the spine height, distance back, width and depth.
// Profiles run from tail tip to skull. The belly follows the turn up the throat.
const longBack=[
  [1.32,6,.016,.02],[1.44,5,.15,.14],[1.75,3.5,.34,.32],[1.92,2,.67,.65],
  [1.86,1.02,1.02,1.07],[1.78,0,1.12,1.18],[1.86,-1,.94,.99],
  [2.35,-1.73,.63,.71],[3.13,-2.01,.48,.54],[4.2,-2.07,.39,.46],
  [5.2,-2.28,.34,.38],[5.79,-2.62,.31,.34],[5.89,-2.94,.24,.25]
];
const hunterBack=[
  [1.38,5.6,.015,.02],[1.62,4.7,.16,.15],[1.99,3.35,.34,.37],[2.12,2,.56,.59],
  [2.03,.87,.91,.91],[1.96,0,1.02,1.08],[2.01,-.85,.85,.89],
  [2.25,-1.48,.62,.64],[2.7,-1.82,.53,.6],[2.98,-2.25,.51,.55]
];

function skin(scene,hunter,baby,material){
  const rows=hunter?hunterBack:longBack;
  const curve=new T.CatmullRomCurve3(rows.map(([h,z])=>new V(0,baby&&h>2?2+(h-2)*.72:h,z)) ,false,'catmullrom');
  const radius=new T.CatmullRomCurve3(rows.map(([, ,w,d])=>new V(w,d,0)),false,'catmullrom');
  const geometry=new T.BufferGeometry(),indices=[],uv=[];
  const rings=curve.getPoints(steps), sizes=radius.getPoints(steps);
  const coords=new T.BufferAttribute(new Float32Array((steps+1)*sides*3),3);
  const colours=new T.BufferAttribute(new Float32Array(coords.array.length),3);
  for(let i=0;i<=steps;i++)for(let j=0;j<sides;j++){
    const k=i*sides+j,n=i*sides+(j+1)%sides;
    if(i<steps)indices.push(k,k+sides,n,n,k+sides,n+sides);
    uv.push(4*i/steps,sin(j*2*PI/sides));
  }
  geometry.setIndex(indices);
  geometry.setAttribute('position',coords);
  geometry.setAttribute('color',colours);
  geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  const mesh=new T.Mesh(geometry,material);
  mesh.frustumCulled=false;
  scene.add(mesh);
  const spine=rings.map(v=>v.clone());
  const tangent=new V(),side=new V(),up=new V();
  const cream=new T.Color(ivory),pigment=new T.Color();
  let last;
  function flex(time,step,c,walk){
    const breathe=sin(time*2.35);
    for(let i=0;i<=steps;i++){
      const f=i/steps,tip=Math.max(0,(f-.59)/.41),tail=Math.max(0,1-f/.34);
      const p=spine[i].copy(rings[i]);
      p.x=tail*tail*1.12*sin(time*1.45+f*7)+tip*tip*.34*sin(time*1.08);
      p.y+=tip*.11*cos(time*1.47)+.047*walk*sin(step*2)+tail*.14*cos(time*1.5);
      p.z+=tip*.09*breathe;
    }
    for(let i=0;i<=steps;i++){
      const f=i/steps,p=spine[i];
      tangent.subVectors(spine[Math.min(steps,i+1)],spine[Math.max(0,i-1)]).normalize();
      up.set(0,-tangent.z,tangent.y).normalize();
      side.crossVectors(tangent,up).normalize();
      const size=sizes[i],w=size.x*(1+.015*breathe),h=size.y;
      for(let j=0;j<sides;j++){
        const a=j*PI*2/sides,u=cos(a)*w,v=sin(a)*h,k=i*sides+j;
        coords.setXYZ(k,p.x+side.x*u,p.y+side.y*u+up.y*v,p.z+side.z*u+up.z*v);
        if(c===last)continue;
        const back=sin(a),stripe=sin(f*94+back*2.9);
        pigment.set(c).multiplyScalar(.87+.12*back+.07*cos(a*3));
        if(back>.12 && stripe>.12)pigment.multiplyScalar(1-.32*stripe*back);
        if(back>-.24 && back<.42 && cos(f*141+back*3)>.64)pigment.lerp(cream,.26);
        pigment.lerp(cream,T.MathUtils.smoothstep(-back,.38,.67));
        colours.setXYZ(k,pigment.r,pigment.g,pigment.b);
      }
    }
    coords.needsUpdate=true;
    if(last!==c)colours.needsUpdate=true;
    last=c;
    geometry.computeVertexNormals();
    return spine[steps];
  }
  return {mesh,flex,spine};
}

export function herd(scene){
  // Pale irregular scale edges; mapped along the moving spine so the markings stay put.
  const hide=document.createElement('canvas');
  hide.width=hide.height=256;
  const paint=hide.getContext('2d');
  paint.fillStyle='#ccc';paint.fillRect(0,0,256,256);
  for(let j=0;j<32;j++)for(let i=0;i<32;i++){
    const x=i*8+(j%2)*4,y=j*8;
    paint.fillStyle='rgb('+[1,1,1].map(()=>236+Math.round(17*sin(i*71+j*157))).join(',')+')';
    for(const u of x===0?[0,256]:[x])for(const v of y===0?[0,256]:[y]){
      paint.beginPath();paint.ellipse(u,v,4.15,3.84,.27*sin(i+j),0,2*PI);paint.fill();
    }
  }
  const scales=new T.CanvasTexture(hide);
  scales.wrapS=scales.wrapT=T.RepeatWrapping;
  const mat=new T.MeshLambertMaterial({vertexColors:true,map:scales});
  const bodies=[];
  const parts=new T.InstancedMesh(new T.SphereGeometry(1,16,12),new T.MeshLambertMaterial(),540);
  const ridges=new T.InstancedMesh(new T.ConeGeometry(1,1,10),new T.MeshLambertMaterial(),140);
  const canvas=document.createElement('canvas');canvas.width=canvas.height=96;
  const ctx=canvas.getContext('2d'),wash=ctx.createRadialGradient(48,48,0,48,48,48);
  wash.addColorStop(0,'#ffffffef');wash.addColorStop(.6,'#ffffff80');wash.addColorStop(1,'#ffffff00');
  ctx.fillStyle=wash;ctx.fillRect(0,0,96,96);
  const shade=new T.InstancedMesh(new T.PlaneGeometry(2,2).rotateX(-PI/2),
    new T.MeshBasicMaterial({map:new T.CanvasTexture(canvas),color:0x253028,transparent:true,opacity:.64,depthWrite:false}),48);
  const legProfile=[[0,.045],[.62,.055],[.96,.13],[1,.21],[.9,.32],[.79,.52],[.84,.75],[.97,.92],[1.1,1.17],[1.22,1.48],[1.12,1.76],[.75,1.95],[0,2.04]];
  const legs=new T.InstancedMesh(new T.LatheGeometry(legProfile.map(([r,y])=>new T.Vector2(r,y)),18),parts.material,32);
  const batches=[parts,ridges,shade,legs];
  for(const m of batches){m.frustumCulled=false;scene.add(m);}
  const base=new T.Object3D(),brush=new T.Object3D(),head=new T.Object3D();
  const color=new T.Color();
  let frame,index,parent;
  function piece(c,x,y,z,w,h,d,rx=0,ry=0,rz=0,m=parts){
    brush.position.set(x,y,z);brush.scale.set(w,h,d);brush.rotation.set(rx,ry,rz,'YXZ');
    brush.updateMatrix();
    m.setMatrixAt(m.count,brush.matrix.premultiply(parent));
    if(m!==shade)m.setColorAt(m.count,color.set(c));
    m.count++;
  }
  function draw(p,a,c,long,step,scale,baby=false){
    const id=index++,time=frame+id*1.79, walk=baby||step===0?0:1;
    const body=bodies[id]??=skin(scene,!long,baby,mat);
    const {mesh,spine}=body;
    mesh.visible=true;
    base.position.set(p.x,0,p.z);base.rotation.y=a;base.scale.setScalar(scale);base.updateMatrix();
    parent=base.matrix;
    mesh.matrixAutoUpdate=false;mesh.matrix.copy(parent);mesh.matrixWorldNeedsUpdate=true;
    const tip=body.flex(time,step,c,walk);
    const accent=color.set(c).multiplyScalar(.49).getHex();
    piece(0,0,.076,0,2.16,1,3.15,0,0,0,shade);
    // Paired legs alternate on the diagonal. Keep the toes on the ground during stance.
    for(const s of [-1,1])for(const end of [-1,1]){
      const swing=walk*sin(step+(s*end===1?0:PI)),lift=.23*Math.max(0,swing);
      const x=s*(long?.68:.8),z=(long?end*.99:.42)+walk*cos(step)*s*end*.42;
      if(!long&&end<0){
        piece(c,x*.88,1.91,-1.26,.19,.44,.22,.39);
        piece(c,x*.88,1.63,-1.52,.16,.17,.36,-.26);
        continue;
      }
      const lean=((long?end*.87:.21)-z)*.62;
      piece(c,x,lift,z,.39,1-lift*.32,.46,lean,0,0,legs);
      for(let k=-1;k<=1;k++)piece(ivory,x+k*.185,.14+lift,z-.42+.07*Math.abs(k),.113,.124,long?.142:.23);
      piece(0,x,.079,z,.64,1,.75,0,0,0,shade);
    }
    for(let i=11;i<29;i+=3){
      const v=spine[i],r=.075+(i-11)*.008;
      piece(accent,v.x,v.y+.16+(i-11)*.062,v.z,r,.38,r*1.48,.36,0,0,ridges);
    }
    head.position.copy(tip);head.position.z-=.24;
    head.rotation.set(.05*sin(time*1.9),.19*sin(time*.93),.085*cos(time*1.33),'YXZ');
    head.scale.setScalar(baby?1.04:long?.82:1.05);
    head.updateMatrix();parent=head.matrix.premultiply(base.matrix);
    const skull=long?.84:.79;
    piece(c,0,0,0,skull,.71,.9);
    piece(ivory,0,-.325,-.55,.64,.32,.713);
    piece(dark,0,-.256,-.606,.641,.138,.728);
    piece(c,0,-.036,-.612,.665,.383,.76);
    const blink=1-.965*Math.pow(Math.max(0,cos(time*1.74)),180);
    for(const s of [-1,1]){
      piece(c,s*.48,.219,-.413,.322,.35,.33);
      piece(long?c:accent,s*.481,.424,-.506,.209,.089,.147,0,0,s*(long?-.2:.37));
      const e=baby?.215:.18;
      piece(0x734022,s*.513,.206,-.665,e,e*1.11*blink,e*.7);
      if(blink>.24){
        piece(0x221b23,s*.495,.215,-.714,e*.8,e*.95*blink,e*.61);
        piece(0xfffdef,s*.49-.045,.21+.055*blink,-.71-e*.61,.041,.041,.024);
        piece(0xffda92,s*.51+.037,.21-.056*blink,-.7-e*.61,.021,.021,.019);
      }
      piece(accent,s*.243,.105,-1.273,.09,.055,.062,.24,0,-s*.23);
      for(let k=0;k<3;k++)piece(ivory,s*(.39+k*.073),-.052+.032*(k%2),-1.211+k*.073,.035,.03,.031);
      if(!long)for(let k=0;k<3;k++)piece(ivory,s*(.17+k*.165),-.292,-1.285+k*k*.045,.07,.196,.071,PI,0,0,ridges);
    }
    for(let k=-1;k<=1;k++)piece(accent,k*.23,.644-.08*Math.abs(k),.115,.105,.132,.23);
  }
  return {
    draw,
    start(t){index=0;frame=t;for(const m of batches)m.count=0;},
    finish(){
      for(let i=index;i<bodies.length;i++)bodies[i].mesh.visible=false;
      for(const m of batches){m.instanceMatrix.needsUpdate=true;if(m.instanceColor)m.instanceColor.needsUpdate=true;}
    }
  };
}

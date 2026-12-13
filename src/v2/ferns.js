import * as T from 'three';
const {sin,cos,PI}=Math;

// A bowed midrib and two staggered rows of leaflets. Reuse the same frond
// at two scales for the ground ferns and the crowns of the tree ferns.
function frond(divided){
  const pts=[],cols=[],idx=[],tint=new T.Color();
  function point(x,y,z,value){
    pts.push(x,y,z);tint.setScalar(value).toArray(cols,cols.length);
  }
  const y=t=>1.58*t-1.41*t*t;
  function strip(at,steps=8){
    const start=pts.length/3;
    for(let i=0;i<=steps;i++){
      at(i/steps);
      if(i===0)continue;
      const n=start+i*3;
      for(let j=0;j<2;j++)idx.push(n+j-3,n+j,n+j+1,n+j-3,n+j+1,n+j-2);
    }
  }
  strip(t=>{
    const w=divided?.011*(1-t*.75):.205*sin(PI*t)**.68;
    point(-w,y(t)-w*.32,t,.52+.4*t);
    point(0,y(t),t,.94+.37*t);
    point(w,y(t)-w*.32,t,.63+.38*t);
  });
  if(divided)for(let i=0;i<12;i++)for(const side of [-1,1]){
    const t=.09+i*.072+side*.009;
    const size=.053+.16*sin(t*PI)**.67;
    strip(u=>{
      const x=side*size*u,z=t+(.14-.07*t)*u;
      const h=y(t)+.032*sin(u*PI)-.066*u*u;
      const w=.035*sin(u*PI)**.75,light=.53+.39*t+.13*u;
      point(x,h-.013,z-w,light);point(x,h,z,light+.23);point(x,h-.013,z+w,light);
    },3);
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(pts,3));
  g.setAttribute('color',new T.Float32BufferAttribute(cols,3));
  g.setIndex(idx);g.computeVertexNormals();
  return g;
}

export function ferns(scene){
  const breeze={value:0};
  const mat=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});
  mat.onBeforeCompile=shader=>{
    shader.uniforms.uBreeze=breeze;
    shader.vertexShader='uniform float uBreeze;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      float gust = sin(uBreeze*1.7+instanceMatrix[3].x*.51+instanceMatrix[3].z*.27);
      transformed.y+=position.z*position.z*.044*gust;
    `);
  };
  const fern=new T.InstancedMesh(frond(true),mat,720);
  const leaf=new T.InstancedMesh(frond(false),mat,2100);
  fern.count=leaf.count=0;scene.add(fern,leaf);
  const b=new T.Object3D(),colour=new T.Color();
  function plant(x,h,z,size,canopy,split){
    const n=canopy?12:split?6:5;
    for(let i=0;i<n;i++){
      const a=i*2.4+x+z;
      const length=size*(.86+.18*sin(7*a));
      const m=split && (!canopy||i<8)?fern:leaf;
      b.position.set(x,h,z);
      b.rotation.set((canopy?.28:-.29)+.32*cos(a*5),a,.065*sin(a),'YXZ');
      b.scale.set(length,length*.82,length);b.updateMatrix();
      m.setMatrixAt(m.count,b.matrix);
      const green=canopy?[0x107456,0x278b56,0x46953d]:[0x29874d,0x64ab43,0x91c83e];
      m.setColorAt(m.count++,colour.set(green[i%3]));
    }
  }
  return {plant,update(t){breeze.value=t;}};
}

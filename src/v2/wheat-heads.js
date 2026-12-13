import * as T from 'three';
import {makeToon} from './toon.js';

// Eight bent stems per tuft. Only the small patch around the sunset camera
// uses individual kernels and awns. Reuse one mesh across the entire patch.
export function makeWheatHeads(){
  const positions=[],colors=[];
  const point=(p,c)=>{positions.push(p.x,p.y,p.z);colors.push(c.r,c.g,c.b);};
  function tri(a,b,c,tint){point(a,tint);point(b,tint);point(c,tint);}
  const v=(x,y,z)=>new T.Vector3(x,y,z);
  const gold=new T.Color(0xf6be58),straw=new T.Color(0xd2a03e),sun=new T.Color(0xffdf84);
  for(let i=0;i<8;i++){
    const a=2.4*i,dx=Math.sin(a),dz=Math.cos(a);
    const start=v(.135*dx,0,.135*dz),h=.73+.15*(.5+.5*Math.sin(i*12.1));
    const top=v(.23*dx,h,.23*dz);
    const side=v(dz,0,-dx),out=v(dx,0,dz);
    const at=(p,w,d,y)=>p.clone().addScaledVector(side,w).addScaledVector(out,d).add(v(0,y,0));
    const edge=at(start,.008,0,0),tip=at(top,.005,0,0);
    tri(start,edge,top,straw);tri(top,edge,tip,straw);
    tri(start,at(start,0,.008,0),top,straw);tri(top,at(start,0,.008,0),at(top,0,.005,0),straw);
    for(const s of [-1,1]){
      const root=start.clone().lerp(top,.52+s*.13);
      const b=at(root,.012,s*.094,.14),c=at(root,-.012,s*.094,.14);
      tri(root,b,c,straw);tri(b,c,at(root,.04,s*.23,.115),gold);
    }
    const lean=.025+.048*(i%3)/2;
    for(let j=0;j<13;j++){
      const s=j%2?1:-1,u=j/13;
      const p=at(top,0,u*lean,u*.112);
      const w=(1-.48*u*u)*.016;
      const l=at(p,s*w,.005,.014),r=at(p,s*.004,-.009,.013);
      const ridge=at(p,s*.006,.014,.012),end=at(p,s*w*.86,.013,.028);
      tri(p,l,r,straw);tri(p,l,ridge,gold);tri(r,l,end,gold);tri(ridge,l,end,sun);
      tri(ridge,r,end,straw);tri(p,r,ridge,gold);
      tri(end,at(end,-s*.002,.002,0),at(end,s*.018,.033,.053),sun);
    }
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));geo.computeVertexNormals();
  const mat=makeToon({kind:'color',sway:true,weather:false});
  mat.vertexColors=true;mat.defines.SV_EARS='';
  return {geo,mat};
}

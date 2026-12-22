import {trophyData} from './trophy-data.mjs?v=11';
const trim={
 gold:{color:0xf6b848,metalness:.67,roughness:.27,emissive:0x8c4008,emissiveIntensity:.1},
 trim:{color:0xffe399,metalness:.62,roughness:.22,emissive:0x97531e,emissiveIntensity:.13},
 obsidian:{color:0x171f39,metalness:.26,roughness:.38},
 enamel:{color:0x2163ba,metalness:.47,roughness:.19,emissive:0x1764b6,emissiveIntensity:.11}
};
export function buildLeagueTrophy(T){
 const g=new T.Group();g.name='blender-league-trophy';
 for(const [key,[p,n,idx]] of Object.entries(trophyData)){
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(p,3));
  geo.setAttribute('normal',new T.Float32BufferAttribute(n,3));
  geo.setIndex(idx);geo.computeBoundingSphere();
  const enamel=key==='enamel',black=key==='obsidian';
  const m=new T.Mesh(geo,new T.MeshPhysicalMaterial({
   ...trim[key],clearcoat:enamel?.84:black?.30:.42,clearcoatRoughness:enamel?.08:.23,
   envMapIntensity:black?.67:1.14
  }));
  m.name='trophy-'+key;g.add(m);
 }
 return g;
}

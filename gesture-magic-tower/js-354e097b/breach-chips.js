// Flat, matte geometric chips for barrier contact, never 3D models.
const PALETTES={
  goblin:['#b3d67a','#7eab4c','#537a35','#405a2e','#c6df89'],
  frostGoblin:['#d7eee1','#9dc3ae','#67947e','#426757'],
  wolf:['#b2a1a7','#76617c','#54495d','#d2b9a4'],
  plant:['#c1df7d','#77934c','#477451','#7ea8a3'],
  lava:['#ffb779','#d07150','#8a5144','#544455'],
  frost:['#e1f9ff','#b4dff0','#77aecd','#55789d'],
  storm:['#c4ebf8','#7aaaca','#bf9866','#757a9e','#c9b58a'],
  eclipse:['#e0b6ee','#a379c5','#774e9e','#53516e'],
};
const SHAPES=[
  'polygon(4% 23%, 67% 3%, 96% 32%, 87% 84%, 24% 94%)',
  'polygon(8% 7%, 79% 1%, 96% 73%, 33% 98%, 2% 74%)',
  'polygon(21% 2%, 98% 24%, 72% 97%, 6% 79%)',
  'polygon(13% 12%, 88% 10%, 97% 90%, 20% 98%)',
  'polygon(40% 2%, 95% 55%, 64% 97%, 8% 77%, 2% 35%)',
];
export function breachPalette(type) {
  if(type==='frost_goblin')return PALETTES.frostGoblin;
  if(/^(grunt|runner|boss_goblin$|boss$)/.test(type))return PALETTES.goblin;
  if(type==='plant')return PALETTES.plant;
  if(/wolf|forest/.test(type)&&!/^frost/.test(type))return PALETTES.wolf;
  if(/brute|lava|volcano/.test(type))return PALETTES.lava;
  if(/frost/.test(type))return PALETTES.frost;
  if(/storm/.test(type))return PALETTES.storm;
  if(/eclipse/.test(type))return PALETTES.eclipse;
  return PALETTES.goblin;
}
export function buildBreachChips(type, scale=1, reduced=false, random=Math.random) {
  const colors=breachPalette(type);
  const factor=Math.max(.75,Math.min(1.5,scale));
  return Array.from({length:reduced?7:19},(_,i)=>{
    const a=(i+.6*random())*(Math.PI*2)/(reduced?7:19);
    const reach=(27+random()*65)*factor*(reduced?.53:1);
    const size=(i%4===0?9+random()*4:3+random()*5.5)*factor;
    return {
      color:colors[i%colors.length],shape:SHAPES[i%SHAPES.length],
      width:size,height:size*(.53+.56*random()),dx:Math.cos(a)*reach,dy:Math.sin(a)*reach*.66,
      spin:(random()-.5)*650, duration:(reduced?300:460)+random()*210,
    };
  });
}
export class BreachChipField {
  constructor(host) {
    this.host=host;
    this.live=new Map();
    this.layer=document.createElement('div');
    this.layer.id='barrier-shards';
    this.layer.setAttribute('aria-hidden','true');
    Object.assign(this.layer.style,{position:'fixed',inset:'0',pointerEvents:'none',overflow:'hidden',zIndex:'5'});
    this.host.append(this.layer);
  }
  clear() {
    for (const [chip,animation] of this.live){animation.cancel();chip.remove();}
    this.live.clear();
  }
  burst(pos,type,scale,reduced) {
    if(!pos||!Number.isFinite(pos.x)||!Number.isFinite(pos.y))return;
    for (const p of buildBreachChips(type,scale,reduced)) {
      if(this.live.size>=66) {
        const [old,anim]=this.live.entries().next().value;
        this.live.delete(old);anim.cancel();old.remove();
      }
      const chip=document.createElement('i');
      chip.className='barrier-shard';
      Object.assign(chip.style,{
        position:'absolute',display:'block',left:(pos.x-p.width*.5)+'px',top:(pos.y-p.height*.5)+'px',
        width:p.width+'px',height:p.height+'px',backgroundColor:p.color,clipPath:p.shape,opacity:'0',
      });
      this.layer.append(chip);
      if (typeof chip.animate!=='function'){chip.remove();continue;}
      const anime=chip.animate([
        {offset:0,opacity:0,transform:'translate(0,0) scale(.73)'},
        {offset:.12,opacity:.95,transform:`translate(${p.dx*.20}px,${p.dy*.26-4}px) scale(1)`},
        {offset:.74,opacity:.91,transform:`translate(${p.dx*.85}px,${p.dy*.9}px) rotate(${p.spin*.76}deg)`},
        {offset:1,opacity:0,transform:`translate(${p.dx}px,${p.dy+14}px) rotate(${p.spin}deg) scale(.54)`},
      ],{delay:245,duration:p.duration,fill:'none',easing:'ease-out'});
      this.live.set(chip,anime);
      anime.onfinish=anime.oncancel=()=>{this.live.delete(chip);chip.remove();};
    }
  }
}

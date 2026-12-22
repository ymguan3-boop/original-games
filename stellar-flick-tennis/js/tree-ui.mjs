import {STATS,RACKETS,SPECIAL_BOOKS,xpNeeded,racketMaxLevel} from './progression.mjs?v=98';

import {describeSkill,growthPreview,racketEffectLabel,racketPassiveLabel} from './skill-growth.mjs?v=98';
import {skillEnergyCost} from './engine.mjs?v=99';
const esc=value=>String(value??'').replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
const assets=(type,id)=>`assets/ui/${type}-${encodeURIComponent(id)}.webp${type==='skill'&&['starBloom','starEclipse','staminaHex'].includes(id)?'?v=54':''}`;
const picture=(type,id,extra='')=>`<img class="pt-art ${extra}" src="${assets(type,id)}" alt="" width="56" height="56" loading="lazy" decoding="async">`;
const enabled=value=>value?'':' disabled';
const cardColors={range:'#90deee',speed:'#aebfff',power:'#edba79',agility:'#8ae2bb',accuracy:'#f1c57c',stability:'#c6a9ff'};
const statGlyphs={range:'◎',speed:'≋',power:'✦',agility:'➤',accuracy:'⊙',stability:'◇'};
const noItems=text=>`<div class="pt-empty">${esc(text)}</div>`;
const section=(title,tag,content)=>`<section class="pt-area"><header class="pt-section"><h3>${esc(title)}</h3><span>${esc(tag)}</span></header>${content}</section>`;

export function renderPlayerTreeHTML(profile,{skills,skillSeries={},skillGroups=[],racketBook,emergencySkills}){
 const {level,points,xp,stats={},ranks={}}=profile;
 const xpMax=xpNeeded(level),xpPct=Math.min(100,Math.max(0,100*xp/xpMax||0));
 const learned=new Set(profile.ownedSkills??[]);
 const specials=Object.keys(SPECIAL_BOOKS).filter(id=>profile.specialBooks?.includes(id));
 const rackets=[...new Set(profile.owned??[])].filter(id=>Object.hasOwn(RACKETS,id));
 const configured=Array.isArray(profile.loadout)?profile.loadout:[];
 const statsHTML=Object.entries(STATS).map(([id,spec])=>{
  const value=stats[id]??0;
  return `<article class="pt-stat" style="--accent:${cardColors[id]}"><span class="pt-statGlyph" aria-hidden="true">${statGlyphs[id]}</span><div><h4>${esc(spec.name)}</h4><small>${esc(spec.desc)}</small><b>${value}/${spec.cap}</b></div><button type="button" class="pt-add" data-invest="stat:${id}" aria-label="提升${esc(spec.name)}"${enabled(points>0&&value<spec.cap)}>＋</button></article>`;
 }).join('');
 const specialsHTML=specials.map(id=>{
  const spec=emergencySkills[id],item=SPECIAL_BOOKS[id],slot=configured.indexOf(id);
  return `<article class="pt-item pt-book">
  ${picture('book',id)}<div><span class="pt-label">已學秘傳${slot>=0?` · 欄位 ${slot+1}`:''}</span><h4>${esc(item.name)}</h4><small>每局 ${spec.uses} 次 · 首次回擊才扣全部星能</small><small>${esc(spec.desc)}</small><span class="pt-note">固定效果，不需配點</span></div></article>`;
 }).join('');
 const racketsHTML=rackets.map(id=>{
  const racket=RACKETS[id],serve=racketBook[racket.skill],mastery=profile.mastery?.[id],current=profile.equipped===id;
  return `<article class="pt-item pt-racket">
  ${picture('racket',id,'pt-racketArt')}<div><span class="pt-label">${current?'裝備中':'已持有'} · 熟練 Lv.${mastery?.level??1}/${racketMaxLevel(id)}</span><h4>${esc(racket.name)}</h4><small>專屬發球：${esc(serve.name)} · ${serve.cost} 星能</small>${racketEffectLabel(racket.skill)?`<small>${esc(racketEffectLabel(racket.skill,mastery?.stats.power))}</small>${growthPreview(racket.skill,serve,mastery?.stats.power)&&racket.skill!=="racketSouthernCross"?`<small>${esc(growthPreview(racket.skill,serve,mastery?.stats.power))}</small>`:""}`:''}${racketPassiveLabel(id,mastery?.level)?`<small>被動：${esc(racketPassiveLabel(id,mastery?.level))}</small>`:''}<button type="button" class="pt-master" data-open-mastery="${esc(id)}" aria-label="${esc(racket.name)}球拍熟練度">熟練度配點 · ${mastery?.points??0} 點</button></div></article>`;
 }).join('');
 const skillCard=id=>{
  const spec=skills[id],rank=ranks[id]??0,index=configured.indexOf(id);
  const tier=['入門','精通','覺醒'].map((label,i)=>`<span class="${i<rank?'pt-rankOn':''}">${label}</span>`).join('');
  return `<article class="pt-branch" style="--accent:${esc(spec.colors?.[0]||'#71ccd4')}"><div class="pt-skillHead">${picture('skill',id)}<div><small class="pt-label">${esc(skillSeries[id]||'已學球技')}${index>=0?` · 欄位 ${index+1}`:''}</small><h4>${esc(spec.name)}</h4><small>階級 ${rank}/3 · ${skillEnergyCost(spec,rank)} 星能</small></div></div><small class="pt-description">${esc(describeSkill(id,spec,rank))}</small>${growthPreview(id,spec,rank)?`<small class="pt-note">${esc(growthPreview(id,spec,rank))}</small>`:''}<div class="pt-tiers" aria-label="階級 ${rank}/3">${tier}</div><button type="button" class="pt-upgrade" data-invest="skill:${esc(id)}" aria-label="強化${esc(spec.name)}"${enabled(points>0&&rank<3)}>${rank>=3?'已滿階':'強化 ＋'}</button></article>`;
 };
 const present=new Set();
 const groups=skillGroups.map(({name,ids})=>({name,ids:ids.filter(id=>learned.has(id)&&Object.hasOwn(skills,id)&&!present.has(id)&&present.add(id))})).filter(group=>group.ids.length);
 const extras=[...learned].filter(id=>Object.hasOwn(skills,id)&&!present.has(id));
 if(extras.length)groups.push({name:'其他已學球技',ids:extras});
 const grouped=groups.map(({name,ids})=>`<div class="pt-skillGroup"><h4>${esc(name)} <small>${ids.length}</small></h4><div class="pt-grid">${ids.map(skillCard).join('')}</div></div>`).join('');
 return `<div class="pt-tree">
  <header class="pt-hero"><span class="pt-kicker">STELLAR TRAINING</span><strong>Lv.${level}</strong><span class="pt-exp">${xp}/${xpMax} EXP</span><span class="pt-xp" aria-hidden="true"><i style="width:${xpPct}%"></i></span><b>${points} 點可配</b></header>
  ${section('選手能力','能力配點',`<div class="pt-grid">${statsHTML}</div>`)}
  ${section('特殊秘傳書',`已學 ${specials.length} 種`,specialsHTML?`<div class="pt-grid">${specialsHTML}</div>`:noItems('尚未學習。可到商店購買太極或飛撲救球秘傳書。'))}
  ${section('球拍專屬發球',`持有 ${rackets.length} 支`,racketsHTML?`<div class="pt-grid">${racketsHTML}</div>`:noItems('尚無已持有球拍。'))}
  ${section('選手球技',`已學 ${present.size+extras.length} 招`,grouped||noItems('尚無已學球技。'))}
 </div>`;
}

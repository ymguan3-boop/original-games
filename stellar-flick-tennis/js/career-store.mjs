// Official public season. These keys remain stable across future updates.
// Never read, copy, clear or overwrite a pre-launch save namespace.
import {PROFILE_KEY,RESULTS_KEY,blankProfile,restoreProfile} from './progression.mjs?v=98';
export function readCareer(storage){try{return restoreProfile(storage.getItem(PROFILE_KEY))}catch{return blankProfile()}}
export function writeCareer(storage,profile){try{storage.setItem(PROFILE_KEY,JSON.stringify(profile));return true}catch{return false}}
export function appendResult(storage,{win,champion=false}){try{const old=JSON.parse(storage.getItem(RESULTS_KEY)||'{}')||{};const n=k=>Math.max(0,Math.floor(Number(old[k])||0));storage.setItem(RESULTS_KEY,JSON.stringify({played:n('played')+1,wins:n('wins')+(win?1:0),majorTitles:n('majorTitles')+(champion?1:0)}));return true}catch{return false}}

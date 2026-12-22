// Fictional stadiums styled after four major court traditions; no event logos.
export const MAJOR_VENUES=Object.freeze({
 aus:{title:'晨海公開賽',short:'MELBOURNE',banner:'SOUTHERN OPEN',surface:'hard',palette:['#173864','#187cc8','#1ca3ed','#125cad'],wall:'#12375e',stands:'#1a4a73',trim:'#80e8ff',screen:'#1668a3',sky:'#adcfe3',fog:'#88adcb'},
 fra:{title:'赤土公開賽',short:'PARIS',banner:'CLAY OPEN',surface:'clay',palette:['#a25740','#b95b32','#df814a','#c16b3b'],wall:'#353d29',stands:'#546145',trim:'#f5d486',screen:'#514431',sky:'#ffc8a7',fog:'#bb927f'},
 wim:{title:'翡翠公開賽',short:'LONDON',banner:'GRASS OPEN',surface:'grass',palette:['#354a2e','#437530','#619a38','#497534'],wall:'#173d30',stands:'#294e40',trim:'#f3ead1',screen:'#503d70',sky:'#a2b8b2',fog:'#819f90'},
 usa:{title:'星夜公開賽',short:'NEW YORK',banner:'CITY OPEN',surface:'hard',palette:['#174c42','#1758a4','#287fd1','#1c55a5'],wall:'#142241',stands:'#24305b',trim:'#fdcf70',screen:'#222959',sky:'#111a38',fog:'#2c3a64'}
});
export function majorVenue(id,court){const v=MAJOR_VENUES[id];return v&&v.surface===court?v:null}

// Separate identities for the three non-tournament courts.
const parks={
 hard:{short:'STELLAR',banner:'NIGHT CUP',style:'neon',surface:'hard',wall:'#111838',stands:'#253663',trim:'#81e5fd',screen:'#402978',sky:'#2c3061',fog:'#494577'},
 clay:{short:'TERRA',banner:'RED SANDS',style:'terrace',surface:'clay',wall:'#50322a',stands:'#7b4d40',trim:'#ffde9e',screen:'#924332',sky:'#f8ceb0',fog:'#c79d85'},
 grass:{short:'MEADOW',banner:'MORNING CLUB',style:'garden',surface:'grass',wall:'#123937',stands:'#24554e',trim:'#f4eabd',screen:'#276860',sky:'#add0db',fog:'#a1bcb3'}
};
export const quickVenue=key=>parks[key]||parks.hard;

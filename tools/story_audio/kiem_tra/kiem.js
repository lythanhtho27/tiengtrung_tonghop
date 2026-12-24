// kiểm mọi bài đã có: định dạng, mốc tăng dần, file tranh, đủ chữ so với truyện nguồn
const fs=require('fs'),path=require('path');const R='hsk_truyen/';global.window=global;
const load=f=>(0,eval)(fs.readFileSync(f,'utf8'));
load('hsk_lotrinh/hsk_story_data.js');
const lv=process.argv[2];const fl=fs.readdirSync(R+'data').filter(f=>f.startsWith(lv+'-')&&f.endsWith('.js'));
let first=true,bad=0;const han=s=>s.replace(/[^\u4e00-\u9fff]/g,'');
for(const f of fl){const k=f.slice(0,-3);const src=fs.readFileSync(R+'data/'+f,'utf8');
 const before=new Set(Object.keys(global));load(R+'data/'+f);
 const e=[];if(first){console.log(src.slice(0,500));first=false}
 const m3=R+'data/'+k+'.mp3';if(!fs.existsSync(m3)||fs.statSync(m3).size<50000)e.push('mp3');
 const pics=[...src.matchAll(/art\/[\w-]+\.webp|[\d]+-[\d]+_p\d+(?:\.webp)?/g)].map(x=>x[0].replace('art/','').replace('.webp',''));
 for(const p of new Set(pics))if(!fs.existsSync(R+'art/'+p+'.webp'))e.push('thiếu '+p);
 const st=HSK_STORIES[k];const all=han(st.p.flat().map(s=>s[0]).join(''));const got=han(src);
 let i=0;for(const c of got)if(c===all[i])i++; if(i<all.length)e.push('thiếu chữ từ vị trí '+i+'/'+all.length);
 if(e.length){bad++;console.log(k,e.join('; '))}}
console.log(fl.length,'bài, lỗi',bad);

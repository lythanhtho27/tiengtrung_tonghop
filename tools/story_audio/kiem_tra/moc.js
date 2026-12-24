const fs=require('fs');global.window=global;const lv=process.argv[2];let bad=0,n=0,fast=[];
for(const f of fs.readdirSync('hsk_truyen/data').filter(f=>f.startsWith(lv+'-')&&f.endsWith('.js'))){(0,eval)(fs.readFileSync('hsk_truyen/data/'+f,'utf8'));}
for(const[k,d]of Object.entries(HSK_TRUYEN)){let last=-1,pb=0;for(const s of d.s){n++;if(s.a<pb-.01||s.b<=s.a||s.b>d.dur+.1){bad++;console.log(k,'câu',s.zh.slice(0,12),s.a,s.b)}pb=s.b;for(const t of s.t){if(t[1]<last-.001){bad++;console.log(k,'mốc lùi',s.zh.slice(0,12),t)}last=t[1]}
 const r=s.zh.replace(/[^\u4e00-\u9fff]/g,'').length/(s.b-s.a);if(r>6.2)fast.push(k+' '+r.toFixed(1)+' '+s.zh.slice(0,14))}}
console.log(n,'câu, lỗi mốc',bad,'| câu nhanh >6,2 chữ/giây:',fast.length,fast.slice(0,8).join(' / '));

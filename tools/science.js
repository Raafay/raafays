#!/usr/bin/env node
'use strict';
/*
 Keeps the Science page's archive in order. The rules for writing entries are in tools/science-guide.md.

   node tools/science.js status          what the archive covers, which days are missing, what to re-check
   node tools/science.js add FILE.json   merge new findings and edits, then rebuild the page
   node tools/science.js build           rebuild the static copy and version stamps in science/index.html
   node tools/science.js check           test everything, and stop with an error if anything is wrong
*/
const fs=require('fs'),path=require('path'),crypto=require('crypto');
const root=path.join(__dirname,'..','science'),file=n=>path.join(root,n),read=n=>fs.readFileSync(file(n),'utf8');
const HEAD='const archive = ';

const subjects=['Maths','Physics','Materials science','Chemistry','Biology','Medicine','Computer science','Engineering & robotics','Neuroscience','Energy','Astronomy','Earth & climate'];
const kinds=['Journal','Preprint','Research news','Formal proof','Conference','Approval','Unverified claim'];
const timings=['now','soon','later','far','know'];
const needed=['d','s','t','b','w','next','you','when','l','u','e','r'];
const longest={t:90,b:340,w:210,next:170,you:150,l:250,note:240};
const order=['d','s','t','b','w','next','you','when','l','u','e','r','ai','tags','aliases','refs','fig','p','m','rank','note','watch'];

const load=()=>JSON.parse(read('archive.js').trim().slice(HEAD.length).replace(/;$/,''));
const shift=(d,n)=>new Date(+new Date(d+'T12:00:00Z')+n*864e5).toISOString().slice(0,10);
const week=d=>shift(d,-new Date(d+'T12:00:00Z').getUTCDay());
const today=()=>new Date().toLocaleDateString('en-CA',{timeZone:'Europe/London'});
const isDay=d=>/^\d{4}-\d\d-\d\d$/.test(d)&&shift(d,0)===d;
const long=d=>new Date(d+'T12:00:00Z').toLocaleDateString('en-GB',{timeZone:'UTC',day:'numeric',month:'long',year:'numeric'});
const group=(rows,key)=>rows.reduce((o,a)=>((o[key(a)]??=[]).push(a),o),{});
const words=a=>[a.t,a.b,a.w,a.next,a.you,a.l,a.note].filter(Boolean).join(' ');

// Typewriter quotes become the curly ones used across the page.
function curly(x){
 if(typeof x!=='string')return x;
 return x.replace(/(^|[\s([])"/g,'$1“').replace(/"/g,'”').replace(/(^|[\s([])'/g,'$1‘').replace(/'/g,'’').replace(/\s+/g,' ').trim();
}
function tidy(a){
 for(const k of ['t','b','w','next','you','l','note'])if(a[k])a[k]=curly(a[k]);
 const out={};
 for(const k of [...order,...Object.keys(a).filter(k=>!order.includes(k))])if(a[k]!==undefined&&a[k]!==null&&!(Array.isArray(a[k])&&!a[k].length))out[k]=a[k];
 return out;
}
function save(archive){
 archive.items=archive.items.map(tidy).map((a,i)=>[a,i]).sort((x,y)=>x[0].d.localeCompare(y[0].d)||x[1]-y[1]).map(x=>x[0]);
 const {from,until,updated,items}=archive;
 fs.writeFileSync(file('archive.js'),HEAD+JSON.stringify({from,until,updated,items},null,1)+';\n');
}

// What the page shows when JavaScript is off, and what search engines read.
function still(archive){
 const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
 return archive.items.filter(a=>a.m).sort((a,b)=>b.d.localeCompare(a.d)).map(a=>
  '<article class="paper"><small>'+esc(a.s)+' · '+long(a.d)+'</small><h3>'+esc(a.t)+'</h3><p>'+esc(a.b)+'</p>'+
  '<p><strong>What it could lead to:</strong> '+esc(a.next)+'</p><p><strong>What it means for you:</strong> '+esc(a.you)+'</p>'+
  '<p><strong>What’s still open:</strong> '+esc(a.l)+'</p>'+
  [['Original source',a.u],...a.refs||[]].map(([label,url])=>'<a href="'+esc(url)+'">'+esc(label)+' ↗</a>').join('')+'</article>').join('\n');
}
function page(archive){
 let html=read('index.html');
 const start='<!-- highlights -->',end='<!-- /highlights -->',i=html.indexOf(start),j=html.indexOf(end);
 if(i<0||j<i)throw Error('science/index.html has lost its highlights markers');
 html=html.slice(0,i+start.length)+'\n'+still(archive)+'\n'+html.slice(j);
 return html.replace(/\b([a-z]+\.(?:js|css|jpg))\?v=[0-9a-f]+/g,(_,name)=>name+'?v='+crypto.createHash('sha256').update(fs.readFileSync(file(name))).digest('hex').slice(0,12));
}
const build=()=>fs.writeFileSync(file('index.html'),page(load()));

function problems(archive){
 const bad=[],{from,until,updated,items}=archive,seen=new Map();
 const say=(a,msg)=>bad.push((a.d||'?')+' “'+String(a.t).slice(0,60)+'”: '+msg);
 if(![from,until,updated].every(isDay))bad.push('from, until and updated must be real dates');
 if(until>updated)bad.push('until ('+until+') is later than updated ('+updated+')');
 if(updated>today())bad.push('updated ('+updated+') is in the future');
 for(const a of items){
  for(const k of needed)if(a[k]===undefined||a[k]==='')say(a,'needs “'+k+'”');
  if(!isDay(a.d)||a.d<from||a.d>until)say(a,'date is outside '+from+' to '+until);
  if(!subjects.includes(a.s))say(a,'unknown subject “'+a.s+'”');
  for(const x of a.tags||[])if(!subjects.includes(x)||x===a.s)say(a,'tag “'+x+'” is unknown or repeats the subject');
  if(!kinds.includes(a.e))say(a,'unknown kind of source “'+a.e+'”');
  if(!timings.includes(a.when))say(a,'“when” must be one of '+timings.join(', '));
  if(![2,3,4,5].includes(a.r))say(a,'“r” must be 2, 3, 4 or 5');
  for(const [k,n] of Object.entries(longest))if(a[k]&&a[k].length>n)say(a,'“'+k+'” is '+a[k].length+' characters, limit '+n);
  if(/—| – /.test(words(a)))say(a,'uses a dash as punctuation. Use a full stop or a comma');
  if(/["']/.test(words(a)))say(a,'has typewriter quotes');
  if(/<|&[a-z]+;/i.test(words(a)))say(a,'contains HTML');
  for(const u of [a.u,...(a.refs||[]).map(r=>r[1])])if(!/^https:\/\/[^\s"<>]+\.[^\s"<>]+$/.test(u||''))say(a,'bad link '+u);
  for(const key of ['link '+a.u,'title '+String(a.t).toLowerCase()]){
   if(seen.has(key))say(a,'repeats the '+key.split(' ')[0]+' of an entry on '+seen.get(key));
   seen.set(key,a.d);
  }
  if(a.watch&&!isDay(a.watch))say(a,'“watch” must be the date it was last checked');
  if(a.m&&!(a.p&&a.note&&a.rank))say(a,'a highlight needs p, note and rank');
  if(a.rank&&!a.m)say(a,'has a rank without being a highlight');
 }
 const unique=(rows,k,max,name)=>{
  const n=rows.map(a=>a[k]);
  if(new Set(n).size!==n.length||n.some(x=>!Number.isInteger(x)||x<1||x>max))bad.push(name+': “'+k+'” must be different whole numbers from 1 to '+max+', found '+n.sort().join(', '));
 };
 for(const [w,rows] of Object.entries(group(items.filter(a=>a.p),a=>week(a.d))))unique(rows,'p',5,'Week of '+w);
 for(const [m,rows] of Object.entries(group(items.filter(a=>a.m),a=>a.d.slice(0,7))))unique(rows,'m',3,m);
 const highlights=items.filter(a=>a.m);
 unique(highlights,'rank',highlights.length,'Highlights');
 return bad;
}
function check(){
 const archive=load(),bad=problems(archive);
 if(page(archive)!==read('index.html'))bad.push('science/index.html is out of date. Run: node tools/science.js build');
 if(bad.length){console.error(bad.length+' to fix:\n- '+bad.join('\n- '));process.exit(1)}
 console.log('All good: '+archive.items.length+' findings, '+archive.items.filter(a=>a.m).length+' highlights, '+archive.from+' to '+archive.until+', updated '+archive.updated+'.');
}
function add(name){
 const input=JSON.parse(fs.readFileSync(name,'utf8')),archive=load();
 for(const {d,t,set} of input.edit||[]){
  const hit=archive.items.filter(a=>a.d===d&&a.t===curly(t));
  if(hit.length!==1)throw Error('No single entry on '+d+' titled “'+t+'”');
  for(const [k,v] of Object.entries(set))if(v===null)delete hit[0][k];else hit[0][k]=v;
 }
 archive.items.push(...(input.add||[]).map(a=>({...a})));
 archive.until=input.until||archive.until;archive.updated=input.updated||today();
 archive.items=archive.items.map(tidy);
 const bad=problems(archive);
 if(bad.length){console.error('Nothing saved. '+bad.length+' to fix:\n- '+bad.join('\n- '));process.exit(1)}
 save(archive);build();check();
}
function status(){
 const a=load(),yesterday=shift(today(),-1),missing=[];
 // A day added while it was still going gets a second look once it is over.
 const early=a.until>=a.updated;
 for(let d=early?a.until:shift(a.until,1);d<=yesterday;d=shift(d,1))missing.push(early&&d===a.until?d+' (started before the day was over, so add what came out later)':d);
 const line=x=>'  '+x.d+'  '+[x.p&&'p'+x.p,x.m&&'m'+x.m,x.rank&&'rank '+x.rank].filter(Boolean).join(' ').padEnd(14)+x.s.padEnd(24)+x.t;
 const w=week(yesterday),month=yesterday.slice(0,7);
 console.log('Today is '+today()+' in London. The archive covers '+a.from+' to '+a.until+', last updated '+a.updated+'.');
 console.log(missing.length?'Days to add: '+missing.join(', '):'No days are missing.');
 console.log('\nThis week, from '+w+':\n'+(a.items.filter(x=>x.d>=w).map(line).join('\n')||'  nothing yet'));
 console.log('\nHighlights in '+month+':\n'+(a.items.filter(x=>x.m&&x.d.slice(0,7)===month).sort((x,y)=>y.m-x.m).map(line).join('\n')||'  none yet'));
 console.log('\nAll highlights by rank:\n'+a.items.filter(x=>x.m).sort((x,y)=>x.rank-y.rank).map(line).join('\n'));
 console.log('\nClaims to re-check, oldest check first:\n'+(a.items.filter(x=>x.watch).sort((x,y)=>x.watch.localeCompare(y.watch)||y.r-x.r).map(x=>'  checked '+x.watch+'  '+x.d+'  '+x.e.padEnd(17)+x.t).join('\n')||'  none'));
}
module.exports={load,save,tidy,problems,build,curly};
if(require.main===module){
 const [cmd,arg]=process.argv.slice(2),run={status,build,check,add:()=>add(arg)}[cmd];
 if(!run||(cmd==='add'&&!arg)){console.log(fs.readFileSync(__filename,'utf8').split('*/')[0].split('/*')[1]);process.exit(1)}
 try{run()}catch(e){console.error(e.message);process.exit(1)}
}

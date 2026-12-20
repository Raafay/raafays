const edition=[
{subject:'Astronomy',date:'17 December 2026 · Research announcement',title:'Finding an asteroid again after a brief glimpse',summary:'A telescope sometimes catches a near-Earth asteroid for only a few moments. Many different orbits could explain that short track. Researchers combined a neural network with the laws of motion to estimate a first orbit from sparse observations. That could help astronomers point their telescopes in the right direction for a second look.',reason:'It tackles a time-sensitive decision using observations that would otherwise be hard to interpret. Follow-up measurements are still needed.',source:'https://english.cas.cn/newsroom/research-news/202612/t20261217_1243903.shtml'},
{subject:'Chemistry & materials',date:'18 December 2026 · Journal publication',title:'One calculation for a sugar molecule and 500 water molecules',summary:'Researchers trained AI to describe how pairs of electrons behave. From that description they could calculate both energy and the forces that move atoms, without training a separate model for each. They demonstrated the approach on a glucose molecule surrounded by 500 water molecules.',reason:'The same model gives several useful answers, potentially making realistic simulations of molecules in water cheaper. An earlier version appeared in March.',source:'https://www.nature.com/articles/s41467-026-79833-7'}];
function weekly(){
 const escape=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
 const seen=new Set();
 return '<div class="meta">14–20 December 2026 · Preview</div><p style="margin:8px 0 20px">Two selections from reports available so far. The full week closes on Sunday night.</p><div class="list">'+edition.map(item=>{
 const {subject,date,title,summary,reason,source}=item;
 const words=(summary+' '+reason).trim().split(/\s+/).length;
 if(words<50||words>100||seen.has(subject)||seen.has(source)||!source.startsWith('https://'))throw Error('Check selection for '+subject);
 seen.add(subject);seen.add(source);
 return '<article><span class="badge">'+escape(subject)+'</span><h2>'+escape(title)+'</h2><p>'+escape(summary)+'</p><p><b>Why this pick</b> '+escape(reason)+'</p><small>'+escape(date)+'</small><br><a href="'+escape(source)+'" target="_blank" rel="noopener">Read source ↗</a></article>'
 }).join('')+'</div>';
}

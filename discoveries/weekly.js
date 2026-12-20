const edition=[
  {
    "subject": "Physics",
    "date": "16 December 2026 · Journal report",
    "title": "A superconductor predicted to within 0.05 degrees",
    "summary": "AI predicted that a crystal of platinum, lead and bismuth would conduct electricity without resistance below 2.93 kelvin. Chemists made the crystal and measured 2.98 kelvin.",
    "reason": "The team tested a precise prediction in the lab. That could help researchers decide which materials to make next. The crystal still needs cooling to about −270°C.",
    "source": "https://www.nature.com/articles/s41563-026-02819-9"
  },
  {
    "subject": "Medicine",
    "date": "18 December 2026 · Journal report",
    "title": "A clearer distinction between three movement disorders",
    "summary": "In a controlled study, doctors distinguishing Parkinson’s disease from two similar disorders were 81.5% accurate without AI assistance and 95.8% accurate with it. The system analysed MRI scans for subtle differences in brain tissue.",
    "reason": "The researchers measured whether doctors made better decisions with the tool. Whether that translates into better patient outcomes remains open.",
    "source": "https://www.nature.com/articles/s41531-026-01698-w"
  },
  {
    "subject": "Earth & climate",
    "date": "14 December 2026 · Journal report",
    "title": "Better forecasts of winds that spread wildfires",
    "summary": "Researchers used machine learning to correct wind forecasts in Southern California. It cut systematic errors in predicted wind speeds and gusts by 65–70%.",
    "reason": "The improvement extended to the windiest locations, where crossing a warning threshold matters most. More reliable local forecasts could help fire crews decide where to position equipment before dangerous winds arrive.",
    "source": "https://www.nature.com/articles/s41612-026-01660-w"
  },
  {
    "subject": "Computing",
    "date": "15 December 2026 · Journal report",
    "title": "Choosing how to plan electric delivery routes",
    "summary": "An AI system called ATLAS-EV learns which route-planning method fits a delivery problem, then adjusts the search as it runs. It accounts for charging stops and delivery deadlines.",
    "reason": "It tackles a practical problem for fleets with changing routes. The model picked the best method in seven of eight held-out tests, a promising result that needs checking on a larger sample.",
    "source": "https://www.nature.com/articles/s41598-026-70503-8"
  },
  {
    "subject": "Astronomy",
    "date": "17 December 2026 · Research announcement",
    "title": "Finding an asteroid again after a brief glimpse",
    "summary": "A telescope sometimes catches a near-Earth asteroid for only a few moments. Many different orbits could explain that short track. Researchers combined a neural network with the laws of motion to estimate a first orbit from sparse observations. That could help astronomers point their telescopes in the right direction for a second look.",
    "reason": "It tackles a time-sensitive decision using observations that would otherwise be hard to interpret. Follow-up measurements are still needed.",
    "source": "https://english.cas.cn/newsroom/research-news/202612/t20261217_1243903.shtml"
  },
  {
    "subject": "Chemistry & materials",
    "date": "18 December 2026 · Journal publication",
    "title": "One calculation for a sugar molecule and 500 water molecules",
    "summary": "Researchers trained AI to describe how pairs of electrons behave. From that description they could calculate both energy and the forces that move atoms, without training a separate model for each. They demonstrated the approach on a glucose molecule surrounded by 500 water molecules.",
    "reason": "The same model gives several useful answers, potentially making realistic simulations of molecules in water cheaper. An earlier version appeared in March.",
    "source": "https://www.nature.com/articles/s41467-026-79833-7"
  }
];
function weekly(){
 const escape=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
 const seen=new Set();
 return '<div class="meta">13–19 December 2026 · Issue 01</div><p style="margin:8px 0 20px">Six picks from reports published or announced this week. Coverage is selective. No verified pick for maths or life sciences this week.</p><div class="list">'+edition.map(item=>{
 const {subject,date,title,summary,reason,source}=item;
 const words=(summary+' '+reason).trim().split(/\s+/).length;
 if(words<50||words>100||seen.has(subject)||seen.has(source)||!source.startsWith('https://'))throw Error('Check selection for '+subject);
 seen.add(subject);seen.add(source);
 return '<article><span class="badge">'+escape(subject)+'</span><h2>'+escape(title)+'</h2><p>'+escape(summary)+'</p><p><b>Why this pick</b> '+escape(reason)+'</p><small>'+escape(date)+'</small><br><a href="'+escape(source)+'" target="_blank" rel="noopener">Read source ↗</a></article>'
 }).join('')+'</div>';
}

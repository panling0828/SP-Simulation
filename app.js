const $=id=>document.getElementById(id);
const escapeHTML=x=>String(x).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const fmt=(d,year=true)=>new Date(d).toLocaleDateString('en-GB',{day:'numeric',month:'short',year:year?'numeric':undefined,timeZone:'UTC'});
const percent=v=>Number(v.toFixed(2))+'%';
const colors=['#008477','#cc631d','#7156ba','#3283bd','#ad3e77'];
const fields=[
 ['currency','Currency',['USD','SGD','HKD','EUR']],['amount','Notional'],
 ['start','Start date','date'],['months','Tenor (months)'],
 ['rate','Annual coupon (%)'],['freq','Pay frequency',{1:'Monthly',3:'Quarterly',6:'Semiannual',12:'Annual'}],
 ['strike','Strike (% of initial)'],['ko','Observation',{off:'Non-autocall',daily:'Daily',monthly:'Monthly'}],
 ['level','KO level (%)'],['lock','Non-call (months)'],
 ['ki','Observation',{off:'Disabled',european:'European',american:'American'}],['barrier','KI barrier (%)']
];
$('terms').innerHTML=fields.map(([id,label,type])=>{
 const head=id==='ko'?'<h3>Knock-out</h3>':id==='ki'?'<h3>Knock-in</h3>':'';
 const choices=Array.isArray(type)?type.map(x=>[x,x]):type==='date'?[]:Object.entries(type||{});
 const control=choices.length?'<select id="'+id+'"><option value="">Choose</option>'+choices.map(([k,v])=>'<option value="'+k+'">'+v+'</option>').join('')+'</select>':
 '<input id="'+id+'" type="'+(type||'number')+'" '+(type?'':'min="0" step="'+(['months','lock'].includes(id)?'1':id==='amount'?'0.01':'any')+'"')+'>';
 return head+'<label class="'+(['strike','ko'].includes(id)?'wide':'')+'">'+label+control+'</label>'+
 (id==='months'?'<div class="maturity row"><span>Maturity</span><output id="maturity">—</output></div>':'');
}).join('');
const inputs=[...fields.map(f=>f[0]),'asof'];
const sample={currency:'USD',amount:100000,start:'2026-01-15',months:6,rate:12,freq:1,strike:80,ko:'daily',level:100,lock:2,ki:'european',barrier:60,asof:'2026-03-30'};
const dates=[16,17,18,19,20,23,24,25,26,27,30].map(d=>'2026-03-'+d);
const prices=[[192,282,153],[196,288,150],[202,294,156],[208,297,153],[204,291,147],[198,288,150],[202,297,156],[206,294,159],[212,285,156],[208,279,150],[210,270,153]];
let serial=0,stocks=[],quick=false,backup,gridKey='',money;
function stock(name='',initial='',prices={}){return {id:++serial,name,initial,prices}}
function exampleStocks(){
 return ['AAPL','TSLA','NVDA'].map((n,j)=>stock(n,[200,300,150][j],Object.fromEntries(dates.map((d,i)=>[d,prices[i][j]]))));
}
const terms=()=>Object.fromEntries(inputs.map(k=>[k,$(k).value]));
function save(){
 backup=structuredClone({terms:terms(),stocks,quick,prior:$('prior').value});
 $('undo').hidden=false;
}
function load(data){
 inputs.forEach(k=>$(k).value=data.terms[k]??'');
 stocks=data.stocks;quick=data.quick;$('prior').value=data.prior||'';
 drawBasket();render();
}
function reset(full){
 save();load({terms:full?sample:{},stocks:full?exampleStocks():[stock()],quick:false});
}
$('clear').onclick=()=>reset(false);
$('restore').onclick=()=>reset(true);
$('undo').onclick=()=>{load(backup);$('undo').hidden=true};
$('quick').onclick=()=>{quick=true;render()};
$('timeline').onclick=()=>{quick=false;render()};
$('prior').onchange=render;
$('add').onclick=()=>{
 stocks.push(stock());$('prior').value='';drawBasket();render();$('stocks').lastChild.firstChild.focus();
};
function drawBasket(){
 $('count').textContent=stocks.length+' underlying'+(stocks.length===1?'':'s');
 $('stocks').replaceChildren();
 stocks.forEach((s,i)=>{
  const row=document.createElement('div');row.className='stock';
  row.innerHTML='<input placeholder="Ticker"><input type="number" min="0" step="any" placeholder="0.00"><output>—</output><input type="number" min="0" step="any" placeholder="Price"><button title="Remove underlying">×</button>';
  const [name,initial,strike,price,remove]=row.children;
  [name,initial,strike,price,remove].forEach((el,j)=>el.setAttribute('aria-label',['Underlying name','Initial price','Strike price','Scenario price','Remove underlying'][j]+' '+(i+1)));
  name.value=s.name;initial.value=s.initial;
  name.oninput=()=>{s.name=name.value;render()};
  initial.oninput=()=>{s.initial=initial.value;$('prior').value='';render()};
  price.oninput=()=>{s.prices[$('asof').value]=price.value;render()};
  remove.onclick=()=>{save();stocks.splice(i,1);$('prior').value='';drawBasket();render()};
  $('stocks').append(row);
 });
}
for(const id of inputs) $(id).oninput=()=>{
 if(!['currency','amount','rate','strike'].includes(id)) $('prior').value='';
 render();
};
$('early').onclick=()=>{
 save();const hit=$('early').textContent==='Try early KO';
 stocks[1].prices['2026-03-19']=hit?303:297;render();
};
function render(){
 const t=terms();
 t.end=+t.months>0?anniversary(t.start,+t.months):'';
 $('maturity').textContent=t.end && +t.months>0?fmt(t.end):'—';
 $('asof').min=t.start;$('asof').max=t.end;
 $('level').disabled=$('lock').disabled=!t.ko || t.ko==='off';
 $('barrier').disabled=!t.ki || t.ki==='off';
 $('quick').setAttribute('aria-pressed',quick);$('timeline').setAttribute('aria-pressed',!quick);
 const currency=new Intl.NumberFormat('en-US',{style:'currency',currency:t.currency||'USD',currencyDisplay:'narrowSymbol'});
 money=c=>currency.format(c/100);
 stocks.forEach((s,i)=>{
  const row=$('stocks').children[i],price=row.children[3];
  row.children[2].textContent=t.strike>0 && s.initial>0?Number((s.initial*t.strike/100).toFixed(5)):'—';
  price.disabled=!t.asof || t.asof===t.start;
  if(price!==document.activeElement)price.value=t.asof===t.start?s.initial:s.prices[t.asof]??'';
 });
 const r=evaluateNote(t,stocks,quick,$('prior').value);
 $('priorWrap').hidden=!r.ask;
 $('unit').textContent=t.currency;
 $('note').textContent=[quick?'Quick assumes no earlier KO.':'',r.warning,
 t.ki==='american'?'American KI uses daily closes only.':'',
 t.asof && t.asof===t.start?'Issue date uses initial prices.':'',
 r.koDate?'KO on '+fmt(r.koDate)+'. Later prices are excluded.':r.last && !r.last.ko && !r.last.ki?'Selected date is a snapshot only.':''].filter(Boolean).join(' ');
 $('history').hidden=quick || !r.rows.length;
 if(!quick && r.rows.length)renderHistory(t,r);
 if(r.error){
  $('results').innerHTML='<h2>Complete your scenario</h2><p>'+escapeHTML(r.error)+'</p>';
  $('events').innerHTML='<p>Waiting for scenario details.</p>';return;
 }
 renderResults(t,r);renderEvents(t,r);
}
function renderResults(t,r){
 const stat=(label,value,detail)=>'<div><small>'+label+'</small><b>'+value+'</b><small>'+detail+'</small></div>';
 const ki=t.ki==='off'?'KI disabled':r.kiDate?'KI hit '+(r.kiDate==='prior'?'· assumed earlier':fmt(r.kiDate)):t.ki==='european'&&!r.done?'KI checked at maturity':t.ki==='european'&&r.koDate?'KI not applicable':r.ask?'No KI · Quick assumption':'No KI hit';
 const status=r.koDate?'Knocked out':r.mature?'Matured':'Active';
 const count=r.payments.filter(p=>!p.future).length;
 const worst=r.rows.find(x=>x.date===r.end),name=escapeHTML(stocks[worst.ratios.indexOf(worst.min)].name);
 const data=stat('Note status',status,fmt(r.end))+stat('Coupons paid',money(r.paid),count+' payment'+(count===1?'':'s'))+
 (r.done?stat('Net profit / loss',money(r.profit),percent(100*r.profit/r.principal)+' return'):
 stat('Accrued, unpaid',money(r.accrued),r.elapsed+' / '+r.total+(t.ko==='daily'?' weekdays':' calendar days')+' this month'));
 $('results').innerHTML='<div class="metrics">'+data+'</div><div class="row strip"><strong>'+t.currency+' · Total coupons '+money(r.paid+r.accrued)+'</strong><span>'+ki+'</span><span>'+r.remaining+' days left</span></div>'+
 '<div class="row detail"><span>Worst performer · '+name+' &nbsp; '+percent(worst.min)+' of initial</span>'+
 (r.done?'<span>Redemption '+money(r.redemption)+'</span><span>Capital loss '+money(r.principal-r.redemption)+'</span>':
 '<span>'+(worst.ko?'KO level not met':'No KO check today')+'</span>')+'</div>';
}
function renderEvents(t,r){
 const events=[];
 function add(date,title,subtitle,value='',kind='paid'){
  events.push({date,kind,html:'<div class="event '+kind+'"><time>'+fmt(date)+'</time><i></i><div><strong>'+title+'</strong><small>'+subtitle+'</small></div><b>'+value+'</b></div>'});
 }
 add(t.start,'Note issued','Principal '+money(r.principal));
 if(r.kiDate && r.kiDate!=='prior')add(r.kiDate,'Knock-in triggered','Barrier reached on a closing observation','','hit');
 if(t.ko!=='off' && +t.lock>0){
  const lock=anniversary(t.start,+t.lock);
  add(lock,'Non-call period ends','KO checks begin after this date','',lock>r.end?'future':'paid');
 }
 r.payments.forEach((p,i)=>add(p.date,(p.date===r.koDate?'Final coupon':'Coupon '+(i+1))+(p.future?' due':' paid'),
 p.future?'If the note remains active':money(p.cumulative)+' paid to date',money(p.amount),p.future?'future':'paid'));
 if(!r.done)add(t.asof,'Scenario date · Active','Accrued, unpaid · included in the next coupon',money(r.accrued),'now');
 if(r.done)add(r.end,r.koDate?'Knock-out · Principal returned':'Maturity · Redemption','Net profit / loss '+money(r.profit),money(r.redemption),'now');
 else add(t.end,'Maturity','Redemption depends on closing prices','','future');
 events.sort((a,b)=>a.date.localeCompare(b.date));
 const upcoming=events.filter(e=>e.kind==='future');
 $('events').innerHTML=events.filter(e=>e.kind!=='future').map(e=>e.html).join('')+
 (upcoming.length?'<details open><summary>Upcoming events · '+upcoming.length+'</summary>'+upcoming.map(e=>e.html).join('')+'</details>':'');
}
function renderHistory(t,r){
 const rows=r.rows;
 $('range').textContent='Closing prices · '+fmt(rows[0].date,false)+' – '+fmt(t.asof);
 const demo=Object.keys(sample).every(k=>String(sample[k])===t[k]) && stocks.length===3 &&
 stocks.every((s,j)=>s.name===['AAPL','TSLA','NVDA'][j] && +s.initial===[200,300,150][j] &&
 dates.every((d,i)=>+s.prices[d]===prices[i][j] || (i===3 && j===1 && +s.prices[d]===303)));
 $('early').hidden=!demo;
 if(demo)$('early').textContent=+stocks[1].prices[dates[3]]===303?'Reset KO example':'Try early KO';
 const key=stocks.map(s=>s.id).join(',')+'|'+rows.map(x=>x.date).join(',');
 $('columns').innerHTML='<tr><th>Date</th>'+stocks.map(s=>'<th>'+escapeHTML(s.name)+'</th>').join('')+'<th>Worst</th><th>Event</th></tr>';
 if(key!==gridKey){
  $('rows').innerHTML=rows.map(x=>'<tr><td>'+fmt(x.date)+'</td>'+stocks.map(()=>'<td><input type="number" step="any" min="0" placeholder="—"></td>').join('')+'<td></td><td></td></tr>').join('');
  gridKey=key;
 }
 rows.forEach((x,i)=>{
  const tr=$('rows').rows[i];
  tr.dataset.date=x.date;
  tr.className=x.skip?'skip':x.call&&!x.pending?'called':x.pending?'pending':'';
  stocks.forEach((s,j)=>{
   const el=tr.cells[j+1].firstChild;
   if(el!==document.activeElement)el.value=x.values[j]??'';
   el.setAttribute('aria-label',s.name+' close '+x.date);
   el.disabled=x.date===t.start || !!x.skip;
  });
  tr.cells[stocks.length+1].textContent=x.min===null?'—':percent(x.min);
  tr.cells[stocks.length+2].textContent=x.skip?'Ended':x.pending?(x.min===null?'Missing':'Pending'):x.call?'KO':x.hit?'KI hit':x.date===t.end?'Maturity':x.ko?'No KO':x.ki?'No KI':'Snapshot';
 });
 chart(t,rows.filter(x=>!x.skip));
}
$('rows').oninput=e=>{
 const cell=e.target.closest('td');
 stocks[cell.cellIndex-1].prices[cell.parentElement.dataset.date]=e.target.value;render();
};
$('rows').onpaste=e=>{
 const text=e.clipboardData.getData('text/plain').trimEnd();
 if(!/[\n\t]/.test(text))return;
 e.preventDefault();
 const cell=e.target.closest('td'),start=cell.parentElement.sectionRowIndex,col=cell.cellIndex-1;
 const grid=text.split(/\r?\n/).map(line=>line.split('\t').map(v=>v.trim()));
 if(start+grid.length>$('rows').rows.length || grid.some(line=>col+line.length>stocks.length || line.some(v=>v && !/^([0-9]+\.?[0-9]*|\.[0-9]+)$/.test(v)))){
  $('note').textContent='Paste numeric prices only, within the displayed rows and stock columns.';return;
 }
 save();
 grid.forEach((line,i)=>line.forEach((v,j)=>stocks[col+j].prices[$('rows').rows[start+i].dataset.date]=v));
 e.target.blur();render();
};
function chart(t,rows){
 const lines=[[+t.strike,'Strike','#68798e']];
 if(t.ko!=='off')lines.push([+t.level,'KO','#176a5b']);
 if(t.ki!=='off')lines.push([+t.barrier,'KI','#b94432']);
 const bounds=lines.map(l=>l[0]);
 let lo=Math.min(...bounds),hi=Math.max(...bounds);
 for(const r of rows)for(const v of r.ratios)if(v!==null){lo=Math.min(lo,v);hi=Math.max(hi,v)}
 const pad=Math.max(3,(hi-lo)*.12);lo=Math.max(0,lo-pad);hi+=pad;
 const x=i=>rows.length===1?339:48+582*i/(rows.length-1), y=v=>14+145*(hi-v)/(hi-lo);
 let svg='<svg viewBox="0 0 685 192" role="img" aria-label="Stock closing prices as a percentage of initial prices">';
 for(let i=0;i<4;i++){
  const v=lo+(hi-lo)*i/3;
  svg+='<path d="M48 '+y(v)+'H630" stroke="#e3ebef"/><text x="43" text-anchor="end" y="'+(y(v)+4)+'">'+Math.round(v)+'%</text>';
 }
 for(const v of new Set(bounds)){
  const labels=lines.filter(l=>l[0]===v);
  svg+='<path d="M48 '+y(v)+'H630" stroke="'+labels[0][2]+'" stroke-dasharray="5 4"/><text x="635" y="'+(y(v)+4)+'">'+labels.map(l=>l[1]).join('/')+'</text>';
 }
 const step=Math.max(1,Math.ceil((rows.length-1)/5));
 rows.forEach((r,i)=>{if(i%step===0 || (i===rows.length-1 && i%step>step/2))svg+='<text text-anchor="middle" x="'+x(i)+'" y="184">'+fmt(r.date,false)+'</text>'});
 stocks.forEach((s,j)=>{
  let path='',points='',move=true;
  const c=colors[j%colors.length];
  rows.forEach((r,i)=>{
   const v=r.ratios[j];
   if(v===null){move=true;return}
   path+=(move?'M':'L')+x(i)+' '+y(v);move=false;
   if(rows.length<=80 || r.call || r.hit)points+='<circle cx="'+x(i)+'" cy="'+y(v)+'" r="3" fill="'+c+'"><title>'+escapeHTML(s.name)+' · '+fmt(r.date)+' · '+percent(v)+'</title></circle>';
  });
  svg+='<path d="'+path+'" fill="none" stroke="'+c+'" stroke-width="2.4"/>'+points;
 });
 $('chart').innerHTML='<div class="legend">'+stocks.map((s,j)=>'<strong style="color:'+colors[j%colors.length]+'">● '+escapeHTML(s.name)+'</strong>').join('')+'<small>% of initial</small></div>'+svg+'</svg>';
}
load({terms:sample,stocks:exampleStocks(),quick:false});


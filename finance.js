// Calendar dates stay in UTC. All payment amounts returned by evaluateNote are cents.
const iso = date => date.toISOString().slice(0,10);
const dayNumber = s => Date.parse(s)/86400000;
const weekday = s => new Date(s).getUTCDay()%6 !== 0;
function anniversary(start, months) {
  if (!start || !Number.isInteger(months) || months<0 || months>600) return '';
  const d=new Date(start), day=d.getUTCDate();
  d.setUTCMonth(d.getUTCMonth()+months+1,0);
  d.setUTCDate(Math.min(day,d.getUTCDate()));
  return d.getUTCFullYear()>9999?'':iso(d);
}
function countDays(from,to,weekdays) {
  let n=0;
  for(let i=dayNumber(from)+1;i<=dayNumber(to);i++)
    if(!weekdays || new Date(i*86400000).getUTCDay()%6) n++;
  return n;
}
const nonnegative = x => x!==undefined && x!=='' && Number.isFinite(+x) && +x>=0;
function validate(t,stocks) {
  if(!t.currency || !(t.amount>0) || !nonnegative(t.rate) || !t.freq || !(t.strike>0))
    return 'Enter currency, a positive notional and strike, a coupon rate and frequency.';
  if(Math.round(t.amount*100)<1 || Math.abs(t.amount*100-Math.round(t.amount*100))>1e-6 ||
     !Number.isSafeInteger(Math.round(t.amount*100)) || !Number.isSafeInteger(Math.round(t.amount*t.rate*t.months/12)))
    return 'Use a notional in whole cents and amounts within the supported numeric range.';
  if(!t.start || !t.end || !(t.months>0)) return 'Choose a start date and a tenor of 1–600 whole months.';
  if(+t.months % +t.freq) return 'Tenor must contain whole coupon periods.';
  if(!t.ko || !t.ki) return 'Choose the knock-out and knock-in types.';
  if(t.ko!=='off' && (!(t.level>0) || !nonnegative(t.lock) || !Number.isInteger(+t.lock) || +t.lock>=+t.months))
    return 'Enter a positive KO level and a whole non-call period shorter than the tenor.';
  if(t.ki!=='off' && !(t.barrier>0)) return 'Enter a positive KI barrier.';
  if(!t.asof || t.asof<t.start || t.asof>t.end) return 'Choose a scenario date between issue and maturity.';
  const labels=stocks.map(s=>s.name.trim().toUpperCase());
  if(!stocks.length || labels.includes('') || new Set(labels).size!==stocks.length || stocks.some(s=>!(s.initial>0)))
    return 'Give each underlying a unique name and a positive initial price.';
  return '';
}
function observations(t,months) {
  const dates=[],monthly=new Set(months),lock=months[+t.lock];
  for(let i=dayNumber(t.start);i<=dayNumber(t.asof);i++){
    const date=iso(new Date(i*86400000)), daily=weekday(date) && date!==t.start;
    const ko=date>lock && date<t.end && (t.ko==='daily'?daily:t.ko==='monthly' && monthly.has(date));
    const ki=t.ki!=='off' && (date===t.end || (t.ki==='american' && daily));
    if(ko || ki || date===t.asof) dates.push({date,ko,ki});
  }
  return dates;
}
function evaluateNote(t,stocks,quick,prior) {
  const error=validate(t,stocks);
  if(error) return {error,rows:[]};
  const months=Array.from({length:+t.months+1},(_,i)=>anniversary(t.start,i));
  const rows=observations(t,months);
  for(const r of rows){
    r.values=stocks.map(s=>r.date===t.start?s.initial:s.prices[r.date]);
    r.ratios=r.values.map((v,i)=>nonnegative(v)?+v / stocks[i].initial * 100:null);
    r.min=r.ratios.includes(null)?null:Math.min(...r.ratios);
    r.hit=r.ki && r.min!==null && r.min<=+t.barrier+1e-10;
    r.call=r.ko && r.min!==null && r.min>=+t.level-1e-10;
  }
  const last=rows.at(-1),earlier=rows.slice(0,-1);
  const ask=quick && earlier.some(r=>r.ki);
  const knownHit=earlier.some(r=>r.hit);
  const conflict=ask && prior && ((prior==='no' && knownHit) ||
    (prior==='yes' && !knownHit && earlier.every(r=>r.min!==null)));
  const warning=quick && earlier.some(r=>r.call)?'Timeline prices indicate an earlier KO. Quick ignores it.':
    conflict?'The prior KI assumption differs from the entered history. Quick uses your assumption.':'';
  let kiDate=ask && prior==='yes'?'prior':'',koDate='',missing='';
  for(const r of quick?[last]:rows){
    if(koDate){r.skip=true;continue}
    if(r.min===null || missing){missing ||= r.date;r.pending=true;continue}
    if(r.hit && !kiDate) kiDate=r.date;
    if(r.call) koDate=r.date;
  }
  const state={rows,ask,warning,kiDate,koDate,last};
  if(missing) return {...state,error:'Enter all closing prices for '+missing+' to continue.'};
  if(ask && !prior && !last.hit) return {...state,error:'Specify whether American KI occurred earlier.'};
  const end=koDate || t.asof,mature=end===t.end,done=mature || Boolean(koDate);
  const principal=Math.round(+t.amount*100),monthly=principal*(+t.rate/1200),interval=+t.freq;
  const payments=[];
  let paid=0,completed=0;
  for(let i=1;i<months.length;i++){
    const date=months[i];
    if(date<=end) completed=i;
    if(i%interval || (koDate && date>end)) continue;
    const amount=Math.round(monthly*interval+1e-8),future=date>end;
    if(!future) paid+=amount;
    payments.push({date,amount,future,cumulative:paid});
  }
  const daily=t.ko==='daily',from=months[completed];
  const elapsed=countDays(from,end,daily),total=mature?0:countDays(from,months[completed+1],daily);
  let accrued=Math.round(monthly*(completed%interval+(total?elapsed/total:0))+1e-8);
  if(koDate && !payments.some(p=>p.date===end)){
    paid+=accrued;
    payments.push({date:end,amount:accrued,future:false,cumulative:paid});
    accrued=0;
  }
  const exposed=mature && (t.ki==='off'||kiDate) && last.min<+t.strike-1e-10;
  const redemption=exposed?Math.round(principal*last.min/t.strike):principal;
  return {...state,end,mature,done,principal,paid,accrued,payments,elapsed,total,
    redemption,profit:paid+redemption-principal,remaining:done?0:dayNumber(t.end)-dayNumber(end)};
}

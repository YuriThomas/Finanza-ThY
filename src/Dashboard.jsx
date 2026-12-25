import React from 'react';
import { INVEST_TYPES, LIQUID_TYPES, buildIndex, accountValue, bookBalance, asOfMonth, categoryKey, isActual, sumMoney, parseAmount, money, estimateCoverage, isBudgetAccount, lastValuation, valuationDate } from './finance.js';
export { INVEST_TYPES } from './finance.js';

/*
 * Dashboard – costruita sulla "Guida alla costruzione dell'area Dashboard".
 * Ogni pagina segue lo stesso schema: KPI in alto, grafico principale al centro,
 * dettaglio in basso. Pagine incluse: Panoramica, Spese, Budget vs consuntivo,
 * Entrate e risparmio, Patrimonio.
 *
 * Regole di calcolo comuni (guida, "Modello dati di base"):
 *  - i giroconti (type 'Transfer') non sono mai entrate né spese;
 *  - le categorie del macro-gruppo "Risparmio" sono versamenti verso obiettivi:
 *    non contano come spesa, ma riducono il "Disponibile del mese";
 *  - ogni importo nelle card è arrotondato all'euro, i decimali restano nel dettaglio.
 */

export const MACROS = [
  { key:'fisse', label:'Fisse', short:'Fisse', color:'#5b8def' },
  { key:'essenziali', label:'Variabili essenziali', short:'Essenziali', color:'#4bb6c9' },
  { key:'discrezionali', label:'Discrezionali', short:'Discrezionali', color:'#c98bd0' },
  { key:'risparmio', label:'Risparmio', short:'Risparmio', color:'#3ecf8e' },
];
const MACRO_BY_KEY = MACROS.reduce((m, x) => { m[x.key] = x; return m; }, {});
const SPEND_MACROS = ['fisse','essenziali','discrezionali'];
const VARIABLE_MACROS = ['essenziali','discrezionali'];

export const DASH_TABS = [
  ['overview','Panoramica'],
  ['spese','Spese'],
  ['budgetvs','Budget vs consuntivo'],
  ['entrate','Entrate e risparmio'],
  ['patrimonio','Patrimonio'],
  ['investimenti','Investimenti'],
];

const ACC_CLASS = {
  'Current Account':'liq', 'Card':'liq', 'Cash':'liq', 'Deposit':'liq',
  'Broker':'inv', 'Crypto':'inv', 'Pension Fund':'prev', 'Loan':'debt', 'Other':'altro',
};
const ACC_CLASSES = [
  { key:'liq', label:'Liquidità', color:'#5b8def' },
  { key:'inv', label:'Investimenti', color:'#e2b341' },
  { key:'prev', label:'Previdenza', color:'#4bb6c9' },
  { key:'altro', label:'Altri beni', color:'#8b7cf6' },
];
const MONO = "'JetBrains Mono',monospace";
const PALETTE = ['#5b8def','#3ecf8e','#e2b341','#8b7cf6','#f0616d','#4bb6c9','#e08a4b','#c98bd0'];

/* ---------------- utilità pure ---------------- */
const addM = (ym, d) => {
  let y = parseInt(ym.slice(0,4),10); let m = parseInt(ym.slice(5,7),10) + d;
  y += Math.floor((m-1)/12); m = (((m-1)%12)+12)%12 + 1;
  return y + '-' + String(m).padStart(2,'0');
};
const daysIn = (ym) => new Date(parseInt(ym.slice(0,4),10), parseInt(ym.slice(5,7),10), 0).getDate();
const monthsBack = (end, n) => { const a=[]; for(let i=n-1;i>=0;i--) a.push(addM(end,-i)); return a; };
const nf0 = new Intl.NumberFormat('it-IT',{ style:'currency', currency:'EUR', maximumFractionDigits:0, minimumFractionDigits:0 });
const e0 = (n) => nf0.format(Math.round(n||0)).replace('-','−');
const signed = (n) => Math.abs(n||0) < 0.5 ? nf0.format(0) : (n >= 0 ? '+' : '−') + nf0.format(Math.abs(Math.round(n)));
const pctTxt = (x) => (x==null || !isFinite(x)) ? '—' : Math.round(x) + '%';
const signedPct = (x) => (x==null || !isFinite(x)) ? '—' : (x >= 0 ? '+' : '−') + Math.abs(Math.round(x)) + '%';
const fmtK = (n) => { const a=Math.abs(n); const s=n<0?'−':''; if(a>=1000) return s + (a/1000).toFixed(a>=10000?0:1).replace('.',',') + 'k'; return s + Math.round(a); };
const niceMax = (v) => { if(!(v>0)) return 10; const p = Math.pow(10, Math.floor(Math.log10(v))); const n = v/p; const s = n<=1?1:n<=2?2:n<=2.5?2.5:n<=5?5:10; return s*p; };
const sum = (arr) => arr.reduce((s,v)=>s+v,0);
const ma3 = (vals) => vals.map((v,i)=> i<2 ? null : (vals[i]+vals[i-1]+vals[i-2])/3);

/* Rendimento annuo ponderato sui flussi (XIRR). flows: [{ t: ms, v }]
   v < 0 = denaro versato, v > 0 = denaro ricevuto (prelievi, valore finale). */
function xirr(flows){
  const f = flows.filter(x => Math.abs(x.v) > 0.005).sort((a,b) => a.t - b.t);
  if(f.length < 2 || !f.some(x => x.v > 0) || !f.some(x => x.v < 0)) return null;
  const t0 = f[0].t; const yr = (t) => (t - t0) / (365 * 864e5);
  const npv = (r) => f.reduce((s,x) => s + x.v / Math.pow(1 + r, yr(x.t)), 0);
  let lo = -0.9999, hi = 10, flo = npv(lo), fhi = npv(hi);
  if(!isFinite(flo) || !isFinite(fhi) || flo * fhi > 0) return null;
  let mid = 0;
  for(let i=0; i<200; i++){
    mid = (lo + hi) / 2; const fm = npv(mid);
    if(Math.abs(fm) < 1e-6) break;
    if(flo * fm < 0){ hi = mid; fhi = fm; } else { lo = mid; flo = fm; }
  }
  return mid;
}

/* ---------------- hook larghezza (grafici nitidi su qualsiasi schermo) ---------------- */
function useWidth(){
  const ref = React.useRef(null);
  const [w, setW] = React.useState(() => (typeof window !== 'undefined') ? Math.max(280, Math.min(640, window.innerWidth - 60)) : 640);
  React.useLayoutEffect(() => {
    const el = ref.current; if(!el) return undefined;
    const upd = () => { const cw = el.clientWidth; if(cw) setW(cw); };
    upd();
    if(typeof ResizeObserver === 'undefined'){ window.addEventListener('resize', upd); return () => window.removeEventListener('resize', upd); }
    const ro = new ResizeObserver(upd); ro.observe(el); return () => ro.disconnect();
  }, []);
  return [ref, w];
}

/* ---------------- piccoli componenti di interfaccia ---------------- */
function levelOf(kind, P){
  if(kind==='ok') return { color:P.green, icon:'✓', label:'In linea' };
  if(kind==='warn') return { color:P.amber, icon:'!', label:'Attenzione' };
  if(kind==='bad') return { color:P.red, icon:'✕', label:'Fuori soglia' };
  return { color:P.muted, icon:'·', label:'' };
}
// Semaforo con icona oltre al colore (leggibile anche per daltonici).
function Light({ level, P, size }){
  const l = levelOf(level, P); const s = size || 18;
  return <span title={l.label} aria-label={l.label} style={{ display:'inline-flex', alignItems:'center', justifyContent:'center', width:s+'px', height:s+'px', borderRadius:'50%', background:l.color, color:'#fff', fontSize:Math.round(s*0.6)+'px', fontWeight:800, flexShrink:0, lineHeight:1 }}>{l.icon}</span>;
}

function Panel({ C, title, sub, right, children, style }){
  return (
    <section style={Object.assign({ background:C.bg2, border:'1px solid '+C.b1, borderRadius:'14px', padding:'18px', minWidth:0 }, style||{})}>
      {(title || right) ? (
        <div style={{ display:'flex', alignItems:'flex-start', justifyContent:'space-between', gap:'12px', marginBottom: sub ? '4px' : '14px' }}>
          {title ? <h3 style={{ margin:0, fontSize:'14.5px', fontWeight:700 }}>{title}</h3> : <span />}
          {right || null}
        </div>
      ) : null}
      {sub ? <div style={{ fontSize:'12px', color:C.t2, marginBottom:'14px', lineHeight:1.45 }}>{sub}</div> : null}
      {children}
    </section>
  );
}

function Empty({ C, text, actionLabel, onAction }){
  return (
    <div style={{ padding:'26px 12px', textAlign:'center', color:C.t2, fontSize:'13px', lineHeight:1.5 }}>
      <div>{text}</div>
      {actionLabel ? <button onClick={onAction} style={{ marginTop:'12px', padding:'8px 14px', borderRadius:'9px', border:'none', background:'#5b8def', color:'#fff', fontWeight:600, fontSize:'12.5px', cursor:'pointer' }}>{actionLabel}</button> : null}
    </div>
  );
}

function Segmented({ C, options, value, onChange }){
  return (
    <div style={{ display:'flex', gap:'2px', background:C.bg1, border:'1px solid '+C.b2, borderRadius:'9px', padding:'3px', flexWrap:'nowrap', overflowX:'auto' }}>
      {options.map(o => (
        <button key={o[0]} onClick={() => onChange(o[0])} style={{ padding:'6px 11px', border:'none', borderRadius:'7px', fontSize:'12.5px', fontWeight:600, cursor:'pointer', whiteSpace:'nowrap', background: value===o[0] ? '#5b8def' : 'transparent', color: value===o[0] ? '#fff' : C.t1 }}>{o[1]}</button>
      ))}
    </div>
  );
}

function KpiCard({C,P,label,value,valueColor,compare,level,onClick}){
  const l=level?levelOf(level,P):null;
  const Tag=onClick?'button':'div';
  return <Tag onClick={onClick} className="fp-kpi" style={{textAlign:'left',background:C.bg2,border:'1px solid '+C.b1,borderRadius:'14px',padding:'15px',cursor:onClick?'pointer':'default',color:C.t0,minWidth:0,display:'flex',flexDirection:'column',gap:'7px'}}>
    <span style={{fontSize:'12px',color:C.t1,fontWeight:600,display:'flex',alignItems:'center',justifyContent:'space-between',gap:6}}>{label}{onClick?<span aria-hidden="true" style={{color:P.accent}}>›</span>:null}</span>
    <span className="fp-kpi-value" style={{fontFamily:MONO,fontWeight:650,color:valueColor||C.t0,overflowWrap:'anywhere'}}>{value}</span>
    <span style={{display:'flex',alignItems:'center',gap:'6px',fontSize:'12px',color:C.t2,lineHeight:1.4}}>
      {l?<Light level={level} P={P} size={15}/>:null}<span>{compare}</span>
    </span>
  </Tag>;
}

/* Barra orizzontale con tacca del periodo precedente (guida, Spese – grafico A). */
function HBar({ C, P, label, sub, value, prev, max, color, rightText, onClick, active }){
  const w=max>0&&value>0?Math.min(100,Math.max(1.5,value/max*100)):0;
  const tick = (prev != null && max > 0) ? Math.min(100, (prev/max)*100) : null;
  return (
    <div onClick={onClick} role={onClick ? 'button' : undefined} tabIndex={onClick ? 0 : undefined}
      onKeyDown={onClick ? (e)=>{ if(e.key==='Enter'||e.key===' '){e.preventDefault();onClick();} } : undefined}
      style={{ cursor: onClick ? 'pointer' : 'default', padding:'6px 8px', margin:'0 -8px', borderRadius:'8px', background: active ? 'rgba(91,141,239,0.10)' : 'transparent' }}>
      <div style={{ display:'flex', justifyContent:'space-between', gap:'10px', fontSize:'12.5px', marginBottom:'5px' }}>
        <span style={{ fontWeight:600, minWidth:0, overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap' }}>{label}{sub ? <span style={{ color:C.t2, fontWeight:500 }}>{'  '}{sub}</span> : null}</span>
        <span style={{ fontFamily:MONO, color:C.t1, flexShrink:0 }}>{rightText}</span>
      </div>
      <div style={{ position:'relative', height:'10px', background:C.b1, borderRadius:'5px' }}>
        <div style={{ height:'100%', width:w+'%', background:color, borderRadius:'5px' }} />
        {tick != null ? <div title={'Periodo precedente: ' + e0(prev)} style={{ position:'absolute', top:'-3px', bottom:'-3px', left:'calc('+tick+'% - 1px)', width:'2px', background:C.t0, borderRadius:'1px' }} /> : null}
      </div>
    </div>
  );
}

function Legend({ C, items }){
  return (
    <div style={{ display:'flex', flexWrap:'wrap', gap:'8px 16px', marginTop:'10px', fontSize:'11.5px', color:C.t1 }}>
      {items.map((it, i) => (
        <span key={i} style={{ display:'inline-flex', alignItems:'center', gap:'6px' }}>
          {it.dash
            ? <svg width="18" height="6"><line x1="0" y1="3" x2="18" y2="3" stroke={it.color} strokeWidth="2" strokeDasharray={it.dash} /></svg>
            : <span style={{ width:'10px', height:'10px', borderRadius:'2px', background:it.color }} />}
          {it.label}
        </span>
      ))}
    </div>
  );
}

/* ---------------- grafici SVG ---------------- */
function CumulativeChart({ C, P, D, budget, actual, elapsed, forecastEnd, lineColor, onDay }){
  const [ref, W] = useWidth();
  const H = 220, l = 46, r = 10, t = 10, b = 24;
  const iw = Math.max(10, W - l - r), ih = H - t - b;
  const maxY = niceMax(Math.max(budget, forecastEnd || 0, ...actual.slice(0, elapsed+1), 1) * 1.05);
  const x = (d) => l + (d / D) * iw;
  const y = (v) => t + ih - (v / maxY) * ih;
  const ideal = (d) => budget * d / D;
  const pts = []; for(let d=0; d<=elapsed; d++) pts.push([x(d), y(actual[d])]);
  const actualPath = pts.map((p,i)=>(i?'L':'M')+p[0].toFixed(1)+' '+p[1].toFixed(1)).join(' ');
  let over = '';
  if(elapsed > 0 && budget > 0){
    const top=[], bottom=[];
    for(let d=0; d<=elapsed; d++){ top.push([x(d), y(Math.max(actual[d], ideal(d)))]); bottom.push([x(d), y(ideal(d))]); }
    over = 'M' + top.map(p=>p[0].toFixed(1)+' '+p[1].toFixed(1)).join(' L') + ' L' + bottom.reverse().map(p=>p[0].toFixed(1)+' '+p[1].toFixed(1)).join(' L') + ' Z';
  }
  const ticks = [0, maxY/2, maxY];
  const xl = [1, 10, 20, D];
  return (
    <div ref={ref} style={{ width:'100%' }}>
      <svg width={W} height={H} style={{ display:'block' }} role="img" aria-label="Spesa cumulata del mese rispetto al budget">
        {ticks.map((v,i)=>(<g key={i}><line x1={l} x2={l+iw} y1={y(v)} y2={y(v)} stroke={C.b1} /><text x={l-6} y={y(v)+4} textAnchor="end" fontSize="10.5" fill={C.t2}>{fmtK(v)}</text></g>))}
        {xl.map((d,i)=>(<text key={i} x={x(d)} y={H-6} textAnchor="middle" fontSize="10.5" fill={C.t2}>{d}</text>))}
        {budget > 0 ? <line x1={x(0)} y1={y(0)} x2={x(D)} y2={y(budget)} stroke={C.t2} strokeWidth="1.5" strokeDasharray="5 4" /> : null}
        {over ? <path d={over} fill={P.red} opacity="0.22" /> : null}
        {elapsed > 0 ? <path d={actualPath} fill="none" stroke={lineColor} strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" /> : null}
        {(elapsed > 0 && elapsed < D && forecastEnd != null) ? <line x1={x(elapsed)} y1={y(actual[elapsed])} x2={x(D)} y2={y(forecastEnd)} stroke={lineColor} strokeWidth="2" strokeDasharray="1.5 4" strokeLinecap="round" /> : null}
        {elapsed > 0 ? <circle cx={x(elapsed)} cy={y(actual[elapsed])} r="4" fill={lineColor} stroke={C.bg2} strokeWidth="2" /> : null}
        {Array.from({ length:D }, (_, i) => i+1).map(d => (
          <rect key={d} x={x(d-1)} y={t} width={Math.max(1, iw/D)} height={ih} fill="transparent" style={{ cursor: d<=elapsed ? 'pointer' : 'default' }} onClick={() => { if(d<=elapsed) onDay(d); }}>
            <title>{'Giorno ' + d + (d<=elapsed ? ' · speso ' + e0(actual[d]) : '') + (budget>0 ? ' · ideale ' + e0(ideal(d)) : '')}</title>
          </rect>
        ))}
      </svg>
    </div>
  );
}

function StackedMonthly({ C, labels, series, line, lineLabel, onMonth }){
  const [ref, W] = useWidth();
  const H = 220, l = 42, r = 8, t = 10, b = 24;
  const n = labels.length; const iw = Math.max(10, W-l-r), ih = H-t-b;
  const totals = labels.map((_,i)=>sum(series.map(s=>s.values[i])));
  const maxY = niceMax(Math.max(1, ...totals, ...(line||[0])) * 1.05);
  const slot = iw / n; const bw = Math.min(28, slot*0.62);
  const y = (v) => t + ih - (v/maxY)*ih;
  const cx = (i) => l + slot*i + slot/2;
  const linePath = line ? line.map((v,i)=>(i?'L':'M')+cx(i).toFixed(1)+' '+y(v).toFixed(1)).join(' ') : '';
  const every = n > 8 && W < 520 ? 2 : 1;
  return (
    <div ref={ref} style={{ width:'100%' }}>
      <svg width={W} height={H} style={{ display:'block' }} role="img" aria-label="Composizione mensile della spesa">
        {[0, maxY/2, maxY].map((v,i)=>(<g key={i}><line x1={l} x2={l+iw} y1={y(v)} y2={y(v)} stroke={C.b1} /><text x={l-6} y={y(v)+4} textAnchor="end" fontSize="10.5" fill={C.t2}>{fmtK(v)}</text></g>))}
        {labels.map((lb,i)=>{
          let acc = 0;
          return (
            <g key={i} style={{ cursor:'pointer' }} onClick={() => onMonth(i)}>
              <rect x={l+slot*i} y={t} width={slot} height={ih} fill="transparent" />
              {series.map((s,si)=>{ const v=s.values[i]; const y1=y(acc+v), y0=y(acc); acc+=v; return v>0 ? <rect key={si} x={cx(i)-bw/2} y={y1} width={bw} height={Math.max(0.5,y0-y1)} fill={s.color} /> : null; })}
              {(i % every === 0) ? <text x={cx(i)} y={H-6} textAnchor="middle" fontSize="10.5" fill={C.t2}>{lb}</text> : null}
              <title>{lb + ' · ' + series.map(s=>s.label+' '+e0(s.values[i])).join(' · ') + (line ? ' · ' + lineLabel + ' ' + e0(line[i]) : '')}</title>
            </g>
          );
        })}
        {line ? <path d={linePath} fill="none" stroke={C.t0} strokeWidth="2" strokeLinejoin="round" /> : null}
        {line ? line.map((v,i)=>(<circle key={i} cx={cx(i)} cy={y(v)} r="3" fill={C.t0} />)) : null}
      </svg>
    </div>
  );
}

function LineTrend({ C, labels, values, color, extra }){
  const [ref, W] = useWidth();
  const H = 170, l = 42, r = 10, t = 10, b = 24;
  const n = labels.length; const iw = Math.max(10, W-l-r), ih = H-t-b;
  const all = values.concat((extra||[]).filter(v=>v!=null));
  const maxY = niceMax(Math.max(1, ...all) * 1.08);
  const x = (i) => l + (n>1 ? (i/(n-1))*iw : iw/2);
  const y = (v) => t + ih - (v/maxY)*ih;
  const path = (vals) => { let d=''; let started=false; vals.forEach((v,i)=>{ if(v==null){ started=false; return; } d += (started?'L':'M') + x(i).toFixed(1)+' '+y(v).toFixed(1)+' '; started=true; }); return d; };
  const every = n > 8 && W < 520 ? 2 : 1;
  return (
    <div ref={ref} style={{ width:'100%' }}>
      <svg width={W} height={H} style={{ display:'block' }} role="img" aria-label="Andamento della categoria">
        {[0, maxY/2, maxY].map((v,i)=>(<g key={i}><line x1={l} x2={l+iw} y1={y(v)} y2={y(v)} stroke={C.b1} /><text x={l-6} y={y(v)+4} textAnchor="end" fontSize="10.5" fill={C.t2}>{fmtK(v)}</text></g>))}
        {labels.map((lb,i)=> (i % every === 0) ? <text key={i} x={x(i)} y={H-6} textAnchor="middle" fontSize="10.5" fill={C.t2}>{lb}</text> : null)}
        {extra ? <path d={path(extra)} fill="none" stroke={C.t1} strokeWidth="1.6" strokeDasharray="5 4" /> : null}
        <path d={path(values)} fill="none" stroke={color} strokeWidth="2.4" strokeLinejoin="round" />
        {values.map((v,i)=>(<circle key={i} cx={x(i)} cy={y(v)} r="3" fill={color}><title>{labels[i] + ': ' + e0(v)}</title></circle>))}
      </svg>
    </div>
  );
}

/* Entrate (blu) e spese (arancio); area verde dove entrate > spese, rossa al contrario. */
function IncomeExpenseChart({ C, P, labels, income, expense, onMonth, aColor, bColor, bDash, aName, bName, aria }){
  const [ref, W] = useWidth();
  const H = 220, l = 42, r = 10, t = 10, b = 24;
  const n = labels.length; const iw = Math.max(10, W-l-r), ih = H-t-b;
  const maxY=niceMax(Math.max(1,...income,...expense)*1.05);
  const minY=Math.min(0,...income,...expense);
  const lo=minY<0?-niceMax(-minY):0;
  const x = (i) => l + (n>1 ? (i/(n-1))*iw : iw/2);
  const y=(v)=>t+ih-((v-lo)/(maxY-lo))*ih;
  const polys = [];
  for(let i=0;i<n-1;i++){
    const d0 = income[i]-expense[i], d1 = income[i+1]-expense[i+1];
    if((d0>=0) === (d1>=0)){
      polys.push({ pos: d0+d1>=0, pts:[[x(i),y(income[i])],[x(i+1),y(income[i+1])],[x(i+1),y(expense[i+1])],[x(i),y(expense[i])]] });
    } else {
      const f = d0/(d0-d1); const xm = x(i) + f*(x(i+1)-x(i)); const vm = income[i] + f*(income[i+1]-income[i]);
      polys.push({ pos: d0>=0, pts:[[x(i),y(income[i])],[xm,y(vm)],[x(i),y(expense[i])]] });
      polys.push({ pos: d1>=0, pts:[[xm,y(vm)],[x(i+1),y(income[i+1])],[x(i+1),y(expense[i+1])]] });
    }
  }
  const path = (vals) => vals.map((v,i)=>(i?'L':'M')+x(i).toFixed(1)+' '+y(v).toFixed(1)).join(' ');
  const every = Math.max(n > 8 && W < 520 ? 2 : 1, Math.ceil(n / Math.max(1, Math.floor(iw / 46))));
  return (
    <div ref={ref} style={{ width:'100%' }}>
      <svg width={W} height={H} style={{ display:'block' }} role="img" aria-label={aria || 'Entrate e spese negli ultimi mesi'}>
        {(lo<0?[lo,0,maxY]:[0,maxY/2,maxY]).map((v,i)=>(<g key={i}><line x1={l} x2={l+iw} y1={y(v)} y2={y(v)} stroke={C.b1} /><text x={l-6} y={y(v)+4} textAnchor="end" fontSize="10.5" fill={C.t2}>{fmtK(v)}</text></g>))}
        {polys.map((p,i)=>(<polygon key={i} points={p.pts.map(q=>q[0].toFixed(1)+','+q[1].toFixed(1)).join(' ')} fill={p.pos ? P.green : P.red} opacity="0.2" />))}
        <path d={path(expense)} fill="none" stroke={bColor || '#e08a4b'} strokeWidth="2.2" strokeLinejoin="round" strokeDasharray={bDash || undefined} />
        <path d={path(income)} fill="none" stroke={aColor || '#5b8def'} strokeWidth="2.2" strokeLinejoin="round" />
        {labels.map((lb,i)=>(
          <g key={i} style={{ cursor:'pointer' }} onClick={()=>onMonth(i)}>
            <rect x={x(i)-iw/(2*Math.max(1,n-1))} y={t} width={iw/Math.max(1,n-1)} height={ih} fill="transparent" />
            {(i % every === 0) ? <text x={x(i)} y={H-6} textAnchor="middle" fontSize="10.5" fill={C.t2}>{lb}</text> : null}
            <title>{lb + ' · ' + (aName || 'entrate') + ' ' + e0(income[i]) + ' · ' + (bName || 'spese') + ' ' + e0(expense[i])}</title>
          </g>
        ))}
      </svg>
    </div>
  );
}

/* Barre del risparmio mensile + linea del tasso % (asse destro) e media mobile 3 mesi. */
function SavingsBars({ C, P, labels, savings, rates, onMonth }){
  const [ref, W] = useWidth();
  const H = 190, l = 42, r = 38, t = 10, b = 24;
  const n = labels.length; const iw = Math.max(10, W-l-r), ih = H-t-b;
  const maxAbs = niceMax(Math.max(1, ...savings.map(Math.abs)));
  const hasNeg = savings.some(v=>v<0);
  const lo = hasNeg ? -maxAbs : 0, hi = maxAbs;
  const y = (v) => t + ih - ((v-lo)/(hi-lo))*ih;
  const rv = rates.filter(v=>v!=null);
  const rLo = Math.min(0, ...rv, 0), rHi = Math.max(10, ...rv);
  const rMin = Math.floor(rLo/10)*10, rMax = Math.ceil(rHi/10)*10;
  const yr = (v) => t + ih - ((v-rMin)/((rMax-rMin)||1))*ih;
  const slot = iw/n; const bw = Math.min(24, slot*0.55); const cx = (i) => l + slot*i + slot/2;
  const lp = (vals) => { let d=''; let s=false; vals.forEach((v,i)=>{ if(v==null){ s=false; return; } d+=(s?'L':'M')+cx(i).toFixed(1)+' '+yr(v).toFixed(1)+' '; s=true; }); return d; };
  const avg=rates.map((v,i)=>i<2||rates.slice(i-2,i+1).some(x=>x==null)?null:sum(rates.slice(i-2,i+1))/3);
  const every = n > 8 && W < 520 ? 2 : 1;
  return (
    <div ref={ref} style={{ width:'100%' }}>
      <svg width={W} height={H} style={{ display:'block' }} role="img" aria-label="Risparmio mensile e tasso di risparmio">
        <line x1={l} x2={l+iw} y1={y(0)} y2={y(0)} stroke={C.b3} />
        <text x={l-6} y={y(hi)+4} textAnchor="end" fontSize="10.5" fill={C.t2}>{fmtK(hi)}</text>
        <text x={l-6} y={y(0)+4} textAnchor="end" fontSize="10.5" fill={C.t2}>0</text>
        {hasNeg ? <text x={l-6} y={y(lo)+4} textAnchor="end" fontSize="10.5" fill={C.t2}>{fmtK(lo)}</text> : null}
        <text x={l+iw+6} y={yr(rMax)+4} fontSize="10.5" fill={C.t2}>{rMax}%</text>
        <text x={l+iw+6} y={yr(rMin)+4} fontSize="10.5" fill={C.t2}>{rMin}%</text>
        {savings.map((v,i)=>{ const y1 = v>=0 ? y(v) : y(0); const h = Math.max(1, Math.abs(y(v)-y(0))); return (
          <g key={i} style={{ cursor:'pointer' }} onClick={()=>onMonth(i)}>
            <rect x={l+slot*i} y={t} width={slot} height={ih} fill="transparent" />
            <rect x={cx(i)-bw/2} y={y1} width={bw} height={h} fill={v>=0 ? P.green : P.red} opacity="0.75" rx="2" />
            {(i % every === 0) ? <text x={cx(i)} y={H-6} textAnchor="middle" fontSize="10.5" fill={C.t2}>{labels[i]}</text> : null}
            <title>{labels[i] + ' · risparmio ' + e0(v) + (rates[i]!=null ? ' · tasso ' + Math.round(rates[i]) + '%' : '')}</title>
          </g>
        ); })}
        <path d={lp(avg)} fill="none" stroke={C.t1} strokeWidth="1.6" strokeDasharray="5 4" />
        <path d={lp(rates)} fill="none" stroke="#8b7cf6" strokeWidth="2" strokeLinejoin="round" />
      </svg>
    </div>
  );
}

function NetWorthArea({ C, P, labels, stacks, debts, net, onMonth }){
  const [ref, W] = useWidth();
  const H = 240, l = 46, r = 10, t = 10, b = 24;
  const n = labels.length; const iw = Math.max(10, W-l-r), ih = H-t-b;
  const posTot = labels.map((_,i)=>sum(stacks.map(s=>s.values[i])));
  const hi = niceMax(Math.max(1, ...posTot, ...net) * 1.05);
  const minNeg = Math.min(0, ...debts, ...net);
  const lo = minNeg < 0 ? -niceMax(-minNeg * 1.05) : 0;
  const x = (i) => l + (n>1 ? (i/(n-1))*iw : iw/2);
  const y = (v) => t + ih - ((v-lo)/(hi-lo))*ih;
  const area = (top, bottom) => 'M' + top.map((v,i)=>x(i).toFixed(1)+' '+y(v).toFixed(1)).join(' L') + ' L' + bottom.map((v,i)=>[x(i),v]).reverse().map(p=>p[0].toFixed(1)+' '+y(p[1]).toFixed(1)).join(' L') + ' Z';
  let base = labels.map(()=>0);
  const layers = stacks.map(s => { const top = base.map((v,i)=>v+s.values[i]); const d = area(top, base); base = top; return { d, color:s.color, label:s.label }; });
  const every = n > 8 && W < 520 ? 2 : 1;
  const grid = lo < 0 ? [lo, 0, hi] : [0, hi/2, hi];
  return (
    <div ref={ref} style={{ width:'100%' }}>
      <svg width={W} height={H} style={{ display:'block' }} role="img" aria-label="Patrimonio: attività, debiti e netto">
        {grid.map((v,i)=>(<g key={i}><line x1={l} x2={l+iw} y1={y(v)} y2={y(v)} stroke={v===0?C.b3:C.b1} /><text x={l-6} y={y(v)+4} textAnchor="end" fontSize="10.5" fill={C.t2}>{fmtK(v)}</text></g>))}
        {layers.map((ly,i)=>(<path key={i} d={ly.d} fill={ly.color} opacity="0.55" />))}
        {lo < 0 ? <path d={area(debts, labels.map(()=>0))} fill={P.red} opacity="0.45" /> : null}
        <path d={net.map((v,i)=>(i?'L':'M')+x(i).toFixed(1)+' '+y(v).toFixed(1)).join(' ')} fill="none" stroke={C.t0} strokeWidth="3" strokeLinejoin="round" />
        {labels.map((lb,i)=>(
          <g key={i} style={{ cursor:'pointer' }} onClick={()=>onMonth(i)}>
            <rect x={x(i)-iw/(2*Math.max(1,n-1))} y={t} width={iw/Math.max(1,n-1)} height={ih} fill="transparent" />
            {(i % every === 0) ? <text x={x(i)} y={H-6} textAnchor="middle" fontSize="10.5" fill={C.t2}>{lb}</text> : null}
            <title>{lb + ' · netto ' + e0(net[i])}</title>
          </g>
        ))}
      </svg>
    </div>
  );
}

/* Waterfall orizzontale: dal budget al forecast, una barra per scostamento. */
function Waterfall({ C, P, start, end, steps, startLabel, endLabel }){
  let cum = start; const rows = [{ label:startLabel, from:0, to:start, kind:'total' }];
  steps.forEach(s => { rows.push({ label:s.label, from:cum, to:cum+s.value, kind: s.value>0 ? 'up' : 'down', value:s.value }); cum += s.value; });
  rows.push({ label:endLabel, from:0, to:end, kind:'total' });
  const lo = Math.min(0, ...rows.map(r=>Math.min(r.from,r.to)));
  const hi = Math.max(1, ...rows.map(r=>Math.max(r.from,r.to)));
  const pos = (v) => ((v-lo)/(hi-lo))*100;
  return (
    <div style={{ display:'flex', flexDirection:'column', gap:'7px' }}>
      {rows.map((r,i)=>{
        const a = pos(Math.min(r.from,r.to)), w = Math.max(0.8, pos(Math.max(r.from,r.to)) - a);
        const color = r.kind==='total' ? C.t2 : (r.kind==='up' ? P.red : P.green);
        return (
          <div key={i} style={{ display:'grid', gridTemplateColumns:'minmax(90px,34%) 1fr auto', alignItems:'center', gap:'10px', fontSize:'12px' }}>
            <span style={{ fontWeight: r.kind==='total' ? 700 : 500, overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap' }}>{r.label}</span>
            <div style={{ position:'relative', height:'14px' }}>
              <div style={{ position:'absolute', left:a+'%', width:w+'%', top:0, bottom:0, background:color, borderRadius:'3px', opacity: r.kind==='total' ? 0.6 : 0.9 }} />
            </div>
            <span style={{ fontFamily:MONO, color: r.kind==='total' ? C.t0 : color, minWidth:'64px', textAlign:'right' }}>{r.kind==='total' ? e0(r.to) : signed(r.value)}</span>
          </div>
        );
      })}
    </div>
  );
}

/* ============================================================================ */

export default function Dashboard({ app }){
  const st = app.state;
  const C = app.getPalette(st.theme);
  const isLight = st.theme === 'light';
  const P = isLight
    ? { text:C.t0, muted:C.t1, dim:C.t2, accent:'#3d6fd6', green:'#0b7d45', red:'#d93025', amber:'#a35200' }
    : { text:C.t0, muted:C.t1, dim:C.t2, accent:'#5b8def', green:'#3ecf8e', red:'#f0616d', amber:'#e2b341' };
  const isMobile = st.isMobile;
  const dash = st.dash;
  const pn = (v) => app.parseNum(v);
  const mask = (s) => app.mask(s);
  const today = app.today();
  const cur = today.slice(0,7);
  const requestedMonth=dash.month||cur;
  const month=(dash.tab!=='budgetvs'&&requestedMonth>cur)?cur:requestedMonth;
  const tab = DASH_TABS.some(x=>x[0]===dash.tab) ? dash.tab : 'overview';
  const setDash=patch=>{
    if(patch.tab&&patch.tab!==dash.tab){app.goDashTab(patch.tab);if(patch.period)app.setState(prev=>({dash:{...prev.dash,period:patch.period}}));return;}
    app.setState(prev=>({dash:{...prev.dash,...patch},...(patch.month&&dash.tab==='budgetvs'?{month:patch.month}:{})}));
  };
  const abbr = (mo) => app.monthAbbr(mo);
  const [showAllCats, setShowAllCats] = React.useState(false);
  const [plan, setPlan] = React.useState(null);
  const [editTargets, setEditTargets] = React.useState(false);
  const [classifyOpen, setClassifyOpen] = React.useState(false);
  const [valDraft, setValDraft] = React.useState(null);
  const touchX = React.useRef(null);

  /* ---- impostazioni (target risparmio e regola 50/30/20, salvati nel record Settings) ---- */
  const settings = (app.store && app.store.get('Settings','settings')) || {};
  const savingsTarget=settings.savingsTarget!=null?pn(settings.savingsTarget):20;
  const rule={needs:50,wants:30,savings:20,...(settings.rule||{})};
  const [ruleDraft,setRuleDraft]=React.useState(null);
  const saveSettings = (patch) => {
    const s = app.store; if(!s) return;
    if(s.get('Settings','settings')) s.update('Settings','settings',patch); else s.create('Settings', Object.assign({ id:'settings' }, patch));
    app.forceUpdate();
  };

  /* ---- macro-gruppi ---- */
  const groupMacro = {}; let unclassified = 0;
  st.groups.forEach(g => { const mk = g.macro || (g.fixed ? 'fisse' : ''); if(!mk) unclassified++; groupMacro[g.name] = mk || 'essenziali'; });
  const catById = {}; st.categories.forEach(c => { catById[c.id] = c; });
  const macroOf = (cid) => { const c = catById[cid]; if(!c) return 'essenziali'; return groupMacro[c.group||''] || 'essenziali'; };
  const expenseCats = st.categories.filter(c => c.type==='Expense');
  const uncategorized={id:'__none__',name:'Senza categoria',type:'Expense',group:'',synthetic:true};
  const spendCats=expenseCats.filter(c=>macroOf(c.id)!=='risparmio').concat(uncategorized);
  const reportingCats=expenseCats.concat(uncategorized);
  const catName = (cid) => cid==='__none__' ? 'Senza categoria' : ((catById[cid]||{}).name || 'Senza categoria');

  /* ---- Un unico indice, condiviso con il motore contabile ---- */
  const ledger=app.budgetLedger();
  const idx=ledger.index;
  const idxA=React.useMemo(()=>dash.accountId?buildIndex(st.transactions.filter(t=>t.accountId===dash.accountId||t.toAccountId===dash.accountId),st.categories,st.accounts,today):idx,[idx,st.transactions,st.categories,st.accounts,dash.accountId,today]);
  const valuationList=st.valuations||[];
  const valuations=valuationList;
  const valsByAcc={};
  valuations.forEach(v=>(valsByAcc[v.accountId]||(valsByAcc[v.accountId]=[])).push(v));
  Object.keys(valsByAcc).forEach(id=>valsByAcc[id].sort((a,b)=>a.month.localeCompare(b.month)));
  const isInvest=a=>!!(a&&INVEST_TYPES[a.type]);
  const cutoff=mo=>asOfMonth(mo,today);
  const accVal=(a,mo)=>accountValue(a,st.transactions,valuations,cutoff(mo),today);
  const bookAt=(a,mo)=>bookBalance(a,st.transactions,cutoff(mo));
  const invFlows=React.useMemo(()=>{
    const m={},first={};
    const push=(id,date,v)=>{if(id)(m[id]||(m[id]=[])).push({date,v});};
    st.transactions.forEach(t=>{
      if(!isActual(t,today))return;
      const d=t.date;[t.accountId,t.toAccountId].forEach(id=>{if(id&&(!first[id]||d<first[id]))first[id]=d;});
      if(t.type==='Transfer'){const a=pn(t.amount);push(t.toAccountId,d,-a);push(t.accountId,d,a);}
    });
    return {m,first};
  },[st.transactions,today]);
  const spentCat=(ix,mo,cid)=>((ix.exp[mo]||{})[cid])||0;
  const budCat=(mo,cid)=>ledger.at(cid,mo).assigned;
  const budgetAct=(mo,cid)=>ledger.at(cid,mo).spent;
  const budgetFunds=(mo,cid)=>Math.max(0,money(ledger.at(cid,mo).carry+budCat(mo,cid)));
  const elapsedOf=mo=>mo<cur?daysIn(mo):(mo===cur?parseInt(today.slice(8,10),10):0);
  const spentFor=(ix,mo,cats)=>sumMoney(cats.map(c=>spentCat(ix,mo,c.id)));
  const catsOfMacro=keys=>reportingCats.filter(c=>keys.includes(macroOf(c.id)));

  /* ---- forecast per categoria (guida, pagina 3) ---- */
  const historyStart=app.earliestMonth();
  const avg3=(cid,mo)=>{const prev=[1,2,3].map(i=>addM(mo,-i)).filter(m=>m>=historyStart);return prev.length?sumMoney(prev.map(m=>budgetAct(m,cid)))/prev.length:0;};
  const forecastCat=(cid,mo)=>{
    const spent=budgetAct(mo,cid),budget=budgetFunds(mo,cid);
    if(mo<cur)return spent;
    if(mo>cur)return budget;
    const d=elapsedOf(mo),D=daysIn(mo),mk=macroOf(cid);
    if(mk==='fisse'||mk==='risparmio')return Math.max(spent,budget);
    const linear=d>0?spent*D/d:spent;
    return money(d<=5?Math.max(spent,avg3(cid,mo)||linear):linear);
  };
  const budgetRows=mo=>reportingCats.map(c=>{
    const budget=budgetFunds(mo,c.id),spent=budgetAct(mo,c.id);
    if(budget<0.005&&Math.abs(spent)<0.005)return null;
    const forecast=forecastCat(c.id,mo),dev=money(forecast-budget),ratio=budget>0?forecast/budget:(forecast>0?Infinity:0);
    const level=ratio>1?'bad':(ratio>=.9?'warn':'ok'),devPct=budget>0?dev/budget*100:null;
    return {id:c.id,name:c.name,group:c.group||'',macro:macroOf(c.id),budget,spent,forecast,dev,devPct,ratio,level,significant:Math.abs(dev)>20&&(devPct==null||Math.abs(devPct)>10),consumed:budget>0?spent/budget*100:null};
  }).filter(Boolean).sort((a,b)=>b.dev-a.dev);
  const fixedCats=catsOfMacro(['fisse']),savingCats=catsOfMacro(['risparmio']);
  const netWorthAt=mo=>sumMoney(st.accounts.map(a=>accVal(a,mo)));
  const liquidAt=mo=>sumMoney(st.accounts.filter(a=>isBudgetAccount(a)&&LIQUID_TYPES[a.type]).map(a=>bookAt(a,mo)));
  const drill=(from,to,extra)=>{app.setState({view:'transactions',drawerOpen:false,txnLimit:150,selectedTxnIds:{},filters:{from,to:to>today?today:to,accountId:dash.accountId||'',categoryId:'',type:'',search:'',status:'actual',...extra}});app.scrollTop();};
  const drillMonth=(mo,extra)=>drill(mo+'-01',app.lastDayOf(mo),extra);

  /* ---- periodo per Spese / Entrate ---- */
  const periodKey = dash.period || '1';
  const periodMonths = (() => {
    if(periodKey === 'ytd'){ const a=[]; let m=month.slice(0,4)+'-01'; while(m<=month){ a.push(m); m=addM(m,1); } return a; }
    return monthsBack(month, parseInt(periodKey,10) || 1);
  })();
  const prevPeriodMonths = periodKey === 'ytd' ? periodMonths.map(m => addM(m,-12)) : periodMonths.map(m => addM(m, -periodMonths.length));
  const periodLabel = periodMonths.length > 1 ? abbr(periodMonths[0]) + ' – ' + abbr(periodMonths[periodMonths.length-1]) : app.monthLabel(month);
  const prevLabel=(periodKey==='ytd'?'stesso periodo '+(parseInt(month.slice(0,4),10)-1):(periodMonths.length>1?'periodo precedente':abbr(addM(month,-1))))+(month===cur?' (stessi giorni)':'');
  const prevEnd=prevPeriodMonths.at(-1), prevCutoff=prevEnd+'-'+String(Math.min(Number(today.slice(-2)),daysIn(prevEnd))).padStart(2,'0');
  const prevIdxA=React.useMemo(()=>month===cur?buildIndex(st.transactions.filter(t=>(!dash.accountId||t.accountId===dash.accountId||t.toAccountId===dash.accountId)&&t.date<=prevCutoff),st.categories,st.accounts,today):idxA,[month,cur,st.transactions,st.categories,st.accounts,dash.accountId,prevCutoff,today,idxA]);

  /* ============================== intestazione ============================== */
  const onTouchStart = (e) => { touchX.current = e.touches && e.touches[0] ? e.touches[0].clientX : null; };
  const onTouchEnd = (e) => { if(touchX.current == null) return; const dx = (e.changedTouches[0].clientX - touchX.current); touchX.current = null; if(Math.abs(dx)>50){const next=addM(month,dx<0?1:-1);if(tab==='budgetvs'||next<=cur)setDash({month:next});} };
  const monthBtn = { width:'32px', height:'32px', borderRadius:'8px', border:'1px solid '+C.b2, background:C.bg1, color:C.t0, cursor:'pointer', fontSize:'16px', lineHeight:1 };
  const selectStyle = { padding:'7px 10px', background:C.bg1, border:'1px solid '+C.b2, borderRadius:'9px', color:C.t0, fontSize:'13px', fontWeight:500, maxWidth:'100%' };
  const usesPeriod = tab === 'spese' || tab === 'entrate';

  const header = (
    <div style={{ display:'flex', alignItems:'center', justifyContent:'space-between', gap:'12px', flexWrap:'wrap', marginBottom:'18px' }}>
      <div onTouchStart={onTouchStart} onTouchEnd={onTouchEnd} style={{ display:'flex', alignItems:'center', gap:'8px' }}>
        <button aria-label="Mese precedente" style={monthBtn} onClick={() => setDash({ month: addM(month,-1) })}>‹</button>
        <div style={{ minWidth:'128px', textAlign:'center', fontWeight:700, fontSize:'15px' }}>{app.monthLabel(month)}</div>
        <button aria-label="Mese successivo" disabled={tab!=='budgetvs'&&month>=cur} style={{...monthBtn,opacity:tab!=='budgetvs'&&month>=cur ? .35 : 1}} onClick={()=>setDash({month:addM(month,1)})}>›</button>
        {month !== cur ? <button onClick={() => setDash({ month: cur })} style={{ marginLeft:'4px', padding:'6px 10px', borderRadius:'8px', border:'none', background:'transparent', color:P.accent, fontWeight:600, fontSize:'12.5px', cursor:'pointer' }}>Oggi</button> : null}
      </div>
      {usesPeriod ? (
        <div style={{ display:'flex', alignItems:'center', gap:'8px', flexWrap:'wrap' }}>
          <Segmented C={C} value={periodKey} onChange={(v)=>setDash({ period:v })} options={[['1','Mese'],['3','3 mesi'],['12','12 mesi'],['ytd','Anno']]} />
          <select value={dash.accountId||''} onChange={(e)=>setDash({ accountId:e.target.value })} style={selectStyle}>
            <option value="">Tutti i conti</option>
            {st.accounts.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}
          </select>
          {tab === 'spese' ? (
            <select value={dash.macro||''} onChange={(e)=>setDash({ macro:e.target.value, spendCat:'' })} style={selectStyle}>
              <option value="">Tutte le spese</option>
              {MACROS.map(m => <option key={m.key} value={m.key}>{m.label}</option>)}
            </select>
          ) : null}
        </div>
      ) : null}
    </div>
  );

  // Classificazione dei gruppi in macro-gruppi, direttamente dalla Dashboard.
  const setGroupMacro = (g, macro) => {
    if(!app.store || !g.id) return;
    app.store.update('Groups', g.id, { macro, fixed: macro==='fisse' });
    app.refresh();
  };
  const classifyPanel = (
    <div style={{ display:'flex', flexDirection:'column', gap:'8px', marginTop:'12px' }}>
      {st.groups.map(g => {
        const val = g.macro || (g.fixed ? 'fisse' : '');
        return (
          <label key={g.id || g.name} style={{ display:'flex', alignItems:'center', justifyContent:'space-between', gap:'10px', fontSize:'13px' }}>
            <span style={{ fontWeight:600, minWidth:0, overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap' }}>{g.name}</span>
            <select value={val} onChange={(e) => setGroupMacro(g, e.target.value)} aria-label={'Macro-gruppo di ' + g.name}
              style={Object.assign({}, selectStyle, { flexShrink:0, minWidth:'170px', border:'1px solid '+(val ? C.b2 : P.amber) })}>
              <option value="">Da classificare</option>
              {MACROS.map(m => <option key={m.key} value={m.key}>{m.label}</option>)}
            </select>
          </label>
        );
      })}
    </div>
  );
  const unclassifiedNote = (unclassified > 0 && (tab==='spese' || tab==='entrate' || tab==='budgetvs')) ? (
    <div style={{ padding:'12px 14px', marginBottom:'16px', borderRadius:'10px', background: isLight ? '#fbf1e1' : 'rgba(226,179,65,0.10)', border:'1px solid '+(isLight ? '#ecd3a8' : 'rgba(226,179,65,0.25)'), fontSize:'12.5px', color:C.t0 }}>
      <div style={{ display:'flex', alignItems:'center', justifyContent:'space-between', gap:'10px', flexWrap:'wrap' }}>
        <span style={{ lineHeight:1.45 }}>{unclassified === 1 ? '1 gruppo non ha' : unclassified + ' gruppi non hanno'} un macro-gruppo: per ora {unclassified === 1 ? 'conta' : 'contano'} come «Variabili essenziali».</span>
        <button onClick={() => setClassifyOpen(!classifyOpen)} style={{ padding:'7px 12px', borderRadius:'8px', border:'none', background:'#5b8def', color:'#fff', fontWeight:600, fontSize:'12.5px', cursor:'pointer' }}>{classifyOpen ? 'Chiudi' : 'Classifica i gruppi'}</button>
      </div>
      {classifyOpen ? classifyPanel : null}
    </div>
  ) : null;

  const tabsMobile = isMobile ? (
    <div style={{ display:'flex', gap:'8px', overflowX:'auto', paddingBottom:'12px', marginBottom:'6px' }}>
      {DASH_TABS.map(x => (
        <button key={x[0]} onClick={() => setDash({ tab:x[0] })} style={{ padding:'8px 14px', borderRadius:'999px', border:'1px solid '+(tab===x[0]?'#5b8def':C.b2), background: tab===x[0]?'#5b8def':C.bg1, color: tab===x[0]?'#fff':C.t1, fontSize:'12.5px', fontWeight:600, cursor:'pointer', whiteSpace:'nowrap', flexShrink:0 }}>{x[1]}</button>
      ))}
    </div>
  ) : null;

  const grid2 = { display:'grid', gridTemplateColumns: isMobile ? '1fr' : 'repeat(2, minmax(0,1fr))', gap:'16px' };
  const kpiGrid={display:'grid',gridTemplateColumns:isMobile?'repeat(2,minmax(0,1fr))':'repeat(auto-fit,minmax(180px,1fr))',gap:isMobile?'10px':'14px',marginBottom:'16px'};

  /* ============================== 1. PANORAMICA ============================== */
  const renderOverview=()=>{
    const D=daysIn(month),d=elapsedOf(month),prev=addM(month,-1);
    const income=idx.inc[month]||0,spend=spentFor(idx,month,spendCats),saved=money(income-spend),rate=income>0?saved/income*100:null;
    const nw=netWorthAt(month),prevNw=netWorthAt(prev),delta=money(nw-prevNw),liquid=liquidAt(month);
    const rows=budgetRows(month),operating=rows.filter(r=>r.macro!=='risparmio');
    const chartBudget=sumMoney(operating.map(r=>r.budget)),actualTotal=sumMoney(operating.map(r=>r.spent));
    const remaining=money(chartBudget-actualTotal);
    const ready=app.readyToAssignNow(),prev3=[1,2,3].map(i=>addM(month,-i)).filter(m=>m>=historyStart);
    const coverage=prev3.length?estimateCoverage(liquid,prev3.map(m=>spentFor(idx,m,catsOfMacro(['fisse','essenziali'])))):null;
    const mode=dash.chartMode==='variable'?'variable':'all';
    const chartRows=operating.filter(r=>mode!=='variable'||VARIABLE_MACROS.includes(r.macro));
    const chartSet=new Set(chartRows.map(r=>r.id));
    const accMap=new Map(st.accounts.map(a=>[a.id,a])),categoryMap=new Map(st.categories.map(c=>[c.id,c]));
    const daily=new Array(D+1).fill(0);
    for(const t of idx.byMonth[month]||[]){
      const id=t.type==='Transfer'&&isBudgetAccount(accMap.get(t.accountId))&&accMap.has(t.toAccountId)&&!isBudgetAccount(accMap.get(t.toAccountId))?(categoryMap.get(t.categoryId)?.type==='Expense'?t.categoryId:'__none__'):(t.type==='Expense'&&isBudgetAccount(accMap.get(t.accountId))?categoryKey(t,categoryMap):'');
      if(chartSet.has(id)){const day=Number(t.date.slice(-2));daily[day]=money(daily[day]+pn(t.amount));}
    }
    const cumulative=daily.reduce((a,v,i)=>{a.push(money((i?a[i-1]:0)+v));return a;},[]);
    const cb=sumMoney(chartRows.map(r=>r.budget)),cf=sumMoney(chartRows.map(r=>r.forecast));
    const lineColor=cf>cb&&cb>0?P.amber:'#5b8def';
    const alerts=rows.filter(r=>r.dev>0.005||r.spent>r.budget+0.005).sort((a,b)=>b.dev-a.dev).slice(0,4);
    const latest=(idx.byMonth[month]||[]).slice().sort((a,b)=>b.date.localeCompare(a.date)).slice(0,5);
    const planned=st.transactions.filter(t=>(t.planned||t.date>today)&&t.date<=today).length;
    const missingAccount=st.transactions.filter(t=>!accMap.has(t.accountId)||(t.type==='Transfer'&&!accMap.has(t.toAccountId))).length;
    const stale=st.accounts.filter(isInvest).filter(a=>!lastValuation(a,valuations,cutoff(month),today)||lastValuation(a,valuations,cutoff(month),today).month!==month).length;
    return <React.Fragment>
      <section className="fp-hero" style={{background:'linear-gradient(120deg,'+C.bg2+','+C.bg1+')',border:'1px solid '+C.b2,borderRadius:'18px',padding:isMobile?'20px':'26px',marginBottom:14}}>
        <div style={{display:'flex',justifyContent:'space-between',gap:10,alignItems:'center'}}>
          <span style={{color:C.t1,fontSize:13,fontWeight:600}}>Patrimonio netto</span>
          <button onClick={()=>app.goDashTab('patrimonio')} className="fp-text-button" style={{color:P.accent}}>Dettaglio ›</button>
        </div>
        <div className="fp-hero-amount" style={{fontFamily:MONO,color:C.t0,fontWeight:700,letterSpacing:'-1.6px',margin:'8px 0'}}>{e0(nw)}</div>
        <div style={{fontSize:13,color:delta>=0?P.green:P.red,fontWeight:600}}>{signed(delta)} <span style={{color:C.t2,fontWeight:500}}>rispetto a {abbr(prev)}</span></div>
        {stale>0?<div style={{marginTop:10,fontSize:12,color:P.amber}}>Valore indicativo: {stale} conti di investimento da aggiornare.</div>:null}
      </section>
      <div style={kpiGrid}>
        <KpiCard C={C} P={P} label="Liquidità del budget" value={e0(liquid)} compare="Conti liquidi inclusi nel budget" onClick={()=>app.go('accounts')}/>
        <KpiCard C={C} P={P} label="Da assegnare · oggi" value={e0(ready)} valueColor={ready<0?P.red:P.green} compare={ready<0?'Somme impegnate oltre la cassa':'Fondi non ancora impegnati'} onClick={()=>app.go('budget')}/>
        <KpiCard C={C} P={P} label="Spese del mese" value={e0(spend)} compare={'Entrate '+e0(income)} onClick={()=>app.goDashTab('spese')}/>
        <KpiCard C={C} P={P} label="Risparmio del mese" value={e0(saved)} valueColor={saved<0?P.red:P.green} compare={rate==null?'Nessuna entrata':pctTxt(rate)+' delle entrate'} onClick={()=>app.goDashTab('entrate')}/>
      </div>
      {(missingAccount||planned)?<div style={{background:C.bg2,border:'1px solid '+C.b2,borderRadius:12,padding:12,marginBottom:14,fontSize:13,color:P.amber}}>
        {missingAccount?<div>Attenzione: {missingAccount} movimenti collegati a conti non più presenti. Verifica lo storico.</div>:null}
        {planned?<button className="fp-text-button" style={{color:P.amber}} onClick={()=>app.showPlanned()}>Hai {planned} movimenti programmati da confermare ›</button>:null}
      </div>:null}
      <Panel C={C} title="Andamento del budget" sub={chartBudget>0?e0(Math.max(0,actualTotal))+' utilizzati su '+e0(chartBudget)+' · '+(remaining>=0?e0(remaining)+' residui':e0(-remaining)+' oltre le somme assegnate'):'Assegna fondi alle categorie per confrontare il consumo.'} style={{marginBottom:16}}
        right={<Segmented C={C} value={mode} onChange={v=>setDash({chartMode:v})} options={ [['all','Tutto'],['variable','Variabili']] }/>}>
        {chartRows.length?<><CumulativeChart C={C} P={P} D={D} budget={cb} actual={cumulative} elapsed={d} forecastEnd={month===cur?cf:null} lineColor={lineColor} onDay={day=>{const dt=month+'-'+String(day).padStart(2,'0');drill(dt,dt,{accountId:'',type:'',budgetOnly:true,budgetCategoryIds:[...chartSet]});}}/>
          <Legend C={C} items={[{color:'#5b8def',label:'Consumo effettivo'},{color:C.t2,label:'Ritmo ideale',dash:'5 4'},{color:lineColor,label:'Previsione',dash:'1.5 4'}]}/>
        </>:<Empty C={C} text="Nessuna attività di budget nel mese." actionLabel="Apri Budget" onAction={()=>app.go('budget')}/>}
      </Panel>
      <div style={grid2}>
        <Panel C={C} title="Da controllare" right={<button className="fp-text-button" style={{color:P.accent}} onClick={()=>app.goDashTab('budgetvs')}>Analisi ›</button>}>
          {alerts.length?alerts.map(r=><div key={r.id} style={{display:'flex',alignItems:'center',gap:10,padding:'6px 0'}}><Light level={r.spent>r.budget?'bad':'warn'} P={P}/><div style={{flex:1,minWidth:0}}><HBar C={C} P={P} label={r.name} value={r.spent} prev={r.budget} max={Math.max(1,r.budget,r.forecast,r.spent)} color={P.amber} rightText={e0(r.spent)+' / '+e0(r.budget)} onClick={()=>drillMonth(month,{categoryId:r.id,accountId:'',budgetOnly:true})}/></div></div>):<Empty C={C} text="Nessuno scostamento previsto nelle categorie."/>}
          {coverage!=null?<div style={{borderTop:'1px solid '+C.b1,marginTop:10,paddingTop:12,fontSize:13,color:C.t1}}>Copertura spese essenziali <b style={{color:C.t0}}>{coverage.toFixed(1).replace('.',',')} mesi</b></div>:null}
        </Panel>
        <Panel C={C} title="Ultimi movimenti" right={<button className="fp-text-button" style={{color:P.accent}} onClick={()=>app.go('transactions')}>Tutti ›</button>}>
          {latest.length?latest.map(t=><button key={t.id} onClick={()=>app.editTransaction(t)} style={{width:'100%',display:'flex',alignItems:'center',justifyContent:'space-between',gap:10,padding:'12px 0',border:0,borderBottom:'1px solid '+C.b1,background:'transparent',color:C.t0,cursor:'pointer',textAlign:'left'}}>
            <span style={{minWidth:0}}><span style={{display:'block',fontSize:13,fontWeight:650,overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}}>{t.description}</span><span style={{fontSize:11.5,color:C.t2}}>{app.fmtDate(t.date)} · {t.type==='Transfer'?'Giroconto':catName(t.categoryId||'__none__')}</span></span>
            <span style={{fontFamily:MONO,fontSize:13,fontWeight:650,color:t.type==='Income'?P.green:C.t0,flexShrink:0}}>{t.type==='Income'?'+':t.type==='Expense'?'−':''}{app.fmtEur(t.amount)}</span>
          </button>):<Empty C={C} text="Nessun movimento registrato nel mese." actionLabel="Nuovo movimento" onAction={()=>app.newTransaction()}/>}
        </Panel>
      </div>
    </React.Fragment>;
  };

  /* ============================== 2. SPESE ============================== */
  const renderSpese = () => {
    const macroF = dash.macro || '';
    const cats=macroF?catsOfMacro([macroF]):spendCats;
    const catSet = {}; cats.forEach(c => { catSet[c.id] = 1; }); if(!macroF) catSet.__none__ = 1;
    const totals=(months,source=idxA)=>{const m={};months.forEach(mo=>Object.keys(source.exp[mo]||{}).forEach(k=>{if(catSet[k])m[k]=money((m[k]||0)+source.exp[mo][k]);}));return m;};
    const curT=totals(periodMonths),prevT=totals(prevPeriodMonths,prevIdxA);
    const total = sum(Object.values(curT)), prevTotal = sum(Object.values(prevT));
    const change = prevTotal > 0 ? ((total - prevTotal) / prevTotal) * 100 : null;
    const periodTxns = []; periodMonths.forEach(mo => (idxA.byMonth[mo]||[]).forEach(t => { if(t.type==='Expense'&&catSet[categoryKey(t,new Map(st.categories.map(c=>[c.id,c])))])periodTxns.push(t); }));
    const elapsedDays = sum(periodMonths.map(elapsedOf));
    const daily = elapsedDays > 0 ? total / elapsedDays : 0;

    let rows = Object.keys(curT).map(k => ({ id:k, name:catName(k), value:curT[k], prev:prevT[k]||0 })).sort((a,b) => b.value - a.value);
    let collapsed = false;
    if(rows.length > 8 && !showAllCats){
      const rest = rows.slice(7);
      rows = rows.slice(0,7).concat([{ id:'__other__', name:'Altro (' + rest.length + ')', value:sum(rest.map(r=>r.value)), prev:sum(rest.map(r=>r.prev)) }]);
      collapsed = true;
    }
    const maxV = Math.max(1, ...rows.map(r => Math.max(r.value, r.prev)));

    // Grafico C: trend di una categoria (si apre dal drill-down)
    const selCat = dash.spendCat && catById[dash.spendCat] ? dash.spendCat : '';
    const m12 = monthsBack(month, 12);
    let catTrend = null;
    if(selCat){
      const vals = m12.map(mo => spentCat(idxA, mo, selCat));
      const tx = periodTxns.filter(t => t.categoryId === selCat);
      catTrend = { vals, avg: ma3(vals), count: tx.length, ticket: tx.length ? sum(tx.map(t=>pn(t.amount))) / tx.length : 0 };
    }

    // Grafico B: composizione mensile per macro-gruppo + linea entrate
    const stackSeries = SPEND_MACROS.map(k => ({ key:k, label:MACRO_BY_KEY[k].short, color:MACRO_BY_KEY[k].color, values: m12.map(mo => spentFor(idxA, mo, catsOfMacro([k]))) }));
    const incomeLine = m12.map(mo => idxA.inc[mo]||0);

    const top = periodTxns.slice().sort((a,b) => pn(b.amount) - pn(a.amount)).slice(0,10);
    const fromMo = periodMonths[0], toMo = periodMonths[periodMonths.length-1];

    return (
      <React.Fragment>
        <div style={kpiGrid}>
          <KpiCard C={C} P={P} label={'Speso · ' + periodLabel} value={e0(total)} compare={(change == null ? 'Nessun dato nel ' : signedPct(change) + ' rispetto al ') + prevLabel} level={change == null ? null : (change <= 0 ? 'ok' : (change <= 10 ? 'warn' : 'bad'))} />
          <KpiCard C={C} P={P} label="Spesa media giornaliera" value={app.fmtEur(daily)} compare={elapsedDays + ' giorni considerati'} />
          <KpiCard C={C} P={P} label="Movimenti di spesa" value={String(periodTxns.length)} compare={'Scontrino medio ' + app.fmtEur(periodTxns.length ? total / periodTxns.length : 0)} />
        </div>
        <div style={grid2}>
          <Panel C={C} title="Spesa per categoria" sub="Tocca una categoria per vederne l'andamento. La tacca indica il periodo precedente.">
            {rows.length === 0 ? <Empty C={C} text="Nessuna spesa in questo periodo." actionLabel="Importa movimenti" onAction={() => app.openImport()} /> :
              <div style={{ display:'flex', flexDirection:'column', gap:'2px' }}>
                {rows.map((r,i) => (
                  <HBar key={r.id} C={C} P={P} label={r.name} value={r.value} prev={r.prev} max={maxV} color={r.id==='__other__' ? C.t3 : PALETTE[i % PALETTE.length]}
                    rightText={e0(r.value) + ' · ' + pctTxt(total > 0 ? (r.value/total)*100 : 0)} active={selCat === r.id}
                    onClick={r.id==='__other__' ? () => setShowAllCats(true) : (r.id==='__none__' ? () => drill(fromMo+'-01', app.lastDayOf(toMo), {type:'Expense',categoryId:'__none__'}) : () => setDash({ spendCat: selCat===r.id ? '' : r.id }))} />
                ))}
                {(!collapsed && showAllCats && rows.length > 8) ? <button onClick={() => setShowAllCats(false)} style={{ alignSelf:'flex-start', marginTop:'6px', border:'none', background:'transparent', color:P.accent, fontWeight:600, fontSize:'12px', cursor:'pointer', padding:0 }}>Raggruppa le minori in «Altro»</button> : null}
              </div>}
          </Panel>
          {catTrend ? (
            <Panel C={C} title={catName(selCat) + ' negli ultimi 12 mesi'} sub={'Movimenti nel periodo: ' + catTrend.count + ' · scontrino medio ' + app.fmtEur(catTrend.ticket)}
              right={<button onClick={() => setDash({ spendCat:'' })} aria-label="Chiudi" style={{ border:'none', background:'transparent', color:C.t1, fontSize:'18px', cursor:'pointer', lineHeight:1 }}>×</button>}>
              <LineTrend C={C} labels={m12.map(abbr)} values={catTrend.vals} extra={catTrend.avg} color="#5b8def" />
              <Legend C={C} items={[{ color:'#5b8def', label:'Spesa mensile' }, { color:C.t1, label:'Media mobile 3 mesi', dash:'5 4' }]} />
              <button onClick={() => drill(fromMo+'-01', app.lastDayOf(toMo), { categoryId:selCat, type:'Expense' })} style={{ marginTop:'12px', padding:'8px 13px', borderRadius:'9px', border:'1px solid '+C.b3, background:C.bg1, color:C.t0, fontWeight:600, fontSize:'12.5px', cursor:'pointer' }}>Apri i movimenti del periodo</button>
            </Panel>
          ) : (
            <Panel C={C} title="Composizione mensile" sub="Ultimi 12 mesi per macro-gruppo; la linea sono le entrate. Tocca un mese per aprirne i movimenti.">
              <StackedMonthly C={C} labels={m12.map(abbr)} series={stackSeries} line={incomeLine} lineLabel="entrate" onMonth={(i) => drillMonth(m12[i])} />
              <Legend C={C} items={stackSeries.map(s => ({ color:s.color, label:s.label })).concat([{ color:C.t0, label:'Entrate' }])} />
            </Panel>
          )}
        </div>
        {catTrend ? (
          <Panel C={C} title="Composizione mensile" sub="Ultimi 12 mesi per macro-gruppo; la linea sono le entrate." style={{ marginTop:'16px' }}>
            <StackedMonthly C={C} labels={m12.map(abbr)} series={stackSeries} line={incomeLine} lineLabel="entrate" onMonth={(i) => drillMonth(m12[i])} />
            <Legend C={C} items={stackSeries.map(s => ({ color:s.color, label:s.label })).concat([{ color:C.t0, label:'Entrate' }])} />
          </Panel>
        ) : null}
        <Panel C={C} title="Le 10 spese più alte del periodo" style={{ marginTop:'16px' }}>
          {top.length === 0 ? <Empty C={C} text="Nessuna spesa in questo periodo." /> :
            <div style={{ display:'flex', flexDirection:'column' }}>
              {top.map(t => (
                <button key={t.id} onClick={() => app.editTransaction(t)} style={{ display:'grid', gridTemplateColumns:'64px 1fr auto', alignItems:'center', gap:'10px', padding:'8px 0', border:'none', borderBottom:'1px solid '+C.b1, background:'transparent', color:C.t0, cursor:'pointer', textAlign:'left', fontSize:'13px' }}>
                  <span style={{ color:C.t2, fontSize:'12px' }}>{app.fmtDate(t.date)}</span>
                  <span style={{ minWidth:0, overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap' }}><b style={{ fontWeight:600 }}>{t.description}</b> <span style={{ color:C.t2 }}>· {catName(t.categoryId||'__none__')}</span></span>
                  <span style={{ fontFamily:MONO, fontWeight:600 }}>{app.fmtEur(pn(t.amount))}</span>
                </button>
              ))}
            </div>}
        </Panel>
      </React.Fragment>
    );
  };

  /* ============================== 3. BUDGET VS CONSUNTIVO ============================== */
  const renderBudgetVs = () => {
    const rows = budgetRows(month);
    const budTot = sum(rows.map(r => r.budget)), spentTot = sum(rows.map(r => r.spent)), fcTot = sum(rows.map(r => r.forecast));
    const devTot = fcTot - budTot; const devTotPct = budTot > 0 ? (devTot / budTot) * 100 : null;
    const totLevel = budTot <= 0 ? null : (fcTot / budTot < 0.9 ? 'ok' : (fcTot <= budTot ? 'warn' : 'bad'));
    const d = elapsedOf(month);
    const earlyNote = month === cur && d <= 5 ? 'Nei primi giorni del mese la previsione delle spese variabili usa la media dei 3 mesi precedenti.' : '';
    const sig = rows.filter(r => r.significant).sort((a,b) => Math.abs(b.dev) - Math.abs(a.dev));
    const steps = sig.slice(0,6).map(r => ({ label:r.name, value:r.dev }));
    const restDev = devTot - sum(steps.map(s => s.value));
    if(Math.abs(restDev) > 0.5) steps.push({ label:'Altre categorie', value:restDev });
    const barMax = Math.max(1, ...rows.map(r => Math.max(r.budget, r.forecast)));
    const next = addM(month, 1);

    const openPlan = () => {
      const lines = expenseCats.filter(c => !c.hidden).map(c => {
        const mk = macroOf(c.id);
        let proposal;
        if(mk === 'fisse' || mk === 'risparmio') proposal = budCat(month, c.id);
        else {const history=[month,addM(month,-1),addM(month,-2)].filter(m=>m>=historyStart);const projected=history.length?sum(history.map(m=>forecastCat(c.id,m)))/history.length:0;proposal=Math.max(0,projected-Math.max(0,budgetFunds(month,c.id)-forecastCat(c.id,month)));}
        proposal = Math.round(proposal);
        return { id:c.id, name:c.name, macro:mk, current:budCat(next, c.id), proposal, value: String(proposal) };
      });
      setPlan({ month: next, lines });
    };
    const confirmPlan = () => {
      if(!plan || !app.store) return;
      const entries=plan.lines.map(l=>[l.id,parseAmount(l.value)]);
      if(entries.some(([,v])=>v==null||v<0)){alert('Controlla gli importi proposti.');return;}
      if(plan.lines.some(l=>l.current!==0)&&!window.confirm('Sostituire anche le assegnazioni già presenti nel mese?'))return;
      if(app.store.upsertBudgets) app.store.upsertBudgets(plan.month, entries);
      else entries.forEach(e => app.store.upsertBudget(plan.month, e[0], e[1]));
      app.refresh(); setPlan(null);
    };

    const th = { textAlign:'right', padding:'8px 8px', fontSize:'11.5px', color:C.t2, fontWeight:600, whiteSpace:'nowrap', borderBottom:'1px solid '+C.b2 };
    const td = { textAlign:'right', padding:'9px 8px', fontFamily:MONO, fontSize:'12.5px', whiteSpace:'nowrap', borderBottom:'1px solid '+C.b1 };

    return (
      <React.Fragment>
        <div style={kpiGrid}>
          <KpiCard C={C} P={P} label="Fondi disponibili a inizio mese" value={e0(budTot)} compare={'Assegnazioni e avanzi di '+abbr(month)} />
          <KpiCard C={C} P={P} label="Attività di budget" value={e0(spentTot)} compare={budTot > 0 ? pctTxt((spentTot/budTot)*100) + ' del budget' : 'Nessun budget'} />
          <KpiCard C={C} P={P} label="Previsione a fine mese" value={e0(fcTot)} level={totLevel} compare={month < cur ? 'Mese chiuso: coincide col consuntivo' : 'Fisse residue + ritmo delle variabili'} />
          <KpiCard C={C} P={P} label="Scostamento previsto" value={signed(devTot)} valueColor={devTot > 0.5 ? P.red : (devTot < -0.5 ? P.green : C.t0)} level={totLevel} compare={devTotPct == null ? '—' : signedPct(devTotPct) + ' rispetto al budget'} />
        </div>
        {earlyNote ? <div style={{ fontSize:'12px', color:C.t1, marginBottom:'12px' }}>{earlyNote}</div> : null}
        {rows.length === 0 ? <Panel C={C}><Empty C={C} text={'Nessun budget assegnato per ' + app.monthLabel(month) + '.'} actionLabel="Aggiungi il tuo primo budget" onAction={() => app.go('budget')} /></Panel> : (
          <React.Fragment>
            <Panel C={C} title="Scostamenti per categoria" sub="Fondi = assegnato + avanzi. Attività = uscite e giroconti verso conti fuori budget. Previsioni indicative." style={{ marginBottom:'16px' }}>
              <div style={{ overflowX:'auto', margin:'0 -4px' }}>
                <table style={{ width:'100%', borderCollapse:'collapse', minWidth: isMobile ? '560px' : 0 }}>
                  <thead><tr>
                    <th style={Object.assign({}, th, { textAlign:'left' })}>Categoria</th>
                    <th style={th}>Fondi</th><th style={th}>Attività</th><th style={th}>% usato</th><th style={th}>Previsione</th><th style={th}>Scostamento</th><th style={Object.assign({}, th, { textAlign:'center' })}> </th>
                  </tr></thead>
                  <tbody>
                    {rows.map(r => (
                      <tr key={r.id} onClick={()=>drillMonth(month,{categoryId:r.id,accountId:'',budgetOnly:true})} style={{ cursor:'pointer', opacity: r.significant ? 1 : 0.62 }}>
                        <td style={Object.assign({}, td, { textAlign:'left', fontFamily:'inherit', fontSize:'13px', fontWeight: r.significant ? 700 : 500, maxWidth:'200px', overflow:'hidden', textOverflow:'ellipsis' })}>{r.name}</td>
                        <td style={td}>{e0(r.budget)}</td>
                        <td style={td}>{e0(r.spent)}</td>
                        <td style={td}>{pctTxt(r.consumed)}</td>
                        <td style={td}>{e0(r.forecast)}</td>
                        <td style={Object.assign({}, td, { color: r.significant ? (r.dev > 0 ? P.red : P.green) : C.t1, fontWeight: r.significant ? 700 : 500 })}>{signed(r.dev)}</td>
                        <td style={Object.assign({}, td, { textAlign:'center' })}><Light level={r.level} P={P} /></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Panel>
            <div style={grid2}>
              <Panel C={C} title="Budget e consuntivo" sub="Barra grigia: budget. Barra colorata: speso; la parte chiara è quanto si prevede di spendere fino a fine mese.">
                <div style={{ display:'flex', flexDirection:'column', gap:'10px' }}>
                  {rows.slice().sort((a,b) => b.budget - a.budget).slice(0,10).map(r => {
                    const col = levelOf(r.level, P).color;
                    return (
                      <div key={r.id}>
                        <div style={{ display:'flex', justifyContent:'space-between', fontSize:'12.5px', marginBottom:'4px', gap:'8px' }}>
                          <span style={{ fontWeight:600, overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap' }}>{r.name}</span>
                          <span style={{ fontFamily:MONO, color:C.t1, flexShrink:0 }}>{e0(r.spent)} / {e0(r.budget)}</span>
                        </div>
                        <div style={{ height:'6px', width:(r.budget/barMax*100)+'%', background:C.b3, borderRadius:'3px', marginBottom:'3px' }} />
                        <div style={{ position:'relative', height:'8px' }}>
                          <div style={{ position:'absolute', left:0, top:0, bottom:0, width:(r.forecast/barMax*100)+'%', background:col, opacity:0.3, borderRadius:'3px' }} />
                          <div style={{ position:'absolute', left:0, top:0, bottom:0, width:(r.spent/barMax*100)+'%', background:col, borderRadius:'3px' }} />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </Panel>
              <Panel C={C} title="Da dove viene lo scostamento" sub="Dal budget totale alla previsione: rosso = sforamento, verde = risparmio.">
                <Waterfall C={C} P={P} start={budTot} end={fcTot} steps={steps} startLabel="Budget" endLabel="Previsione" />
              </Panel>
            </div>
          </React.Fragment>
        )}
        <Panel C={C} title={'Pianifica ' + app.monthLabel(next)} style={{ marginTop:'16px' }}
          sub="Proposta: media degli ultimi 3 consuntivi per le spese variabili, importi attuali per fisse e risparmio. Gli avanzi delle categorie si riportano già al mese successivo.">
          {!plan || plan.month !== next ? (
            <button onClick={openPlan} style={{ padding:'9px 15px', borderRadius:'9px', border:'none', background:'#5b8def', color:'#fff', fontWeight:700, fontSize:'13px', cursor:'pointer' }}>Pianifica il mese successivo</button>
          ) : (
            <React.Fragment>
              <div style={{ overflowX:'auto' }}>
                <table style={{ width:'100%', borderCollapse:'collapse', minWidth: isMobile ? '420px' : 0 }}>
                  <thead><tr>
                    <th style={Object.assign({}, th, { textAlign:'left' })}>Categoria</th><th style={th}>Già assegnato</th><th style={th}>Proposta</th><th style={th}>Nuovo budget</th>
                  </tr></thead>
                  <tbody>
                    {plan.lines.map((l, i) => (
                      <tr key={l.id}>
                        <td style={Object.assign({}, td, { textAlign:'left', fontFamily:'inherit', fontSize:'13px' })}>{l.name} <span style={{ color:C.t2, fontSize:'11.5px' }}>{MACRO_BY_KEY[l.macro].short}</span></td>
                        <td style={td}>{l.current ? e0(l.current) : '—'}</td>
                        <td style={td}>{e0(l.proposal)}</td>
                        <td style={Object.assign({}, td, { padding:'5px 8px' })}>
                          <input inputMode="decimal" value={l.value} aria-label={'Nuovo budget ' + l.name}
                            onChange={(e) => { const lines = plan.lines.slice(); lines[i] = Object.assign({}, l, { value:e.target.value }); setPlan(Object.assign({}, plan, { lines })); }}
                            style={{ width:'92px', textAlign:'right', padding:'6px 8px', background:C.bg0, border:'1px solid '+C.b2, borderRadius:'7px', fontFamily:MONO, fontSize:'12.5px' }} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div style={{ display:'flex', gap:'10px', marginTop:'14px', flexWrap:'wrap', alignItems:'center' }}>
                <button onClick={confirmPlan} style={{ padding:'9px 15px', borderRadius:'9px', border:'none', background:'#5b8def', color:'#fff', fontWeight:700, fontSize:'13px', cursor:'pointer' }}>Conferma il budget di {app.monthLabel(next)}</button>
                <button onClick={() => setPlan(null)} style={{ padding:'9px 15px', borderRadius:'9px', border:'1px solid '+C.b3, background:'transparent', color:C.t0, fontWeight:600, fontSize:'13px', cursor:'pointer' }}>Annulla</button>
                <span style={{ fontSize:'12px', color:C.t2 }}>Totale: <b style={{ fontFamily:MONO, color:C.t0 }}>{e0(sum(plan.lines.map(l => Math.max(0, pn(l.value)))))}</b></span>
              </div>
            </React.Fragment>
          )}
        </Panel>
      </React.Fragment>
    );
  };

  /* ============================== 4. ENTRATE E RISPARMIO ============================== */
  const renderEntrate = () => {
    const incOf = (months) => sum(months.map(mo => idxA.inc[mo]||0));
    const spOf = (months, cats) => sum(months.map(mo => spentFor(idxA, mo, cats || spendCats)));
    const I = incOf(periodMonths), S = spOf(periodMonths), Sv = I - S;
    const rate = I > 0 ? (Sv / I) * 100 : null;
    const Ip=sumMoney(prevPeriodMonths.map(m=>prevIdxA.inc[m]||0)),Sp=sumMoney(prevPeriodMonths.map(m=>spentFor(prevIdxA,m,spendCats))); const rateP = Ip > 0 ? ((Ip - Sp) / Ip) * 100 : null;
    const m12 = monthsBack(month, 12);
    const I12 = incOf(m12), S12 = spOf(m12); const rate12 = I12 > 0 ? ((I12 - S12) / I12) * 100 : null;
    const rateLevel = (r) => r == null ? null : (r >= savingsTarget ? 'ok' : (r >= 10 ? 'warn' : 'bad'));
    const incSeries = m12.map(mo => idxA.inc[mo]||0);
    const expSeries = m12.map(mo => spentFor(idxA, mo, spendCats));
    const savSeries = m12.map((_,i) => incSeries[i] - expSeries[i]);
    const rateSeries = m12.map((_,i) => incSeries[i] > 0 ? (savSeries[i] / incSeries[i]) * 100 : null);
    const hasData = I12 > 0 || S12 > 0;

    // 50/30/20 sul periodo scelto
    const needs = spOf(periodMonths, catsOfMacro(['fisse','essenziali']));
    const wants = spOf(periodMonths, catsOfMacro(['discrezionali']));
    const saved = I - needs - wants;
    const pN = I > 0 ? needs / I * 100 : 0, pW = I > 0 ? wants / I * 100 : 0, pS = I > 0 ? Math.max(0, saved / I * 100) : 0;
    const scale = Math.max(100, pN + pW + pS);
    const segs = [
      { label:'Necessità', pct:pN, target:rule.needs, color:'#5b8def', amt:needs },
      { label:'Desideri', pct:pW, target:rule.wants, color:'#c98bd0', amt:wants },
      { label:'Risparmio', pct:pS, target:rule.savings, color:'#3ecf8e', amt:Math.max(0, saved) },
    ];

    // Entrate per fonte
    const srcCur = {}, srcPrev = {};
    periodMonths.forEach(mo => Object.keys(idxA.incCat[mo]||{}).forEach(k => { srcCur[k] = (srcCur[k]||0) + idxA.incCat[mo][k]; }));
    prevPeriodMonths.forEach(mo => Object.keys(prevIdxA.incCat[mo]||{}).forEach(k=>{srcPrev[k]=(srcPrev[k]||0)+prevIdxA.incCat[mo][k];}));
    const src = Object.keys(srcCur).map(k => ({ id:k, name:catName(k), value:srcCur[k], prev:srcPrev[k]||0 })).sort((a,b) => b.value - a.value);
    const srcMax = Math.max(1, ...src.map(s => Math.max(s.value, s.prev)));
    const aom = app.ageOfMoney(periodMonths, dash.accountId || '');

    const numInput = (val, onChange, label) => (
      <input inputMode="decimal" defaultValue={String(val)} aria-label={label} onBlur={(e) => onChange(Math.max(0, Math.min(100, pn(e.target.value))))}
        style={{ width:'56px', padding:'5px 7px', textAlign:'right', background:C.bg0, border:'1px solid '+C.b2, borderRadius:'7px', fontFamily:MONO, fontSize:'12.5px' }} />
    );

    return (
      <React.Fragment>
        <div style={kpiGrid}>
          <KpiCard C={C} P={P} label={'Entrate · ' + periodLabel} value={e0(I)} compare={'Prima: ' + e0(Ip) + ' (' + prevLabel + ')'} />
          <KpiCard C={C} P={P} label="Risparmiato" value={e0(Sv)} valueColor={Sv < 0 ? P.red : C.t0} compare={'Prima: ' + e0(Ip - Sp)} />
          <KpiCard C={C} P={P} label="Tasso di risparmio" value={pctTxt(rate)} level={rateLevel(rate)} compare={'Obiettivo ' + Math.round(savingsTarget) + '% · prima ' + pctTxt(rateP)} />
          <KpiCard C={C} P={P} label="Media ultimi 12 mesi" value={pctTxt(rate12)} level={rateLevel(rate12)} compare={'Autonomia stimata: ' + (aom == null ? '—' : aom + ' giorni')} />
        </div>
        {!hasData ? <Panel C={C}><Empty C={C} text="Registra entrate e spese per vedere quanto riesci a mettere da parte." actionLabel="Aggiungi un movimento" onAction={() => app.newTransaction()} /></Panel> : (
          <React.Fragment>
            <div style={grid2}>
              <Panel C={C} title="Entrate e spese, ultimi 12 mesi" sub="Area verde quando le entrate superano le spese, rossa al contrario. Tocca un mese per i movimenti.">
                <IncomeExpenseChart C={C} P={P} labels={m12.map(abbr)} income={incSeries} expense={expSeries} onMonth={(i) => drillMonth(m12[i])} />
                <Legend C={C} items={[{ color:'#5b8def', label:'Entrate' }, { color:'#e08a4b', label:'Spese' }]} />
              </Panel>
              <Panel C={C} title="Risparmio mensile" sub="Barre: euro risparmiati. Linea viola: tasso di risparmio (asse destro); tratteggio: media mobile 3 mesi.">
                <SavingsBars C={C} P={P} labels={m12.map(abbr)} savings={savSeries} rates={rateSeries} onMonth={(i) => drillMonth(m12[i])} />
                <Legend C={C} items={[{ color:P.green, label:'Risparmio' }, { color:'#8b7cf6', label:'Tasso %' }, { color:C.t1, label:'Media 3 mesi', dash:'5 4' }]} />
              </Panel>
            </div>
            <div style={Object.assign({}, grid2, { marginTop:'16px' })}>
              <Panel C={C} title={'Regola ' + rule.needs + '/' + rule.wants + '/' + rule.savings}
                sub={'Come si dividono le entrate di ' + periodLabel + ': necessità (fisse + essenziali), desideri (discrezionali), risparmio (quanto resta).'}
                right={<button onClick={()=>{setRuleDraft({needs:rule.needs,wants:rule.wants,savings:rule.savings,target:savingsTarget});setEditTargets(!editTargets);}} style={{ border:'none', background:'transparent', color:P.accent, fontWeight:600, fontSize:'12.5px', cursor:'pointer', whiteSpace:'nowrap' }}>{editTargets ? 'Fatto' : 'Modifica target'}</button>}>
                {I <= 0 ? <Empty C={C} text="Nessuna entrata nel periodo." /> : (
                  <React.Fragment>
                    <div style={{ position:'relative', height:'26px', display:'flex', borderRadius:'7px', overflow:'hidden', background:C.b1 }}>
                      {segs.map((s,i) => <div key={i} title={s.label + ' ' + pctTxt(s.pct)} style={{ width:(s.pct/scale*100)+'%', background:s.color }} />)}
                      {[rule.needs, rule.needs + rule.wants].map((v,i) => <div key={i} style={{ position:'absolute', top:'-2px', bottom:'-2px', left:'calc(' + (v/scale*100) + '% - 1px)', width:'2px', background:C.t0 }} />)}
                    </div>
                    <div style={{ display:'flex', flexDirection:'column', gap:'8px', marginTop:'14px' }}>
                      {segs.map((s,i) => {
                        const lv = i === 2 ? (s.pct >= s.target ? 'ok' : (s.pct >= s.target/2 ? 'warn' : 'bad')) : (s.pct <= s.target ? 'ok' : (s.pct <= s.target + 10 ? 'warn' : 'bad'));
                        return (
                          <div key={i} style={{ display:'flex', alignItems:'center', gap:'10px', fontSize:'12.5px' }}>
                            <span style={{ width:'10px', height:'10px', borderRadius:'2px', background:s.color, flexShrink:0 }} />
                            <span style={{ flex:1, fontWeight:600 }}>{s.label}</span>
                            <span style={{ fontFamily:MONO, color:C.t1 }}>{e0(s.amt)}</span>
                            <span style={{ fontFamily:MONO, minWidth:'78px', textAlign:'right' }}>{pctTxt(s.pct)} <span style={{ color:C.t2 }}>/ {s.target}%</span></span>
                            <Light level={lv} P={P} size={16} />
                          </div>
                        );
                      })}
                    </div>
                    {saved < 0 ? <div style={{ marginTop:'10px', fontSize:'12px', color:P.red }}>Nel periodo hai speso {e0(-saved)} più delle entrate.</div> : null}
                  </React.Fragment>
                )}
                {editTargets&&ruleDraft?<div style={{borderTop:'1px solid '+C.b1,marginTop:14,paddingTop:12,display:'grid',gap:10}}>
                  {[['needs','Necessità'],['wants','Desideri'],['savings','Risparmio'],['target','Obiettivo tasso di risparmio']].map(([key,label])=><label key={key} style={{display:'flex',justifyContent:'space-between',gap:10,alignItems:'center',fontSize:13}}>{label}<input inputMode="decimal" aria-label={label} value={ruleDraft[key]} onChange={e=>setRuleDraft({...ruleDraft,[key]:e.target.value})} style={{width:75,padding:8,borderRadius:8,border:'1px solid '+C.b2,background:C.bg0,color:C.t0,textAlign:'right'}}/></label>)}
                  <button className="fp-primary" onClick={()=>{const vals=['needs','wants','savings','target'].map(k=>parseAmount(ruleDraft[k]));if(vals.some(x=>x==null||x<0||x>100)||Math.abs(vals[0]+vals[1]+vals[2]-100)>.001){alert('Le tre quote devono sommare a 100% e tutti i valori devono essere tra 0 e 100.');return;}saveSettings({rule:{needs:vals[0],wants:vals[1],savings:vals[2]},savingsTarget:vals[3]});setEditTargets(false);}}>Salva obiettivi</button>
                </div>:null}
              </Panel>
              <Panel C={C} title="Entrate per fonte" sub={'Categorie di entrata nel periodo; la tacca indica il ' + prevLabel + '.'}>
                {src.length === 0 ? <Empty C={C} text="Nessuna entrata nel periodo." /> :
                  <div style={{ display:'flex', flexDirection:'column', gap:'2px' }}>
                    {src.map((s,i) => <HBar key={s.id} C={C} P={P} label={s.name} value={s.value} prev={s.prev} max={srcMax} color={PALETTE[i % PALETTE.length]}
                      rightText={e0(s.value) + ' · ' + pctTxt(I > 0 ? s.value/I*100 : 0)}
                      onClick={s.id==='__none__' ? undefined : () => drill(periodMonths[0]+'-01', app.lastDayOf(periodMonths[periodMonths.length-1]), { categoryId:s.id, type:'Income' })} />)}
                  </div>}
              </Panel>
            </div>
          </React.Fragment>
        )}
      </React.Fragment>
    );
  };

  /* ============================== 5. PATRIMONIO ============================== */
  const renderPatrimonio = () => {
    const m12 = monthsBack(month, 12);
    const classOf = (a) => ACC_CLASS[a.type] || 'altro';
    const stacks = ACC_CLASSES.map(cl => ({ label:cl.label, color:cl.color, values: m12.map(mo => sum(st.accounts.filter(a => classOf(a)===cl.key).map(a => Math.max(0, accVal(a, mo))))) }));
    const debts = m12.map(mo => sum(st.accounts.map(a => Math.min(0, accVal(a, mo)))));
    const net = m12.map(mo => netWorthAt(mo));
    const nw = net[net.length-1], nwPrev = netWorthAt(addM(month,-1)), nw12 = netWorthAt(addM(month,-12));
    const dM = nw - nwPrev, d12 = nw - nw12;
    const pctOf = (d, base) => Math.abs(base) > 0.5 ? (d / Math.abs(base)) * 100 : null;
    const prev3 = [0,1,2].map(k => addM(month,-k));
    const loanAccs=st.accounts.filter(a=>a.type==='Loan'||bookAt(a,month)<-.5);
    const full=prev3.filter(m=>m<cur&&m>=historyStart);
    const avgInflow=a=>full.length?sumMoney(st.transactions.filter(t=>isActual(t,today)&&t.type==='Transfer'&&t.toAccountId===a.id&&full.includes(t.date.slice(0,7))).map(t=>t.amount))/full.length:0;
    const payments = sum(loanAccs.map(avgInflow));
    const inc3=full.length?sumMoney(full.map(m=>idx.inc[m]||0))/full.length:0;
    const dti = (loanAccs.length && inc3 > 0) ? (payments / inc3) * 100 : null;
    const dtiLevel = dti == null ? null : (dti < 30 ? 'ok' : (dti <= 35 ? 'warn' : 'bad'));
    const hasAccounts = st.accounts.length > 0;

    return (
      <React.Fragment>
        <div style={kpiGrid}>
          <KpiCard C={C} P={P} label="Patrimonio netto" value={mask(e0(nw))} compare={'Fine ' + abbr(month)} />
          <KpiCard C={C} P={P} label="Variazione del mese" value={mask(signed(dM))} valueColor={dM >= 0 ? P.green : P.red} compare={(dM >= 0 ? '▲ ' : '▼ ') + signedPct(pctOf(dM, nwPrev)) + ' su ' + abbr(addM(month,-1))} />
          <KpiCard C={C} P={P} label="Variazione 12 mesi" value={mask(signed(d12))} valueColor={d12 >= 0 ? P.green : P.red} compare={(d12 >= 0 ? '▲ ' : '▼ ') + signedPct(pctOf(d12, nw12)) + ' su ' + abbr(addM(month,-12))} />
          <KpiCard C={C} P={P} label="Rimborsi capitale / reddito" value={dti == null ? '—' : pctTxt(dti)} level={dtiLevel} compare={loanAccs.length ? 'Rate medie ' + e0(payments) + '/mese · soglia 30%' : 'Nessun prestito registrato'} />
        </div>
        {!hasAccounts ? <Panel C={C}><Empty C={C} text="Aggiungi i tuoi conti per seguire il patrimonio nel tempo." actionLabel="Aggiungi un conto" onAction={() => app.newAccount()} /></Panel> : (
          <React.Fragment>
            <Panel C={C} title="Composizione nel tempo" sub="Attività impilate sopra lo zero, debiti sotto; la linea spessa è il patrimonio netto a fine mese." style={{ marginBottom:'16px' }}>
              <NetWorthArea C={C} P={P} labels={m12.map(abbr)} stacks={stacks} debts={debts} net={net} onMonth={(i) => setDash({ month:m12[i] })} />
              <Legend C={C} items={ACC_CLASSES.map(c => ({ color:c.color, label:c.label })).concat([{ color:P.red, label:'Debiti' }, { color:C.t0, label:'Patrimonio netto' }])} />
            </Panel>
            <div style={grid2}>
              <Panel C={C} title="Conti" sub={'Saldi a fine ' + abbr(month) + ' e variazione sul mese precedente.'}>
                <div style={{ display:'flex', flexDirection:'column' }}>
                  {ACC_CLASSES.concat([{ key:'debt', label:'Prestiti e mutui', color:P.red }]).map(cl => {
                    const accs = st.accounts.filter(a => classOf(a)===cl.key); if(!accs.length) return null;
                    return (
                      <div key={cl.key} style={{ marginBottom:'10px' }}>
                        <div style={{ display:'flex', alignItems:'center', gap:'7px', fontSize:'12px', color:C.t1, fontWeight:700, padding:'4px 0' }}><span style={{ width:'9px', height:'9px', borderRadius:'2px', background:cl.color }} />{cl.label}</div>
                        {accs.map(a => { const b = accVal(a, month), dd = b - accVal(a, addM(month,-1)); return (
                          <div key={a.id} style={{ display:'flex', alignItems:'center', justifyContent:'space-between', gap:'10px', padding:'7px 0', borderBottom:'1px solid '+C.b1, fontSize:'13px' }}>
                            <span style={{ minWidth:0, overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap' }}>{a.name} <span style={{ color:C.t2, fontSize:'11.5px' }}>{a.bank && a.bank!=='—' && a.bank!==a.name ? a.bank : ''}</span></span>
                            <span style={{ display:'flex', gap:'10px', alignItems:'baseline', flexShrink:0 }}>
                              <span style={{ fontFamily:MONO, fontSize:'11.5px', color: Math.abs(dd) < 0.5 ? C.t2 : (dd > 0 ? P.green : P.red) }}>{Math.abs(dd) < 0.5 ? '' : mask(signed(dd))}</span>
                              <span style={{ fontFamily:MONO, fontWeight:600, color: b < 0 ? P.red : C.t0 }}>{mask(e0(b))}</span>
                            </span>
                          </div>
                        ); })}
                      </div>
                    );
                  })}
                </div>
              </Panel>
              <Panel C={C} title="Debiti" sub="Capitale rimborsato nei mesi completi precedenti (giroconti in entrata). Interessi e commissioni vanno registrati separatamente.">
                {loanAccs.length === 0 ? <Empty C={C} text="Nessun debito. Per seguire un prestito, crea un conto di tipo «Prestito / mutuo» con saldo iniziale negativo e registra le rate come trasferimenti verso quel conto." /> :
                  <div style={{ display:'flex', flexDirection:'column', gap:'14px' }}>
                    {loanAccs.map(a => {
                      const residual=Math.max(0,-bookAt(a,month));
                      const initial = Math.max(0, -pn(a.initialBalance));
                      const repaid = initial > 0 ? Math.max(0, Math.min(100, (1 - residual/initial) * 100)) : null;
                      const pay = avgInflow(a);
                      const left = pay > 0 ? Math.ceil(residual / pay) : null;
                      const leftFaster = pay > 0 ? Math.ceil(residual / (pay + 100)) : Math.ceil(residual / 100);
                      return (
                        <div key={a.id} style={{ paddingBottom:'12px', borderBottom:'1px solid '+C.b1 }}>
                          <div style={{ display:'flex', justifyContent:'space-between', gap:'10px', fontSize:'13px', marginBottom:'6px' }}>
                            <b>{a.name}</b><span style={{ fontFamily:MONO, fontWeight:600, color:P.red }}>{mask(e0(residual))}</span>
                          </div>
                          {repaid != null ? (
                            <div style={{ marginBottom:'6px' }}>
                              <div style={{ height:'8px', background:C.b1, borderRadius:'4px' }}><div style={{ height:'100%', width:repaid+'%', background:P.green, borderRadius:'4px' }} /></div>
                              <div style={{ fontSize:'11.5px', color:C.t2, marginTop:'4px' }}>{pctTxt(repaid)} rimborsato</div>
                            </div>
                          ) : null}
                          <div style={{ fontSize:'12px', color:C.t1, lineHeight:1.55 }}>
                            {pay > 0 ? <span>Rata media {e0(pay)}/mese · estinzione teorica {app.monthLabel(addM(month, left))}</span> : <span>Nessuna rata registrata negli ultimi 3 mesi.</span>}
                            {residual > 0 ? <span style={{ display:'block' }}>Con +100 €/mese: {pay > 0 ? ('finisci ' + Math.max(0, left - leftFaster) + ' mesi prima') : ('estinto in ' + leftFaster + ' mesi')}.</span> : null}
                          </div>
                        </div>
                      );
                    })}
                    <div style={{ fontSize:'11px', color:C.t2 }}>Stima puramente aritmetica basata sul capitale rimborsato, non un piano di ammortamento: non considera interessi futuri, variazioni del tasso o costi.</div>
                  </div>}
              </Panel>
            </div>
          </React.Fragment>
        )}
      </React.Fragment>
    );
  };


  /* ============================== 6. INVESTIMENTI (modalità A) ============================== */
  const renderInvestimenti = () => {
    const invAccs = st.accounts.filter(isInvest);
    if(!invAccs.length) return (
      <Panel C={C}><Empty C={C} text="Non hai conti di investimento. Crea un conto di tipo Broker, Crypto o Fondo pensione e registra i versamenti come trasferimenti verso quel conto." actionLabel="Aggiungi un conto" onAction={() => app.newAccount()} /></Panel>
    );
    const selAcc = invAccs.find(a => a.id === dash.invAccount);
    const globalStart = st.transactions.reduce((m, t) => (t.date && (!m || t.date < m)) ? t.date : m, '');
    const sel = selAcc ? [selAcc] : invAccs;
    const endDate=mo=>cutoff(mo);
    const ms = (d) => new Date(d + 'T12:00:00').getTime();
    const startDate = (a) => {
      if(a.initialDate)return a.initialDate;
      const c = [];
      if(invFlows.first[a.id]) c.push(invFlows.first[a.id]);
      const v = (valsByAcc[a.id] || [])[0]; if(v) c.push(v.month + '-01');
      // Senza movimenti né valutazioni, il saldo iniziale si considera versato all'inizio dei dati.
      return c.length ? c.sort()[0] : (globalStart || null);
    };
    const capitalAt = (a, mo) => {
      const end=endDate(mo);
      return money((!a.initialDate||a.initialDate<=end?Math.max(0,pn(a.initialBalance)):0)-sumMoney((invFlows.m[a.id]||[]).filter(f=>f.date<=end).map(f=>f.v)));
    };
    const flowsFor = (a, mo) => {
      const end = endDate(mo); const out = [];
      const init = pn(a.initialBalance); const sd = startDate(a);
      if(init > 0 && sd && sd<=end) out.push({ t: ms(sd), v: -init });
      (invFlows.m[a.id] || []).forEach(f => { if(f.date <= end) out.push({ t: ms(f.date), v: f.v }); });
      out.push({ t: ms(end), v: accVal(a, mo) });
      return out;
    };
    const perfOf = (accs, mo) => {
      const value = sum(accs.map(a => accVal(a, mo)));
      const capital = sum(accs.map(a => capitalAt(a, mo)));
      const gain = value - capital;
      const flows = [].concat(...accs.map(a => flowsFor(a, mo)));
      const ts = flows.filter(f => f.v < 0).map(f => f.t);
      const spanDays = ts.length ? (ms(endDate(mo)) - Math.min(...ts)) / 864e5 : 0;
      const annual = spanDays >= 365 ? xirr(flows) : null;
      return { value, capital, gain, gainPct: capital > 0 ? (gain / capital) * 100 : null, annual: annual == null ? null : annual * 100, spanDays };
    };

    const now = perfOf(sel, month);
    const prevMo = addM(month, -1);
    const prev = perfOf(sel, prevMo);
    const dValue = now.value - prev.value, dCapital = now.capital - prev.capital, dMarket = dValue - dCapital;
    const yearStart = month.slice(0,4) + '-01-01';
    const contribYear = -sum([].concat(...sel.map(a => invFlows.m[a.id] || [])).filter(f => f.date >= yearStart && f.date<=endDate(month)).map(f => f.v));
    const missing = sel.filter(a => !(valsByAcc[a.id] || []).some(v => v.month === month));
    const lastVal = (a) => { const arr = valsByAcc[a.id] || []; const v = arr.filter(x => x.month <= month).slice(-1)[0]; return v ? v.month : null; };

    // Grafico: valore di mercato vs capitale netto investito
    const range = dash.invRange || '12';
    let months;
    if(range === 'all'){
      const firsts = sel.map(startDate).filter(Boolean).sort();
      const from = firsts.length ? firsts[0].slice(0,7) : addM(month,-11);
      months = []; let m = from; while(m <= month && months.length < 240){ months.push(m); m = addM(m,1); }
      if(months.length < 2) months = monthsBack(month, 2);
    } else months = monthsBack(month, parseInt(range,10));
    const valueSeries = months.map(mo => sum(sel.map(a => accVal(a, mo))));
    const capitalSeries = months.map(mo => sum(sel.map(a => capitalAt(a, mo))));

    // Investimenti registrati come spese (non entrano nel capitale investito)
    const invCats = st.categories.filter(c => c.type === 'Expense' && /invest|\bpac\b|\betf\b|azion/i.test(c.name || ''));
    const invCatSet = {}; invCats.forEach(c => { invCatSet[c.id] = 1; });
    const asExpense = st.transactions.filter(t => t.type === 'Expense' && invCatSet[t.categoryId]);

    const months12Label = (mo) => mo ? app.monthLabel(mo) : 'mai';
    const th = { textAlign:'right', padding:'8px 8px', fontSize:'11.5px', color:C.t2, fontWeight:600, whiteSpace:'nowrap', borderBottom:'1px solid '+C.b2 };
    const td = { textAlign:'right', padding:'9px 8px', fontFamily:MONO, fontSize:'12.5px', whiteSpace:'nowrap', borderBottom:'1px solid '+C.b1 };
    const gainColor = (g) => Math.abs(g) < 0.5 ? C.t0 : (g > 0 ? P.green : P.red);

    const openDraft = () => {
      const values = {};
      invAccs.forEach(a => { const v = (valsByAcc[a.id] || []).find(x => x.month === month); values[a.id] = v ? String(pn(v.value)).replace('.', ',') : ''; });
      setValDraft({ month, values });
    };
    const saveDraft = () => {
      if(!valDraft || !app.store) return;
      const entries=Object.keys(valDraft.values).filter(id=>String(valDraft.values[id]).trim()!=='').map(id=>[id,parseAmount(valDraft.values[id]),endDate(valDraft.month)]);
      if(entries.some(([,v])=>v==null||v<0)){alert('Inserisci valori validi e non negativi.');return;}
      if(app.store.upsertValuations) app.store.upsertValuations(valDraft.month, entries);
      else entries.forEach(e => { const ex = valuations.find(v => v.accountId === e[0] && v.month === valDraft.month); if(ex) app.store.update('Valuations', ex.id, { value:e[1] }); else app.store.create('Valuations', { accountId:e[0], month:valDraft.month, value:e[1] }); });
      setValDraft(null); app.refresh(); app.forceUpdate();
    };
    const removeVal=v=>{if(app.store&&window.confirm('Eliminare questa valutazione di mercato?')){app.store.remove('Valuations',v.id);app.refresh();}};
    const history = valuations.filter(v => sel.some(a => a.id === v.accountId)).sort((a,b) => b.month.localeCompare(a.month)).slice(0, 12);
    const accById = {}; st.accounts.forEach(a => { accById[a.id] = a; });
    const draftOpen = valDraft && valDraft.month === month;

    return (
      <React.Fragment>
        <div style={{ display:'flex', alignItems:'center', gap:'8px', flexWrap:'wrap', marginBottom:'14px' }}>
          <select value={selAcc ? selAcc.id : ''} onChange={(e) => setDash({ invAccount:e.target.value })} style={selectStyle}>
            <option value="">Tutti gli investimenti</option>
            {invAccs.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}
          </select>
        </div>
        {asExpense.length ? (
          <div style={{ padding:'10px 14px', marginBottom:'14px', borderRadius:'10px', background: isLight ? '#fbf1e1' : 'rgba(226,179,65,0.10)', border:'1px solid '+(isLight ? '#ecd3a8' : 'rgba(226,179,65,0.25)'), fontSize:'12.5px', lineHeight:1.45 }}>
            Ci sono {asExpense.length} uscite in «{invCats.map(c => c.name).join('», «')}» per {app.fmtEur(sum(asExpense.map(t => pn(t.amount))))}: non entrano nel capitale investito. Se sono versamenti al broker, registrali come trasferimenti verso il conto di investimento.
          </div>
        ) : null}
        <div style={kpiGrid}>
          <KpiCard C={C} P={P} label="Valore di mercato" value={mask(e0(now.value))} level={missing.length ? 'warn' : null}
            compare={missing.length ? (missing.length === 1 ? missing[0].name + ' senza valore di ' : missing.length + ' conti senza valore di ') + abbr(month) : 'Valutato a fine ' + abbr(month)} />
          <KpiCard C={C} P={P} label="Capitale netto investito" value={mask(e0(now.capital))} compare={'Versato nel ' + month.slice(0,4) + ': ' + mask(e0(contribYear))} />
          <KpiCard C={C} P={P} label="Risultato netto stimato" value={mask(signed(now.gain))} valueColor={gainColor(now.gain)}
            compare={(now.gainPct == null ? '—' : signedPct(now.gainPct)) + ' sul capitale investito'} />
          <KpiCard C={C} P={P} label={now.annual != null ? 'Rendimento annuo' : 'Rendimento'} value={now.annual != null ? signedPct(now.annual) : signedPct(now.gainPct)}
            valueColor={gainColor(now.annual != null ? now.annual : (now.gainPct || 0))}
            compare={now.annual != null ? 'Ponderato sui versamenti (XIRR)' : (now.spanDays<365?'Meno di un anno: non annualizzato':'XIRR non calcolabile con i flussi disponibili')} />
          <KpiCard C={C} P={P} label={'Variazione di ' + abbr(month)} value={mask(signed(dValue))} valueColor={gainColor(dValue)}
            compare={'Versamenti ' + mask(signed(dCapital)) + ' · mercato ' + mask(signed(dMarket))} />
        </div>
        <Panel C={C} title="Valore e capitale investito" style={{ marginBottom:'16px' }}
          sub="Linea piena: valore di mercato. Tratteggio: capitale netto versato. L'area è verde quando sei in guadagno, rossa in perdita."
          right={<Segmented C={C} value={range} onChange={(v) => setDash({ invRange:v })} options={[['12','12 mesi'],['36','3 anni'],['all','Tutto']]} />}>
          <IncomeExpenseChart C={C} P={P} labels={months.map(abbr)} income={valueSeries} expense={capitalSeries} onMonth={(i) => setDash({ month:months[i] })}
            aColor="#e2b341" bColor={C.t1} bDash="5 4" aName="valore" bName="capitale" aria="Valore di mercato e capitale investito" />
          <Legend C={C} items={[{ color:'#e2b341', label:'Valore di mercato' }, { color:C.t1, label:'Capitale netto', dash:'5 4' }, { color:P.green, label:'Guadagno' }, { color:P.red, label:'Perdita' }]} />
        </Panel>
        <div style={grid2}>
          <Panel C={C} title={(month===cur?'Valori al '+app.fmtDate(today):'Valori di fine '+abbr(month))} sub="Inserisci il valore alla data indicata, letto dall’estratto del broker. Senza aggiornamento il valore rimane stimato sui movimenti.">
            {month > cur ? <Empty C={C} text="Non puoi inserire il valore di un mese futuro." /> : !draftOpen ? (
              <React.Fragment>
                <div style={{ display:'flex', flexDirection:'column' }}>
                  {invAccs.map(a => { const v = (valsByAcc[a.id] || []).find(x => x.month === month); return (
                    <div key={a.id} style={{ display:'flex', justifyContent:'space-between', gap:'10px', padding:'8px 0', borderBottom:'1px solid '+C.b1, fontSize:'13px' }}>
                      <span style={{ minWidth:0, overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap' }}>{a.name}</span>
                      <span style={{ fontFamily:MONO, color: v ? C.t0 : C.t2 }}>{v ? mask(app.fmtEur(pn(v.value))) : 'da inserire'}</span>
                    </div>
                  ); })}
                </div>
                <button onClick={openDraft} style={{ marginTop:'14px', padding:'9px 15px', borderRadius:'9px', border:'none', background:'#5b8def', color:'#fff', fontWeight:700, fontSize:'13px', cursor:'pointer' }}>Aggiorna i valori</button>
              </React.Fragment>
            ) : (
              <React.Fragment>
                <div style={{ display:'flex', flexDirection:'column', gap:'10px' }}>
                  {invAccs.map(a => (
                    <label key={a.id} style={{ display:'flex', alignItems:'center', justifyContent:'space-between', gap:'10px', fontSize:'13px' }}>
                      <span style={{ minWidth:0 }}>
                        <span style={{ display:'block', fontWeight:600, overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap' }}>{a.name}</span>
                        <span style={{ display:'block', fontSize:'11.5px', color:C.t2 }}>Stima attuale {mask(e0(accVal(a, month)))}</span>
                      </span>
                      <input inputMode="decimal" placeholder="Valore €" value={valDraft.values[a.id] || ''} aria-label={'Valore di ' + a.name}
                        onChange={(e) => setValDraft(Object.assign({}, valDraft, { values: Object.assign({}, valDraft.values, { [a.id]: e.target.value }) }))}
                        style={{ width:'120px', flexShrink:0, textAlign:'right', padding:'8px 10px', background:C.bg0, border:'1px solid '+C.b2, borderRadius:'8px', fontFamily:MONO, fontSize:'13px', color:C.t0 }} />
                    </label>
                  ))}
                </div>
                <div style={{ display:'flex', gap:'10px', marginTop:'14px', flexWrap:'wrap' }}>
                  <button onClick={saveDraft} style={{ padding:'9px 15px', borderRadius:'9px', border:'none', background:'#5b8def', color:'#fff', fontWeight:700, fontSize:'13px', cursor:'pointer' }}>Salva i valori</button>
                  <button onClick={() => setValDraft(null)} style={{ padding:'9px 15px', borderRadius:'9px', border:'1px solid '+C.b3, background:'transparent', color:C.t0, fontWeight:600, fontSize:'13px', cursor:'pointer' }}>Annulla</button>
                </div>
                <div style={{ fontSize:'11.5px', color:C.t2, marginTop:'8px' }}>I campi lasciati vuoti non vengono modificati.</div>
              </React.Fragment>
            )}
          </Panel>
          <Panel C={C} title="Storico valutazioni" sub="Le ultime 12 inserite. Tocca × per eliminarne una.">
            {history.length === 0 ? <Empty C={C} text="Nessuna valutazione inserita: finché non ne aggiungi una, il valore coincide con quanto hai versato." /> :
              <div style={{ display:'flex', flexDirection:'column' }}>
                {history.map(v => (
                  <div key={v.id} style={{ display:'flex', alignItems:'center', justifyContent:'space-between', gap:'10px', padding:'7px 0', borderBottom:'1px solid '+C.b1, fontSize:'13px' }}>
                    <span style={{ minWidth:0, overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap' }}>{app.monthLabel(v.month)} <span style={{ color:C.t2 }}>· {(accById[v.accountId] || {}).name || '—'}</span></span>
                    <span style={{ display:'flex', alignItems:'center', gap:'8px', flexShrink:0 }}>
                      <span style={{ fontFamily:MONO }}>{mask(app.fmtEur(pn(v.value)))}</span>
                      <button onClick={() => removeVal(v)} aria-label={'Elimina valutazione di ' + app.monthLabel(v.month)} style={{ border:'none', background:'transparent', color:C.t2, fontSize:'17px', cursor:'pointer', lineHeight:1, padding:'2px 4px' }}>×</button>
                    </span>
                  </div>
                ))}
              </div>}
          </Panel>
        </div>
        <Panel C={C} title="Per conto" sub={'Situazione a fine ' + abbr(month) + '. Dividendi e commissioni registrati sul conto contano come rendimento, non come versamenti.'} style={{ marginTop:'16px' }}>
          <div style={{ overflowX:'auto', margin:'0 -4px' }}>
            <table style={{ width:'100%', borderCollapse:'collapse', minWidth: isMobile ? '620px' : 0 }}>
              <thead><tr>
                <th style={Object.assign({}, th, { textAlign:'left' })}>Conto</th><th style={th}>Capitale netto</th><th style={th}>Valore</th><th style={th}>Guadagno</th><th style={th}>Rend. annuo</th><th style={th}>Ultimo valore</th>
              </tr></thead>
              <tbody>
                {invAccs.map(a => { const pf = perfOf([a], month); return (
                  <tr key={a.id} onClick={() => setDash({ invAccount: dash.invAccount === a.id ? '' : a.id })} style={{ cursor:'pointer', background: selAcc && selAcc.id === a.id ? 'rgba(91,141,239,0.10)' : 'transparent' }}>
                    <td style={Object.assign({}, td, { textAlign:'left', fontFamily:'inherit', fontSize:'13px', fontWeight:600 })}>{a.name} <span style={{ color:C.t2, fontWeight:500, fontSize:'11.5px' }}>{app.typeLabelAcc(a.type)}</span></td>
                    <td style={td}>{mask(e0(pf.capital))}</td>
                    <td style={td}>{mask(e0(pf.value))}</td>
                    <td style={Object.assign({}, td, { color: gainColor(pf.gain) })}>{mask(signed(pf.gain))} <span style={{ color:C.t2 }}>{pf.gainPct == null ? '' : signedPct(pf.gainPct)}</span></td>
                    <td style={td}>{pf.annual == null ? '—' : signedPct(pf.annual)}</td>
                    <td style={Object.assign({}, td, { fontFamily:'inherit', color: lastVal(a) === month ? C.t1 : P.amber })}>{months12Label(lastVal(a))}</td>
                  </tr>
                ); })}
              </tbody>
            </table>
          </div>
          <div style={{ fontSize:'11px', color:C.t2, marginTop:'10px', lineHeight:1.5 }}>Il rendimento annuo compare dopo almeno un anno di storico. Per i fondi pensione il capitale netto comprende solo i versamenti registrati come trasferimenti.</div>
        </Panel>
      </React.Fragment>
    );
  };

  const body = tab === 'spese' ? renderSpese() : tab === 'budgetvs' ? renderBudgetVs() : tab === 'entrate' ? renderEntrate() : tab === 'patrimonio' ? renderPatrimonio() : tab === 'investimenti' ? renderInvestimenti() : renderOverview();
  return (
    <div style={{ maxWidth:'1080px', margin:'0 auto' }}>
      {/* Navigazione per area nel layout principale. */}
      {header}
      {unclassifiedNote}
      {body}
    </div>
  );
}

import React from 'react';
import { createClient } from '@supabase/supabase-js';
import './index.css';
import Dashboard, { DASH_TABS, MACROS } from './Dashboard.jsx';
import { INVEST_TYPES, LIQUID_TYPES, localTodayIso, parseAmount, money, sumMoney, parseDate as parseLedgerDate,
  monthEnd, asOfMonth, addMonth as nextMonth, bookBalance as ledgerBalance, accountValue, lastValuation, valuationDate,
  buildBudgetLedger, budgetMovementCategory, isBudgetAccount, parseCsv as readCsv, transactionFingerprint, validateBackup, validMonth } from './finance.js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;
const supabase = createClient(supabaseUrl, supabaseKey);

// Adds a hover style on top of a base style object without needing React state:
// applies `hover` styles directly to the DOM node on mouseenter and restores `base` on mouseleave.
function hoverStyle(base, hover) {
  return {
    style: base,
    onMouseEnter: (e) => Object.assign(e.currentTarget.style, hover),
    onMouseLeave: (e) => Object.assign(e.currentTarget.style, base),
  };
}

const APP_STYLES = `
.fp-app, .fp-app * { box-sizing:border-box; }
.fp-app { display:flex; height:100vh; height:100dvh; min-height:0; width:100%; overflow:hidden; background:var(--fp-bg); color:var(--fp-text); font-family:'Hanken Grotesk',system-ui,-apple-system,sans-serif; -webkit-font-smoothing:antialiased; font-size:14px; }
.fp-app button,.fp-app input,.fp-app select,.fp-app textarea { font-family:inherit; }
.fp-app button:focus-visible,.fp-app input:focus-visible,.fp-app select:focus-visible,.fp-app textarea:focus-visible { outline:2px solid var(--fp-accent); outline-offset:2px; }
.fp-app button:disabled { cursor:default; opacity:.5; }
.fp-sidebar { flex:0 0 226px; background:var(--fp-surface); border-right:1px solid var(--fp-border); padding:22px 14px; display:flex; flex-direction:column; gap:22px; overflow-y:auto; }
.fp-brand { display:flex; gap:10px; align-items:center; font-weight:750; font-size:15px; padding:4px 8px; }
.fp-brand-icon { background:#416fcb; color:white; width:36px; height:36px; border-radius:11px; display:grid; place-items:center; }
.fp-main { flex:1; min-width:0; height:100%; overflow:auto; overscroll-behavior-y:contain; }
.fp-topbar { display:flex; align-items:center; justify-content:space-between; gap:14px; padding:18px 26px; border-bottom:1px solid var(--fp-border); background:var(--fp-bg); }
.fp-top-title { margin:0; font-size:22px; font-weight:750; letter-spacing:-.4px; white-space:normal; overflow-wrap:anywhere; }
.fp-top-actions { display:flex; align-items:center; gap:8px; flex-shrink:0; }
.fp-icon-btn,.fp-primary,.fp-outline,.fp-text-button { display:inline-flex; align-items:center; justify-content:center; gap:8px; cursor:pointer; font-weight:650; border-radius:10px; font-size:13px; white-space:nowrap; }
.fp-icon-btn { width:42px;height:42px; border:1px solid var(--fp-border); background:var(--fp-surface); color:var(--fp-text); padding:0; }
.fp-primary { background:#416fcb;color:white;border:1px solid #416fcb;min-height:42px;padding:10px 15px; }
.fp-outline { color:var(--fp-text); background:var(--fp-panel); border:1px solid var(--fp-border); min-height:40px;padding:9px 13px; }
.fp-text-button { border:0;background:transparent;color:var(--fp-accent);padding:5px 0;white-space:normal;text-align:left; }
.fp-nav { display:flex; flex-direction:column;gap:4px; }
.fp-nav button { display:flex;align-items:center;gap:12px;padding:12px;color:var(--fp-muted);background:transparent;border:0;border-radius:10px;font-size:14px;font-weight:650;text-align:left;cursor:pointer;min-height:45px; }
.fp-nav button[aria-current="page"] { color:var(--fp-accent);background:var(--fp-selected); }
.fp-subnav { display:flex;gap:6px;max-width:1080px;margin:0 auto 16px;overflow-x:auto;scrollbar-width:thin;padding:2px 0 6px; }
.fp-subnav button { flex-shrink:0;min-height:42px;padding:8px 14px;border:1px solid var(--fp-border);border-radius:10px;background:var(--fp-panel);color:var(--fp-muted);font-size:13px;font-weight:650;cursor:pointer; }
.fp-subnav button[aria-current="page"] { background:var(--fp-selected);border-color:var(--fp-accent);color:var(--fp-accent); }
.fp-content { padding:24px 28px 36px; min-width:0; }
.fp-kpi-value { font-size:clamp(17px,2.2vw,24px); }
.fp-hero-amount { font-size:clamp(30px,5vw,47px);overflow-wrap:anywhere; }
.fp-banner { max-width:1080px;margin:0 auto 14px; border:1px solid var(--fp-border);border-radius:12px;padding:12px;display:flex;align-items:center;gap:10px;flex-wrap:wrap;background:var(--fp-panel);font-size:13px; }
.fp-settings-overlay { position:fixed;inset:0;z-index:90;background:rgba(0,0,0,.58);display:flex;align-items:center;justify-content:center;padding:16px; }
.fp-settings { width:min(440px,100%);max-height:calc(100dvh - 32px);overflow:auto;border-radius:18px;background:var(--fp-panel);border:1px solid var(--fp-border);padding:20px;box-shadow:0 12px 40px rgba(0,0,0,.35); }
.fp-settings button,.fp-settings label.fp-outline { width:100%;justify-content:flex-start;white-space:normal;text-align:left; }
.fp-modal-card { width:100%; max-height:90vh; max-height:90dvh; overflow-y:auto; }
.fp-bottom-nav { display:none; }
.fp-app input:not([type=checkbox]),.fp-app select,.fp-app textarea { max-width:100%;min-width:0;color:var(--fp-text); }
.fp-app svg { flex-shrink:0; }
.fp-app table { font-variant-numeric:tabular-nums; }
.fp-app .fp-account-grid { grid-template-columns:repeat(auto-fit,minmax(min(320px,100%),1fr)) !important; }
.fp-app .fp-account-badges { flex-wrap:wrap;justify-content:flex-start!important;gap:8px!important; }
.fp-app .fp-account-badges > div { flex-wrap:wrap; }
@media(max-width:859px) {
  .fp-sidebar { display:none; }
  .fp-topbar { padding:12px 12px; gap:8px; }
  .fp-top-title { font-size:18px;letter-spacing:-.3px; }
  .fp-top-actions { gap:6px; }
  .fp-icon-btn { width:40px;height:40px; }
  .fp-primary { min-height:40px;padding:9px 11px; }
  .fp-primary .fp-primary-label { display:none; }
  .fp-content { padding:14px 12px calc(88px + env(safe-area-inset-bottom,0px)); }
  .fp-bottom-nav { position:fixed;z-index:45;bottom:0;left:0;right:0;display:grid;grid-template-columns:repeat(4,minmax(0,1fr));background:var(--fp-surface);border-top:1px solid var(--fp-border);padding:5px 6px calc(5px + env(safe-area-inset-bottom,0px));box-shadow:0 -4px 18px rgba(0,0,0,.06); }
  .fp-bottom-nav button { display:flex;align-items:center;justify-content:center;flex-direction:column;gap:4px;min-height:54px;background:transparent;color:var(--fp-muted);border:0;border-radius:10px;font-size:11px;font-weight:650;cursor:pointer;padding:6px 2px; }
  .fp-bottom-nav button[aria-current="page"] { color:var(--fp-accent);background:var(--fp-selected); }
  .fp-app input:not([type=checkbox]),.fp-app select,.fp-app textarea { font-size:16px!important; }
  .fp-kpi { padding:12px!important; }
  .fp-kpi-value { font-size:20px; }
  .fp-app [data-modal-card] { max-height:calc(100dvh - 28px)!important;width:100%!important;border-radius:16px!important; }
  .fp-modal-overlay { padding:12px!important;align-items:flex-end!important;padding-bottom:calc(12px + env(safe-area-inset-bottom,0px))!important; }
  .fp-budget-grid { grid-template-columns:minmax(0,1fr) minmax(70px,82px) minmax(84px,98px)!important;padding-left:9px!important;padding-right:9px!important;gap:6px!important; }
  .fp-budget-grid button { min-height:36px; }
  .fp-budget-grid > div:last-child span { font-size:11.5px!important; overflow-wrap:anywhere; max-width:100%; }
  .fp-budget-grid > div:last-child > span { padding-left:4px!important;padding-right:4px!important; }
  .fp-budget-grid .fp-budget-move { min-width:30px!important;min-height:32px!important; }
  .fp-app section { min-width:0; }
  .fp-app .fp-category-grid { grid-template-columns:minmax(0,1fr)!important; }
  .fp-app .fp-transaction-filters label { flex:1 1 43%!important;min-width:0!important; }
  .fp-app .fp-transaction-filters select { min-width:0!important;width:100%; }
  .fp-app .fp-transaction-filters input { width:100%; }
  .fp-app .fp-modal-fields { padding:16px!important; }
  .fp-app .fp-modal-fields > div { min-width:0; }
  .fp-app .fp-modal-fields label { min-width:0; }
}
@media(max-width:350px){.fp-content{padding-left:8px;padding-right:8px}.fp-topbar{padding:10px 8px}.fp-kpi-value{font-size:17px}.fp-top-title{font-size:16px}.fp-top-actions{gap:4px}.fp-icon-btn{width:36px}.fp-budget-grid{grid-template-columns:minmax(0,1fr) 64px 78px!important}}
@media(prefers-reduced-motion:reduce){.fp-app *{animation:none!important;transition:none!important;scroll-behavior:auto!important}}
`;

function Glyph({name,size=21}){
  const paths={
    home:<><path d="M3 10.5 12 3l9 7.5V21h-6v-7H9v7H3z"/></>,
    budget:<><rect x="3" y="5" width="18" height="14" rx="3"/><path d="M3 10h18M15 14h3"/></>,
    movements:<><path d="M4 7h15m-4-4 4 4-4 4M20 17H5m4-4-4 4 4 4"/></>,
    wealth:<><path d="M3 20h18M5 16v-5m5 5V7m5 9V4m5 12v-8"/></>,
    settings:<><circle cx="12" cy="12" r="3"/><path d="M12 2v3m0 14v3M2 12h3m14 0h3M5 5l2 2m10 10 2 2M19 5l-2 2M7 17l-2 2"/></>,
    eye:<><path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/></>,
    eyeoff:<><path d="M3 3l18 18M2 12s4-7 10-7c6 0 10 7 10 7a15 15 0 0 1-3 3M5 8a15 15 0 0 0-3 4s4 7 10 7c1.4 0 2.8-.4 4-1"/><path d="M9 10a3 3 0 0 0 4 4"/></>,
    plus:<path d="M12 5v14M5 12h14"/>,
    close:<path d="m6 6 12 12M18 6 6 18"/>,
    check:<path d="m4 12 5 5L20 6"/>,
    download:<><path d="M12 3v12m-5-5 5 5 5-5M4 17v4h16v-4"/></>,
    upload:<><path d="M12 16V4m-5 5 5-5 5 5M4 17v4h16v-4"/></>
  };
  return <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">{paths[name]||paths.home}</svg>;
}
function FinanceNav({app,mobile=false}){
  return <nav className={mobile?'fp-bottom-nav':'fp-nav'} aria-label="Navigazione principale">
    {[['home','Home'],['budget','Budget'],['movements','Movimenti'],['wealth','Patrimonio']].map(([key,label])=><button key={key} aria-current={app.navArea()===key?'page':undefined} onClick={()=>app.navigate(key)}><Glyph name={key}/><span>{label}</span></button>)}
  </nav>;
}
function SecondaryNav({app}){
  const area=app.navArea(),{view,dash}=app.state;
  const tabs=area==='home'?[['overview','Panoramica'],['spese','Spese'],['entrate','Entrate e risparmio']]:area==='budget'?[['budget','Assegnazioni'],['budgetvs','Analisi e pianificazione']]:area==='wealth'?[['patrimonio','Patrimonio netto'],['accounts','Conti'],['investimenti','Investimenti']]:[];
  if(!tabs.length)return null;
  const active=view==='dashboard'?dash.tab:view;
  return <nav className="fp-subnav" aria-label="Sezioni dell'area">{tabs.map(([id,label])=><button key={id} aria-current={active===id?'page':undefined} onClick={()=>['budget','accounts'].includes(id)?app.go(id):app.goDashTab(id)}>{label}</button>)}</nav>;
}
function SettingsMenu({app,C}){
  return <div className="fp-settings-overlay" onClick={()=>app.setState({settingsOpen:false})}>
    <section className="fp-settings" role="dialog" aria-modal="true" aria-label="Impostazioni" onClick={e=>e.stopPropagation()}>
      <div style={{display:'flex',justifyContent:'space-between',alignItems:'center',marginBottom:16}}><h2 style={{fontSize:20,margin:0}}>Impostazioni</h2><button className="fp-icon-btn" aria-label="Chiudi impostazioni" onClick={()=>app.setState({settingsOpen:false})}><Glyph name="close"/></button></div>
      <div style={{display:'grid',gap:9}}>
        <button className="fp-outline" onClick={()=>app.go('categories')}>Categorie e gruppi</button>
        <button className="fp-outline" onClick={()=>app.toggleTheme()}>{app.state.theme==='light'?'Tema scuro':'Tema chiaro'}</button>
        <div style={{color:C.t2,fontSize:12,marginTop:8}}>Archivio dati</div>
        <button className="fp-outline" onClick={()=>app.exportBackup()}><Glyph name="download" size={18}/>Scarica backup completo (JSON)</button>
        <label className="fp-outline" style={{cursor:'pointer'}}><Glyph name="upload" size={18}/>Ripristina da backup<input type="file" accept=".json,application/json" style={{display:'none'}} onChange={e=>app.restoreBackupFile(e)}/></label>
        <button className="fp-outline" onClick={()=>app.reloadCloud()}>Ricarica archivio cloud</button>
        <details style={{borderTop:'1px solid '+C.b1,paddingTop:10,marginTop:6}}><summary style={{cursor:'pointer',color:C.t2,fontSize:13}}>Operazioni avanzate</summary><button className="fp-outline" style={{marginTop:10,color:C.chipRed}} onClick={()=>app.resetBudgets()}>Azzera tutte le assegnazioni</button></details>
        <button className="fp-outline" style={{marginTop:8,color:C.chipRed}} onClick={()=>app.logout()}>Esci</button>
      </div>
    </section>
  </div>;
}

// ---- Supabase cloud storage ----
// I dati dell'app vengono salvati in Supabase nella tabella user_finance_store.
// Ogni utente autenticato legge e aggiorna solo il proprio record grazie alle policy RLS.
class App extends React.Component {
  constructor(props){
    super(props);
    const startView = ['dashboard','budget','transactions','accounts','categories'].includes(this.props.startView) ? this.props.startView : 'dashboard';
    const isMobile = (typeof window !== 'undefined') ? window.innerWidth < 860 : false;
    const rememberedUser = (typeof window !== 'undefined') ? (localStorage.getItem('fp_remember_user') || '') : '';
    const privacyMode = (typeof window !== 'undefined') ? (localStorage.getItem('fp_privacy') === '1') : false;
    this.store = null;
    this._supabaseUser = null;
    this._authEpoch = 0;
    this._budgetLedgerCache = null;
    this.state = {
      view: startView,
      month: localTodayIso().slice(0, 7),
      isMobile: isMobile,
      drawerOpen: false,
      mobileMoreOpen: false,
      collapsed: false,
      auth: { loggedIn:false, busy:false, username: rememberedUser, password:'', remember: !!rememberedUser, error:'', mode:'login', info:'', newPassword:'', newPassword2:'' },
      filters: { from:'', to:'', accountId:'', categoryId:'', type:'', search:'' },
      dash: { tab:'overview', month:'', period:'1', accountId:'', macro:'', spendCat:'', chartMode:'all', invAccount:'', invRange:'12' },
      modal: { open:false, kind:null, mode:'create', data:{} },
      accounts: [],
      transactions: [],
      categories: [],
      groups: [],
      budgets: [],
      categoryNotes: [],
      valuations: [],
      recurring: [],
      notice: '',
      settingsOpen: false,
      showAdvancedTxn: false,
      budgetEdits: {},
      collapsedGroups: {},
      theme: (typeof window !== 'undefined' && localStorage.getItem('fp_theme') === 'light') ? 'light' : 'dark',
      selectedTxnIds: {},
      budgetStickyH: 0,
      budgetKeypad: null,
      detailCategoryId: null,
      statsPopoverOpen: false,
      noteEdits: {},
      targetEditor: null,
      moveMoney: null,
      privacyMode,
      syncStatus: 'idle',
      txnLimit: 150,
    };
    this.accountTypes = [
      ['Current Account','Conto corrente'],['Card','Carta'],['Deposit','Deposito'],
      ['Broker','Broker'],['Pension Fund','Fondo pensione'],['Cash','Contanti'],
      ['Crypto','Crypto'],['Loan','Prestito / mutuo'],['Other','Altro']
    ];
    this.monthNames = ['Gennaio','Febbraio','Marzo','Aprile','Maggio','Giugno','Luglio','Agosto','Settembre','Ottobre','Novembre','Dicembre'];
    this.monthAbbrArr = ['Gen','Feb','Mar','Apr','Mag','Giu','Lug','Ago','Set','Ott','Nov','Dic'];
    this.budgetInputRefs = {};
    this.budgetStickyRef = React.createRef();
  }

  componentDidMount(){
    this._onResize = () => {
      const m = window.innerWidth < 860;
      if (m !== this.state.isMobile) this.setState({ isMobile:m, drawerOpen:false });
    };
    window.addEventListener('resize', this._onResize);
    this._onBudgetFocus = (e) => { if (this.isBudgetDomInput(e.target) && e.target.select) e.target.select(); };
    window.addEventListener('focusin', this._onBudgetFocus);
    this._onKey = (e) => {
      if (this.isBudgetDomInput(e.target) && ['Enter','Tab','ArrowDown','ArrowUp'].includes(e.key)){
        e.preventDefault();
        const delta = (e.key==='ArrowUp' || (e.key==='Tab' && e.shiftKey)) ? -1 : 1;
        this.moveBudgetDomFocus(e.target, delta);
        return;
      }
      if(e.key==='Escape'){if(this.state.modal.open)this.closeModal();else if(this.state.settingsOpen)this.setState({settingsOpen:false});}
    };
    window.addEventListener('keydown', this._onKey);
    this.measureBudgetSticky();
    const { data: authListener } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'PASSWORD_RECOVERY'){
        this.setState({ auth: { ...this.state.auth, mode:'reset', loggedIn:false, error:'', info:'' } });
      } else if (event === 'SIGNED_OUT' && !this._loggingOut && this._supabaseUser) {
        this.clearSession();
      } else if (event === 'INITIAL_SESSION' && session?.user && this.state.auth.remember && this.state.auth.mode !== 'reset') {
        // Non effettuare richieste Supabase dentro il callback auth.
        setTimeout(() => {
          if (!this.state.auth.loggedIn && !this.state.auth.busy && this.state.auth.mode === 'login') this.restoreSession();
        }, 0);
      }
    });
    this._authListener = authListener;
    this._beforeUnload = e => {
      if (this.store?.hasPending() || ['saving','error','conflict'].includes(this.state.syncStatus)) {
        e.preventDefault(); e.returnValue = '';
      }
    };
    window.addEventListener('beforeunload', this._beforeUnload);
  }
  measureBudgetSticky(){
    const el = this.budgetStickyRef.current;
    if (this.state.view === 'budget' && el){
      const h = el.offsetHeight;
      if (h && h !== this.state.budgetStickyH) this.setState({ budgetStickyH: h });
      // Un ResizeObserver (non solo una misura una tantum) è necessario perché questo
      // blocco può cambiare altezza per motivi che non passano da componentDidUpdate:
      // in particolare il caricamento asincrono dei font web (Hanken Grotesk/JetBrains
      // Mono) causa un reflow del testo DOPO la prima misura, disallineando per sempre
      // le intestazioni agganciate sotto se non la si rileva e corregge.
      if (typeof ResizeObserver !== 'undefined' && this._budgetStickyRO_target !== el){
        if (this._budgetStickyRO) this._budgetStickyRO.disconnect();
        this._budgetStickyRO = new ResizeObserver(() => this.measureBudgetSticky());
        this._budgetStickyRO.observe(el);
        this._budgetStickyRO_target = el;
      }
    }
  }
  componentWillUnmount(){
    window.removeEventListener('resize', this._onResize);
    window.removeEventListener('focusin', this._onBudgetFocus);
    window.removeEventListener('keydown', this._onKey);
    window.removeEventListener('beforeunload', this._beforeUnload);
    this.store?.dispose();
    if (this._budgetStickyRO) this._budgetStickyRO.disconnect();
    if (this._authListener) this._authListener.subscription.unsubscribe();
  }
  componentDidUpdate(){
    // Misura l'altezza reale del blocco sticky "mese + pronto da assegnare" del
    // Budget: cambia (es. quando compare l'avviso di sforamento) e le righe sotto
    // (intestazione tabella, intestazioni di gruppo) devono agganciarsi subito
    // sotto, senza sovrapporsi né lasciare vuoti.
    this.measureBudgetSticky();
  }

  /* ---------- ABSTRACT DATA STORE (Sheets-like tables, swappable) ---------- */
  createStoreFromDb(db, options = {}){
    // Identità immutabile per tutta la vita dello store; una coda vecchia non
    // può mai scrivere i dati di un utente sul record di un altro.
    const self = this;
    const userId = options.userId || this._supabaseUser?.id;
    let version = options.version ?? null, exists = options.exists !== false;
    let pending = false, disposed = false, conflict = false, running = null;
    let revision = 0, persisted = 0;
    const copy = value => JSON.parse(JSON.stringify(value));
    const validSession = () => !disposed && userId && self._supabaseUser?.id === userId && self.store === api;
    const status = syncStatus => { if (validSession()) self.setState({ syncStatus }); };
    const persist = async () => {
      if (!validSession() || conflict) return false;
      status('saving');
      while (pending && validSession()) {
        const writing = revision, snapshot = copy(db);
        pending = false;
        // Si usa updated_at già presente nella tabella: nessuna migrazione SQL.
        // La versione cambia anche in caso di due salvataggi nello stesso millisecondo.
        const prevMs = Date.parse(version || '');
        const stamp = new Date(Math.max(Date.now(), Number.isFinite(prevMs) ? prevMs + 1 : 0)).toISOString();
        try {
          let response;
          if (!exists) {
            response = await supabase.from('user_finance_store').insert({ user_id:userId, data:snapshot, updated_at:stamp }).select('updated_at').single();
          } else {
            let query = supabase.from('user_finance_store').update({ data:snapshot, updated_at:stamp }).eq('user_id',userId);
            query = version == null ? query.is('updated_at',null) : query.eq('updated_at',version);
            response = await query.select('updated_at').maybeSingle();
          }
          if (!validSession()) return false;
          if (response.error) {
            if (response.error.code === '23505') { conflict = true; pending = true; status('conflict'); return false; }
            throw response.error;
          }
          if (!response.data) { conflict = true; pending = true; status('conflict'); return false; }
          exists = true; version = response.data.updated_at ?? stamp; persisted=writing;
        } catch(e) {
          if (validSession()) {
            pending = true;
            console.error('Salvataggio cloud non riuscito:', e);
            status('error');
          }
          return false;
        }
      }
      if (validSession()) status('idle');
      return validSession();
    };
    const flush = () => {
      if (!validSession() || conflict) return Promise.resolve(false);
      if (!running) {
        // Microtask: più modifiche sincrone vengono salvate in un unico snapshot.
        const task = Promise.resolve().then(persist);
        running = task;
        task.finally(()=>{if(running===task)running=null;if(pending&&validSession()&&!conflict&&self.state.syncStatus!=='error')flush();});
      }
      return running;
    };
    const save = () => {
      if (disposed) return;
      revision++; pending = true;
      if (!conflict) { status('saving'); flush(); }
    };
    const uid = p => p + '_' + (globalThis.crypto?.randomUUID?.() || (Date.now().toString(36)+'_'+Math.random().toString(36).slice(2)));
    const write = (sheet, rows) => { db[sheet] = rows; };
    const api = {
      all: sheet => (db[sheet] || []).slice(),
      get: (sheet,id) => (db[sheet] || []).find(r=>r.id===id),
      create: (sheet,obj) => { const row={...obj,id:obj.id||uid(sheet.toLowerCase())}; write(sheet,[...(db[sheet]||[]),row]); save(); return row; },
      createMany: (sheet,rows) => { const added=rows.map(obj=>({...obj,id:obj.id||uid(sheet.toLowerCase())})); if(added.length){write(sheet,[...(db[sheet]||[]),...added]);save();} return added; },
      update: (sheet,id,patch) => { write(sheet,(db[sheet]||[]).map(r=>r.id===id?{...r,...patch}:r)); save(); return api.get(sheet,id); },
      remove: (sheet,id) => { write(sheet,(db[sheet]||[]).filter(r=>r.id!==id)); save(); },
      removeMany: (sheet,ids) => { const set=new Set(ids); write(sheet,(db[sheet]||[]).filter(r=>!set.has(r.id))); save(); },
      reorder: (sheet,ids) => { const order=new Map(ids.map((id,i)=>[id,i])); write(sheet,(db[sheet]||[]).slice().sort((a,b)=>(order.get(a.id)??999999)-(order.get(b.id)??999999)).map((r,i)=>({...r,sortOrder:i}))); save(); },
      upsertBudget: (month,categoryId,assigned) => api.upsertBudgets(month,[[categoryId,assigned]]),
      upsertBudgets: (month,entries) => {
        let rows=(db.Budgets||[]).slice();
        for(const [categoryId,assigned] of entries){
          const i=rows.findIndex(b=>b.month===month&&b.categoryId===categoryId);
          if(i>=0) rows[i]={...rows[i],assigned:money(assigned)};
          else rows.push({id:uid('budgets'),month,categoryId,assigned:money(assigned)});
        }
        write('Budgets',rows); if(entries.length) save();
      },
      upsertValuations: (month,entries) => {
        let rows=(db.Valuations||[]).slice();
        for(const [accountId,value,date] of entries){
          const i=rows.findIndex(v=>v.month===month&&v.accountId===accountId);
          const patch={accountId,month,value:money(value),date:date||asOfMonth(month,self.today())};
          if(i>=0) rows[i]={...rows[i],...patch}; else rows.push({id:uid('valuations'),...patch});
        }
        write('Valuations',rows); if(entries.length) save();
      },
      reset: () => { db=self.emptyDb(); save(); },
      clearBudgets: () => { write('Budgets',[]); save(); },
      exportData: () => copy(db),
      replaceData: data => { db=copy(data); save(); },
      flush, retry:flush, hasPending:()=>pending||revision!==persisted||!!running,
      dispose:()=>{disposed=true;pending=false;}
    };
    // L'inizializzazione parte soltanto dopo aver assegnato self.store.
    if (options.saveOnInit) { revision++; pending=true; Promise.resolve().then(flush); }
    return api;
  }

  async loadOrInitStore(){
    const epoch=this._authEpoch;
    const {data:userData,error:userError}=await supabase.auth.getUser();
    if(userError||!userData?.user) throw userError||new Error('Utente non autenticato');
    if(epoch!==this._authEpoch) throw new Error('Sessione cambiata');
    const user=userData.user;
    const {data:row,error}=await supabase.from('user_finance_store').select('data,updated_at').eq('user_id',user.id).maybeSingle();
    if(error) throw error;
    if(epoch!==this._authEpoch) throw new Error('Sessione cambiata');
    // Mai sovrascrivere un record presente ma non leggibile.
    if(row && (!row.data || typeof row.data!=='object' || Array.isArray(row.data))) throw new Error('Archivio cloud non valido');
    const db=row ? {...row.data} : this.emptyDb();
    ['Accounts','Transactions','Categories','Groups','Budgets','Settings','CategoryNotes','Valuations','Recurring'].forEach(k=>{
      if(db[k]==null) db[k]=[];
      else if(!Array.isArray(db[k])) throw new Error('Tabella cloud non valida: '+k);
    });
    this.store?.dispose();
    this._supabaseUser=user;
    this.store=this.createStoreFromDb(db,{userId:user.id,version:row?.updated_at??null,exists:!!row,saveOnInit:!row});
    return db;
  }

  emptyDb(){
    // Nuovo utente: solo categorie suggerite, mai saldi o movimenti inventati.
    const seed=this.seed();
    const macros=['fisse','essenziali','discrezionali','essenziali'];
    return {Accounts:[],Transactions:[],Categories:seed.Categories.map(c=>({...c,target:0,targetType:'',targetDay:null,targetRepeat:false})),
      Groups:seed.Groups.map((g,i)=>({...g,macro:macros[i]||'essenziali'})),Budgets:[],Settings:seed.Settings,CategoryNotes:[],Valuations:[],Recurring:[]};
  }

  seed(){
    const A = [
      { id:'acc_cc', name:'Conto Corrente', bank:'Intesa Sanpaolo', type:'Current Account', initialBalance:3200, onBudget:true },
      { id:'acc_rev', name:'Revolut', bank:'Revolut', type:'Card', initialBalance:450, onBudget:true },
      { id:'acc_dep', name:'Deposito Findomestic', bank:'Findomestic', type:'Deposit', initialBalance:8000, onBudget:true },
      { id:'acc_cash', name:'Contanti', bank:'—', type:'Cash', initialBalance:120, onBudget:true },
      { id:'acc_broker', name:'Broker Directa', bank:'Directa', type:'Broker', initialBalance:5400, onBudget:false },
      { id:'acc_pens', name:'Fondo Pensione', bank:'Amundi', type:'Pension Fund', initialBalance:12500, onBudget:false },
    ];
    const C = [
      { id:'cat_stip', name:'Stipendio', type:'Income', group:'Entrate', target:0 },
      { id:'cat_extra', name:'Entrate extra', type:'Income', group:'Entrate', target:0 },
      { id:'cat_rimb', name:'Rimborsi', type:'Income', group:'Entrate', target:0 },
      { id:'cat_casa', name:'Casa e affitto', type:'Expense', group:'Obblighi fissi', target:850, targetType:'monthly', targetDay:1, targetRepeat:true },
      { id:'cat_boll', name:'Bollette', type:'Expense', group:'Obblighi fissi', target:140, targetType:'monthly', targetDay:1, targetRepeat:true },
      { id:'cat_alim', name:'Spesa alimentare', type:'Expense', group:'Spese quotidiane', target:350, targetType:'monthly', targetDay:1, targetRepeat:true },
      { id:'cat_trasp', name:'Trasporti', type:'Expense', group:'Spese quotidiane', target:120, targetType:'monthly', targetDay:1, targetRepeat:true },
      { id:'cat_rist', name:'Ristoranti', type:'Expense', group:'Qualità della vita', target:100, targetType:'monthly', targetDay:1, targetRepeat:true },
      { id:'cat_svago', name:'Svago', type:'Expense', group:'Qualità della vita', target:80, targetType:'monthly', targetDay:1, targetRepeat:true },
      { id:'cat_shop', name:'Shopping', type:'Expense', group:'Qualità della vita', target:100, targetType:'monthly', targetDay:1, targetRepeat:true },
      { id:'cat_abb', name:'Abbonamenti', type:'Expense', group:'Abbonamenti & Salute', target:40, targetType:'monthly', targetDay:1, targetRepeat:true },
      { id:'cat_salute', name:'Salute', type:'Expense', group:'Abbonamenti & Salute', target:60, targetType:'monthly', targetDay:1, targetRepeat:true },
    ];
    const T = [
      { id:'t01', date:'2026-07-01', description:'Stipendio luglio', accountId:'acc_cc', type:'Income', categoryId:'cat_stip', amount:2600, notes:'', cleared:'reconciled', reconciled:true },
      { id:'t02', date:'2026-07-01', description:'Affitto', accountId:'acc_cc', type:'Expense', categoryId:'cat_casa', amount:850, notes:'', cleared:'reconciled', reconciled:true },
      { id:'t03', date:'2026-07-02', description:'Esselunga', accountId:'acc_rev', type:'Expense', categoryId:'cat_alim', amount:76.40, notes:'Spesa settimanale', cleared:'reconciled', reconciled:true },
      { id:'t04', date:'2026-07-03', description:'Rimborso trasferta', accountId:'acc_cc', type:'Income', categoryId:'cat_rimb', amount:85, notes:'', cleared:'cleared', reconciled:false },
      { id:'t05', date:'2026-07-04', description:'Benzina', accountId:'acc_cc', type:'Expense', categoryId:'cat_trasp', amount:55, notes:'', cleared:'reconciled', reconciled:true },
      { id:'t06', date:'2026-07-05', description:'Bolletta Enel', accountId:'acc_cc', type:'Expense', categoryId:'cat_boll', amount:62.30, notes:'', cleared:'uncleared', reconciled:false },
      { id:'t07', date:'2026-07-05', description:'Giroconto risparmio', accountId:'acc_cc', type:'Transfer', toAccountId:'acc_dep', categoryId:'', amount:500, notes:'', cleared:'reconciled', reconciled:true },
      { id:'t08', date:'2026-07-06', description:'Cena fuori', accountId:'acc_rev', type:'Expense', categoryId:'cat_rist', amount:43.50, notes:'', cleared:'reconciled', reconciled:true },
      { id:'t09', date:'2026-07-06', description:'PAC investimento', accountId:'acc_cc', type:'Transfer', toAccountId:'acc_broker', categoryId:'', amount:300, notes:'ETF World', cleared:'reconciled', reconciled:true },
      { id:'t10', date:'2026-07-08', description:'Netflix', accountId:'acc_rev', type:'Expense', categoryId:'cat_abb', amount:12.99, notes:'', cleared:'reconciled', reconciled:true },
      { id:'t11', date:'2026-07-09', description:'Spotify', accountId:'acc_rev', type:'Expense', categoryId:'cat_abb', amount:9.99, notes:'', cleared:'reconciled', reconciled:true },
      { id:'t12', date:'2026-07-10', description:'Coop', accountId:'acc_rev', type:'Expense', categoryId:'cat_alim', amount:51.20, notes:'', cleared:'cleared', reconciled:false },
      { id:'t13', date:'2026-07-12', description:'Farmacia', accountId:'acc_cash', type:'Expense', categoryId:'cat_salute', amount:18.50, notes:'', cleared:'reconciled', reconciled:true },
      { id:'t14', date:'2026-07-14', description:'Cinema', accountId:'acc_cash', type:'Expense', categoryId:'cat_svago', amount:22, notes:'', cleared:'reconciled', reconciled:true },
      { id:'t15', date:'2026-07-15', description:'Amazon', accountId:'acc_rev', type:'Expense', categoryId:'cat_shop', amount:34.90, notes:'Accessori', cleared:'cleared', reconciled:false },
      { id:'t16', date:'2026-06-01', description:'Stipendio giugno', accountId:'acc_cc', type:'Income', categoryId:'cat_stip', amount:2600, notes:'', cleared:'reconciled', reconciled:true },
      { id:'t17', date:'2026-06-28', description:'Esselunga', accountId:'acc_rev', type:'Expense', categoryId:'cat_alim', amount:82, notes:'', cleared:'reconciled', reconciled:true },
      { id:'t18', date:'2026-06-15', description:'Bolletta gas', accountId:'acc_cc', type:'Expense', categoryId:'cat_boll', amount:71.10, notes:'', cleared:'reconciled', reconciled:true },
    ];
    const B = [
      ['cat_alim',350],['cat_casa',850],['cat_trasp',120],['cat_boll',140],
      ['cat_rist',100],['cat_svago',80],['cat_salute',60],['cat_abb',40],['cat_shop',100]
    ].map((x,i) => ({ id:'b'+i, month:'2026-07', categoryId:x[0], assigned:x[1] }));
    const S = [{ id:'settings', currency:'EUR', locale:'it-IT', theme:'dark' }];
    const G = ['Obblighi fissi','Spese quotidiane','Qualità della vita','Abbonamenti & Salute'].map((n,i)=>({ id:'grp'+i, name:n }));
    return { Accounts:A, Transactions:T, Categories:C, Groups:G, Budgets:B, Settings:S, CategoryNotes:[] };
  }

  dataState(db){
    return {accounts:db.Accounts||[],transactions:db.Transactions||[],categories:db.Categories||[],groups:db.Groups||[],
      budgets:db.Budgets||[],categoryNotes:db.CategoryNotes||[],valuations:db.Valuations||[],recurring:db.Recurring||[]};
  }
  refresh(){
    if(!this.store) return;
    this.setState(this.dataState(this.store.exportData()));
  }

  /* ---------- helpers ---------- */
  fmtEur(n){ return new Intl.NumberFormat('it-IT',{style:'currency',currency:'EUR'}).format(money(n)); }
  fmtDate(iso){ if(!parseLedgerDate(iso)) return '—'; const p=iso.split('-'); return p[2]+'/'+p[1]+'/'+p[0].slice(2); }
  monthLabel(ym){ const p=ym.split('-'); return this.monthNames[parseInt(p[1],10)-1]+' '+p[0]; }
  addMonth(ym,delta){ return nextMonth(ym,delta); }
  parseNum(v){ return parseAmount(v) ?? 0; }
  budgetLedger(){
    const st=this.state, today=this.today(), key=[st.accounts,st.categories,st.transactions,st.budgets,today];
    if(!this._budgetLedgerCache || key.some((v,i)=>v!==this._budgetLedgerCache.key[i])){
      this._budgetLedgerCache={key,value:buildBudgetLedger(st.accounts,st.categories,st.transactions,st.budgets,today)};
    }
    return this._budgetLedgerCache.value;
  }
  typeLabelAcc(t){ const f = this.accountTypes.find(x => x[0]===t); return f ? f[1] : t; }

  // Saldo mostrato: per i conti di investimento usa l'ultimo valore di mercato inserito
  // (pagina Investimenti) più i movimenti successivi; per tutti gli altri è il saldo contabile.
  accountBalance(acc, cutoff=this.today()){
    return accountValue(acc,this.state.transactions,this.state.valuations,cutoff,this.today());
  }
  bookBalance(acc, upTo=this.today()){ return ledgerBalance(acc,this.state.transactions,upTo); }
  accountsForNewTransactions(){
    return this.state.accounts.filter(a=>a.showInNewTransactions!==false && !a.archived);
  }
  isBudgetDomInput(el){
    return !!(
      el &&
      this.state.view==='budget' &&
      !this.state.modal.open &&
      el.tagName==='INPUT' &&
      el.getAttribute('inputmode')==='decimal'
    );
  }
  budgetDomInputs(){
    if(typeof document==='undefined') return [];
    return Array.from(document.querySelectorAll('input[inputmode="decimal"]')).filter(el => el.offsetParent !== null);
  }
  moveBudgetDomFocus(current, delta){
    const inputs = this.budgetDomInputs();
    const idx = inputs.indexOf(current);
    const next = inputs[idx + delta];
    if(!next) return;
    next.focus();
    if(next.select) requestAnimationFrame(() => next.select());
  }
  budgetCategoryOrder(){
    const expenseCats = this.state.categories.filter(c=>c.type==='Expense');
    const ids = [];
    this.expenseGroupOrder().forEach(g => {
      expenseCats.filter(c=>(c.group||'')===g).forEach(c => ids.push(c.id));
    });
    return ids;
  }
  focusBudgetCategory(categoryId, selectText){
    const el = this.budgetInputRefs[categoryId];
    if(!el) return;
    el.focus();
    if(selectText !== false && typeof el.select === 'function'){
      requestAnimationFrame(() => el.select());
    }
  }
  moveBudgetFocus(categoryId, delta){
    const ids = this.budgetCategoryOrder();
    const idx = ids.indexOf(categoryId);
    if(idx < 0) return;
    const nextId = ids[idx + delta];
    if(nextId) this.focusBudgetCategory(nextId, true);
  }
  onBudgetCellKeyDown(categoryId, e){
    if(e.key==='Enter' || e.key==='Tab'){
      e.preventDefault();
      this.moveBudgetFocus(categoryId, e.shiftKey ? -1 : 1);
    } else if(e.key==='ArrowDown'){
      e.preventDefault();
      this.moveBudgetFocus(categoryId, 1);
    } else if(e.key==='ArrowUp'){
      e.preventDefault();
      this.moveBudgetFocus(categoryId, -1);
    }
  }
  moveAccount(accountId, delta){
    const accounts = this.state.accounts.slice();
    const idx = accounts.findIndex(a => a.id===accountId);
    const nextIdx = idx + delta;
    if(idx < 0 || nextIdx < 0 || nextIdx >= accounts.length) return;
    const next = accounts.slice();
    const tmp = next[idx];
    next[idx] = next[nextIdx];
    next[nextIdx] = tmp;
    this.store.reorder('Accounts', next.map(a => a.id));
    this.refresh();
  }

  /* ---------- navigation ---------- */
  go(view){ this.setState({ view, drawerOpen:false, mobileMoreOpen:false, settingsOpen:false, detailCategoryId:null, budgetKeypad:null, moveMoney:null, targetEditor:null }); this.scrollTop(); }
  scrollTop(){ if(typeof document!=='undefined') document.querySelector('.fp-main')?.scrollTo?.({top:0}); }
  navigate(area){
    if(area==='home') this.goDashTab('overview');
    else if(area==='budget') this.go('budget');
    else if(area==='movements'){this.clearFilters();this.go('transactions');}
    else if(area==='wealth') this.goDashTab('patrimonio');
  }
  navArea(){ const {view,dash}=this.state;
    if(view==='budget'||(view==='dashboard'&&dash.tab==='budgetvs')) return 'budget';
    if(view==='accounts'||(view==='dashboard'&&['patrimonio','investimenti'].includes(dash.tab))) return 'wealth';
    if(view==='transactions') return 'movements'; if(view==='categories') return 'settings'; return 'home';
  }
  toggleGroupCollapse(name){ const collapsedGroups = Object.assign({}, this.state.collapsedGroups, { [name]: !this.state.collapsedGroups[name] }); this.setState({ collapsedGroups }); }
  toggleTheme(){ const theme=this.state.theme==='dark'?'light':'dark'; if(typeof window!=='undefined') localStorage.setItem('fp_theme',theme); this.setState({theme}); }
  togglePrivacy(){
    const next = !this.state.privacyMode;
    if (typeof window !== 'undefined') localStorage.setItem('fp_privacy', next ? '1' : '0');
    this.setState({ privacyMode:next, modal:{open:false,kind:null,mode:'create',data:{}}, budgetKeypad:null,detailCategoryId:null,targetEditor:null,moveMoney:null,settingsOpen:false,mobileMoreOpen:false });
  }
  // Oscura un importo già formattato quando la modalità privacy è attiva. Uso un
  // segnaposto a lunghezza fissa (non correlato alla cifra reale) così non si
  // possono indovinare le dimensioni del numero dai puntini mostrati.
  mask(text){ return this.state.privacyMode ? '•••••' : text; }
  // Palette centralizzata: tutti gli sfondi/bordi/testi neutri passano da qui, così il
  // tema chiaro è una vera tavolozza disegnata, non un filtro CSS applicato a forza.
  // I colori "di significato" (blu accento, verde, rosso, ambra, viola, palette grafici)
  // restano identici nei due temi: sono informativi, non di sfondo.
  getPalette(theme){
    if(theme==='light'){
      return {
        bg0:'#f4f2eb', bg1:'#ece8dd', bg2:'#ffffff', bg3:'#e4e0d2',
        b0:'#ece7da', b1:'#e6e1d2', b2:'#dad4c2', b3:'#cdc6b2', b4:'#b3ac97',
        barEmpty:'#ddd6c4', delBorder:'#f0d2ce',
        t0:'#221f18', t1:'#6b675a', t2:'#84806f', t3:'#96917e', t4:'#726e5f', t5:'#96917e', t6:'#3f3b31',
        chipBlue:'#3a63b8', chipRed:'#c23d49'
      };
    }
    return {
      bg0:'#0c0d10', bg1:'#131519', bg2:'#101216', bg3:'#1a1d24',
      b0:'#16181d', b1:'#1c1f26', b2:'#21242b', b3:'#262a32', b4:'#2d313a',
      barEmpty:'#3a3f49', delBorder:'#3a2426',
      t0:'#e7e9ee', t1:'#9297a1', t2:'#6b7079', t3:'#5a5f68', t4:'#8a8f98', t5:'#7d828c', t6:'#c8ccd2',
      chipBlue:'#8fb4f5', chipRed:'#f6a3a9'
    };
  }

  // ---- Autenticazione (solo lato client: scoraggia l'accesso occasionale, non è una vera protezione) ----
  onAuthUsername(e){ this.setState({ auth: Object.assign({}, this.state.auth, { username:e.target.value, error:'' }) }); }
  onAuthPassword(e){ this.setState({ auth: Object.assign({}, this.state.auth, { password:e.target.value, error:'' }) }); }
  onAuthRemember(e){ this.setState({ auth: Object.assign({}, this.state.auth, { remember:e.target.checked }) }); }
  clearSession(){
    this._authEpoch++; this.store?.dispose(); this.store=null; this._supabaseUser=null; this._budgetLedgerCache=null;
    this.setState({auth:{...this.state.auth,loggedIn:false,busy:false,password:'',newPassword:'',newPassword2:'',mode:'login',error:'',info:''},
      ...this.dataState({}),modal:{open:false,kind:null,mode:'create',data:{}},view:'dashboard',month:this.today().slice(0,7),
      dash:{tab:'overview',month:'',period:'1',accountId:'',macro:'',spendCat:'',chartMode:'all',invAccount:'',invRange:'12'},
      filters:{from:'',to:'',accountId:'',categoryId:'',type:'',search:''},selectedTxnIds:{},budgetEdits:{},noteEdits:{},collapsedGroups:{},budgetKeypad:null,detailCategoryId:null,targetEditor:null,moveMoney:null,settingsOpen:false,mobileMoreOpen:false,notice:'',syncStatus:'idle'});
  }
  async restoreSession(){
    this.setState({auth:{...this.state.auth,busy:true,error:''}});
    try {
      const db=await this.loadOrInitStore();
      this.setState({auth:{...this.state.auth,loggedIn:true,busy:false,password:'',error:''},...this.dataState(db)});
    } catch (e) { this.setState({auth:{...this.state.auth,busy:false,error:'Non riesco a recuperare la sessione. Accedi di nuovo.'}}); }
  }
  async submitLogin(e){
    e?.preventDefault?.();
    const {username,password,remember}=this.state.auth;
    const email=String(username||'').trim();
    if(!email||!password){this.setState({auth:{...this.state.auth,error:'Inserisci email e password.'}});return;}
    this._authEpoch++;
    this.setState({auth:{...this.state.auth,busy:true,error:''}});
    try {
      const {error}=await supabase.auth.signInWithPassword({email,password});
      if(error) throw error;
      if(typeof window!=='undefined'){if(remember)localStorage.setItem('fp_remember_user',email);else localStorage.removeItem('fp_remember_user');}
      const db=await this.loadOrInitStore();
      this.setState({auth:{...this.state.auth,loggedIn:true,password:'',busy:false,error:''},...this.dataState(db)});
    } catch(err){
      console.error('Accesso non riuscito:',err);
      this.setState({auth:{...this.state.auth,busy:false,error:'Accesso o caricamento non riuscito. Verifica le credenziali e la connessione.'}});
    }
  }
  retrySync(){ this.store?.retry(); }
  async logout(){
    const store=this.store;
    if(store?.hasPending()){
      const ok=await store.flush();
      if(!ok||store.hasPending()){
        if(!window.confirm('Ci sono modifiche non salvate nel cloud. Scaricare un backup locale e uscire?')) return;
        this.exportBackup();
      }
    }
    this._loggingOut=true;
    try {const {error}=await supabase.auth.signOut();if(error)throw error;this.clearSession();}
    catch(err){console.error('Logout:',err);this.notify('Uscita non riuscita. Riprova quando la connessione è disponibile.');}
    finally {this._loggingOut=false;}
  }
  async reloadCloud(){
    if(!window.confirm('Ricaricare i dati dal cloud? Le modifiche locali non sincronizzate verranno prima esportate in un backup.')) return;
    this.exportBackup(); await this.store?.flush(); this._authEpoch++;
    try { const db=await this.loadOrInitStore(); this.setState({...this.dataState(db),syncStatus:'idle',notice:'Dati cloud ricaricati.'}); }
    catch(e){ this.setState({syncStatus:'error',notice:'Impossibile ricaricare il cloud. Il backup locale è disponibile.'}); }
  }
  showForgotPassword(){ this.setState({ auth: Object.assign({}, this.state.auth, { mode:'forgot', error:'', info:'' }) }); }
  showLoginForm(){ this.setState({ auth: Object.assign({}, this.state.auth, { mode:'login', error:'', info:'', newPassword:'', newPassword2:'' }) }); }
  onNewPassword(e){ this.setState({ auth: Object.assign({}, this.state.auth, { newPassword:e.target.value, error:'' }) }); }
  onNewPassword2(e){ this.setState({ auth: Object.assign({}, this.state.auth, { newPassword2:e.target.value, error:'' }) }); }
  async submitForgotPassword(e){
    if(e && e.preventDefault) e.preventDefault();
    const email = String(this.state.auth.username || '').trim();
    if(!email){
      this.setState({ auth: Object.assign({}, this.state.auth, { error:'Inserisci la tua email.' }) });
      return;
    }
    this.setState({ auth: Object.assign({}, this.state.auth, { busy:true, error:'', info:'' }) });
    const redirectTo = (typeof window !== 'undefined') ? (window.location.origin + window.location.pathname) : undefined;
    const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo });
    if(error){
      this.setState({ auth: Object.assign({}, this.state.auth, { busy:false, error:'Invio non riuscito: ' + error.message }) });
      return;
    }
    // Messaggio identico che l'email esista o meno nel sistema: evita di rivelare
    // quali indirizzi hanno un account (buona pratica di sicurezza).
    this.setState({ auth: Object.assign({}, this.state.auth, { busy:false, info:'Se l\'indirizzo è registrato, ti abbiamo inviato un\'email con il link per reimpostare la password.' }) });
  }
  async submitResetPassword(e){
    if(e && e.preventDefault) e.preventDefault();
    const { newPassword, newPassword2 } = this.state.auth;
    if(!newPassword || newPassword.length<8){
      this.setState({ auth: Object.assign({}, this.state.auth, { error:'La password deve avere almeno 8 caratteri.' }) });
      return;
    }
    if(newPassword !== newPassword2){
      this.setState({ auth: Object.assign({}, this.state.auth, { error:'Le due password non coincidono.' }) });
      return;
    }
    this.setState({ auth: Object.assign({}, this.state.auth, { busy:true, error:'' }) });
    const { error } = await supabase.auth.updateUser({ password:newPassword });
    if(error){
      this.setState({ auth: Object.assign({}, this.state.auth, { busy:false, error:'Impostazione password non riuscita: ' + error.message }) });
      return;
    }
    // Il link di recupero ha già aperto una sessione valida: da qui possiamo
    // entrare direttamente nell'app senza chiedere di rifare il login.
    try {
      const db = await this.loadOrInitStore();
      this.setState({
        auth: Object.assign({}, this.state.auth, { loggedIn:true, mode:'login', password:'', newPassword:'', newPassword2:'', busy:false, error:'', info:'' }),
        ...this.dataState(db),
      });
    } catch (err) {
      console.error('Caricamento cloud non riuscito:', err);
      this.setState({ auth: Object.assign({}, this.state.auth, { busy:false, error:'Password aggiornata, ma caricamento dati cloud non riuscito. Prova a ricaricare la pagina.' }) });
    }
  }

  /* ---------- modal ---------- */
  today(){ return localTodayIso(); }
  openModal(kind,mode,data){ this.setState({modal:{open:true,kind,mode,data:{...data},error:''},showAdvancedTxn:mode==='edit',settingsOpen:false}); }
  modalError(error){ this.setState({modal:{...this.state.modal,error}}); }
  notify(message){ this.setState({notice:message}); }
  closeModal(){ this.setState({ modal:{ open:false, kind:null, mode:'create', data:{} } }); }

  newAccount(){ this.openModal('account','create',{ name:'', bank:'', type:'Current Account', initialBalance:'', initialDate:this.today(), onBudget:true, showInNewTransactions:true }); }
  editAccount(a){ this.openModal('account','edit',{ id:a.id, name:a.name, bank:a.bank, type:a.type, initialBalance:a.initialBalance, initialDate:a.initialDate||'', onBudget:a.onBudget!==false, showInNewTransactions:a.showInNewTransactions!==false }); }
  showPlanned(){this.clearFilters();this.setState({view:'transactions',filters:{from:'',to:'',accountId:'',categoryId:'',type:'',search:'',status:'planned'},txnLimit:150,selectedTxnIds:{}});this.scrollTop();}
  reconcileAccount(a){this.openModal('reconcile','create',{accountId:a.id,date:this.today(),bankBalance:''});}
  saveReconciliation(){
    const d=this.state.modal.data,a=this.state.accounts.find(a=>a.id===d.accountId),date=parseLedgerDate(d.date),bank=parseAmount(d.bankBalance);
    if(!a||!date||date>this.today()||bank==null){this.modalError('Conto, data o saldo estratto conto non validi.');return;}
    if(a.initialDate&&date<a.initialDate){this.modalError('Data precedente al saldo iniziale.');return;}
    const book=this.bookBalance(a,date);
    if(Math.abs(bank-book)>.004){this.modalError('Differenza di '+this.fmtEur(bank-book)+': verifica i movimenti prima di riconciliare.');return;}
    this.store.update('Accounts',a.id,{lastReconciliation:{date,balance:bank}});this.closeModal();this.refresh();this.notify('Saldo contabile riconciliato al '+this.fmtDate(date)+'.');
  }
  newTransaction(){
    const firstAcc=this.accountsForNewTransactions().find(a=>a.id===this.state.filters.accountId)||this.accountsForNewTransactions()[0];
    if(!firstAcc){
      alert('Non ci sono conti disponibili per i nuovi movimenti. Riattiva "Mostra nei nuovi movimenti" in almeno un conto prima di aggiungere un movimento.');
      return;
    }
    const firstExp = null; // nessun default arbitrario di categoria
    this.openModal('transaction','create',{ type:'Expense', date:this.today(), description:'', accountId: firstAcc?firstAcc.id:'', toAccountId:'', categoryId: firstExp?firstExp.id:'', amount:'', notes:'', cleared:'uncleared', planned:false, repeatMonths:'0' });
  }
  editTransaction(t){this.openModal('transaction','edit',{toAccountId:'',cleared:t.cleared||(t.reconciled?'reconciled':'uncleared'),...t,planned:!!t.planned||t.date>this.today(),wasPlanned:!!t.planned||t.date>this.today()});}
  newCategory(type){ this.openModal('category','create',{ name:'', type: type||'Expense', group:'', target:'' }); }
  editCategory(c){ this.openModal('category','edit',{ id:c.id, name:c.name, type:c.type, group:c.group||'', target: c.target? String(c.target).replace('.',','):'' }); }
  newGroup(){ this.openModal('group','create',{ name:'', macro:'' }); }
  editGroup(name){ const g=this.state.groups.find(x=>x.name===name); this.openModal('group','edit',{ id:g?g.id:'', name:name, origName:name, macro: g ? (g.macro || (g.fixed ? 'fisse' : '')) : '' }); }
  delGroup(name){
    const cats=this.state.categories.filter(c=>(c.group||'')===name);
    if(!this.confirmDel('Eliminare il gruppo "'+name+'"?'+(cats.length?(' Le '+cats.length+' categorie verranno spostate in “Senza gruppo”.'):''))) return;
    const g=this.state.groups.find(x=>x.name===name); if(g) this.store.remove('Groups', g.id);
    cats.forEach(c=>this.store.update('Categories', c.id, { group:'' }));
    this.refresh();
  }

  onField(e){
    const f = e.target.dataset.field;
    const val=e.target.type==='checkbox'?e.target.checked:e.target.value;
    const data={...this.state.modal.data,[f]:val};
    if(this.state.modal.kind==='account' && f==='type' && this.state.modal.mode==='create') data.onBudget=!!LIQUID_TYPES[val];
    if(this.state.modal.kind==='transaction' && f==='accountId' && data.toAccountId===val) data.toAccountId='';
    this.setState({modal:{...this.state.modal,data,error:''}});
  }
  setTxnType(type){
    const data={...this.state.modal.data,type};
    if(type==='Transfer'){
      data.categoryId='';
      if(!data.toAccountId||data.toAccountId===data.accountId) data.toAccountId=this.accountsForNewTransactions().find(a=>a.id!==data.accountId)?.id||'';
    } else {
      data.toAccountId='';
      if(!this.state.categories.some(c=>c.id===data.categoryId&&c.type===type)) data.categoryId='';
    }
    this.setState({modal:{...this.state.modal,data,error:''}});
  }

  setCleared(v){ const data = Object.assign({}, this.state.modal.data, { cleared:v }); this.setState({ modal: Object.assign({}, this.state.modal, { data }) }); }

  saveModal(){
    const m=this.state.modal,d=m.data,s=this.store; if(!s)return;
    const fail=msg=>{this.modalError(msg);return;};
    if(m.kind==='reconcile'){this.saveReconciliation();return;}
    if(m.kind==='move'){this.doMoveMoney();return;}
    if(m.kind==='import'){this.doImport(d.text);return;}
    if(m.kind==='group'){
      const name=String(d.name||'').trim();
      if(!name)return fail('Inserisci il nome del gruppo.');
      if(this.state.groups.some(g=>g.id!==d.id&&g.name.toLowerCase()===name.toLowerCase()))return fail('Esiste già un gruppo con questo nome.');
      if(m.mode==='edit'){
        if(d.id)s.update('Groups',d.id,{name,macro:d.macro||'',fixed:d.macro==='fisse'});
        this.state.categories.filter(c=>(c.group||'')===d.origName).forEach(c=>s.update('Categories',c.id,{group:name}));
      } else s.create('Groups',{name,macro:d.macro||'',fixed:d.macro==='fisse'});
    } else if(m.kind==='account'){
      const name=String(d.name||'').trim();
      if(!name)return fail('Inserisci il nome del conto.');
      if(this.state.accounts.some(a=>a.id!==d.id&&a.name.trim().toLowerCase()===name.toLowerCase()))return fail('Nome conto già utilizzato.');
      const initialBalance=String(d.initialBalance??'').trim()===''?0:parseAmount(d.initialBalance);
      if(initialBalance==null)return fail('Saldo iniziale non valido.');
      const initialDate=d.initialDate?parseLedgerDate(d.initialDate):'';
      if(d.initialDate&&(!initialDate||initialDate>this.today()))return fail('La data del saldo iniziale deve essere valida e non futura.');
      if(initialDate&&this.state.transactions.some(t=>(t.accountId===d.id||t.toAccountId===d.id)&&t.date<initialDate))return fail('Ci sono movimenti precedenti alla data del saldo iniziale.');
      if(!this.accountTypes.some(a=>a[0]===d.type))return fail('Tipo di conto non valido.');
      const payload={name,bank:String(d.bank||'').trim()||'—',type:d.type,initialBalance,initialDate,onBudget:d.onBudget!==false,showInNewTransactions:d.showInNewTransactions!==false};
      if(m.mode==='edit')s.update('Accounts',d.id,payload);else s.create('Accounts',payload);
    } else if(m.kind==='transaction'){
      const amt=parseAmount(d.amount), date=parseLedgerDate(d.date);
      if(amt==null||amt<=0)return fail('Inserisci un importo positivo, con massimo due decimali.');
      if(!date)return fail('Inserisci una data valida.');
      if(!['Income','Expense','Transfer'].includes(d.type))return fail('Tipo di movimento non valido.');
      const account=this.state.accounts.find(a=>a.id===d.accountId);
      if(!account)return fail('Seleziona un conto valido.');
      if(account.initialDate&&date<account.initialDate)return fail('Il movimento precede la data del saldo iniziale del conto.');
      const destination=this.state.accounts.find(a=>a.id===d.toAccountId);
      if(d.type==='Transfer'&&(!destination||destination.id===account.id))return fail('Seleziona un conto di destinazione diverso.');
      if(d.type==='Transfer'&&destination?.initialDate&&date<destination.initialDate)return fail('Il movimento precede la data iniziale del conto di destinazione.');
      const crossBudget=d.type==='Transfer'&&isBudgetAccount(account)&&!isBudgetAccount(destination);
      const categoryId=d.type==='Transfer'&&!crossBudget?'':d.categoryId||'';
      if(categoryId&&!this.state.categories.some(c=>c.id===categoryId&&c.type===(d.type==='Income'?'Income':'Expense')))return fail('Seleziona una categoria coerente con il movimento.');
      const cleared=['uncleared','cleared','reconciled'].includes(d.cleared)?d.cleared:'uncleared';
      const planned=date>this.today()||d.planned===true;
      const payload={date,description:String(d.description||'').trim()||'(senza descrizione)',accountId:account.id,type:d.type,categoryId,toAccountId:d.type==='Transfer'?destination.id:'',amount:amt,notes:String(d.notes||'').trim(),planned,cleared:planned?'uncleared':cleared,reconciled:!planned&&cleared==='reconciled'};
      if(m.mode==='edit')s.update('Transactions',d.id,payload);
      else {
        const repeat=Math.max(0,Math.min(12,Number(d.repeatMonths)||0));
        const first=Number(date.slice(-2)),series=[];
        for(let i=1;i<=repeat;i++){const mo=nextMonth(date.slice(0,7),i);const newDate=mo+'-'+String(Math.min(first,Number(monthEnd(mo).slice(-2)))).padStart(2,'0');series.push({...payload,date:newDate,planned:true,cleared:'uncleared',reconciled:false});}
        const existing=new Set(this.state.transactions.map(transactionFingerprint));
        const fresh=series.filter(t=>!existing.has(transactionFingerprint(t)));
        s.createMany('Transactions',[payload,...fresh]);
        if(repeat)this.notify('Movimento salvato. '+fresh.length+' ricorrenze mensili programmate da confermare.');
      }
      if(planned)this.notify('Movimento programmato: non incluso nei saldi finché non viene confermato.');
    } else if(m.kind==='category'){
      const name=String(d.name||'').trim();if(!name)return fail('Inserisci il nome della categoria.');
      if(!['Income','Expense'].includes(d.type))return fail('Tipo di categoria non valido.');
      if(this.state.categories.some(c=>c.id!==d.id&&c.type===d.type&&c.name.trim().toLowerCase()===name.toLowerCase()))return fail('Esiste già una categoria con questo nome e tipo.');
      const existing=m.mode==='edit'?this.state.categories.find(c=>c.id===d.id):null;
      if(existing&&existing.type!==d.type&&(this.state.transactions.some(t=>t.categoryId===d.id)||this.state.budgets.some(b=>b.categoryId===d.id)))return fail('Non puoi cambiare il tipo di una categoria già utilizzata.');
      const target=String(d.target??'').trim()===''?0:parseAmount(d.target);
      if(target==null||target<0)return fail('Obiettivo non valido.');
      const grp=String(d.group||'').trim();
      if(grp&&!this.state.groups.some(g=>g.name===grp))s.create('Groups',{name:grp});
      const payload={name,type:d.type,group:grp,target: d.type==='Expense'?target:0};
      if(target>0&&!(existing&&existing.targetType)){Object.assign(payload,{targetType:'monthly',targetDay:1,targetRepeat:true});}
      if(target===0||d.type==='Income')Object.assign(payload,{targetType:'',targetDay:null,targetRepeat:false});
      if(m.mode==='edit')s.update('Categories',d.id,payload);else s.create('Categories',payload);
    }
    this.closeModal();this.refresh();
  }

  confirmDel(msg){return this.props.confirmDeletes===false?true:window.confirm(msg);}
  delAccount(a){
    if(!a)return;
    const linked=this.state.transactions.some(t=>t.accountId===a.id||t.toAccountId===a.id)||this.state.valuations.some(v=>v.accountId===a.id)||this.state.recurring.some(r=>r.accountId===a.id||r.toAccountId===a.id);
    // Conti non azzerati o con storico non possono essere rimossi. Possono essere
    // esclusi dai nuovi movimenti, conservando tutta la contabilità.
    if(linked||Math.abs(this.accountBalance(a))>=0.005){
      if(this.confirmDel('Questo conto ha un saldo o uno storico. Nasconderlo dai nuovi movimenti, conservando tutti i dati?')){
        this.store.update('Accounts',a.id,{showInNewTransactions:false});this.refresh();this.closeModal();
      }return;
    }
    if(this.confirmDel('Eliminare il conto "'+a.name+'"?')){this.store.remove('Accounts',a.id);this.refresh();this.closeModal();}
  }
  delTransaction(t){if(this.confirmDel('Eliminare questo movimento?')){this.store.remove('Transactions',t.id);this.refresh();this.closeModal();}}
  delCategory(c){
    if(!c)return;
    const linked=this.state.transactions.some(t=>t.categoryId===c.id)||this.state.budgets.some(b=>b.categoryId===c.id)||this.state.categoryNotes.some(n=>n.categoryId===c.id)||this.state.recurring.some(r=>r.categoryId===c.id);
    if(linked){
      if(this.confirmDel('Categoria già utilizzata. Nasconderla senza eliminare movimenti, obiettivi e somme assegnate?')){
        this.store.update('Categories',c.id,{hidden:true});this.refresh();this.closeModal();
      }return;
    }
    if(this.confirmDel('Eliminare definitivamente "'+c.name+'"?')){this.store.remove('Categories',c.id);this.refresh();this.closeModal();}
  }
  deleteFromModal(){
    const m=this.state.modal,d=m.data;
    if(m.kind==='group'){this.closeModal();this.delGroup(d.origName);}
    else if(m.kind==='account')this.delAccount(this.state.accounts.find(a=>a.id===d.id));
    else if(m.kind==='category')this.delCategory(this.state.categories.find(c=>c.id===d.id));
    else if(m.kind==='transaction')this.delTransaction(d);
  }

  // Come il campo "Importo" dei movimenti: mentre scrivi teniamo solo il testo grezzo
  // in stato locale (nessun parsing/riformattazione ad ogni tasto). Si converte e si
  // salva nello store solo alla perdita del focus (onAssignBlur), evitando che il
  // valore venga riscritto in formato "0,00" mentre l'utente sta ancora digitando.
  onAssignInput(categoryId, e){
    const budgetEdits = Object.assign({}, this.state.budgetEdits, { [categoryId]: e.target.value });
    this.setState({ budgetEdits });
  }
  onAssignBlur(categoryId, e){
    const raw = this.state.budgetEdits.hasOwnProperty(categoryId) ? this.state.budgetEdits[categoryId] : e.target.value;
    const parsed=String(raw).trim()===''?0:parseAmount(raw);
    if(parsed!==null){
      if(parsed!==this.catAssignedMonth(categoryId,this.state.month))this.store.upsertBudget(this.state.month,categoryId,parsed);
    } else this.notify('Importo del budget non valido: la precedente assegnazione è stata mantenuta.');
    const budgetEdits = Object.assign({}, this.state.budgetEdits);
    delete budgetEdits[categoryId];
    this.setState({ budgetEdits });
    this.refresh();
  }
  openMoveMoney(categoryId){
    const avail = Math.max(0, this.catAvail(categoryId, this.state.month));
    this.setState({ moveMoney: { fromCategoryId:categoryId, toCategoryId:'', amount: avail?avail.toFixed(2).replace('.',','):'', pickerOpen:false, search:'' } });
  }
  closeMoveMoney(){ this.setState({ moveMoney:null }); }
  setMoveMoneyField(patch){ this.setState({ moveMoney: Object.assign({}, this.state.moveMoney, patch) }); }
  openMovePicker(){ this.setMoveMoneyField({ pickerOpen:true, search:'' }); }
  closeMovePicker(){ this.setMoveMoneyField({ pickerOpen:false }); }
  selectMoveTarget(categoryId){ this.setMoveMoneyField({ toCategoryId:categoryId, pickerOpen:false, search:'' }); }
  commitMoveMoney(){
    const mv = this.state.moveMoney; if(!mv || !mv.fromCategoryId || !mv.toCategoryId) return;
    const amt = this.parseNum(mv.amount);
    if(!amt || amt<=0){ this.closeMoveMoney(); return; }
    const avail = this.catAvail(mv.fromCategoryId, this.state.month);
    const moveAmt = Math.min(amt, Math.max(0, avail));
    if(moveAmt<=0){ this.closeMoveMoney(); return; }
    const fromAssigned = this.catAssignedMonth(mv.fromCategoryId, this.state.month);
    const entries=[[mv.fromCategoryId,money(fromAssigned-moveAmt)]];
    if(mv.toCategoryId!=='__ready__')entries.push([mv.toCategoryId,money(this.catAssignedMonth(mv.toCategoryId,this.state.month)+moveAmt)]);
    this.store.upsertBudgets(this.state.month,entries);
    // Se la destinazione è "Pronto per assegnare" non serve altro: ridurre l'assegnato
    // della categoria di origine fa risalire da solo il pronto per assegnare (stessa
    // identità con cui lo calcoliamo: cassa − disponibile di tutte le categorie).
    this.closeMoveMoney();
    this.refresh();
  }

  // ---- Tastierino "bottom sheet" per assegnare il budget (stile YNAB) ----
  // I "cent" digitati si accumulano in una stringa di sole cifre (come una cassa:
  // l'ultimo tasto premuto è sempre il centesimo più a destra), evitando di dover
  // gestire virgole/separatori mentre l'utente scrive. +/− permettono di sommare o
  // sottrarre un importo a quello di partenza senza dover ricalcolare a mente.
  kpValue(entryDigits){ return (Number.parseInt(entryDigits||'0',10)||0)/100; }
  kpDisplay(entryDigits){
    const neg=String(entryDigits||'').startsWith('-');
    const digits=String(entryDigits||'').replace(/^-/,'').replace(/^0+(?=\d)/,'');
    const padded = digits.padStart(3,'0');
    const cents = padded.slice(-2);
    const intPart = (padded.slice(0,-2).replace(/^0+(?=\d)/,'') || '0').replace(/\B(?=(\d{3})+(?!\d))/g,'.');
    return (neg?'−':'')+intPart+','+cents;
  }
  kpLiveTotal(kp){
    const cur = this.kpValue(kp.entryDigits);
    return kp.pendingOp ? (kp.pendingOp==='+' ? kp.baseValue+cur : kp.baseValue-cur) : cur;
  }
  openBudgetKeypad(categoryId){
    const cur = this.catAssignedMonth(categoryId, this.state.month);
    this.setState({ budgetKeypad: { categoryId, entryDigits:String(Math.round(cur*100)), baseValue:null, pendingOp:null }, statsPopoverOpen:false });
  }
  closeBudgetKeypad(){ this.setState({ budgetKeypad:null, statsPopoverOpen:false }); }
  kpDigit(d){
    const k=this.state.budgetKeypad; if(!k) return;
    let digits = (k.entryDigits==='0') ? '' : (k.entryDigits||'');
    if(digits.length>=9) return;
    this.setState({ budgetKeypad: Object.assign({}, k, { entryDigits: digits+d }) });
  }
  kpBackspace(){ const k=this.state.budgetKeypad; if(!k) return; this.setState({ budgetKeypad: Object.assign({}, k, { entryDigits:(k.entryDigits||'').slice(0,-1) }) }); }
  kpClear(){ const k=this.state.budgetKeypad; if(!k) return; this.setState({ budgetKeypad: Object.assign({}, k, { entryDigits:'', baseValue:null, pendingOp:null }) }); }
  kpOp(op){
    const k=this.state.budgetKeypad; if(!k) return;
    const total = this.kpLiveTotal(k);
    this.setState({ budgetKeypad: Object.assign({}, k, { baseValue: total, pendingOp: op, entryDigits:'' }) });
  }
  kpEquals(){
    const k=this.state.budgetKeypad; if(!k) return;
    const total = money(this.kpLiveTotal(k));
    this.setState({ budgetKeypad: Object.assign({}, k, { entryDigits:String(Math.round(total*100)), baseValue:null, pendingOp:null }) });
  }
  kpAutoAssign(){
    const k=this.state.budgetKeypad; if(!k) return;
    const cat = this.state.categories.find(c=>c.id===k.categoryId);
    const target = cat ? this.catTargetNeeded(cat,this.state.month) : 0;
    if(target<=0) return;
    this.setState({ budgetKeypad: Object.assign({}, k, { entryDigits:String(Math.round(target*100)), baseValue:null, pendingOp:null }) });
  }
  kpMoveMoney(){
    const k=this.state.budgetKeypad; if(!k) return;
    const catId=k.categoryId;
    this.setState({ budgetKeypad:null, statsPopoverOpen:false });
    this.openMoveMoney(catId);
  }
  onKpToggleStats(){ this.setState({ statsPopoverOpen: !this.state.statsPopoverOpen }); }
  kpDone(){
    const k=this.state.budgetKeypad; if(!k) return;
    const total = money(this.kpLiveTotal(k));
    if(total!==this.catAssignedMonth(k.categoryId,this.state.month))this.store.upsertBudget(this.state.month,k.categoryId,total);
    this.setState({ budgetKeypad:null, statsPopoverOpen:false });
    this.refresh();
  }
  doMoveMoney(){
    const d = this.state.modal.data || {};
    const from = d.fromCategoryId, to = d.toCategoryId;
    const amt = this.parseNum(d.amount);
    if(!from || !to || from===to || !amt || amt<=0){ this.closeModal(); return; }
    const avail = this.catAvail(from, this.state.month);
    const moveAmt = Math.min(amt, Math.max(0, avail));
    if(moveAmt<=0){ this.closeModal(); return; }
    const fromAssigned = this.catAssignedMonth(from, this.state.month);
    const toAssigned = this.catAssignedMonth(to, this.state.month);
    this.store.upsertBudgets(this.state.month,[[from,money(fromAssigned-moveAmt)],[to,money(toAssigned+moveAmt)]]);
    this.closeModal(); this.refresh();
  }

  // ---- Pagina di dettaglio categoria + obiettivi (goal) in stile YNAB ----
  monthsBetween(m1, m2){ // numero di passi da m1 a m2 (m2 >= m1), 0 se stesso mese
    let mo=m1, n=0, guard=0;
    while(mo<m2 && guard<600){ mo=this.addMonth(mo,1); n++; guard++; }
    return n;
  }
  openCategoryDetail(categoryId){ this.setState({ detailCategoryId: categoryId, statsPopoverOpen:false }); }
  closeCategoryDetail(){ this.setState({ detailCategoryId:null, statsPopoverOpen:false }); }
  toggleStatsPopover(){ this.setState({ statsPopoverOpen: !this.state.statsPopoverOpen }); }
  // Importo "da assegnare questo mese" secondo il tipo di obiettivo. Weekly e monthly
  // sono esatti; yearly e custom sono una ripartizione semplificata (non la curva
  // esatta di YNAB) — lo segnalo all'utente perché lo sappia.
  catTargetNeeded(cat,month){
    if(!cat||!cat.targetType||!(this.parseNum(cat.target)>0))return 0;
    const amt=this.parseNum(cat.target);
    if(cat.targetStartMonth&&month<cat.targetStartMonth)return 0;
    if(cat.targetRepeat===false&&cat.targetStartMonth&&['monthly','weekly'].includes(cat.targetType)&&month!==cat.targetStartMonth)return 0;
    if((cat.snoozedMonths||[]).includes(month))return 0;
    if(cat.targetType==='weekly'){
      const [y,m]=month.split('-').map(Number),days=new Date(y,m,0).getDate();
      let count=0;for(let d=1;d<=days;d++)if(new Date(y,m-1,d).getDay()===Number(cat.targetDay||0))count++;
      return money(amt*count);
    }
    if(cat.targetType==='yearly'){
      const raw=String(cat.targetDay||'12-31'),dueMonth=parseLedgerDate('2000-'+raw)?raw.slice(0,2):'12';
      let due=month.slice(0,4)+'-'+dueMonth;if(due<month)due=(Number(month.slice(0,4))+1)+'-'+dueMonth;
      if(cat.targetRepeat===false&&cat.targetStartMonth){let first=cat.targetStartMonth.slice(0,4)+'-'+dueMonth;if(first<cat.targetStartMonth)first=(Number(cat.targetStartMonth.slice(0,4))+1)+'-'+dueMonth;if(month>first)return 0;}
      return money(Math.max(0,amt-this.catCarryover(cat.id,month))/Math.max(1,this.monthsBetween(month,due)+1));
    }
    if(cat.targetType==='custom'){
      const due=cat.targetDay||'';if(!parseLedgerDate(due))return amt;
      const dueMonth=due.slice(0,7);if(month>dueMonth)return 0;
      const carry=this.catCarryover(cat.id,month);
      const remaining=Math.max(0,amt-carry);
      return money(remaining/Math.max(1,this.monthsBetween(month,dueMonth)+1));
    }
    return amt;
  }
  catTargetDueLabel(cat){
    if(!cat || !cat.targetType) return '';
    if(cat.targetType==='monthly') return 'entro il ' + (cat.targetDay||1) + ' del mese';
    if(cat.targetType==='weekly'){ const names=['domenica','lunedì','martedì','mercoledì','giovedì','venerdì','sabato']; return 'ogni ' + (names[Number(cat.targetDay||0)]||''); }
    if(cat.targetType==='yearly'){ const md=(cat.targetDay||'01-01').split('-'); return 'entro il ' + md[1] + '/' + md[0] + ' di ogni anno'; }
    if(cat.targetType==='custom') return cat.targetDay ? ('entro il ' + this.fmtDate(cat.targetDay)) : '';
    return '';
  }
  catHistoryStats(catId, month){
    const prevMonth = this.addMonth(month, -1);
    const assignedLastMonth = this.catAssignedMonth(catId, prevMonth);
    const spentLastMonth = this.catSpentMonth(catId, prevMonth);
    let mo = this.earliestMonth(); let sumA=0, sumS=0, n=0; let guard=0;
    while(mo < month && guard<600){ sumA+=this.catAssignedMonth(catId,mo); sumS+=this.catSpentMonth(catId,mo); n++; mo=this.addMonth(mo,1); guard++; }
    return {
      assignedLastMonthText: this.fmtEur(assignedLastMonth),
      spentLastMonthText: this.fmtEur(spentLastMonth),
      avgAssignedText: this.fmtEur(n>0 ? sumA/n : 0),
      avgSpentText: this.fmtEur(n>0 ? sumS/n : 0),
    };
  }
  onCategoryNote(categoryId, e){
    const noteEdits = Object.assign({}, this.state.noteEdits, { [categoryId]: e.target.value });
    this.setState({ noteEdits });
  }
  onCategoryNoteBlur(categoryId, e){
    const raw = this.state.noteEdits.hasOwnProperty(categoryId) ? this.state.noteEdits[categoryId] : e.target.value;
    const month = this.state.month;
    const ex=this.store.all('CategoryNotes').find(n=>n.categoryId===categoryId&&n.month===month);
    if(ex) this.store.update('CategoryNotes', ex.id, { text: raw });
    else this.store.create('CategoryNotes', { categoryId, month, text: raw });
    const noteEdits = Object.assign({}, this.state.noteEdits); delete noteEdits[categoryId];
    this.setState({ noteEdits });
    this.refresh();
  }
  toggleHideCategory(categoryId, hidden){ this.store.update('Categories', categoryId, { hidden }); this.refresh(); }
  toggleSnoozeThisMonth(categoryId){
    const cat = this.state.categories.find(c=>c.id===categoryId); if(!cat) return;
    const month = this.state.month;
    const snoozed = (cat.snoozedMonths||[]).slice();
    const idx = snoozed.indexOf(month);
    if(idx>-1) snoozed.splice(idx,1); else snoozed.push(month);
    this.store.update('Categories', categoryId, { snoozedMonths: snoozed });
    this.refresh();
  }
  openTargetEditor(categoryId){
    const cat = this.state.categories.find(c=>c.id===categoryId); if(!cat) return;
    this.setState({ targetEditor: {
      categoryId,
      type: cat.targetType || 'monthly',
      amount: cat.target ? String(cat.target).replace('.',',') : '',
      day: cat.targetDay!=null ? cat.targetDay : 1,
      date:['custom','yearly'].includes(cat.targetType)?(cat.targetDay||''):'',
      repeat: cat.targetRepeat!==false,
    }});
  }
  closeTargetEditor(){ this.setState({ targetEditor:null }); }
  setTargetEditorField(patch){ this.setState({ targetEditor: Object.assign({}, this.state.targetEditor, patch) }); }
  saveTargetEditor(){
    const te=this.state.targetEditor;if(!te)return;
    const target=parseAmount(te.amount);
    if(target==null||target<=0){alert('Inserisci un obiettivo positivo e valido.');return;}
    if(te.type==='custom'&&(!parseLedgerDate(te.date)||te.date.slice(0,7)<this.state.month)){alert('Inserisci una scadenza valida non precedente al mese selezionato.');return;}
    if(te.type==='yearly'&&!parseLedgerDate('2000-'+te.date)){alert('Inserisci la scadenza annuale nel formato MM-GG (es. 12-25).');return;}
    const existing=this.state.categories.find(c=>c.id===te.categoryId);
    const patch = {
      target,
      targetStartMonth:existing?.targetStartMonth||this.state.month,
      targetType: te.type,
      targetDay:['custom','yearly'].includes(te.type)?te.date:te.day,
      targetRepeat: te.type==='custom'?false:!!te.repeat,
    };
    this.store.update('Categories', te.categoryId, patch);
    this.setState({ targetEditor:null });
    this.refresh();
  }
  deleteTargetEditor(){
    const te = this.state.targetEditor; if(!te) return;
    this.store.update('Categories', te.categoryId, { target:0, targetType:'', targetDay:null, targetRepeat:false });
    this.setState({ targetEditor:null });
    this.refresh();
  }
  goToCategoryActivity(categoryId){
    const month = this.state.month;
    const from=month+'-01';const to=this.lastDayOf(month);
    this.setState({ view:'transactions', filters: Object.assign({}, this.state.filters, { categoryId, from, to, accountId:'', type:'', search:'' }), detailCategoryId:null,selectedTxnIds:{},txnLimit:150 });
  }

  // ---- KPI fissi Dashboard: confronto "pace-adjusted" e Da Assegnare del mese corrente ----
  // Il mese corrente è quasi sempre parziale: confrontarlo con un mese intero passato
  // farebbe sempre sembrare che si spenda pochissimo. Calcoliamo quindi, per ciascuno
  // degli ultimi 3 mesi completi, il totale accumulato fino allo STESSO giorno del
  // mese di oggi (es. se oggi è il 13, quanto era stato speso entro il giorno 13 in
  // ciascuno dei 3 mesi precedenti), poi ne facciamo la media.
  // Media semplice degli ultimi n mesi COMPLETI (nessun troncamento al giorno): usata
  // ora che questa media non deve più essere confrontata nella stessa card col mese
  // corrente parziale — quello è mostrato a parte, in tempo reale.
  avgFullMonths(type, n, accId){
    const curMo = this.today().slice(0,7);
    let sum=0;
    for(let i=1; i<=n; i++){
      const mo = this.addMonth(curMo, -i);
      this.state.transactions.forEach(t=>{ if(t.type===type && (t.date||'').slice(0,7)===mo && (!accId || t.accountId===accId)) sum += this.parseNum(t.amount); });
    }
    return sum/n;
  }
  paceAdjustedAvg(type, accId){
    const todayIso = this.today();
    const dayNum = parseInt(todayIso.slice(8,10),10);
    const curMo = todayIso.slice(0,7);
    const sums = [];
    for(let i=1; i<=3; i++){
      const mo = this.addMonth(curMo, -i);
      const [y,m] = mo.split('-').map(Number);
      const daysInMo = new Date(y, m, 0).getDate();
      const cutoff = Math.min(dayNum, daysInMo);
      const cutoffStr = String(cutoff).padStart(2,'0');
      let sum=0;
      this.state.transactions.forEach(t=>{
        if(t.type===type && (t.date||'').slice(0,7)===mo && (t.date||'').slice(8,10)<=cutoffStr && (!accId || t.accountId===accId)) sum += this.parseNum(t.amount);
      });
      sums.push(sum);
    }
    return sums.reduce((s,v)=>s+v,0) / (sums.length||1);
  }
  curMonthToDate(type, accId){
    const todayIso = this.today(); const curMo = todayIso.slice(0,7);
    let sum=0;
    this.state.transactions.forEach(t=>{ if(t.type===type && (t.date||'').slice(0,7)===curMo && (t.date||'')<=todayIso && (!accId || t.accountId===accId)) sum += this.parseNum(t.amount); });
    return sum;
  }
  // Il "Pronto per assegnare" deve essere un UNICO valore, sempre lo stesso qualunque
  // mese tu stia guardando nel Budget: una volta assegnati dei soldi in un mese
  // qualsiasi (anche futuro), quei soldi sono impegnati e basta — non devono ricomparire
  // come liberi se torni a guardare un mese precedente. Per questo lo calcoliamo sempre
  // usando il mese più avanzato tra "oggi" e l'ultimo mese in cui esiste un'assegnazione,
  // MAI usando il mese che l'utente sta semplicemente sfogliando nella UI.
  latestBudgetMonth(){
    let latest=this.today().slice(0,7);
    this.state.budgets.forEach(b=>{if(validMonth(b.month)&&b.month>latest)latest=b.month;});
    return latest;
  }
  readyToAssignNow(){return this.budgetLedger().ready(this.latestBudgetMonth());}
  onBudgetCashAt(mo){return sumMoney(this.state.accounts.filter(isBudgetAccount).map(a=>this.bookBalance(a,asOfMonth(mo,this.today()))));}
  readyToAssignAt(mo){const ledger=this.budgetLedger();return sumMoney([this.onBudgetCashAt(mo),-ledger.allocated(mo)]);}
  hiddenReservedRows(){
    const ledger=this.budgetLedger(), month=this.latestBudgetMonth();
    const categories=new Map(this.state.categories.map(c=>[c.id,c]));
    return ledger.ids.map(id=>{
      const category=categories.get(id);
      if(category?.type==='Expense'&&!category.hidden)return null;
      const available=ledger.at(id,month).available;
      if(available<.005)return null;
      const assignments=this.state.budgets.filter(b=>b.categoryId===id&&this.parseNum(b.assigned)!==0).slice().sort((a,b)=>String(b.month).localeCompare(String(a.month)));
      const movements=this.state.transactions.filter(t=>t.categoryId===id).slice().sort((a,b)=>String(b.date).localeCompare(String(a.date)));
      return {id,name:category?.name||'Categoria eliminata',hidden:!!(category?.type==='Expense'&&category.hidden),historical:!category||category.type!=='Expense',available,month,lastAssignment:assignments[0]?.month||'',lastMovement:movements[0]||null,count:movements.length};
    }).filter(Boolean).sort((a,b)=>b.available-a.available);
  }
  hiddenReserved(){return sumMoney(this.hiddenReservedRows().map(r=>r.available));}
  releaseReserved(id){
    if(!this.store||['conflict','error'].includes(this.state.syncStatus)){this.notify('Sincronizza o ricarica l’archivio prima di modificare il budget.');return;}
    const r=this.hiddenReservedRows().find(x=>x.id===id);if(!r)return;
    const raw=window.prompt('Quanto vuoi liberare da "'+r.name+'"? Disponibile: '+this.fmtEur(r.available)+'. I fondi torneranno in Pronto per assegnare (rettifica di '+this.monthLabel(r.month)+').',r.available.toFixed(2).replace('.',','));
    if(raw==null)return;
    const amount=parseAmount(raw);
    if(amount==null||amount<=0||amount>r.available+.004){this.notify('Importo non valido. Inserisci un valore positivo non superiore al disponibile.');return;}
    if(!window.confirm('Liberare '+this.fmtEur(amount)+'? Nessun movimento sarà eliminato e le assegnazioni dei mesi precedenti resteranno invariate.'))return;
    const assigned=this.catAssignedMonth(id,r.month);
    this.store.upsertBudget(r.month,id,money(assigned-amount));
    this.refresh();this.notify('Liberati '+this.fmtEur(amount)+'. Controlla il nuovo importo da assegnare.');
  }
  showReservedMovements(id){
    this.setState({view:'transactions',filters:{from:'',to:'',accountId:'',categoryId:id,type:'',search:'',status:'all'},selectedTxnIds:{},txnLimit:150});this.scrollTop();
  }

  /* ---------- filtered transactions (shared by list + export) ---------- */
  filteredTxns(){
    const f = this.state.filters; let txns = this.state.transactions.slice();
    const status=f.status||'actual';
    if(status==='actual')txns=txns.filter(t=>!t.planned&&t.date<=this.today());
    else if(status==='planned')txns=txns.filter(t=>t.planned||t.date>this.today());
    if(f.from)txns=txns.filter(t=>t.date>=f.from);
    if (f.to) txns = txns.filter(t => t.date <= f.to);
    if (f.accountId) txns = txns.filter(t => t.accountId===f.accountId || t.toAccountId===f.accountId);
    if(f.budgetOnly){const am=new Map(this.state.accounts.map(a=>[a.id,a])),cm=new Map(this.state.categories.map(c=>[c.id,c]));txns=txns.filter(t=>{const id=budgetMovementCategory(t,am,cm,this.budgetLedger().historicalIds);return id&&(!f.categoryId||id===f.categoryId)&&(!f.budgetCategoryIds||f.budgetCategoryIds.includes(id));});}
    else if(f.categoryId==='__none__')txns=txns.filter(t=>!this.state.categories.some(c=>c.id===t.categoryId&&c.type===t.type)&&t.type!=='Transfer');
    else if(f.categoryId)txns=txns.filter(t=>t.categoryId===f.categoryId);
    if (f.type) txns = txns.filter(t => t.type===f.type);
    const q = String(f.search||'').trim().toLowerCase();
    if(q){
      const accMap = {}; this.state.accounts.forEach(a=>{ accMap[a.id]=a.name||''; });
      const catMap = {}; this.state.categories.forEach(c=>{ catMap[c.id]=c.name||''; });
      txns = txns.filter(t => {
        const amountRaw = String(t.amount||'');
        const amount = amountRaw.replace('.',',');
        const text = [
          t.description, t.notes, amountRaw, amount, this.fmtEur(t.amount),
          catMap[t.categoryId], accMap[t.accountId], accMap[t.toAccountId]
        ].join(' ').toLowerCase();
        return text.indexOf(q) > -1;
      });
    }
    txns.sort((a,b)=>status==='planned'?String(a.date).localeCompare(String(b.date)):String(b.date).localeCompare(String(a.date)));
    return txns;
  }

  /* ---------- dashboard / report helpers ---------- */
  accById(id){ return this.state.accounts.find(a=>a.id===id) || {}; }
  monthAbbr(mo){ const p=mo.split('-'); return this.monthAbbrArr[parseInt(p[1],10)-1] + ' ' + p[0].slice(2); }
  lastDayOf(mo){ return monthEnd(mo); }
  monthsInRange(n){ const cur = this.today().slice(0,7); const arr=[]; for(let i=n-1;i>=0;i--) arr.push(this.addMonth(cur,-i)); return arr; }
  monthAgg(mo, accId, catSet){
    let income=0, expense=0;
    for(const t of this.state.transactions){
      if((t.date||'').slice(0,7) !== mo) continue;
      if(accId && t.accountId !== accId) continue;
      if(t.type==='Income') income += this.parseNum(t.amount);
      else if(t.type==='Expense'){ if(catSet && catSet.indexOf(t.categoryId)<0) continue; expense += this.parseNum(t.amount); }
    }
    return { income, expense };
  }
  expenseGroupOrder(){
    const order = this.state.groups.map(g=>g.name);
    const cats = this.state.categories.filter(c=>c.type==='Expense');
    const names = order.slice();
    cats.forEach(c=>{ const g=c.group||''; if(g && names.indexOf(g)<0) names.push(g); });
    if(cats.some(c=>!(c.group||''))) names.push('');
    return names;
  }
  nwAt(mo, accId){
    const inSet = (id) => accId ? id===accId : true;
    let bal = accId ? this.parseNum(this.accById(accId).initialBalance) : this.state.accounts.reduce((s,a)=>s+this.parseNum(a.initialBalance),0);
    for(const t of this.state.transactions){
      if((t.date||'').slice(0,7) > mo) continue;
      const amt = this.parseNum(t.amount);
      if(t.type==='Income' && inSet(t.accountId)) bal += amt;
      else if(t.type==='Expense' && inSet(t.accountId)) bal -= amt;
      else if(t.type==='Transfer'){ if(inSet(t.accountId)) bal -= amt; if(inSet(t.toAccountId)) bal += amt; }
    }
    return bal;
  }
  catSpentMonth(catId,mo){return this.budgetLedger().at(catId,mo).spent;}
  catAssignedMonth(catId,mo){return this.budgetLedger().at(catId,mo).assigned;}
  earliestMonth(){
    const dates=[...this.state.transactions.map(t=>t.date?.slice(0,7)),...this.state.budgets.map(b=>b.month)].filter(validMonth).sort();
    return dates[0]||this.state.month;
  }
  catAvail(catId,mo){return this.budgetLedger().at(catId,mo).available;}
  catAvailSeries(catId,months){return Object.fromEntries(months.map(m=>[m,this.catAvail(catId,m)]));}
  catCarryover(catId,month){return this.budgetLedger().at(catId,month).carry;}
  onBudgetCash(){return this.budgetLedger().cash;}
  ageOfMoney(dMonths,dAcc){
    const current=this.today().slice(0,7), months=dMonths.filter(m=>m<current&&m>=this.earliestMonth());
    if(!months.length)return null;
    const actual=this.state.transactions.filter(t=>t.type==='Expense'&&months.includes(t.date?.slice(0,7))&&(!dAcc||t.accountId===dAcc));
    const total=sumMoney(actual.map(t=>t.amount)), days=months.reduce((s,m)=>s+Number(monthEnd(m).slice(-2)),0);
    if(total<=0||!days)return null;
    const cash=dAcc?this.accountBalance(this.accById(dAcc)):sumMoney(this.state.accounts.filter(a=>isBudgetAccount(a)&&LIQUID_TYPES[a.type]).map(a=>this.accountBalance(a)));
    return Math.max(0,Math.round(cash/(total/days)));
  }
  /* ---------- Dashboard / Report unificati (un solo filtro periodo+conto, 4 schede stile YNAB) ---------- */
  setDashTab(tab){ this.setState({ dash: Object.assign({}, this.state.dash, { tab }) }); }
  goDashTab(tab){
    const cur=this.today().slice(0,7), old=this.state.dash;
    const month=tab==='budgetvs'?this.state.month:((old.month&&old.month<=cur)?old.month:cur);
    this.setState({view:'dashboard',drawerOpen:false,settingsOpen:false,mobileMoreOpen:false,detailCategoryId:null,budgetKeypad:null,targetEditor:null,moveMoney:null,dash:{...old,tab,month,accountId:'',macro:'',spendCat:''}});
    this.scrollTop();
  }
  setDashRange(range){ this.setState({ dash: Object.assign({}, this.state.dash, { range }) }); }
  setDashIeView(ieView){ this.setState({ dash: Object.assign({}, this.state.dash, { ieView }) }); }
  setDashCustomDate(field, value){ this.setState({ dash: Object.assign({}, this.state.dash, { range:'custom', [field]:value }) }); }
  setDashAccount(e){ this.setState({ dash: Object.assign({}, this.state.dash, { accountId:e.target.value }) }); }
  setDashGroup(e){ const groupId=e.target.value; const dash=Object.assign({}, this.state.dash, { groupId }); if(dash.categoryId){ const c=this.state.categories.find(x=>x.id===dash.categoryId); if(groupId && (!c || (c.group||'')!==groupId)) dash.categoryId=''; } this.setState({ dash }); }
  setDashCategory(e){ const categoryId=e.target.value; const dash=Object.assign({}, this.state.dash, { categoryId }); if(categoryId){ const c=this.state.categories.find(x=>x.id===categoryId); if(c) dash.groupId=c.group||''; } this.setState({ dash }); }
  clearDashFilter(){ this.setState({ dash: Object.assign({}, this.state.dash, { groupId:'', categoryId:'' }) }); }
  dashMonthsFor(range){
    const cur = this.today().slice(0,7);
    if(range==='custom'){
      const raw1 = (this.state.dash.customFrom||'').slice(0,7);
      const raw2 = (this.state.dash.customTo||'').slice(0,7);
      if(!raw1 || !raw2) return this.monthsInRange(6);
      let start = raw1, end = raw2;
      if(start > end){ const t=start; start=end; end=t; }
      const arr=[]; let mo=start; let guard=0;
      while(mo<=end && guard<600){ arr.push(mo); mo=this.addMonth(mo,1); guard++; }
      return arr.length ? arr : [cur];
    }
    if(range==='ytd'){
      const y = cur.slice(0,4); const arr=[]; let mo=y+'-01'; let guard=0;
      while(mo<=cur && guard<12){ arr.push(mo); mo=this.addMonth(mo,1); guard++; }
      return arr;
    }
    if(range==='all'){
      const start=this.earliestMonth(); const arr=[]; let mo=start; let guard=0;
      while(mo<=cur && guard<600){ arr.push(mo); mo=this.addMonth(mo,1); guard++; }
      return arr.length ? arr : [cur];
    }
    const n = ({ '1m':1, '3m':3, '6m':6, '12m':12 })[range] || 6;
    return this.monthsInRange(n);
  }
  drillMonth(mo){ this.setState({ view:'transactions', drawerOpen:false, filters:{ from:mo+'-01', to:this.lastDayOf(mo), accountId:this.state.dash.accountId, categoryId:'', type:'', search:'' } }); }
  drillCategory(cid, fromMo, toMo, type){ this.setState({ view:'transactions', drawerOpen:false, filters:{ from:fromMo+'-01', to:this.lastDayOf(toMo), accountId:this.state.dash.accountId, categoryId:cid, type: type||'Expense', search:'' } }); }

  /* ---------- CSV export / import ---------- */
  fmtDate2(iso){ if(!iso) return ''; const p = iso.split('-'); return p[2]+'/'+p[1]+'/'+p[0]; }
  csvNum(v){return parseAmount(v);}
  parseDate(v){return parseLedgerDate(v,true);}
  parseCsv(text){return readCsv(text);}
  download(name, text, mime){
    const blob = new Blob([text], { type: mime || 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a'); a.href=url; a.download=name; document.body.appendChild(a); a.click();
    setTimeout(()=>{ document.body.removeChild(a); URL.revokeObjectURL(url); }, 120);
  }
  exportCsv(){
    const txns = this.filteredTxns();
    const accMap={}; this.state.accounts.forEach(a=>accMap[a.id]=a);
    const catMap={}; this.state.categories.forEach(c=>catMap[c.id]=c);
    const typeLbl={ Income:'Entrata', Expense:'Uscita', Transfer:'Trasferimento' };
    const esc=(v,i)=>{v=v==null?'':String(v);if([1,2,3,5,7].includes(i)&&/^[=+\-@\t\r]/.test(v))v="'"+v;return /[";\r\n]/.test(v)?'"'+v.replace(/"/g,'""')+'"':v;};
    const stLbl={ reconciled:'Riconciliato', cleared:'Liquidato', uncleared:'Non liquidato' };
    const head=['Data','Descrizione','Conto','Conto destinazione','Tipo','Categoria','Importo','Note','Stato'];
    const lines=[head.join(';')];
    for (const t of txns){
      lines.push([ this.fmtDate2(t.date), t.description, (accMap[t.accountId]?accMap[t.accountId].name:''), (t.toAccountId&&accMap[t.toAccountId]?accMap[t.toAccountId].name:''), typeLbl[t.type], (t.categoryId&&catMap[t.categoryId]?catMap[t.categoryId].name:''), String(t.amount).replace('.',','), (t.notes||''), (t.planned||t.date>this.today()?'Programmato':(stLbl[t.cleared]||(t.reconciled?'Riconciliato':'Non liquidato'))) ].map(esc).join(';'));
    }
    const stamp = this.today();
    this.download('movimenti-'+stamp+'.csv', '﻿'+lines.join('\r\n'), 'text/csv;charset=utf-8');
  }
  downloadTemplate(){
    const head='Data;Descrizione;Conto;Conto destinazione;Tipo;Categoria;Importo;Note;Stato';
    const ex=[ '01/07/2026;Stipendio luglio;Conto Corrente;;Entrata;Stipendio;2600,00;;Riconciliato', '02/07/2026;Spesa Esselunga;Revolut;;Uscita;Spesa alimentare;76,40;Settimanale;Non liquidato', '05/07/2026;Giroconto risparmio;Conto Corrente;Deposito Findomestic;Trasferimento;;500,00;;Liquidato' ];
    this.download('modello-movimenti.csv', '﻿'+[head].concat(ex).join('\r\n'), 'text/csv;charset=utf-8');
  }
  openImport(){ this.openModal('import','create',{ text:'', fileName:'' }); }
  onImportFile(e){
    const file = e.target.files && e.target.files[0]; if(!file) return;
    const reader = new FileReader();
    reader.onload = () => { const data = Object.assign({}, this.state.modal.data, { text: String(reader.result||''), fileName: file.name }); this.setState({ modal: Object.assign({}, this.state.modal, { data }) }); };
    reader.readAsText(file);
  }
  doImport(text){
    if(!String(text||'').trim()){this.modalError('Nessun dato da importare.');return;}
    let rows;try{rows=this.parseCsv(text);}catch(e){this.modalError(e.message);return;}
    if(!rows.length){this.modalError('CSV vuoto.');return;}
    const header=/^(data|date)$/i.test(rows[0][0]||'');
    const clean=v=>String(v||'').replace(/^'(?=[=+\-@\t\r])/,'').trim();
    const key=v=>clean(v).toLocaleLowerCase('it-IT');
    const accounts=new Map(), categories=new Map();
    for(const a of this.state.accounts){const k=key(a.name);accounts.set(k,accounts.has(k)?null:a);}
    for(const c of this.state.categories){const k=c.type+'|'+key(c.name);categories.set(k,categories.has(k)?null:c);}
    const types={entrata:'Income',income:'Income',uscita:'Expense',expense:'Expense',trasferimento:'Transfer',transfer:'Transfer',giroconto:'Transfer'};
    const existing=new Set(this.state.transactions.map(transactionFingerprint)), valid=[], newCats=new Map(), invalid=[];
    let duplicates=0;
    for(let i=header?1:0;i<rows.length;i++){
      const r=rows[i],date=this.parseDate(r[0]),type=types[key(r[4])], amount=this.csvNum(r[6]),acc=accounts.get(key(r[2])),to=accounts.get(key(r[3]));
      let reason='';
      if(!date)reason='data non valida';
      else if(!type)reason='tipo non riconosciuto';
      else if(amount==null||amount<=0)reason='importo non positivo o non valido';
      else if(!acc)reason='conto assente o ambiguo';
      else if(acc.initialDate&&date<acc.initialDate)reason='data precedente al saldo iniziale';
      else if(type==='Transfer'&&(!to||to.id===acc.id))reason='destinazione non valida';
      else if(type==='Transfer'&&to.initialDate&&date<to.initialDate)reason='data precedente al saldo iniziale di destinazione';
      const crossBudget=type==='Transfer'&&acc&&to&&isBudgetAccount(acc)&&!isBudgetAccount(to);
      const catType=type==='Income'?'Income':'Expense', catName=(type!=='Transfer'||crossBudget)?clean(r[5]):'', ck=catType+'|'+key(catName);
      if(!reason&&catName&&categories.has(ck)&&!categories.get(ck))reason='categoria ambigua';
      if(reason){invalid.push('Riga '+(i+1)+': '+reason);continue;}
      const status=key(r[8]);
      const planned=date>this.today()||status==='programmato'||status==='planned';
      const cleared=planned?'uncleared':(/^(riconciliato|reconciled|s[iì]?|true|1|x|yes)$/.test(status)?'reconciled':(/^(liquidato|cleared)$/.test(status)?'cleared':'uncleared'));
      const t={date,description:clean(r[1])||'(importato)',accountId:acc.id,type,toAccountId:type==='Transfer'?to.id:'',categoryId:'',amount,notes:clean(r[7]),planned,cleared,reconciled:cleared==='reconciled'};
      const fp=transactionFingerprint(t);
      if(existing.has(fp)){duplicates++;continue;}existing.add(fp);
      if(catName&&!categories.has(ck))newCats.set(ck,{name:catName,type:catType});
      valid.push({t,ck:catName?ck:''});
    }
    const summary=valid.length+' movimenti importabili · '+duplicates+' possibili duplicati ignorati · '+invalid.length+' righe non valide.';
    if(!valid.length){this.modalError(summary+(invalid.length?' '+invalid.slice(0,4).join('; '):''));return;}
    if(!window.confirm(summary+(newCats.size?' Verranno create '+newCats.size+' categorie.':'')+(invalid.length?'\n'+invalid.slice(0,5).join('\n'):'')+'\nConfermi?'))return;
    for(const [k,c] of newCats)categories.set(k,this.store.create('Categories',c));
    this.store.createMany('Transactions',valid.map(({t,ck})=>({...t,categoryId:ck?categories.get(ck)?.id||'':''})));
    this.closeModal();this.refresh();this.notify('Importazione completata: '+summary);
  }
  exportBackup(){
    if(!this.store)return;
    this.download('finanza-backup-'+this.today()+'.json',JSON.stringify({format:'finanza-personale-backup',version:1,exportedAt:new Date().toISOString(),data:this.store.exportData()},null,2),'application/json');
  }
  async restoreBackupFile(e){
    const input=e.target,file=input.files?.[0],store=this.store;if(!file||!store)return;input.value='';
    try{
      const data=validateBackup(JSON.parse(await file.text()));if(store!==this.store)return;
      if(!window.confirm('Ripristinare '+data.Transactions.length+' movimenti, '+data.Accounts.length+' conti e '+data.Budgets.length+' assegnazioni? Verrà sostituito tutto l’archivio corrente. Prima sarà scaricato un backup dei dati attuali.'))return;
      this.exportBackup();store.replaceData(data);this.refresh();this.setState({settingsOpen:false,notice:'Backup ripristinato. Attendi la sincronizzazione cloud.'});
    }catch(err){this.notify('Ripristino non riuscito: '+(err.message||'file non valido'));}
  }
  resetBudgets(){
    if(window.confirm('Azzerare TUTTE le assegnazioni di ogni mese? I movimenti e i conti non vengono modificati. Verrà scaricato un backup prima di procedere.')){
      this.exportBackup();this.store.clearBudgets();this.refresh();this.notify('Assegnazioni azzerate. Backup scaricato.');
    }
  }

  onFilterChange(e){ const k = e.target.dataset.filter; const filters = Object.assign({}, this.state.filters); filters[k] = e.target.value; this.setState({ filters, selectedTxnIds:{}, txnLimit:150 }); }
  clearFilters(){ this.setState({ filters:{ from:'', to:'', accountId:'', categoryId:'', type:'', search:'' }, selectedTxnIds:{}, txnLimit:150 }); }
  showMoreTxns(){ this.setState({ txnLimit: this.state.txnLimit + 150 }); }
  toggleTxnSelect(id){ const selectedTxnIds = Object.assign({}, this.state.selectedTxnIds); if(selectedTxnIds[id]) delete selectedTxnIds[id]; else selectedTxnIds[id]=true; this.setState({ selectedTxnIds }); }
  toggleSelectAllTxns(ids){
    const allSelected = ids.length>0 && ids.every(id=>this.state.selectedTxnIds[id]);
    if(allSelected){ this.setState({ selectedTxnIds:{} }); return; }
    const selectedTxnIds = {}; ids.forEach(id=>{ selectedTxnIds[id]=true; });
    this.setState({ selectedTxnIds });
  }
  clearTxnSelection(){ this.setState({ selectedTxnIds:{} }); }
  deleteSelectedTxns(){
    const ids = Object.keys(this.state.selectedTxnIds);
    if(!ids.length) return;
    if(!this.confirmDel('Eliminare '+ids.length+' movimenti selezionati?')) return;
    this.store.removeMany('Transactions',ids);
    this.setState({ selectedTxnIds:{} });
    this.refresh();
  }

  /* ---------- render ---------- */
  buildViewModel(){
    const st = this.state;
    const isLight = st.theme === 'light';
    const C = this.getPalette(st.theme);
    // I colori semantici (verde/rosso/ambra/accento) erano tarati sul tema scuro, dove
    // il contrasto è ottimo (~9-10:1 su sfondo scuro). Sullo stesso sfondo bianco/crema
    // del tema chiaro, però, scendevano a 2-3,2:1 — sotto la soglia di leggibilità
    // WCAG (4.5:1 per il testo normale). Uso quindi varianti più scure e sature per
    // il tema chiaro, mantenendo lo stesso significato (verde=positivo, rosso=negativo,
    // ambra=attenzione, blu=accento), ma leggibili su sfondo chiaro.
    const P = isLight
      ? { text:C.t0, muted:C.t1, dim:C.t2, accent:'#3d6fd6', green:'#0b7d45', red:'#d93025', amber:'#a35200' }
      : { text:C.t0, muted:C.t1, dim:C.t2, accent:'#5b8def', green:'#3ecf8e', red:'#f0616d', amber:'#e2b341' };
    const accMap = {}; st.accounts.forEach(a => accMap[a.id]=a);
    const catMap = {}; st.categories.forEach(c => catMap[c.id]=c);

    // sidebar / layout
    const collapsed = st.collapsed && !st.isMobile;
    let sidebarStyle;
    if (st.isMobile){
      sidebarStyle = { position:'fixed', top:0, left:0, bottom:0, width:'236px', flexShrink:0, padding:'20px 16px', display:'flex', flexDirection:'column', background:C.bg1, borderRight:'1px solid '+C.b1, zIndex:50, transform: st.drawerOpen ? 'translateX(0)' : 'translateX(-110%)', transition:'transform .25s cubic-bezier(.2,.8,.3,1)', boxShadow: st.drawerOpen ? '0 0 40px rgba(0,0,0,0.6)' : 'none' };
    } else if (collapsed){
      sidebarStyle = { width:'0px', flexShrink:0, padding:'20px 0', display:'flex', flexDirection:'column', background:C.bg1, borderRight:'1px solid transparent', overflow:'hidden', opacity:0, transition:'width .22s ease, padding .22s ease, opacity .18s ease', pointerEvents:'none' };
    } else {
      sidebarStyle = { width:'236px', flexShrink:0, padding:'20px 16px', display:'flex', flexDirection:'column', background:C.bg1, borderRight:'1px solid '+C.b1, overflow:'hidden', transition:'width .22s ease, padding .22s ease, opacity .18s ease' };
    }
    const navItem = (active) => ({ display:'flex', alignItems:'center', gap:'11px', width:'100%', padding:'9px 11px', border:'none', borderRadius:'9px', fontSize:'13.5px', fontWeight:600, cursor:'pointer', textAlign:'left', background: active?C.bg3:'transparent', color: active?C.t0:C.t5, transition:'background .12s' });
    const navStyle = { dashboard:navItem(st.view==='dashboard'), budget:navItem(st.view==='budget'), transactions:navItem(st.view==='transactions'), accounts:navItem(st.view==='accounts'), categories:navItem(st.view==='categories') };

    // net worth
    const netWorth=sumMoney(st.accounts.map(a=>this.accountBalance(a)));
    const netWorthStyle = { fontFamily:"'JetBrains Mono',monospace", fontWeight:600, fontSize:'21px', marginTop:'4px', color: netWorth<0?P.red:P.text };

    // header
    const dashTitleMap = {
      overview:['Panoramica','Quanto ti resta e se stai andando bene'],
      spese:['Spese','Dove vanno i soldi'],
      budgetvs:['Budget vs consuntivo','Stai rispettando il piano?'],
      entrate:['Entrate e risparmio','Quanto riesci a mettere da parte'],
      patrimonio:['Patrimonio','Ti stai arricchendo?'],
      investimenti:['Investimenti','Quanto rendono i tuoi investimenti']
    };
    const titles = { dashboard: dashTitleMap[st.dash.tab] || dashTitleMap.overview, budget:['Budget','Assegna ogni euro alle tue categorie'], transactions:['Movimenti','Tutte le entrate, uscite e trasferimenti'], accounts:['Conti','Saldi aggiornati automaticamente'], categories:['Categorie','Organizza entrate e uscite'] };
    const navTitle = titles[st.view][0]; const navSubtitle = titles[st.view][1];
    const primaryMap = { dashboard:['Nuovo movimento', ()=>this.newTransaction()], budget:['Nuova categoria', ()=>this.newCategory('Expense')], transactions:['Nuovo movimento', ()=>this.newTransaction()], accounts:['Nuovo conto', ()=>this.newAccount()], categories:['Nuova categoria', ()=>this.newCategory('Expense')] };
    const primaryLabel = primaryMap[st.view][0]; const onPrimary = primaryMap[st.view][1];

    // BUDGET
    const monthTxns = st.transactions.filter(t => (t.date||'').slice(0,7)===st.month);
    const budgetMap = {}; st.budgets.filter(b=>b.month===st.month).forEach(b=> budgetMap[b.categoryId]=this.parseNum(b.assigned));
    const expenseCatList = st.categories.filter(c=>c.type==='Expense' && !c.hidden);
    let totalAssigned = 0;
    let totalAvail = 0;
    const buildBudgetRow = (c) => {
      const assigned = budgetMap[c.id] || 0; totalAssigned += assigned;
      const spent=this.catSpentMonth(c.id,st.month);
      const carry = this.catCarryover(c.id, st.month);
      const avail=money(carry+assigned-spent);
      totalAvail += avail;
      const kp = st.budgetKeypad;
      const kpActive = !!(kp && kp.categoryId===c.id);
      const displayAssigned=kpActive?money(this.kpLiveTotal(kp)):assigned;
      const displayAvail=money(carry+displayAssigned-spent);
      const target=this.catTargetNeeded(c,st.month);
      const pct = target>0 ? Math.max(0,Math.min(100,(displayAssigned/target)*100)) : (displayAssigned>0 ? Math.min(100,(spent/displayAssigned)*100) : (spent>0?100:0));
      const over = displayAvail < -0.005;
      const availColor = over ? P.red : (displayAvail<0.005 ? P.muted : P.green);
      const funded = target>0 && displayAssigned+0.005>=target;
      const barColor = over ? P.red : (target>0 ? (funded?P.green:P.accent) : (displayAssigned===0?C.barEmpty:P.accent));
      const totalForMonth = carry + displayAssigned;
      const fullySpent = Math.abs(displayAvail) < 0.005 && totalForMonth > 0.005;
      let hint='';
      if(fullySpent){ hint = 'Speso tutto'; }
      else if(target>0){
        const need=target-displayAssigned;
        hint = need>0.005 ? ('Obiettivo '+this.fmtEur(target)+' · mancano '+this.fmtEur(need)) : ('Finanziato · speso '+this.fmtEur(spent)+' di '+this.fmtEur(totalForMonth));
      } else if(totalForMonth>0.005){ hint = 'Speso '+this.fmtEur(spent)+' di '+this.fmtEur(totalForMonth); }
      const showFundedCheck = funded && !over;
      const availPillStyle = { display:'inline-flex', alignItems:'center', gap:'4px', padding: Math.abs(displayAvail)>0.005 ? '3px 9px' : '0', borderRadius:'999px', fontFamily:"'JetBrains Mono',monospace", fontWeight:600, fontSize:'12.5px', background: over?'rgba(240,97,109,0.12)':(displayAvail>0.005?'rgba(62,207,142,0.12)':'transparent'), color:availColor };
      return { id:c.id, name:c.name, hint, hasHint:!!hint, hintStyle:{ fontSize:'11.5px', color:(target>0&&!funded)?'#e2b341':C.t3, marginTop:'3px' }, assigned, spent, avail, kpActive,
        rowStyle: kpActive ? { background:'rgba(91,141,239,0.14)' } : null,
        assignedValue: st.budgetEdits.hasOwnProperty(c.id) ? st.budgetEdits[c.id] : (assigned ? assigned.toFixed(2).replace('.',',') : ''),
        assignedDisplayText: kpActive ? this.kpDisplay(kp.entryDigits) : (assigned ? assigned.toFixed(2).replace('.',',') : '0,00'),
        spentText:this.fmtEur(spent), availText:this.fmtEur(displayAvail), availStyle:{ fontFamily:"'JetBrains Mono',monospace", fontWeight:600, fontSize:'13px', color:availColor }, availPillStyle, showFundedCheck, barStyle:{ height:'100%', width:pct+'%', background:barColor, borderRadius:'4px', transition:'width .3s' }, assignedRef:(el)=>{ this.budgetInputRefs[c.id]=el; }, onAssign:(e)=>this.onAssignInput(c.id,e), onAssignBlur:(e)=>this.onAssignBlur(c.id,e), onAssignFocus:(e)=>e.currentTarget.select(), onAssignKeyDown:(e)=>this.onBudgetCellKeyDown(c.id,e), onOpenKeypad:()=>this.openBudgetKeypad(c.id), onOpenDetail:()=>this.openCategoryDetail(c.id), onMove:()=>this.openMoveMoney(c.id) };
    };
    const groupNames = this.expenseGroupOrder();
    const budgetGroups=(st.view==='budget'?groupNames:[]).map(g=>{
      const rows = expenseCatList.filter(c=>(c.group||'')===g).map(buildBudgetRow);
      const gAssigned = rows.reduce((s,r)=>s+r.assigned,0);
      const gSpent = rows.reduce((s,r)=>s+r.spent,0);
      const gAvail = rows.reduce((s,r)=>s+r.avail,0);
      const gAvailColor = gAvail<-0.005?P.red:(gAvail>0.005?P.green:P.muted);
      const collapsed = !!st.collapsedGroups[g];
      return { name: g||'Senza gruppo', rows, assignedText:this.fmtEur(gAssigned), spentText:this.fmtEur(gSpent), availText:this.fmtEur(gAvail), availStyle:{ fontFamily:"'JetBrains Mono',monospace", fontWeight:600, fontSize:'11.5px', color:gAvailColor }, isEmpty: rows.length===0, collapsed, onToggleCollapse:()=>this.toggleGroupCollapse(g), chevronStyle:{ width:'14px', height:'14px', flexShrink:'0', transition:'transform .15s', transform: collapsed?'rotate(-90deg)':'rotate(0deg)', cursor:'pointer', color:C.t2 } };
    }).filter(gr => !(gr.isEmpty && gr.name==='Senza gruppo'));
    // Pronto per assegnare = liquidità nei conti di budget − tutto ciò che risulta
    // ancora "disponibile" nelle categorie, riporto incluso — calcolato SEMPRE sul
    // mese globale più avanzato (oggi, o l'ultimo mese con un'assegnazione se più
    // avanti), MAI sul mese che stai sfogliando qui sotto. Così, se assegni dei soldi
    // ad agosto e poi torni a guardare luglio, il valore resta lo stesso: quei soldi
    // sono già impegnati e non ricompaiono come liberi solo perché guardi un mese
    // precedente. Il "disponibile" di categoria (carry + assegnato − speso) include
    // già il riporto dei saldi positivi dai mesi precedenti: quei soldi restano
    // "vincolati" alla categoria e NON devono ricomparire come liquidità pronta da
    // assegnare. Un eventuale sforamento (disponibile negativo) di un mese passato
    // non si riporta più nella categoria (si chiude, catCarryover lo azzera) ma resta
    // comunque sottratto qui, perché la spesa reale ha già ridotto la liquidità nei conti.
    // Invariante: Pronto per assegnare + Σ disponibile di tutte le categorie (mese globale) = liquidità reale.
    const ready=this.readyToAssignNow();
    const readyPositive = ready >= -0.005;
    const readyWarning = !readyPositive;
    const readyZero = Math.abs(ready) < 0.005;
    const readyCardStyle = { padding:'10px 16px', borderRadius:'12px', textAlign:'right', minWidth:'170px', maxWidth:'270px', border:'1px solid', borderWidth: readyWarning?'2px':'1px', background: readyZero?'rgba(226,179,65,0.12)':(readyPositive?'rgba(62,207,142,0.09)':'rgba(240,97,109,0.13)'), borderColor: readyZero?'rgba(226,179,65,0.35)':(readyPositive?'rgba(62,207,142,0.3)':'rgba(240,97,109,0.6)'), color: readyZero?P.amber:(readyPositive?P.green:P.red), boxShadow: readyWarning?'0 0 0 3px rgba(240,97,109,0.14)':'none' };
    const readyLabel = readyZero ? 'Tutto assegnato' : (readyPositive ? 'Pronto per assegnare' : 'Sovra-assegnato');
    const readyText = this.fmtEur(ready);
    const readySubtext=readyWarning?('Riduci le somme impegnate di '+this.fmtEur(-ready)+' o attendi l’accredito delle entrate.'):'';

    // ============ DASHBOARD (pagine costruite in Dashboard.jsx secondo la guida) ============
    const dash = st.dash;
    const dashActiveTab = DASH_TABS.some(x=>x[0]===dash.tab) ? dash.tab : 'overview';
    const dashSubNavItem = (active) => ({ display:'flex', alignItems:'center', width:'100%', padding:'7px 10px', border:'none', borderRadius:'7px', fontSize:'12.5px', fontWeight: active?600:500, cursor:'pointer', textAlign:'left', background: active?'rgba(91,141,239,0.12)':'transparent', color: active?C.chipBlue:C.t2, transition:'background .12s' });
    const dashSideItems = DASH_TABS.map(x => ({ key:x[0], label:x[1], onClick:()=>this.goDashTab(x[0]), style: dashSubNavItem(st.view==='dashboard' && dashActiveTab===x[0]) }));
    // TRANSACTIONS
    const f = st.filters;
    let txns=st.view==='transactions'?this.filteredTxns():[];
    const txnTotalCount = txns.length;
    const txnLimit = st.txnLimit || 150;
    const txnHasMore = txnTotalCount > txnLimit;
    const txnRemainingCount = Math.max(0, txnTotalCount - txnLimit);
    txns = txns.slice(0, txnLimit);
    const tagBase = { display:'inline-block', maxWidth:'100%', overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap', verticalAlign:'middle', fontSize:'11.5px', fontWeight:600, padding:'3px 9px', borderRadius:'6px' };
    const txnRows = txns.map(t => {
      const isTransfer = t.type==='Transfer';
      const isIncome = t.type==='Income';
      const cat = catMap[t.categoryId];
      let catName, tagStyle;
      if (isTransfer){ catName='Trasferimento'; tagStyle=Object.assign({},tagBase,{ background:'rgba(91,141,239,0.12)', color:P.accent }); }
      else if (cat){ catName=cat.name; tagStyle=Object.assign({},tagBase,{ background:C.b1, color:P.muted }); }
      else { catName='Senza categoria'; tagStyle=Object.assign({},tagBase,{ background:C.b1, color:P.dim }); }
      let accName = accMap[t.accountId] ? accMap[t.accountId].name : '—';
      if (isTransfer) accName = accName + ' → ' + (accMap[t.toAccountId]?accMap[t.toAccountId].name:'—');
      const amtColor = isTransfer ? P.muted : (isIncome ? P.green : P.text);
      const sign = isIncome ? '+' : (isTransfer ? '' : '−');
      const sub=[t.planned||t.date>this.today()?'Programmato':'',t.notes||''].filter(Boolean).join(' · ');
      const clr = t.cleared || (t.reconciled?'reconciled':'uncleared');
      const clrTitle = clr==='reconciled'?'Riconciliato':(clr==='cleared'?'Liquidato':'Non liquidato');
      const clrStyle = clr==='reconciled' ? { width:'8px', height:'8px', borderRadius:'50%', background:'#3ecf8e', flexShrink:0 } : (clr==='cleared' ? { width:'8px', height:'8px', borderRadius:'50%', background:'#5b8def', flexShrink:0 } : { width:'8px', height:'8px', borderRadius:'50%', background:'transparent', border:'1.5px solid '+C.barEmpty, boxSizing:'border-box', flexShrink:0 });
      const selected = !!st.selectedTxnIds[t.id];
      return { id:t.id, dateLabel:this.fmtDate(t.date), description:t.description, subLabel:sub, hasSub:!!sub, categoryName:catName, tagStyle, accountName:accName, clearedStyle:clrStyle, clearedTitle:clrTitle, amountText:sign+' '+this.fmtEur(t.amount), amountStyle:{ fontFamily:"'JetBrains Mono',monospace", fontWeight:600, fontSize:'13px', color:amtColor }, onEdit:()=>this.editTransaction(t), onDelete:()=>this.delTransaction(t), selected, onToggleSelect:()=>this.toggleTxnSelect(t.id), rowStyle:{ padding:'12px 16px', borderBottom:'1px solid '+C.b0, display:'flex', flexDirection:'column', gap:'7px', background: selected?'rgba(91,141,239,0.08)':'transparent' } };
    });
    const hasFilters=!!(f.from||f.to||f.accountId||f.categoryId||f.type||f.search||f.budgetOnly||(f.status&&f.status!=='actual'));
    const txnIdsVisible = txnRows.map(r=>r.id);
    const selectedTxnCount = Object.keys(st.selectedTxnIds).length;
    const hasTxnSelection = selectedTxnCount>0;
    const allTxnSelected = txnIdsVisible.length>0 && txnIdsVisible.every(id=>st.selectedTxnIds[id]);
    const onToggleSelectAllTxns = ()=>this.toggleSelectAllTxns(txnIdsVisible);
    const onDeleteSelectedTxns = ()=>this.deleteSelectedTxns();
    const onClearTxnSelection = ()=>this.clearTxnSelection();
    const accountFilterOptions = st.accounts.map(a=>({ value:a.id, label:a.name }));
    const categoryFilterOptions=[{value:'__none__',label:'Senza categoria'},...st.categories.map(c=>({value:c.id,label:c.name+(c.type==='Income'?' (entrata)':'')})),...this.budgetLedger().ids.filter(id=>!st.categories.some(c=>c.id===id)&&id!=='__none__').map(id=>({value:id,label:'Categoria storica · '+id}))];
    const onShowMoreTxns = ()=>this.showMoreTxns();

    // ACCOUNTS
    const typeColors = { 'Current Account':'#5b8def','Card':'#8b7cf6','Deposit':'#3ecf8e','Broker':'#e2b341','Pension Fund':'#4bb6c9','Cash':C.t1,'Crypto':'#e08a4b','Other':C.t5 };
    const accountCards=(st.view==='accounts'?st.accounts:[]).map((a,idx)=>{
      const bal = this.accountBalance(a);
      const col = typeColors[a.type] || P.dim;
      const onB = a.onBudget!==false;
      const shown=a.showInNewTransactions!==false;
      const val=INVEST_TYPES[a.type]?lastValuation(a,st.valuations,this.today(),this.today()):null;
      const balanceLabel=INVEST_TYPES[a.type]?(val&&valuationDate(val,this.today())===this.today()?'Valore di mercato':'Valore stimato'):'Saldo attuale';
      return { id:a.id, name:a.name, bank:a.bank, typeLabel:this.typeLabelAcc(a.type),balanceLabel, balanceText:this.mask(this.fmtEur(bal)), initialText:this.mask(this.fmtEur(a.initialBalance)), balanceStyle:{ fontFamily:"'JetBrains Mono',monospace", fontWeight:600, fontSize:'23px', marginTop:'3px', color: bal<0?P.red:P.text }, typeBadgeStyle:{ fontSize:'11px', fontWeight:600, padding:'3px 9px', borderRadius:'6px', background:'rgba(255,255,255,0.04)', color:col, border:'1px solid '+col+'33' }, budgetBadgeLabel: onB?'Nel budget':'Tracking', budgetBadgeStyle:{ fontSize:'11px', fontWeight:600, padding:'3px 9px', borderRadius:'6px', background: onB?'rgba(62,207,142,0.1)':'rgba(146,151,161,0.1)', color: onB?'#3ecf8e':C.t1, border:'1px solid '+(onB?'rgba(62,207,142,0.25)':'rgba(146,151,161,0.22)') }, showTxnBadgeLabel: shown?'Nuovi movimenti':'Nascosto dai nuovi', showTxnBadgeStyle:{ fontSize:'11px', fontWeight:600, padding:'3px 9px', borderRadius:'6px', background: shown?'rgba(91,141,239,0.1)':'rgba(240,97,109,0.08)', color: shown?C.chipBlue:'#f0616d', border:'1px solid '+(shown?'rgba(91,141,239,0.25)':'rgba(240,97,109,0.22)') }, moveUpDisabled: idx===0, moveDownDisabled: idx===st.accounts.length-1, moveBtnStyle:{ width:'28px', height:'28px', display:'flex', alignItems:'center', justifyContent:'center', background:'transparent', border:'1px solid transparent', borderRadius:'7px', color:C.t2, cursor:'pointer' }, onMoveUp:()=>this.moveAccount(a.id,-1), onMoveDown:()=>this.moveAccount(a.id,1), onEdit:()=>this.editAccount(a),onReconcile:()=>this.reconcileAccount(a),lastReconciliation:a.lastReconciliation?.date?this.fmtDate(a.lastReconciliation.date):'',onDelete:()=>this.delAccount(a) };
    });

    // CATEGORIES
    const incomeCats = st.categories.filter(c=>c.type==='Income'&&!c.hidden).map(c=>({ id:c.id, name:c.name, onEdit:()=>this.editCategory(c), onDelete:()=>this.delCategory(c) }));
    const groupNamesCat = this.expenseGroupOrder();
    const expenseGroups = groupNamesCat.map(g=>({
      name: g||'Senza gruppo', isReal: !!g,
      cats: st.categories.filter(c=>c.type==='Expense' && !c.hidden && (c.group||'')===g).map(c=>({ id:c.id, name:c.name, targetText: c.target? ('Obiettivo '+this.fmtEur(c.target)):'', hasTarget:!!(c.target), onEdit:()=>this.editCategory(c), onDelete:()=>this.delCategory(c) })),
      onEditGroup: g ? (()=>this.editGroup(g)) : (()=>{}),
      onDeleteGroup: g ? (()=>this.delGroup(g)) : (()=>{})
    })).map(gr=>Object.assign(gr,{ isEmptyReal: gr.isReal && gr.cats.length===0 })).filter(gr => !(gr.cats.length===0 && !gr.isReal));
    const hiddenCats=st.categories.filter(c=>c.hidden).map(c=>({id:c.id,name:c.name+(c.type==='Expense'?' · '+this.fmtEur(this.catAvail(c.id,this.latestBudgetMonth()))+' riservati':''), onShow:()=>this.toggleHideCategory(c.id,false), onDelete:()=>this.delCategory(c) }));
    const existingGroups = st.groups.map(x=>x.name);

    // PAGINA DETTAGLIO CATEGORIA
    const detailCat = st.detailCategoryId ? st.categories.find(c=>c.id===st.detailCategoryId) : null;
    let categoryDetail = null;
    if(detailCat){
      const month = st.month;
      const carry = this.catCarryover(detailCat.id, month);
      const assigned = this.catAssignedMonth(detailCat.id, month);
      const spent = this.catSpentMonth(detailCat.id, month);
      const avail = carry + assigned - spent;
      const target = this.parseNum(detailCat.target);
      const hasTarget = !!(detailCat.targetType && target>0);
      const neededThisMonth = hasTarget ? this.catTargetNeeded(detailCat, month) : 0;
      const toGo = Math.max(0, neededThisMonth - assigned);
      const funded=hasTarget&&neededThisMonth>0&&assigned+0.005>=neededThisMonth;
      const snoozed = (detailCat.snoozedMonths||[]).indexOf(month) > -1;
      const stats = this.catHistoryStats(detailCat.id, month);
      const noteVal = st.noteEdits.hasOwnProperty(detailCat.id) ? st.noteEdits[detailCat.id] : ((st.categoryNotes.find(n=>n.categoryId===detailCat.id && n.month===month)||{}).text || '');
      const prevAbbrIdx = parseInt(this.addMonth(month,-1).split('-')[1],10)-1;
      categoryDetail = {
        id: detailCat.id, name: detailCat.name,
        fromPrevLabel: 'Da ' + this.monthAbbrArr[prevAbbrIdx],
        fromPrevText: this.fmtEur(carry),
        assignedText: this.fmtEur(assigned),
        activityText: spent>0 ? ('-'+this.fmtEur(spent)) : this.fmtEur(0),
        availText: this.fmtEur(avail),
        availColor: avail<-0.005 ? P.red : (avail>0.005?P.green:C.t2),
        hasTarget, targetFunded: funded, snoozed,
        targetAmountText: this.fmtEur(target),
        targetDueLabel: this.catTargetDueLabel(detailCat),
        neededThisMonthText: this.fmtEur(neededThisMonth),
        assignedSoFarText: this.fmtEur(assigned),
        toGoText: this.fmtEur(toGo),
        noteVal, stats,
        onClose: ()=>this.closeCategoryDetail(),
        onToggleStats: ()=>this.toggleStatsPopover(),
        onOpenTarget: ()=>this.openTargetEditor(detailCat.id),
        onToggleSnooze: ()=>this.toggleSnoozeThisMonth(detailCat.id),
        onNote: (e)=>this.onCategoryNote(detailCat.id, e),
        onNoteBlur: (e)=>this.onCategoryNoteBlur(detailCat.id, e),
        onAddTransaction: ()=>{ this.closeCategoryDetail(); this.openModal('transaction','create',{ type:'Expense', date:this.today(), description:'', accountId:(this.accountsForNewTransactions()[0]||{}).id||'', toAccountId:'', categoryId:detailCat.id, amount:'', notes:'', cleared:'uncleared' }); },
        onActivity: ()=>this.goToCategoryActivity(detailCat.id),
        onRename: ()=>{ this.closeCategoryDetail(); this.editCategory(detailCat); },
        onHide: ()=>this.toggleHideCategory(detailCat.id, true),
        onDelete: ()=>{ this.closeCategoryDetail(); this.delCategory(detailCat); },
      };
    }

    // EDITOR OBIETTIVO
    const te = st.targetEditor;
    let targetEditorVM = null;
    if(te){
      const dayOptions = Array.from({length:31},(_,i)=>({ value:String(i+1), label:String(i+1) }));
      const weekdayOptions = ['Domenica','Lunedì','Martedì','Mercoledì','Giovedì','Venerdì','Sabato'].map((n,i)=>({ value:String(i), label:n }));
      targetEditorVM = {
        type: te.type, amount: te.amount, day: te.day, date: te.date, repeat: te.repeat,
        dayOptions, weekdayOptions,
        onAmount:(e)=>this.setTargetEditorField({ amount:e.target.value }),
        onDay:(e)=>this.setTargetEditorField({ day:e.target.value }),
        onDate:(e)=>this.setTargetEditorField({ date:e.target.value }),
        onToggleRepeat:()=>this.setTargetEditorField({ repeat:!te.repeat }),
        setTypeWeekly:()=>this.setTargetEditorField({ type:'weekly' }),
        setTypeMonthly:()=>this.setTargetEditorField({ type:'monthly' }),
        setTypeYearly:()=>this.setTargetEditorField({ type:'yearly' }),
        setTypeCustom:()=>this.setTargetEditorField({ type:'custom' }),
        onSave:()=>this.saveTargetEditor(),
        onDelete:()=>this.deleteTargetEditor(),
        onClose:()=>this.closeTargetEditor(),
        hasExistingTarget: !!((this.state.categories.find(c=>c.id===te.categoryId)||{}).targetType),
      };
    }

    // MODAL
    const m = st.modal; const d = m.data || {};
    const isTransactionModal = m.kind==='transaction';
    const isTransferModal = isTransactionModal && d.type==='Transfer';
    const showCategoryField=isTransactionModal&&(d.type!=='Transfer'||(isBudgetAccount(st.accounts.find(a=>a.id===d.accountId))&&!!st.accounts.find(a=>a.id===d.toAccountId)&&!isBudgetAccount(st.accounts.find(a=>a.id===d.toAccountId))));
    const modalTitles = { account: m.mode==='edit'?'Modifica conto':'Nuovo conto', transaction: m.mode==='edit'?'Modifica movimento':'Nuovo movimento', category: m.mode==='edit'?'Modifica categoria':'Nuova categoria', group: m.mode==='edit'?'Modifica gruppo':'Nuovo gruppo', import:'Importa movimenti', move:'Sposta fondi',reconcile:'Riconcilia saldo contabile' };
    const saveLabel=m.kind==='import'?'Importa':m.kind==='move'?'Sposta':m.kind==='reconcile'?'Conferma saldo':'Salva';
    const accountTypeOptions = this.accountTypes.map(x=>({ value:x[0], label:x[1] }));
    const modalAccountSource = isTransactionModal ? st.accounts.filter(a => a.showInNewTransactions!==false || a.id===d.accountId || a.id===d.toAccountId) : st.accounts;
    const modalAccountOptions = modalAccountSource.map(a=>({ value:a.id, label:a.name }));
    const modalCatSource=st.categories.filter(c=>c.type===(d.type==='Income'?'Income':'Expense')&&(!c.hidden||c.id===d.categoryId));
    const modalCategoryOptions = modalCatSource.map(c=>({ value:c.id, label:c.name }));
    const segBtn = (active) => ({ flex:1, padding:'8px', border:'none', borderRadius:'7px', fontSize:'12.5px', fontWeight:600, cursor:'pointer', background: active?'#5b8def':'transparent', color: active?'#fff':C.t1, transition:'all .12s' });
    const typeBtn = { income:segBtn(d.type==='Income'), expense:segBtn(d.type==='Expense'), transfer:segBtn(d.type==='Transfer') };
    const isExpenseCatModal = m.kind==='category' && d.type==='Expense';
    const clrSeg = (active,col) => ({ flex:1, padding:'8px', border:'none', borderRadius:'7px', fontSize:'12px', fontWeight:600, cursor:'pointer', background: active?col:'transparent', color: active?'#fff':C.t1, transition:'all .12s' });
    const clearedBtn = { uncleared:clrSeg((d.cleared||'uncleared')==='uncleared',C.t2), cleared:clrSeg(d.cleared==='cleared','#5b8def'), reconciled:clrSeg(d.cleared==='reconciled','#3ecf8e') };
    const isMoveModal = m.kind==='move';
    const moveFromCat = isMoveModal ? this.state.categories.find(x=>x.id===d.fromCategoryId) : null;
    const moveFromAvail = isMoveModal && moveFromCat ? this.catAvail(moveFromCat.id, st.month) : 0;
    const moveFromName = moveFromCat ? moveFromCat.name : '';
    const moveFromAvailText = this.fmtEur(moveFromAvail);
    const moveToOptions = isMoveModal ? expenseCatList.filter(c=>c.id!==d.fromCategoryId).map(c=>({ value:c.id, label:c.name+' · disp. '+this.fmtEur(this.catAvail(c.id, st.month)) })) : [];

    // SPOSTA FONDI (schermata dedicata stile YNAB, con ricerca categorie)
    let moveMoneyVM = null;
    if(st.moveMoney){
      const mv = st.moveMoney;
      const fromCat = st.categories.find(c=>c.id===mv.fromCategoryId);
      const fromAvailNow = fromCat ? this.catAvail(fromCat.id, st.month) : 0;
      const isReadyTarget = mv.toCategoryId === '__ready__';
      const toCat = (mv.toCategoryId && !isReadyTarget) ? st.categories.find(c=>c.id===mv.toCategoryId) : null;
      const search = (mv.search||'').trim().toLowerCase();
      const pickerGroups = this.expenseGroupOrder().map(g => ({
        name: g || 'Senza gruppo',
        cats: expenseCatList
          .filter(c => c.id!==mv.fromCategoryId && (c.group||'')===g && (!search || c.name.toLowerCase().indexOf(search)>-1))
          .map(c => ({ id:c.id, name:c.name, availText:this.fmtEur(this.catAvail(c.id, st.month)), onClick:()=>this.selectMoveTarget(c.id) }))
      })).filter(gr => gr.cats.length>0);
      const readyMatches = !search || 'pronto per assegnare'.indexOf(search)>-1;
      moveMoneyVM = {
        fromName: fromCat ? fromCat.name : '',
        fromAvailText: this.fmtEur(fromAvailNow),
        amount: mv.amount, onAmount:(e)=>this.setMoveMoneyField({ amount:e.target.value }),
        hasTarget: !!mv.toCategoryId,
        toLabel: isReadyTarget ? 'Pronto per assegnare' : (toCat ? toCat.name : ''),
        toAvailText: isReadyTarget ? readyText : (toCat ? this.fmtEur(this.catAvail(toCat.id, st.month)) : ''),
        pickerOpen: mv.pickerOpen, search: mv.search,
        onSearch:(e)=>this.setMoveMoneyField({ search:e.target.value }),
        onOpenPicker:()=>this.openMovePicker(), onClosePicker:()=>this.closeMovePicker(),
        readyToAssignText: readyText, readyMatches,
        onSelectReady:()=>this.selectMoveTarget('__ready__'),
        pickerGroups,
        onClose:()=>this.closeMoveMoney(),
        onDone:()=>this.commitMoveMoney(),
        canDone: !!mv.toCategoryId && this.parseNum(mv.amount)>0,
      };
    }

    return {
      // layout
      sidebarStyle, navStyle, isMobile:st.isMobile, showScrim: false,
      isLight, C, rootBg:C.bg0, rootText:C.t0, onToggleTheme:()=>this.toggleTheme(),
      privacyMode: st.privacyMode, onTogglePrivacy:()=>this.togglePrivacy(),
      syncStatus: st.syncStatus, onRetrySync:()=>this.retrySync(),
      toggleDrawer:()=>this.setState({ drawerOpen:!st.drawerOpen }), closeDrawer:()=>this.setState({ drawerOpen:false }),
      onMenu:()=> st.isMobile ? this.setState({ mobileMoreOpen:!st.mobileMoreOpen }) : this.setState({ collapsed:!st.collapsed }),
      menuTitle: st.isMobile ? 'Altro' : (st.collapsed ? 'Espandi barra laterale' : 'Comprimi barra laterale'),
      mobileMoreOpen: st.mobileMoreOpen, closeMobileMore:()=>this.setState({ mobileMoreOpen:false }),
      onToggleThemeMobile:()=>{ this.toggleTheme(); this.setState({ mobileMoreOpen:false }); },
      onLogoutMobile:()=>{ this.setState({ mobileMoreOpen:false }); this.logout(); },
      goBudget:()=>this.go('budget'), goTransactions:()=>this.go('transactions'), goAccounts:()=>this.go('accounts'), goCategories:()=>this.go('categories'),
      netWorthStyle, totalNetWorthText:this.mask(this.fmtEur(netWorth)), accountsCountText: st.accounts.length + ' cont' + (st.accounts.length===1?'o':'i'),
      onLogout:()=>this.logout(),
      navTitle, navSubtitle, primaryLabel, onPrimary,
      isBudget:st.view==='budget', isTransactions:st.view==='transactions', isAccounts:st.view==='accounts', isCategories:st.view==='categories',
      isDashboard:st.view==='dashboard', goDashboard:()=>this.go('dashboard'),
      // dashboard
      dashSideItems,
      // budget
      monthLabel:this.monthLabel(st.month), onPrevMonth:()=>this.setState({month:this.addMonth(st.month,-1)}), onNextMonth:()=>this.setState({month:this.addMonth(st.month,1)}), onResetBudgets:()=>this.resetBudgets(),
      readyCardStyle, readyLabel, readyText, readyWarning, readyZero, readySubtext, budgetGroups, budgetEmpty: expenseCatList.length===0,
      budgetKeypad: st.budgetKeypad, budgetKeypadCat: st.budgetKeypad ? st.categories.find(c=>c.id===st.budgetKeypad.categoryId) : null,
      budgetKeypadHasTarget: !!(st.budgetKeypad && st.categories.find(c=>c.id===st.budgetKeypad.categoryId) && this.parseNum(st.categories.find(c=>c.id===st.budgetKeypad.categoryId).target)>0),
      budgetKeypadStats: st.budgetKeypad ? this.catHistoryStats(st.budgetKeypad.categoryId, st.month) : null,
      statsPopoverOpen: st.statsPopoverOpen,
      kpDisplayText: st.budgetKeypad ? this.kpDisplay(st.budgetKeypad.entryDigits) : '0,00',
      onKpDigit:(d)=>this.kpDigit(d), onKpBackspace:()=>this.kpBackspace(), onKpClear:()=>this.kpClear(), onKpOpPlus:()=>this.kpOp('+'), onKpOpMinus:()=>this.kpOp('-'), onKpEquals:()=>this.kpEquals(), onKpAutoAssign:()=>this.kpAutoAssign(), onKpMoveMoney:()=>this.kpMoveMoney(), onKpDone:()=>this.kpDone(), onKpClose:()=>this.closeBudgetKeypad(), onKpToggleStats:()=>this.onKpToggleStats(),
      categoryDetail, targetEditorVM, moveMoneyVM,
      // transactions
      filters:st.filters, onFilter:(e)=>this.onFilterChange(e), clearFilters:()=>this.clearFilters(), hasFilters,
      txnHasMore, txnRemainingCount, onShowMoreTxns,
      accountFilterOptions, categoryFilterOptions, txnRows, txnEmpty: txnRows.length===0, emptyFilterSuffix: hasFilters?' con questi filtri':'',
      selectedTxnCount, hasTxnSelection, allTxnSelected, onToggleSelectAllTxns, onDeleteSelectedTxns, onClearTxnSelection,
      onExportCsv:()=>this.exportCsv(), onImportCsv:()=>this.openImport(),
      // accounts
      accountCards, accountsEmpty: accountCards.length===0,
      // categories
      incomeCats, expenseGroups, existingGroups, hiddenCats, incomeEmpty:incomeCats.length===0, expenseEmpty:expenseGroups.length===0,
      onNewIncomeCat:()=>this.newCategory('Income'), onNewExpenseCat:()=>this.newCategory('Expense'), onNewGroup:()=>this.newGroup(),
      // modal
      modalOpen:m.open, modalTitle:modalTitles[m.kind]||'', modalKind:m.kind,
      isAccountModal:m.kind==='account', isTransactionModal, isCategoryModal:m.kind==='category', isGroupModal:m.kind==='group',
      isTransferModal, isMoveModal, moveFromName, moveFromAvailText, moveToOptions, showCategoryField, accountFieldLabel: isTransferModal?'Conto di origine':'Conto',
      data:d, onField:(e)=>this.onField(e), onSave:()=>this.saveModal(), onClose:()=>this.closeModal(),
      onBackdrop:(e)=>{ if(!e.target.closest('[data-modal-card]')) this.closeModal(); },
      accountTypeOptions, modalAccountOptions, modalCategoryOptions, typeBtn,
      isExpenseCatModal, clearedBtn, setClearedUncleared:()=>this.setCleared('uncleared'), setClearedCleared:()=>this.setCleared('cleared'), setClearedReconciled:()=>this.setCleared('reconciled'),
      isImportModal: m.kind==='import', saveLabel, onImportFile:(e)=>this.onImportFile(e), onDownloadTemplate:()=>this.downloadTemplate(), importHasFile: !!(d.fileName), importFileName: d.fileName,
      setTypeIncome:()=>this.setTxnType('Income'), setTypeExpense:()=>this.setTxnType('Expense'), setTypeTransfer:()=>this.setTxnType('Transfer'),
      canDelete: m.open && m.mode==='edit', onModalDelete:()=>this.deleteFromModal(),
    };
  }
  renderLogin(){
    const { username, password, remember, error, busy, mode, info, newPassword, newPassword2 } = this.state.auth;
    const C = this.getPalette(this.state.theme);
    const isLight = this.state.theme === 'light';
    const labelStyle = { display:'flex', flexDirection:'column', gap:'6px', fontSize:'12px', color:C.t1, fontWeight:'600', marginBottom:'14px' };
    const inputStyle = { padding:'10px 12px', background:C.bg0, border:'1px solid '+C.b2, borderRadius:'9px', color:C.t0, fontSize:'14px' };
    return (
      <div style={{minHeight:'100vh', display:'flex', alignItems:'center', justifyContent:'center', background:C.bg0, color:C.t0, fontFamily:"'Hanken Grotesk',system-ui,-apple-system,sans-serif", padding:'20px'}}>
        <form onSubmit={(e)=> mode==='forgot' ? this.submitForgotPassword(e) : (mode==='reset' ? this.submitResetPassword(e) : this.submitLogin(e))} style={{width:'100%', maxWidth:'360px', background:C.bg2, border:'1px solid '+C.b1, borderRadius:'16px', padding:'28px'}}>
          <div style={{display:'flex', alignItems:'center', gap:'10px', marginBottom:'22px'}}>
            <div style={{width:'34px', height:'34px', borderRadius:'9px', background:'linear-gradient(140deg,#5b8def,#3d6fd6)', display:'flex', alignItems:'center', justifyContent:'center', flexShrink:'0'}}>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2.2" strokeLinecap="round"><path d="M4 18V9M9 18V5M14 18v-6M19 18v-9" /></svg>
            </div>
            <div style={{lineHeight:'1.15'}}>
              <div style={{fontWeight:'700', fontSize:'16px', letterSpacing:'-0.2px'}}>Finanza Personale</div>
              <div style={{fontSize:'12px', color:C.t2}}>{mode==='forgot' ? 'Recupera la password' : (mode==='reset' ? 'Imposta una nuova password' : 'Accedi al cloud')}</div>
            </div>
          </div>

          {(mode==='login') ? (<React.Fragment>
            <label style={labelStyle}>Email
              <input type="email" autoCapitalize="none" autoCorrect="off" value={username} onChange={(e)=>this.onAuthUsername(e)} style={inputStyle} />
            </label>
            <label style={Object.assign({}, labelStyle, { marginBottom:'6px' })}>Password
              <input type="password" value={password} onChange={(e)=>this.onAuthPassword(e)} style={inputStyle} />
            </label>
            <div style={{textAlign:'right', marginBottom:'4px'}}>
              <button type="button" onClick={()=>this.showForgotPassword()} style={{background:'none', border:'none', color:(isLight?'#3d6fd6':'#5b8def'), fontSize:'12px', fontWeight:'600', cursor:'pointer', padding:'0'}}>Password dimenticata?</button>
            </div>
            <label style={{display:'flex', alignItems:'center', gap:'8px', fontSize:'12.5px', color:C.t1, margin:'10px 0 6px', cursor:'pointer'}}>
              <input type="checkbox" checked={remember} onChange={(e)=>this.onAuthRemember(e)} style={{width:'15px', height:'15px', accentColor:'#5b8def'}} />
              Ricorda il nome utente su questo dispositivo
            </label>
            {error ? (<div style={{marginTop:'10px', padding:'9px 12px', background:'rgba(240,97,109,0.1)', border:'1px solid rgba(240,97,109,0.3)', borderRadius:'9px', color:(isLight?'#d93025':'#f0616d'), fontSize:'12.5px', fontWeight:'600'}}>{error}</div>) : null}
            <button type="submit" disabled={busy} style={{width:'100%', marginTop:'18px', padding:'11px', background: busy ? '#3d6fd6' : '#5b8def', border:'none', borderRadius:'9px', color:'#fff', fontSize:'14px', fontWeight:'700', cursor: busy ? 'default' : 'pointer'}}>{busy ? 'Accesso in corso…' : 'Accedi'}</button>
            <p style={{margin:'16px 0 0', fontSize:'11px', color:C.t3, lineHeight:'1.5'}}>I dati sono salvati nel tuo account Supabase e sincronizzati tra i dispositivi dopo il login.</p>
          </React.Fragment>) : null}

          {(mode==='forgot') ? (<React.Fragment>
            <p style={{margin:'0 0 16px', fontSize:'12.5px', color:C.t2, lineHeight:'1.5'}}>Inserisci l'email del tuo account: se registrata, ti mandiamo un link per reimpostare la password.</p>
            <label style={labelStyle}>Email
              <input type="email" autoCapitalize="none" autoCorrect="off" value={username} onChange={(e)=>this.onAuthUsername(e)} style={inputStyle} />
            </label>
            {error ? (<div style={{marginTop:'4px', padding:'9px 12px', background:'rgba(240,97,109,0.1)', border:'1px solid rgba(240,97,109,0.3)', borderRadius:'9px', color:(isLight?'#d93025':'#f0616d'), fontSize:'12.5px', fontWeight:'600'}}>{error}</div>) : null}
            {info ? (<div style={{marginTop:'4px', padding:'9px 12px', background:'rgba(62,207,142,0.1)', border:'1px solid rgba(62,207,142,0.3)', borderRadius:'9px', color:(isLight?'#0b7d45':'#3ecf8e'), fontSize:'12.5px', fontWeight:'600'}}>{info}</div>) : null}
            <button type="submit" disabled={busy} style={{width:'100%', marginTop:'18px', padding:'11px', background: busy ? '#3d6fd6' : '#5b8def', border:'none', borderRadius:'9px', color:'#fff', fontSize:'14px', fontWeight:'700', cursor: busy ? 'default' : 'pointer'}}>{busy ? 'Invio in corso…' : 'Invia link di reset'}</button>
            <button type="button" onClick={()=>this.showLoginForm()} style={{width:'100%', marginTop:'10px', padding:'10px', background:'none', border:'1px solid '+C.b2, borderRadius:'9px', color:C.t1, fontSize:'13px', fontWeight:'600', cursor:'pointer'}}>Torna al login</button>
          </React.Fragment>) : null}

          {(mode==='reset') ? (<React.Fragment>
            <p style={{margin:'0 0 16px', fontSize:'12.5px', color:C.t2, lineHeight:'1.5'}}>Scegli una nuova password per il tuo account.</p>
            <label style={labelStyle}>Nuova password
              <input type="password" value={newPassword} onChange={(e)=>this.onNewPassword(e)} style={inputStyle} />
            </label>
            <label style={labelStyle}>Ripeti la nuova password
              <input type="password" value={newPassword2} onChange={(e)=>this.onNewPassword2(e)} style={inputStyle} />
            </label>
            {error ? (<div style={{marginTop:'4px', padding:'9px 12px', background:'rgba(240,97,109,0.1)', border:'1px solid rgba(240,97,109,0.3)', borderRadius:'9px', color:(isLight?'#d93025':'#f0616d'), fontSize:'12.5px', fontWeight:'600'}}>{error}</div>) : null}
            <button type="submit" disabled={busy} style={{width:'100%', marginTop:'18px', padding:'11px', background: busy ? '#3d6fd6' : '#5b8def', border:'none', borderRadius:'9px', color:'#fff', fontSize:'14px', fontWeight:'700', cursor: busy ? 'default' : 'pointer'}}>{busy ? 'Salvataggio…' : 'Imposta nuova password'}</button>
          </React.Fragment>) : null}
        </form>
      </div>
    );
  }

  render(){
    if(!this.state.auth.loggedIn){ return this.renderLogin(); }
    const v = this.buildViewModel();
    const {
      sidebarStyle,
      navStyle,
      isMobile,
      showScrim,
      isLight,
      C,
      rootBg,
      rootText,
      onToggleTheme,
      privacyMode,
      onTogglePrivacy,
      syncStatus,
      onRetrySync,
      toggleDrawer,
      closeDrawer,
      onMenu,
      menuTitle,
      mobileMoreOpen,
      closeMobileMore,
      onToggleThemeMobile,
      onLogoutMobile,
      goBudget,
      goTransactions,
      goAccounts,
      goCategories,
      netWorthStyle,
      totalNetWorthText,
      accountsCountText,
      onLogout,
      navTitle,
      navSubtitle,
      primaryLabel,
      onPrimary,
      isBudget,
      isTransactions,
      isAccounts,
      isCategories,
      isDashboard,
      goDashboard,
      dashRangeBtns,
      dashPeriodLabel,
      dashCustomOpen,
      dashCustomFrom,
      dashCustomTo,
      onDashCustomFrom,
      onDashCustomTo,
      dashAccountOptions,
      dashAccountId,
      onDashAccount,
      dashSideItems,
      dashChips,
      isDashOverview,
      isDashNetWorth,
      isDashSpending,
      isDashIncomeExpense,
      isDashMacro,
      isDashSavings,
      dashIeView,
      onSetIeFlow,
      onSetIeFixedVar,
      kpis,
      nwTrend,
      allocSegs,
      allocTotalText,
      allocHasData,
      allocAccSegs,
      allocAccTotalText,
      allocAccHasData,
      spendCats,
      spendSegs,
      spendEmpty,
      spendTotalText,
      dashGroupOptions,
      dashCategoryOptions,
      dashGroupId,
      dashCategoryId,
      onDashGroup,
      onDashCategory,
      dashFilterActive,
      dashFilterLabel,
      clearDashFilter,
      ieBars,
      ieInsight,
      macroRows,
      macroEmpty,
      macroNoneDefined,
      macroIncomeText,
      macroHasIncome,
      macroSpentPct,
      macroRemainderText,
      fvBars,
      fvTotalFixedText,
      fvTotalVarText,
      fvPctFixed,
      fvEmpty,
      anyGroupTaggedFixed,
      savRows,
      savSummary,
      savEmpty,
      monthLabel,
      onPrevMonth,
      onNextMonth,
      onResetBudgets,
      readyCardStyle,
      readyLabel,
      readyText,
      readyWarning,
      readyZero,
      readySubtext,
      budgetGroups,
      budgetEmpty,
      budgetKeypad,
      budgetKeypadCat,
      budgetKeypadHasTarget,
      budgetKeypadStats,
      statsPopoverOpen,
      kpDisplayText,
      onKpDigit,
      onKpBackspace,
      onKpClear,
      onKpOpPlus,
      onKpOpMinus,
      onKpEquals,
      onKpAutoAssign,
      onKpMoveMoney,
      onKpDone,
      onKpClose,
      onKpToggleStats,
      categoryDetail,
      targetEditorVM,
      moveMoneyVM,
      filters,
      onFilter,
      clearFilters,
      hasFilters,
      txnHasMore,
      txnRemainingCount,
      onShowMoreTxns,
      accountFilterOptions,
      categoryFilterOptions,
      txnRows,
      txnEmpty,
      emptyFilterSuffix,
      selectedTxnCount,
      hasTxnSelection,
      allTxnSelected,
      onToggleSelectAllTxns,
      onDeleteSelectedTxns,
      onClearTxnSelection,
      onExportCsv,
      onImportCsv,
      accountCards,
      accountsEmpty,
      incomeCats,
      expenseGroups,
      existingGroups,
      hiddenCats,
      incomeEmpty,
      expenseEmpty,
      onNewIncomeCat,
      onNewExpenseCat,
      onNewGroup,
      modalOpen,
      modalTitle,
      modalKind,
      isAccountModal,
      isTransactionModal,
      isCategoryModal,
      isGroupModal,
      isTransferModal,
      isMoveModal,
      moveFromName,
      moveFromAvailText,
      moveToOptions,
      showCategoryField,
      accountFieldLabel,
      data,
      onField,
      onSave,
      onClose,
      onBackdrop,
      accountTypeOptions,
      modalAccountOptions,
      modalCategoryOptions,
      typeBtn,
      isExpenseCatModal,
      clearedBtn,
      setClearedUncleared,
      setClearedCleared,
      setClearedReconciled,
      isImportModal,
      saveLabel,
      onImportFile,
      onDownloadTemplate,
      importHasFile,
      importFileName,
      setTypeIncome,
      setTypeExpense,
      setTypeTransfer,
      canDelete,
      onModalDelete
    } = v;
    return (
<React.Fragment>
  <style>{APP_STYLES}</style>
  <div className="fp-app" style={{'--fp-bg':C.bg0,'--fp-surface':C.bg1,'--fp-panel':C.bg2,'--fp-border':C.b2,'--fp-text':C.t0,'--fp-muted':C.t1,'--fp-accent':isLight?'#325fae':'#8fb4f5','--fp-selected':isLight?'#e4e9f4':'rgba(91,141,239,.13)',colorScheme:isLight?'light':'dark'}}>
    {!isMobile?<aside className="fp-sidebar"><div className="fp-brand"><span className="fp-brand-icon"><Glyph name="wealth"/></span><span>Finanza personale</span></div><FinanceNav app={this}/>
      <div style={{marginTop:'auto'}}>{!privacyMode?<div style={{padding:14,background:C.bg2,border:'1px solid '+C.b1,borderRadius:14,marginBottom:12}}><div style={{fontSize:12,color:C.t1}}>Patrimonio netto</div><div style={{...netWorthStyle,fontSize:22,overflowWrap:'anywhere'}}>{totalNetWorthText}</div><div style={{color:C.t2,fontSize:12}}>{accountsCountText}</div></div>:null}<button className="fp-outline" style={{width:'100%'}} onClick={()=>this.setState({settingsOpen:true})}><Glyph name="settings" size={18}/>Impostazioni</button></div>
    </aside>:null}
    <main className="fp-main">
      <header className="fp-topbar">
        <div style={{minWidth:0,flex:1}}><h1 className="fp-top-title">{navTitle}</h1>{!isMobile?<div style={{fontSize:12,color:C.t2,marginTop:3}}>{navSubtitle}</div>:null}</div>
        <div className="fp-top-actions">
          {syncStatus==='saving'&&!isMobile?<span role="status" style={{fontSize:12,color:C.t2}}>Salvataggio…</span>:null}
          <button className="fp-icon-btn" aria-label={privacyMode?'Mostra dati':'Nascondi dati'} title={privacyMode?'Mostra dati':'Nascondi dati'} aria-pressed={privacyMode} onClick={onTogglePrivacy}><Glyph name={privacyMode?'eyeoff':'eye'}/></button>
          {isMobile?<button className="fp-icon-btn" aria-label="Impostazioni" onClick={()=>this.setState({settingsOpen:true})}><Glyph name="settings"/></button>:null}
          {!privacyMode?<button className="fp-primary" aria-label={primaryLabel} onClick={onPrimary}><Glyph name="plus" size={20}/><span className="fp-primary-label">{primaryLabel}</span></button>:null}
        </div>
      </header>
      <div className="fp-content">
        {privacyMode?<section style={{maxWidth:500,textAlign:'center',margin:'48px auto',padding:24,border:'1px solid '+C.b2,background:C.bg2,borderRadius:18}}><Glyph name="eyeoff" size={42}/><h2>Modalità privacy attiva</h2><p style={{color:C.t1}}>Importi, grafici e movimenti sono nascosti sullo schermo.</p><button className="fp-primary" onClick={onTogglePrivacy}>Mostra dati</button></section>:<>
        <SecondaryNav app={this}/>
        {syncStatus==='saving'&&isMobile?<div role="status" style={{fontSize:11,color:C.t2,marginBottom:8}}>Salvataggio cloud in corso…</div>:null}
        {['error','conflict'].includes(syncStatus)?<div className="fp-banner" role="alert" style={{color:C.chipRed}}><b style={{flex:'1 1 220px'}}>{syncStatus==='conflict'?'Archivio cambiato su un altro dispositivo o non accessibile. Nessun dato remoto è stato sovrascritto da questo tentativo.':'Salvataggio non riuscito. I dati locali sono ancora disponibili.'}</b><button className="fp-outline" onClick={()=>this.exportBackup()}>Backup</button><button className="fp-outline" onClick={syncStatus==='conflict'?()=>this.reloadCloud():onRetrySync}>{syncStatus==='conflict'?'Ricarica cloud':'Riprova'}</button></div>:null}
        {this.state.notice?<div className="fp-banner" role="status"><span style={{flex:1}}>{this.state.notice}</span><button className="fp-icon-btn" aria-label="Chiudi avviso" onClick={()=>this.setState({notice:''})}><Glyph name="close" size={18}/></button></div>:null}
        {this.state.transactions.some(t=>!parseLedgerDate(t.date)||parseAmount(t.amount)==null||parseAmount(t.amount)<=0)?<div className="fp-banner" role="alert" style={{color:C.chipRed}}>Alcuni movimenti storici hanno data o importo non valido e sono esclusi dai calcoli. Correggili in Movimenti → Tutti.</div>:null}
        {this.state.filters.budgetOnly&&isTransactions?<div className="fp-banner">Filtro attività del budget <button className="fp-text-button" onClick={clearFilters}>Rimuovi filtro</button></div>:null}
        {isBudget&&this.hiddenReserved()>0?<details className="fp-banner" style={{display:'block'}}>
          <summary style={{cursor:'pointer',lineHeight:1.55,fontSize:14}}>
            Fondi in categorie nascoste o eliminate: <b>{this.fmtEur(this.hiddenReserved())}</b><span style={{color:C.chipBlue,marginLeft:8,fontWeight:700}}>Vedi dettaglio ›</span>
          </summary>
          <div style={{marginTop:12,paddingTop:12,borderTop:'1px solid '+C.b2,display:'grid',gap:10}}>
            <div style={{fontSize:12,color:C.t1}}>Sono riserve di budget, non altri saldi bancari. Se non servono più, puoi liberarne tutti o una parte senza cancellare lo storico.</div>
            {this.hiddenReservedRows().map(r=><div key={r.id} style={{padding:12,border:'1px solid '+C.b2,borderRadius:10,background:C.bg1,display:'grid',gap:7,minWidth:0}}>
              <div style={{display:'flex',justifyContent:'space-between',gap:8,flexWrap:'wrap'}}><b>{r.name}{r.hidden?' (nascosta)':''}</b><b style={{color:C.t0,fontFamily:'JetBrains Mono,monospace'}}>{this.fmtEur(r.available)}</b></div>
              {r.historical?<div style={{fontSize:11,color:C.t2,overflowWrap:'anywhere'}}>ID storico: {r.id}</div>:null}
              {r.lastAssignment?<div style={{fontSize:12,color:C.t2}}>Ultima assegnazione: {this.monthLabel(r.lastAssignment)}</div>:null}
              {r.lastMovement?<div style={{fontSize:12,color:C.t2,overflowWrap:'anywhere'}}>Ultimo movimento: {r.lastMovement.description||'Senza descrizione'} · {this.fmtDate(r.lastMovement.date)}</div>:<div style={{fontSize:12,color:C.t2}}>Nessun movimento collegato.</div>}
              <div style={{display:'flex',flexWrap:'wrap',gap:8}}>
                {r.hidden?<button className="fp-outline" onClick={()=>this.toggleHideCategory(r.id,false)}>Mostra categoria</button>:null}
                {r.count>0?<button className="fp-outline" onClick={()=>this.showReservedMovements(r.id)}>Movimenti ({r.count})</button>:null}
                <button className="fp-primary" onClick={()=>this.releaseReserved(r.id)}>Libera fondi</button>
              </div>
            </div>)}
            <div style={{fontSize:12,color:C.t2}}>Cassa di budget: <b>{this.fmtEur(this.onBudgetCash())}</b> · Totale impegnato: <b>{this.fmtEur(this.budgetLedger().allocated(this.latestBudgetMonth()))}</b>.</div>
          </div>
        </details>:null}
{/* ============ DASHBOARD ============ */}{(isDashboard) ? (<Dashboard app={this} />) : null}{/* ============ BUDGET ============ */}{(isBudget) ? (<React.Fragment><div style={{maxWidth:'940px', margin:'0 auto'}}><div style={{position:'sticky', top:'0', zIndex:'6', background:C.bg0, paddingTop:'2px', paddingBottom:'14px', marginBottom:'6px'}} ref={this.budgetStickyRef}><div style={{display:'flex', alignItems:'center', justifyContent:'space-between', gap:'16px', flexWrap:'wrap'}}><div style={{display:'flex', alignItems:'center', gap:'6px'}}><button onClick={onPrevMonth} style={{width:'34px', height:'34px', display:'flex', alignItems:'center', justifyContent:'center', background:C.bg1, border:'1px solid '+C.b2, borderRadius:'9px', color:C.t0, cursor:'pointer'}} {...hoverStyle({width:'34px', height:'34px', display:'flex', alignItems:'center', justifyContent:'center', background:C.bg1, border:'1px solid '+C.b2, borderRadius:'9px', color:C.t0, cursor:'pointer'}, {borderColor:C.b4})}><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><polyline points="15 18 9 12 15 6" /></svg></button><div style={{minWidth:'150px', textAlign:'center', fontWeight:'600', fontSize:'15px'}}>{monthLabel}</div><button onClick={onNextMonth} style={{width:'34px', height:'34px', display:'flex', alignItems:'center', justifyContent:'center', background:C.bg1, border:'1px solid '+C.b2, borderRadius:'9px', color:C.t0, cursor:'pointer'}} {...hoverStyle({width:'34px', height:'34px', display:'flex', alignItems:'center', justifyContent:'center', background:C.bg1, border:'1px solid '+C.b2, borderRadius:'9px', color:C.t0, cursor:'pointer'}, {borderColor:C.b4})}><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><polyline points="9 18 15 12 9 6" /></svg></button></div><div style={readyCardStyle}><div style={{display:'flex', alignItems:'center', justifyContent:'flex-end', gap:'6px'}}>{(readyWarning) ? (<React.Fragment><svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 9v4" /><path d="M12 17h.01" /><path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L14.71 3.86a2 2 0 0 0-3.42 0Z" /></svg></React.Fragment>) : null}{(readyZero) ? (<React.Fragment><svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="9" /><path d="M8.5 12.5l2.2 2.2 5-5" /></svg></React.Fragment>) : null}<div style={{fontSize:'11px', fontWeight:'600', textTransform:'uppercase', letterSpacing:'0.5px', opacity:'0.85'}}>{readyLabel}</div></div><div style={{fontFamily:'\'JetBrains Mono\',monospace', fontWeight:'600', fontSize:'20px', marginTop:'1px'}}>{readyText}</div>{(readyWarning) ? (<React.Fragment><div style={{fontSize:'11px', marginTop:'5px', color:C.chipRed, lineHeight:'1.4'}}>{readySubtext}</div></React.Fragment>) : null}</div></div></div><div style={{background:C.bg2, border:'1px solid '+C.b1, borderRadius:'14px', overflow:'hidden'}}><div className="fp-budget-grid" style={{display:'grid', gridTemplateColumns:'minmax(0,1fr) minmax(100px,130px) minmax(100px,140px)', gap:'8px', alignItems:'center', height:'38px', padding:'0 18px', background:C.bg2, borderBottom:'1px solid '+C.b1, fontSize:'11px', color:C.t2, fontWeight:'600', textTransform:'uppercase', letterSpacing:'0.4px'}}><div style={{overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap'}}>Categoria</div><div style={{textAlign:'right', overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap'}}>{isMobile ? 'Ass.' : 'Assegnato'}</div><div style={{textAlign:'right', overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap'}}>{isMobile ? 'Disp.' : 'Disponibile'}</div></div>{(budgetGroups || []).map((grp, grpIdx) => (<React.Fragment key={grpIdx}><div className="fp-budget-grid" style={{display:'grid', gridTemplateColumns:'minmax(0,1fr) minmax(100px,130px) minmax(100px,140px)', gap:'8px', alignItems:'center', padding:'11px 18px', background:C.bg1, borderBottom:'1px solid '+C.b1}}><div onClick={grp.onToggleCollapse} style={{display:'flex', alignItems:'center', gap:'6px', cursor:'pointer', fontSize:'11px', fontWeight:'700', textTransform:'uppercase', letterSpacing:'0.5px', color:C.t4}}><svg style={grp.chevronStyle} width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><polyline points="6 9 12 15 18 9" /></svg><span>{grp.name}</span></div><div style={{textAlign:'right', fontFamily:'\'JetBrains Mono\',monospace', fontSize:'11.5px', color:C.t2}}>{grp.assignedText}</div><div style={{textAlign:'right'}}><span style={grp.availStyle}>{grp.availText}</span></div></div>{(grp.collapsed ? [] : (grp.rows || [])).map((row, rowIdx) => (<React.Fragment key={rowIdx}><div className="fp-budget-grid" style={Object.assign({display:'grid', gridTemplateColumns:'minmax(0,1fr) minmax(100px,130px) minmax(100px,140px)', gap:'8px', alignItems:'center', padding:'13px 18px', borderBottom:'1px solid '+C.b0}, row.rowStyle)}><div style={{minWidth:'0'}}><div style={{display:'flex', alignItems:'center', gap:'6px'}}><div onClick={row.onOpenDetail} style={{fontWeight:'600', fontSize:'13.5px', overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap', cursor:'pointer'}}>{row.name}</div><button className="fp-budget-move" onClick={row.onMove} title="Sposta fondi verso un'altra categoria" style={{width:'19px', height:'19px', flexShrink:'0', display:'flex', alignItems:'center', justifyContent:'center', background:'transparent', border:'1px solid transparent', borderRadius:'6px', color:(isLight?'#3d6fd6':'#5b8def'), cursor:'pointer', padding:'0'}} {...hoverStyle({width:'19px', height:'19px', flexShrink:'0', display:'flex', alignItems:'center', justifyContent:'center', background:'transparent', border:'1px solid transparent', borderRadius:'6px', color:(isLight?'#3d6fd6':'#5b8def'), cursor:'pointer', padding:'0'}, {background:'rgba(91,141,239,0.16)'})}><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M7 7h11M14 3l4 4-4 4" /><path d="M17 17H6M10 21l-4-4 4-4" /></svg></button></div>{(row.hasHint) ? (<React.Fragment><div style={row.hintStyle}>{row.hint}</div></React.Fragment>) : null}<div style={{height:'5px', marginTop:'7px', background:C.b1, borderRadius:'4px', overflow:'hidden'}}><div style={row.barStyle}></div></div></div><div style={{display:'flex', justifyContent:'flex-end'}}>{isMobile ? (<button onClick={row.onOpenKeypad} style={{width:'100%', minWidth:'0', textAlign:'right', padding:'7px 6px', background: row.kpActive?'#5b8def':C.bg0, border:'1px solid '+(row.kpActive?'#5b8def':C.b2), borderRadius:'8px', color: row.kpActive?'#fff':C.t0, fontFamily:'\'JetBrains Mono\',monospace', fontSize:'13px', cursor:'pointer'}}>{row.assignedDisplayText}</button>) : (<input type="text" inputMode="decimal" placeholder="0,00" value={row.assignedValue} onChange={row.onAssign} onBlur={row.onAssignBlur} style={{width:'100%', minWidth:'0', textAlign:'right', padding:'7px 6px', background:C.bg0, border:'1px solid '+C.b2, borderRadius:'8px', color:C.t0, fontFamily:'\'JetBrains Mono\',monospace', fontSize:'13px'}} />)}</div><div style={{textAlign:'right'}}><span style={row.availPillStyle}>{(row.showFundedCheck) ? (<React.Fragment><svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><path d="M5 13l4 4L19 7" /></svg></React.Fragment>) : null}<span>{row.availText}</span></span></div></div></React.Fragment>))}</React.Fragment>))}{(budgetEmpty) ? (<React.Fragment><div style={{padding:'44px 18px', textAlign:'center', color:C.t2}}>Nessuna categoria di uscita. Creane una nella sezione Categorie.</div></React.Fragment>) : null}</div><p style={{margin:'14px 2px 0', fontSize:'12px', color:C.t3}}>Lo <b style={{color:C.t4}}>speso</b> è calcolato dai movimenti del mese; il <b style={{color:C.t4}}>disponibile</b> è riporto + assegnato − attività. I giroconti verso conti fuori budget possono consumare fondi della categoria.</p></div></React.Fragment>) : null}{(budgetKeypad) ? (<React.Fragment><div style={{position:'fixed', left:'0', right:'0', bottom:'0', zIndex:'70', background:C.bg2, borderTop:'1px solid '+C.b2, borderRadius:'16px 16px 0 0', boxShadow:'0 -8px 30px rgba(0,0,0,0.25)', animation:'fpFade .2s cubic-bezier(.2,.8,.3,1)'}}><div style={{display:'flex', alignItems:'center', justifyContent:'space-between', padding:'10px 16px', borderBottom:'1px solid '+C.b1}}><div style={{fontWeight:'700', fontSize:'14px', overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap'}}>{budgetKeypadCat ? budgetKeypadCat.name : ''}</div><button onClick={onKpClose} style={{width:'28px', height:'28px', display:'flex', alignItems:'center', justifyContent:'center', background:'transparent', border:'none', borderRadius:'8px', color:C.t2, cursor:'pointer', fontSize:'18px'}}>×</button></div><div style={{display:'grid', gridTemplateColumns:'1fr 1fr 1fr', gap:'8px', padding:'12px 16px'}}><button onClick={onKpAutoAssign} disabled={!budgetKeypadHasTarget} style={{display:'flex', flexDirection:'column', alignItems:'center', gap:'4px', padding:'10px 4px', background:C.bg1, border:'1px solid '+C.b2, borderRadius:'10px', color: budgetKeypadHasTarget?C.t0:C.t3, cursor: budgetKeypadHasTarget?'pointer':'default', opacity: budgetKeypadHasTarget?1:0.5, fontSize:'11px', fontWeight:'600'}}><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M13 2 3 14h7l-1 8 10-12h-7l1-8Z" /></svg>Auto-Assegna</button><button onClick={onKpMoveMoney} style={{display:'flex', flexDirection:'column', alignItems:'center', gap:'4px', padding:'10px 4px', background:C.bg1, border:'1px solid '+C.b2, borderRadius:'10px', color:C.t0, cursor:'pointer', fontSize:'11px', fontWeight:'600'}}><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M5 12h14M13 6l6 6-6 6" /></svg>Sposta fondi</button><button onClick={onKpToggleStats} style={{display:'flex', flexDirection:'column', alignItems:'center', gap:'4px', padding:'10px 4px', background: statsPopoverOpen?'#5b8def':C.bg1, border:'1px solid '+(statsPopoverOpen?'#5b8def':C.b2), borderRadius:'10px', color: statsPopoverOpen?'#fff':C.t0, cursor:'pointer', fontSize:'11px', fontWeight:'600'}}><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><circle cx="12" cy="12" r="9" /><path d="M12 8v5" /><circle cx="12" cy="16" r="0.6" fill="currentColor" /></svg>Dettagli</button></div>{(statsPopoverOpen && budgetKeypadStats) ? (<React.Fragment><div style={{margin:'0 16px 8px', padding:'10px 12px', background:C.bg1, border:'1px solid '+C.b2, borderRadius:'10px', display:'flex', flexDirection:'column', gap:'6px', fontSize:'12px'}}><div style={{display:'flex', justifyContent:'space-between'}}><span style={{color:C.t2}}>Assegnato mese scorso</span><b>{budgetKeypadStats.assignedLastMonthText}</b></div><div style={{display:'flex', justifyContent:'space-between'}}><span style={{color:C.t2}}>Speso mese scorso</span><b>{budgetKeypadStats.spentLastMonthText}</b></div><div style={{display:'flex', justifyContent:'space-between'}}><span style={{color:C.t2}}>Media assegnata</span><b>{budgetKeypadStats.avgAssignedText}</b></div><div style={{display:'flex', justifyContent:'space-between'}}><span style={{color:C.t2}}>Media spesa</span><b>{budgetKeypadStats.avgSpentText}</b></div></div></React.Fragment>) : null}<div style={{padding:'0 16px 8px', textAlign:'right', fontFamily:"'JetBrains Mono',monospace", fontWeight:'700', fontSize:'22px'}}>{kpDisplayText}</div><div style={{display:'grid', gridTemplateColumns:'repeat(4,1fr)', gap:'1px', background:C.b1, borderTop:'1px solid '+C.b1}}>
              {['7','8','9','−','4','5','6','+','1','2','3','='].map((k,ki)=>(
                <React.Fragment key={ki}><button onClick={()=>{ if(k==='−') onKpOpMinus(); else if(k==='+') onKpOpPlus(); else if(k==='=') onKpEquals(); else onKpDigit(k); }} style={{padding:'16px 0', background:C.bg2, border:'none', color: (k==='−'||k==='+'||k==='=') ? '#5b8def' : C.t0, fontSize:'20px', fontWeight:'600', cursor:'pointer'}}>{k}</button></React.Fragment>
              ))}
              <button onClick={onKpClear} style={{padding:'16px 0', background:C.bg2, border:'none', color:C.chipRed, fontSize:'16px', fontWeight:'600', cursor:'pointer'}}>✕</button>
              <button onClick={()=>onKpDigit('0')} style={{padding:'16px 0', background:C.bg2, border:'none', color:C.t0, fontSize:'20px', fontWeight:'600', cursor:'pointer'}}>0</button>
              <button onClick={onKpBackspace} style={{padding:'16px 0', background:C.bg2, border:'none', color:C.t1, fontSize:'18px', fontWeight:'600', cursor:'pointer'}}>⌫</button>
              <button onClick={onKpDone} style={{padding:'16px 0', background:'#5b8def', border:'none', color:'#fff', fontSize:'14px', fontWeight:'700', cursor:'pointer'}}>fatto</button>
            </div></div></React.Fragment>) : null}{(categoryDetail) ? (<React.Fragment><div style={{position:'fixed', inset:'0', zIndex:'80', background:C.bg0, overflowY:'auto'}}><div style={{display:'flex', alignItems:'center', gap:'12px', padding:'16px 18px', borderBottom:'1px solid '+C.b1}}><button onClick={categoryDetail.onClose} style={{width:'32px', height:'32px', display:'flex', alignItems:'center', justifyContent:'center', background:C.bg1, border:'1px solid '+C.b2, borderRadius:'9px', color:C.t0, cursor:'pointer'}}>×</button><h2 style={{margin:'0', fontSize:'17px', fontWeight:'700', flex:'1'}}>{categoryDetail.name}</h2></div><div style={{maxWidth:'520px', margin:'0 auto', padding:'18px'}}><div style={{fontSize:'11px', color:C.t2, fontWeight:'700', textTransform:'uppercase', letterSpacing:'0.5px', marginBottom:'8px'}}>Saldo</div><div style={{background:C.bg2, border:'1px solid '+C.b1, borderRadius:'14px', overflow:'hidden', marginBottom:'20px'}}><div style={{display:'flex', justifyContent:'space-between', alignItems:'center', padding:'13px 16px', borderBottom:'1px solid '+C.b0}}><span style={{fontSize:'13px', color:C.t1}}>{categoryDetail.fromPrevLabel}</span><span style={{fontFamily:"'JetBrains Mono',monospace", fontWeight:'600', fontSize:'13.5px'}}>{categoryDetail.fromPrevText}</span></div><div onClick={categoryDetail.onToggleStats} style={{display:'flex', justifyContent:'space-between', alignItems:'center', padding:'13px 16px', borderBottom:'1px solid '+C.b0, cursor:'pointer'}}><span style={{fontSize:'13px', color:C.t1}}>Assegnato per questo mese</span><span style={{display:'flex', alignItems:'center', gap:'6px'}}><span style={{fontFamily:"'JetBrains Mono',monospace", fontWeight:'600', fontSize:'13.5px'}}>{categoryDetail.assignedText}</span><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke={C.t3} strokeWidth="2" strokeLinecap="round"><polyline points="9 18 15 12 9 6" /></svg></span></div>{(statsPopoverOpen) ? (<React.Fragment><div style={{padding:'10px 16px', background:C.bg1, borderBottom:'1px solid '+C.b0, display:'flex', flexDirection:'column', gap:'6px', fontSize:'12px'}}><div style={{display:'flex', justifyContent:'space-between'}}><span style={{color:C.t2}}>Assegnato mese scorso</span><b>{categoryDetail.stats.assignedLastMonthText}</b></div><div style={{display:'flex', justifyContent:'space-between'}}><span style={{color:C.t2}}>Speso mese scorso</span><b>{categoryDetail.stats.spentLastMonthText}</b></div><div style={{display:'flex', justifyContent:'space-between'}}><span style={{color:C.t2}}>Media assegnata</span><b>{categoryDetail.stats.avgAssignedText}</b></div><div style={{display:'flex', justifyContent:'space-between'}}><span style={{color:C.t2}}>Media spesa</span><b>{categoryDetail.stats.avgSpentText}</b></div></div></React.Fragment>) : null}<div onClick={categoryDetail.onActivity} style={{display:'flex', justifyContent:'space-between', alignItems:'center', padding:'13px 16px', borderBottom:'1px solid '+C.b0, cursor:'pointer'}}><span style={{fontSize:'13px', color:C.t1}}>Attività in questo mese</span><span style={{display:'flex', alignItems:'center', gap:'6px'}}><span style={{fontFamily:"'JetBrains Mono',monospace", fontWeight:'600', fontSize:'13.5px'}}>{categoryDetail.activityText}</span><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke={C.t3} strokeWidth="2" strokeLinecap="round"><polyline points="9 18 15 12 9 6" /></svg></span></div><div style={{display:'flex', justifyContent:'space-between', alignItems:'center', padding:'13px 16px'}}><span style={{fontSize:'13px', color:C.t1}}>Disponibile</span><span style={{fontFamily:"'JetBrains Mono',monospace", fontWeight:'700', fontSize:'14px', color:categoryDetail.availColor}}>{categoryDetail.availText}</span></div></div><div style={{fontSize:'11px', color:C.t2, fontWeight:'700', textTransform:'uppercase', letterSpacing:'0.5px', marginBottom:'8px'}}>Obiettivo</div><div style={{background:C.bg2, border:'1px solid '+C.b1, borderRadius:'14px', padding:'20px', marginBottom:'20px', textAlign:'center'}}>{(categoryDetail.hasTarget) ? (<React.Fragment><div style={{width:'64px', height:'64px', borderRadius:'50%', border:'3px solid '+(categoryDetail.targetFunded?'#3ecf8e':'#5b8def'), display:'flex', alignItems:'center', justifyContent:'center', margin:'0 auto 12px'}}>{(categoryDetail.targetFunded) ? (<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="#3ecf8e" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><path d="M5 13l4 4L19 7" /></svg>) : (<span style={{fontFamily:"'JetBrains Mono',monospace", fontWeight:'700', fontSize:'12px'}}>{categoryDetail.toGoText}</span>)}</div>{(categoryDetail.targetFunded) ? (<React.Fragment><div style={{display:'inline-block', padding:'6px 14px', background:'rgba(62,207,142,0.14)', color:(isLight?'#0b7d45':'#3ecf8e'), borderRadius:'999px', fontWeight:'700', fontSize:'13px', marginBottom:'10px'}}>Obiettivo raggiunto!</div></React.Fragment>) : null}<div style={{fontWeight:'700', fontSize:'14px', marginBottom:'2px'}}>Accantona altri {categoryDetail.targetAmountText}</div><div style={{fontSize:'12.5px', color:C.t2, marginBottom:'16px'}}>{categoryDetail.targetDueLabel}</div><div style={{textAlign:'left', display:'flex', flexDirection:'column', gap:'6px', fontSize:'13px', paddingTop:'12px', borderTop:'1px solid '+C.b1}}><div style={{display:'flex', justifyContent:'space-between'}}><span style={{color:C.t2}}>Importo da assegnare questo mese</span><b>{categoryDetail.neededThisMonthText}</b></div><div style={{display:'flex', justifyContent:'space-between'}}><span style={{color:C.t2}}>Assegnato finora</span><b>{categoryDetail.assignedSoFarText}</b></div><div style={{display:'flex', justifyContent:'space-between'}}><span style={{color:C.t2}}>Mancano</span><b>{categoryDetail.toGoText}</b></div></div><button onClick={categoryDetail.onOpenTarget} style={{width:'100%', marginTop:'16px', padding:'11px', background:'#5b8def', border:'none', borderRadius:'10px', color:'#fff', fontWeight:'700', fontSize:'13.5px', cursor:'pointer'}}>Modifica obiettivo</button><label style={{display:'flex', alignItems:'center', justifyContent:'space-between', marginTop:'12px', fontSize:'12.5px', color:C.t1, cursor:'pointer'}}><span>Metti in pausa per questo mese</span><input type="checkbox" checked={categoryDetail.snoozed} onChange={categoryDetail.onToggleSnooze} style={{width:'16px', height:'16px', accentColor:'#5b8def', cursor:'pointer'}} /></label></React.Fragment>) : (<React.Fragment><div style={{color:C.t2, fontSize:'13px', marginBottom:'12px'}}>Nessun obiettivo per questa categoria.</div><button onClick={categoryDetail.onOpenTarget} style={{padding:'10px 18px', background:'#5b8def', border:'none', borderRadius:'10px', color:'#fff', fontWeight:'700', fontSize:'13px', cursor:'pointer'}}>Crea obiettivo</button></React.Fragment>)}</div><div style={{fontSize:'11px', color:C.t2, fontWeight:'700', textTransform:'uppercase', letterSpacing:'0.5px', marginBottom:'8px'}}>Note</div><textarea value={categoryDetail.noteVal} onChange={categoryDetail.onNote} onBlur={categoryDetail.onNoteBlur} placeholder="Aggiungi una nota per questo mese..." style={{width:'100%', minHeight:'70px', padding:'12px', background:C.bg2, border:'1px solid '+C.b1, borderRadius:'12px', color:C.t0, fontSize:'13px', fontFamily:'inherit', resize:'vertical', marginBottom:'20px'}}></textarea><button onClick={categoryDetail.onAddTransaction} style={{width:'100%', padding:'12px', background:C.bg1, border:'1px solid '+C.b2, borderRadius:'10px', color:C.t0, fontWeight:'600', fontSize:'13.5px', cursor:'pointer', marginBottom:'24px'}}>+ Transazione</button><div style={{display:'flex', flexDirection:'column', gap:'8px', paddingTop:'12px', borderTop:'1px solid '+C.b1}}><button onClick={categoryDetail.onRename} style={{padding:'11px', background:'none', border:'1px solid '+C.b2, borderRadius:'10px', color:C.t0, fontWeight:'600', fontSize:'13px', cursor:'pointer'}}>Rinomina categoria</button><button onClick={categoryDetail.onHide} style={{padding:'11px', background:'none', border:'1px solid '+C.b2, borderRadius:'10px', color:C.t0, fontWeight:'600', fontSize:'13px', cursor:'pointer'}}>Nascondi categoria</button><button onClick={categoryDetail.onDelete} style={{padding:'11px', background:'none', border:'1px solid '+C.delBorder, borderRadius:'10px', color:(isLight?'#d93025':'#f0616d'), fontWeight:'600', fontSize:'13px', cursor:'pointer'}}>Elimina categoria</button></div></div></div></React.Fragment>) : null}{(targetEditorVM) ? (<React.Fragment><div style={{position:'fixed', inset:'0', zIndex:'90', background:C.bg0, overflowY:'auto'}}><div style={{display:'flex', alignItems:'center', gap:'12px', padding:'16px 18px', borderBottom:'1px solid '+C.b1}}><button onClick={targetEditorVM.onClose} style={{width:'32px', height:'32px', display:'flex', alignItems:'center', justifyContent:'center', background:C.bg1, border:'1px solid '+C.b2, borderRadius:'9px', color:C.t0, cursor:'pointer'}}>×</button><h2 style={{margin:'0', fontSize:'17px', fontWeight:'700', flex:'1'}}>Obiettivo</h2><button onClick={targetEditorVM.onSave} style={{padding:'8px 16px', background:'#5b8def', border:'none', borderRadius:'9px', color:'#fff', fontWeight:'700', fontSize:'13px', cursor:'pointer'}}>Salva</button></div><div style={{maxWidth:'480px', margin:'0 auto', padding:'18px'}}><div style={{display:'flex', background:C.bg1, border:'1px solid '+C.b2, borderRadius:'10px', padding:'3px', marginBottom:'20px'}}><button onClick={targetEditorVM.setTypeWeekly} style={{flex:'1', padding:'9px', border:'none', borderRadius:'8px', fontSize:'12.5px', fontWeight:'600', cursor:'pointer', background:targetEditorVM.type==='weekly'?'#5b8def':'transparent', color:targetEditorVM.type==='weekly'?'#fff':C.t1}}>Settimanale</button><button onClick={targetEditorVM.setTypeMonthly} style={{flex:'1', padding:'9px', border:'none', borderRadius:'8px', fontSize:'12.5px', fontWeight:'600', cursor:'pointer', background:targetEditorVM.type==='monthly'?'#5b8def':'transparent', color:targetEditorVM.type==='monthly'?'#fff':C.t1}}>Mensile</button><button onClick={targetEditorVM.setTypeYearly} style={{flex:'1', padding:'9px', border:'none', borderRadius:'8px', fontSize:'12.5px', fontWeight:'600', cursor:'pointer', background:targetEditorVM.type==='yearly'?'#5b8def':'transparent', color:targetEditorVM.type==='yearly'?'#fff':C.t1}}>Annuale</button><button onClick={targetEditorVM.setTypeCustom} style={{flex:'1', padding:'9px', border:'none', borderRadius:'8px', fontSize:'12.5px', fontWeight:'600', cursor:'pointer', background:targetEditorVM.type==='custom'?'#5b8def':'transparent', color:targetEditorVM.type==='custom'?'#fff':C.t1}}>Personalizzato</button></div><label style={{display:'flex', flexDirection:'column', gap:'6px', fontSize:'12px', color:C.t1, fontWeight:'600', marginBottom:'16px'}}>Mi servono<input type="text" inputMode="decimal" value={targetEditorVM.amount} onChange={targetEditorVM.onAmount} placeholder="0,00" style={{padding:'11px 12px', background:C.bg2, border:'1px solid '+C.b2, borderRadius:'10px', color:C.t0, fontSize:'16px', fontFamily:"'JetBrains Mono',monospace"}} /></label>{(targetEditorVM.type==='monthly') ? (<React.Fragment><label style={{display:'flex', flexDirection:'column', gap:'6px', fontSize:'12px', color:C.t1, fontWeight:'600', marginBottom:'16px'}}>Entro il giorno<select value={targetEditorVM.day} onChange={targetEditorVM.onDay} style={{padding:'11px 12px', background:C.bg2, border:'1px solid '+C.b2, borderRadius:'10px', color:C.t0, fontSize:'14px'}}>{(targetEditorVM.dayOptions||[]).map((o,oi)=>(<React.Fragment key={oi}><option value={o.value}>{o.label}</option></React.Fragment>))}</select></label></React.Fragment>) : null}{(targetEditorVM.type==='weekly') ? (<React.Fragment><label style={{display:'flex', flexDirection:'column', gap:'6px', fontSize:'12px', color:C.t1, fontWeight:'600', marginBottom:'16px'}}>Ogni<select value={targetEditorVM.day} onChange={targetEditorVM.onDay} style={{padding:'11px 12px', background:C.bg2, border:'1px solid '+C.b2, borderRadius:'10px', color:C.t0, fontSize:'14px'}}>{(targetEditorVM.weekdayOptions||[]).map((o,oi)=>(<React.Fragment key={oi}><option value={o.value}>{o.label}</option></React.Fragment>))}</select></label></React.Fragment>) : null}{(targetEditorVM.type==='yearly') ? (<React.Fragment><label style={{display:'flex', flexDirection:'column', gap:'6px', fontSize:'12px', color:C.t1, fontWeight:'600', marginBottom:'16px'}}>Entro il giorno (MM-GG)<input type="text" value={targetEditorVM.date} onChange={targetEditorVM.onDate} placeholder="12-25" style={{padding:'11px 12px', background:C.bg2, border:'1px solid '+C.b2, borderRadius:'10px', color:C.t0, fontSize:'14px'}} /></label></React.Fragment>) : null}{(targetEditorVM.type==='custom') ? (<React.Fragment><label style={{display:'flex', flexDirection:'column', gap:'6px', fontSize:'12px', color:C.t1, fontWeight:'600', marginBottom:'16px'}}>Entro la data<input type="date" value={targetEditorVM.date} onChange={targetEditorVM.onDate} style={{padding:'11px 12px', background:C.bg2, border:'1px solid '+C.b2, borderRadius:'10px', color:C.t0, fontSize:'14px'}} /></label></React.Fragment>) : null}<label style={{display:'flex', alignItems:'center', justifyContent:'space-between', padding:'12px 0', borderTop:'1px solid '+C.b1, fontSize:'13px', color:C.t1, cursor:'pointer'}}><span>Ripeti automaticamente ogni periodo</span><input type="checkbox" checked={targetEditorVM.repeat} onChange={targetEditorVM.onToggleRepeat} style={{width:'16px', height:'16px', accentColor:'#5b8def', cursor:'pointer'}} /></label>{(targetEditorVM.hasExistingTarget) ? (<React.Fragment><button onClick={targetEditorVM.onDelete} style={{width:'100%', marginTop:'24px', padding:'12px', background:'rgba(240,97,109,0.12)', border:'1px solid '+C.delBorder, borderRadius:'10px', color:(isLight?'#d93025':'#f0616d'), fontWeight:'700', fontSize:'13.5px', cursor:'pointer'}}>Elimina obiettivo</button></React.Fragment>) : null}</div></div></React.Fragment>) : null}{(moveMoneyVM) ? (<React.Fragment><div style={{position:'fixed', inset:'0', zIndex:'85', background:C.bg0, overflowY:'auto', display:'flex', flexDirection:'column'}}><div style={{background:'linear-gradient(160deg,#3ecf8e,#2fae74)', color:'#fff', padding:'20px 20px 28px', position:'relative', flexShrink:'0'}}><button onClick={moveMoneyVM.onClose} style={{position:'absolute', top:'16px', left:'16px', width:'32px', height:'32px', borderRadius:'50%', background:'rgba(255,255,255,0.25)', border:'none', color:'#fff', fontSize:'18px', cursor:'pointer'}}>×</button><div style={{textAlign:'center', fontSize:'12px', fontWeight:'700', textTransform:'uppercase', letterSpacing:'0.5px', opacity:'0.9', marginBottom:'6px'}}>Sposta da</div><div style={{textAlign:'center', fontSize:'16px', fontWeight:'700', marginBottom:'10px'}}>{moveMoneyVM.fromName}</div><input type="text" inputMode="decimal" value={moveMoneyVM.amount} onChange={moveMoneyVM.onAmount} style={{display:'block', margin:'0 auto', width:'200px', textAlign:'center', fontSize:'32px', fontWeight:'700', background:'rgba(255,255,255,0.18)', border:'none', borderRadius:'12px', color:'#fff', padding:'10px', fontFamily:"'JetBrains Mono',monospace"}} /><div style={{textAlign:'center', fontSize:'11.5px', opacity:'0.85', marginTop:'6px'}}>Disponibile: {moveMoneyVM.fromAvailText}</div><div style={{display:'flex', justifyContent:'center', margin:'14px 0 6px'}}><div style={{width:'34px', height:'34px', borderRadius:'50%', background:'rgba(255,255,255,0.25)', display:'flex', alignItems:'center', justifyContent:'center'}}><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><polyline points="19 12 12 19 5 12" /><line x1="12" y1="19" x2="12" y2="5" /></svg></div></div><div style={{textAlign:'center', fontSize:'12px', fontWeight:'700', textTransform:'uppercase', letterSpacing:'0.5px', opacity:'0.9'}}>Verso</div></div><div style={{padding:'18px', maxWidth:'480px', margin:'0 auto', width:'100%', flex:'1'}}><button onClick={moveMoneyVM.onOpenPicker} style={{width:'100%', padding:'14px', background:C.bg1, border:'1px dashed '+C.b3, borderRadius:'12px', color: moveMoneyVM.hasTarget?C.t0:C.t2, fontWeight:'600', fontSize:'14px', cursor:'pointer', textAlign:'center'}}>{moveMoneyVM.hasTarget ? (moveMoneyVM.toLabel+' · disp. '+moveMoneyVM.toAvailText) : '+ Seleziona categoria'}</button><button onClick={moveMoneyVM.onDone} disabled={!moveMoneyVM.canDone} style={{width:'100%', marginTop:'20px', padding:'14px', background: moveMoneyVM.canDone?'#5b8def':C.b2, border:'none', borderRadius:'12px', color: moveMoneyVM.canDone?'#fff':C.t3, fontWeight:'700', fontSize:'14.5px', cursor: moveMoneyVM.canDone?'pointer':'default'}}>Fatto</button></div></div>{(moveMoneyVM.pickerOpen) ? (<React.Fragment><div style={{position:'fixed', inset:'0', zIndex:'86', background:'rgba(0,0,0,0.4)'}} onClick={moveMoneyVM.onClosePicker}></div><div style={{position:'fixed', left:'0', right:'0', bottom:'0', zIndex:'87', maxHeight:'80vh', display:'flex', flexDirection:'column', background:C.bg0, borderRadius:'18px 18px 0 0', boxShadow:'0 -10px 30px rgba(0,0,0,0.3)'}}><div style={{padding:'14px 18px 10px', borderBottom:'1px solid '+C.b1, flexShrink:'0'}}><div style={{width:'36px', height:'4px', background:C.b3, borderRadius:'3px', margin:'0 auto 12px'}}></div><div style={{fontWeight:'700', fontSize:'15px', marginBottom:'10px'}}>Sposta verso</div><input type="text" value={moveMoneyVM.search} onChange={moveMoneyVM.onSearch} placeholder="Cerca categorie" style={{width:'100%', padding:'10px 12px', background:C.bg1, border:'1px solid '+C.b2, borderRadius:'10px', color:C.t0, fontSize:'14px'}} /></div><div style={{overflowY:'auto', padding:'10px 18px 24px'}}>{(moveMoneyVM.readyMatches) ? (<React.Fragment><div style={{fontSize:'11px', fontWeight:'700', textTransform:'uppercase', letterSpacing:'0.5px', color:C.t3, margin:'10px 0 6px'}}>Afflusso</div><div onClick={moveMoneyVM.onSelectReady} style={{display:'flex', justifyContent:'space-between', alignItems:'center', padding:'12px 14px', background:C.bg2, border:'1px solid '+C.b1, borderRadius:'10px', cursor:'pointer', marginBottom:'14px'}}><span style={{fontWeight:'600', fontSize:'13.5px'}}>Pronto per assegnare</span><span style={{fontFamily:"'JetBrains Mono',monospace", fontWeight:'700', color:(isLight?'#0b7d45':'#3ecf8e')}}>{moveMoneyVM.readyToAssignText}</span></div></React.Fragment>) : null}{(moveMoneyVM.pickerGroups || []).map((grp, gi) => (<React.Fragment key={gi}><div style={{fontSize:'11px', fontWeight:'700', textTransform:'uppercase', letterSpacing:'0.5px', color:C.t3, margin:'10px 0 6px'}}>{grp.name}</div><div style={{display:'flex', flexDirection:'column', gap:'2px', marginBottom:'10px'}}>{(grp.cats || []).map((c, ci) => (<React.Fragment key={ci}><div onClick={c.onClick} style={{display:'flex', justifyContent:'space-between', alignItems:'center', padding:'11px 14px', borderRadius:'9px', cursor:'pointer'}} {...hoverStyle({display:'flex', justifyContent:'space-between', alignItems:'center', padding:'11px 14px', borderRadius:'9px', cursor:'pointer'}, {background:C.bg1})}><span style={{fontSize:'13.5px'}}>{c.name}</span><span style={{fontFamily:"'JetBrains Mono',monospace", fontSize:'13px', color:C.t1}}>{c.availText}</span></div></React.Fragment>))}</div></React.Fragment>))}</div></div></React.Fragment>) : null}</React.Fragment>) : null}{/* ============ MOVIMENTI ============ */}{(isTransactions) ? (<React.Fragment><div style={{maxWidth:'1080px', margin:'0 auto'}}><div style={{display:'flex', justifyContent:'flex-end', gap:'8px', marginBottom:'14px'}}><button onClick={onExportCsv} style={{display:'inline-flex', alignItems:'center', gap:'7px', padding:'8px 13px', background:C.bg1, border:'1px solid '+C.b2, borderRadius:'9px', color:C.t0, fontSize:'12.5px', fontWeight:'600', cursor:'pointer'}} {...hoverStyle({display:'inline-flex', alignItems:'center', gap:'7px', padding:'8px 13px', background:C.bg1, border:'1px solid '+C.b2, borderRadius:'9px', color:C.t0, fontSize:'12.5px', fontWeight:'600', cursor:'pointer'}, {borderColor:C.b4})}><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M12 3v12" /><polyline points="7 11 12 16 17 11" /><path d="M5 20h14" /></svg>
            Esporta CSV
          </button><button onClick={onImportCsv} style={{display:'inline-flex', alignItems:'center', gap:'7px', padding:'8px 13px', background:C.bg1, border:'1px solid '+C.b2, borderRadius:'9px', color:C.t0, fontSize:'12.5px', fontWeight:'600', cursor:'pointer'}} {...hoverStyle({display:'inline-flex', alignItems:'center', gap:'7px', padding:'8px 13px', background:C.bg1, border:'1px solid '+C.b2, borderRadius:'9px', color:C.t0, fontSize:'12.5px', fontWeight:'600', cursor:'pointer'}, {borderColor:C.b4})}><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M12 16V4" /><polyline points="7 9 12 4 17 9" /><path d="M5 20h14" /></svg>
            Importa CSV
          </button></div><div className="fp-transaction-filters" style={{display:'flex', alignItems:'flex-end', gap:'12px', flexWrap:'wrap', marginBottom:'18px'}}><label style={{flex:'1 1 240px', display:'flex', flexDirection:'column', gap:'5px', fontSize:'11px', color:C.t2, fontWeight:'600'}}>Cerca<input type="search" value={filters.search||''} onChange={onFilter} data-filter="search" placeholder="Cerca..." style={{padding:'8px 10px', background:C.bg1, border:'1px solid '+C.b2, borderRadius:'9px', color:C.t0, fontSize:'13px', fontWeight:'500'}} /></label><label style={{display:'flex', flexDirection:'column', gap:'5px', fontSize:'11px', color:C.t2, fontWeight:'600'}}>Dal
            <input type="date" value={filters.from} onChange={onFilter} data-filter="from" style={{padding:'8px 10px', background:C.bg1, border:'1px solid '+C.b2, borderRadius:'9px', color:C.t0, fontSize:'13px', fontWeight:'500'}} /></label><label style={{display:'flex', flexDirection:'column', gap:'5px', fontSize:'11px', color:C.t2, fontWeight:'600'}}>Al
            <input type="date" value={filters.to} onChange={onFilter} data-filter="to" style={{padding:'8px 10px', background:C.bg1, border:'1px solid '+C.b2, borderRadius:'9px', color:C.t0, fontSize:'13px', fontWeight:'500'}} /></label><label style={{display:'flex', flexDirection:'column', gap:'5px', fontSize:'11px', color:C.t2, fontWeight:'600'}}>Conto
            <select value={filters.accountId} onChange={onFilter} data-filter="accountId" style={{padding:'8px 10px', background:C.bg1, border:'1px solid '+C.b2, borderRadius:'9px', color:C.t0, fontSize:'13px', fontWeight:'500', minWidth:'150px'}}><option value="">Tutti</option>{(accountFilterOptions || []).map((opt, optIdx) => (<React.Fragment key={optIdx}><option value={opt.value}>{opt.label}</option></React.Fragment>))}</select></label><label style={{display:'flex', flexDirection:'column', gap:'5px', fontSize:'11px', color:C.t2, fontWeight:'600'}}>Categoria
            <select value={filters.categoryId} onChange={onFilter} data-filter="categoryId" style={{padding:'8px 10px', background:C.bg1, border:'1px solid '+C.b2, borderRadius:'9px', color:C.t0, fontSize:'13px', fontWeight:'500', minWidth:'150px'}}><option value="">Tutte</option>{(categoryFilterOptions || []).map((opt, optIdx) => (<React.Fragment key={optIdx}><option value={opt.value}>{opt.label}</option></React.Fragment>))}</select></label><label style={{display:'flex', flexDirection:'column', gap:'5px', fontSize:'11px', color:C.t2, fontWeight:'600'}}>Tipo
            <select value={filters.type} onChange={onFilter} data-filter="type" style={{padding:'8px 10px', background:C.bg1, border:'1px solid '+C.b2, borderRadius:'9px', color:C.t0, fontSize:'13px', fontWeight:'500', minWidth:'130px'}}><option value="">Tutti</option><option value="Income">Entrata</option><option value="Expense">Uscita</option><option value="Transfer">Trasferimento</option></select></label><label style={{display:'flex',flexDirection:'column',gap:'5px',fontSize:'11px',color:C.t2,fontWeight:600}}>Registrazione<select value={filters.status||'actual'} onChange={onFilter} data-filter="status" style={{padding:9,background:C.bg1,border:'1px solid '+C.b2,borderRadius:9}}><option value="actual">Registrati</option><option value="planned">Programmati</option><option value="all">Tutti</option></select></label>{(hasFilters) ? (<React.Fragment><button onClick={clearFilters} style={{padding:'8px 12px', background:'transparent', border:'1px solid '+C.b2, borderRadius:'9px', color:C.t1, fontSize:'12.5px', fontWeight:'500', cursor:'pointer', height:'35px'}} {...hoverStyle({padding:'8px 12px', background:'transparent', border:'1px solid '+C.b2, borderRadius:'9px', color:C.t1, fontSize:'12.5px', fontWeight:'500', cursor:'pointer', height:'35px'}, {borderColor:C.b4, color:C.t0})}>Azzera filtri</button></React.Fragment>) : null}</div><div style={{display:'flex', alignItems:'center', justifyContent:'space-between', gap:'10px', marginBottom:'10px', minHeight:'32px'}}><label style={{display:'flex', alignItems:'center', gap:'8px', fontSize:'12.5px', color:C.t1, cursor:'pointer'}}><input type="checkbox" checked={allTxnSelected} onChange={onToggleSelectAllTxns} style={{width:'16px', height:'16px', accentColor:'#5b8def', cursor:'pointer'}} />Seleziona tutti</label>{(hasTxnSelection) ? (<React.Fragment><div style={{display:'flex', alignItems:'center', gap:'10px'}}><span style={{fontSize:'12.5px', color:C.chipBlue, fontWeight:'600'}}>{selectedTxnCount} selezionat{selectedTxnCount===1?'o':'i'}</span><button onClick={onDeleteSelectedTxns} style={{display:'inline-flex', alignItems:'center', gap:'6px', padding:'7px 12px', background:'rgba(240,97,109,0.12)', border:'1px solid rgba(240,97,109,0.35)', borderRadius:'8px', color:(isLight?'#d93025':'#f0616d'), fontSize:'12.5px', fontWeight:'600', cursor:'pointer'}} {...hoverStyle({display:'inline-flex', alignItems:'center', gap:'6px', padding:'7px 12px', background:'rgba(240,97,109,0.12)', border:'1px solid rgba(240,97,109,0.35)', borderRadius:'8px', color:(isLight?'#d93025':'#f0616d'), fontSize:'12.5px', fontWeight:'600', cursor:'pointer'}, {background:'#f0616d', color:'#fff'})}>Elimina selezionati</button><button onClick={onClearTxnSelection} style={{background:'none', border:'none', color:C.t2, fontSize:'12.5px', fontWeight:'600', cursor:'pointer', padding:'0'}}>Annulla</button></div></React.Fragment>) : null}</div><div style={{background:C.bg2, border:'1px solid '+C.b1, borderRadius:'14px', overflow:'hidden'}}>{(txnRows || []).map((t, tIdx) => (<React.Fragment key={tIdx}><div {...hoverStyle(t.rowStyle, {background: t.selected ? 'rgba(91,141,239,0.14)' : C.bg1})}><div style={{display:'flex', alignItems:'center', justifyContent:'space-between', gap:'10px'}}><div style={{display:'flex', alignItems:'center', gap:'9px'}}><input type="checkbox" checked={t.selected} onChange={t.onToggleSelect} style={{width:'15px', height:'15px', accentColor:'#5b8def', cursor:'pointer', flexShrink:'0'}} /><span style={{fontFamily:'\'JetBrains Mono\',monospace', fontSize:'11px', color:C.t3}}>{t.dateLabel}</span></div><div style={{display:'flex', gap:'2px'}}><button onClick={t.onEdit} title="Modifica" style={{width:'25px', height:'25px', display:'flex', alignItems:'center', justifyContent:'center', background:'transparent', border:'1px solid transparent', borderRadius:'7px', color:C.t2, cursor:'pointer', flexShrink:'0'}} {...hoverStyle({width:'25px', height:'25px', display:'flex', alignItems:'center', justifyContent:'center', background:'transparent', border:'1px solid transparent', borderRadius:'7px', color:C.t2, cursor:'pointer', flexShrink:'0'}, {borderColor:C.b4, color:C.t0})}><svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M12 20h9" /><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z" /></svg></button><button onClick={t.onDelete} title="Elimina" style={{width:'25px', height:'25px', display:'flex', alignItems:'center', justifyContent:'center', background:'transparent', border:'1px solid transparent', borderRadius:'7px', color:C.t2, cursor:'pointer', flexShrink:'0'}} {...hoverStyle({width:'25px', height:'25px', display:'flex', alignItems:'center', justifyContent:'center', background:'transparent', border:'1px solid transparent', borderRadius:'7px', color:C.t2, cursor:'pointer', flexShrink:'0'}, {borderColor:C.delBorder, color:(isLight?'#d93025':'#f0616d')})}><svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><polyline points="3 6 21 6" /><path d="M8 6V4h8v2" /><path d="M6 6l1 14h10l1-14" /></svg></button></div></div><div style={{display:'flex', alignItems:'flex-start', justifyContent:'space-between', gap:'12px'}}><div style={{minWidth:'0', flex:'1'}}><div style={{fontWeight:'700', fontSize:'14.5px', overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap'}}>{t.description}</div>{(t.hasSub) ? (<React.Fragment><div style={{fontSize:'11.5px', color:C.t3, marginTop:'1px', overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap'}}>{t.subLabel}</div></React.Fragment>) : null}</div><div style={{display:'flex', alignItems:'center', gap:'6px', flexShrink:'0'}}><span title={t.clearedTitle} style={t.clearedStyle}></span><span style={t.amountStyle}>{t.amountText}</span></div></div><div style={{display:'flex', alignItems:'center', justifyContent:'space-between', gap:'10px'}}><span style={t.tagStyle}>{t.categoryName}</span><span style={{fontSize:'11.5px', color:C.t2, overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap', textAlign:'right'}}>{t.accountName}</span></div></div></React.Fragment>))}{(txnEmpty) ? (<React.Fragment><div style={{padding:'52px 18px', textAlign:'center', color:C.t2}}>Nessun movimento{emptyFilterSuffix}.</div></React.Fragment>) : null}</div>{(txnHasMore) ? (<React.Fragment><button onClick={onShowMoreTxns} style={{width:'100%', marginTop:'12px', padding:'11px', background:C.bg2, border:'1px solid '+C.b2, borderRadius:'10px', color:C.t1, fontSize:'13px', fontWeight:'600', cursor:'pointer'}} {...hoverStyle({width:'100%', marginTop:'12px', padding:'11px', background:C.bg2, border:'1px solid '+C.b2, borderRadius:'10px', color:C.t1, fontSize:'13px', fontWeight:'600', cursor:'pointer'}, {borderColor:C.b4, color:C.t0})}>Mostra altri movimenti ({txnRemainingCount} rimanenti)</button></React.Fragment>) : null}</div></React.Fragment>) : null}{/* ============ CONTI ============ */}{(isAccounts) ? (<React.Fragment><div className="fp-account-grid" style={{maxWidth:'1080px', margin:'0 auto', display:'grid', gridTemplateColumns:'repeat(auto-fill,minmax(280px,1fr))', gap:'16px'}}>{(accountCards || []).map((a, aIdx) => (<React.Fragment key={aIdx}><div style={{background:C.bg2, border:'1px solid '+C.b1, borderRadius:'14px', padding:'18px'}} {...hoverStyle({background:C.bg2, border:'1px solid '+C.b1, borderRadius:'14px', padding:'18px'}, {borderColor:C.b4})}><div style={{display:'flex', alignItems:'flex-start', justifyContent:'space-between', gap:'10px'}}><div style={{minWidth:'0'}}><div style={{fontWeight:'700', fontSize:'15px', letterSpacing:'-0.2px', overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap'}}>{a.name}</div><div style={{fontSize:'12.5px', color:C.t2, marginTop:'2px'}}>{a.bank}</div></div><div style={{display:'flex', gap:'4px', flexShrink:'0'}}><button onClick={a.onMoveUp} disabled={a.moveUpDisabled} title="Sposta su" style={Object.assign({}, a.moveBtnStyle, {opacity:a.moveUpDisabled?0.35:1, cursor:a.moveUpDisabled?'default':'pointer'})}><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="6 15 12 9 18 15" /></svg></button><button onClick={a.onMoveDown} disabled={a.moveDownDisabled} title="Sposta giu" style={Object.assign({}, a.moveBtnStyle, {opacity:a.moveDownDisabled?0.35:1, cursor:a.moveDownDisabled?'default':'pointer'})}><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="6 9 12 15 18 9" /></svg></button><button onClick={a.onEdit} title="Modifica" style={{width:'28px', height:'28px', display:'flex', alignItems:'center', justifyContent:'center', background:'transparent', border:'1px solid transparent', borderRadius:'7px', color:C.t2, cursor:'pointer'}} {...hoverStyle({width:'28px', height:'28px', display:'flex', alignItems:'center', justifyContent:'center', background:'transparent', border:'1px solid transparent', borderRadius:'7px', color:C.t2, cursor:'pointer'}, {borderColor:C.b4, color:C.t0})}><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M12 20h9" /><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z" /></svg></button><button onClick={a.onDelete} title="Elimina" style={{width:'28px', height:'28px', display:'flex', alignItems:'center', justifyContent:'center', background:'transparent', border:'1px solid transparent', borderRadius:'7px', color:C.t2, cursor:'pointer'}} {...hoverStyle({width:'28px', height:'28px', display:'flex', alignItems:'center', justifyContent:'center', background:'transparent', border:'1px solid transparent', borderRadius:'7px', color:C.t2, cursor:'pointer'}, {borderColor:C.delBorder, color:(isLight?'#d93025':'#f0616d')})}><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><polyline points="3 6 21 6" /><path d="M8 6V4h8v2" /><path d="M6 6l1 14h10l1-14" /></svg></button></div></div><div style={{marginTop:'16px'}}><div style={{fontSize:'11px', color:C.t2, fontWeight:'600', textTransform:'uppercase', letterSpacing:'0.4px'}}>{a.balanceLabel}</div><div style={a.balanceStyle}>{a.balanceText}</div></div><div className="fp-account-badges" style={{display:'flex', alignItems:'center', justifyContent:'space-between', marginTop:'14px', paddingTop:'14px', borderTop:'1px solid '+C.b1}}><div style={{display:'flex', gap:'6px', alignItems:'center', minWidth:'0'}}><span style={a.typeBadgeStyle}>{a.typeLabel}</span><span style={a.budgetBadgeStyle}>{a.budgetBadgeLabel}</span><span style={a.showTxnBadgeStyle}>{a.showTxnBadgeLabel}</span></div><span style={{fontSize:'11.5px', color:C.t3, whiteSpace:'nowrap'}}>iniz. {a.initialText}</span></div><div style={{display:'flex',alignItems:'center',justifyContent:'space-between',gap:8,flexWrap:'wrap',marginTop:12}}><button className="fp-outline" onClick={a.onReconcile}><Glyph name="check" size={16}/>Riconcilia</button>{a.lastReconciliation?<span style={{fontSize:12,color:C.t2}}>Ultimo: {a.lastReconciliation}</span>:null}</div></div></React.Fragment>))}{(accountsEmpty) ? (<React.Fragment><div style={{gridColumn:'1/-1', padding:'52px', textAlign:'center', color:C.t2, background:C.bg2, border:'1px dashed '+C.b2, borderRadius:'14px'}}>Nessun conto. Aggiungine uno per iniziare.</div></React.Fragment>) : null}</div></React.Fragment>) : null}{/* ============ CATEGORIE ============ */}{(isCategories) ? (<React.Fragment><div className="fp-category-grid" style={{maxWidth:'900px', margin:'0 auto', display:'grid', gridTemplateColumns:'repeat(auto-fit,minmax(300px,1fr))', gap:'20px'}}><div><div style={{display:'flex', alignItems:'center', justifyContent:'space-between', marginBottom:'12px'}}><h3 style={{margin:'0', fontSize:'13px', fontWeight:'700', textTransform:'uppercase', letterSpacing:'0.5px', color:(isLight?'#0b7d45':'#3ecf8e')}}>Entrate</h3><button onClick={onNewIncomeCat} style={{fontSize:'12px', color:(isLight?'#3d6fd6':'#5b8def'), background:'none', border:'none', cursor:'pointer', fontWeight:'600'}}>+ Aggiungi</button></div><div style={{background:C.bg2, border:'1px solid '+C.b1, borderRadius:'12px', overflow:'hidden'}}>{(incomeCats || []).map((c, cIdx) => (<React.Fragment key={cIdx}><div style={{display:'flex', alignItems:'center', justifyContent:'space-between', padding:'13px 16px', borderBottom:'1px solid '+C.b0}} {...hoverStyle({display:'flex', alignItems:'center', justifyContent:'space-between', padding:'13px 16px', borderBottom:'1px solid '+C.b0}, {background:C.bg1})}><span style={{fontWeight:'600', fontSize:'13.5px'}}>{c.name}</span><div style={{display:'flex', gap:'4px'}}><button onClick={c.onEdit} style={{width:'26px', height:'26px', display:'flex', alignItems:'center', justifyContent:'center', background:'transparent', border:'1px solid transparent', borderRadius:'6px', color:C.t2, cursor:'pointer'}} {...hoverStyle({width:'26px', height:'26px', display:'flex', alignItems:'center', justifyContent:'center', background:'transparent', border:'1px solid transparent', borderRadius:'6px', color:C.t2, cursor:'pointer'}, {borderColor:C.b4, color:C.t0})}><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M12 20h9" /><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z" /></svg></button><button onClick={c.onDelete} style={{width:'26px', height:'26px', display:'flex', alignItems:'center', justifyContent:'center', background:'transparent', border:'1px solid transparent', borderRadius:'6px', color:C.t2, cursor:'pointer'}} {...hoverStyle({width:'26px', height:'26px', display:'flex', alignItems:'center', justifyContent:'center', background:'transparent', border:'1px solid transparent', borderRadius:'6px', color:C.t2, cursor:'pointer'}, {borderColor:C.delBorder, color:(isLight?'#d93025':'#f0616d')})}><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><polyline points="3 6 21 6" /><path d="M8 6V4h8v2" /><path d="M6 6l1 14h10l1-14" /></svg></button></div></div></React.Fragment>))}{(incomeEmpty) ? (<React.Fragment><div style={{padding:'24px', textAlign:'center', color:C.t2, fontSize:'13px'}}>Nessuna categoria</div></React.Fragment>) : null}</div></div><div><div style={{display:'flex', alignItems:'center', justifyContent:'space-between', marginBottom:'12px'}}><h3 style={{margin:'0', fontSize:'13px', fontWeight:'700', textTransform:'uppercase', letterSpacing:'0.5px', color:(isLight?'#d93025':'#f0616d')}}>Uscite</h3><div style={{display:'flex', gap:'14px'}}><button onClick={onNewGroup} style={{fontSize:'12px', color:(isLight?'#3d6fd6':'#5b8def'), background:'none', border:'none', cursor:'pointer', fontWeight:'600'}}>+ Gruppo</button><button onClick={onNewExpenseCat} style={{fontSize:'12px', color:(isLight?'#3d6fd6':'#5b8def'), background:'none', border:'none', cursor:'pointer', fontWeight:'600'}}>+ Categoria</button></div></div><div style={{display:'flex', flexDirection:'column', gap:'16px'}}>{(expenseGroups || []).map((grp, grpIdx) => (<React.Fragment key={grpIdx}><div><div style={{display:'flex', alignItems:'center', justifyContent:'space-between', marginBottom:'7px', paddingLeft:'2px', minHeight:'22px'}}><span style={{fontSize:'11px', fontWeight:'700', textTransform:'uppercase', letterSpacing:'0.5px', color:C.t4}}>{grp.name}</span>{(grp.isReal) ? (<React.Fragment><div style={{display:'flex', gap:'4px'}}><button onClick={grp.onEditGroup} title="Rinomina gruppo" style={{width:'24px', height:'24px', display:'flex', alignItems:'center', justifyContent:'center', background:'transparent', border:'1px solid transparent', borderRadius:'6px', color:C.t2, cursor:'pointer'}} {...hoverStyle({width:'24px', height:'24px', display:'flex', alignItems:'center', justifyContent:'center', background:'transparent', border:'1px solid transparent', borderRadius:'6px', color:C.t2, cursor:'pointer'}, {borderColor:C.b4, color:C.t0})}><svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M12 20h9" /><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z" /></svg></button><button onClick={grp.onDeleteGroup} title="Elimina gruppo" style={{width:'24px', height:'24px', display:'flex', alignItems:'center', justifyContent:'center', background:'transparent', border:'1px solid transparent', borderRadius:'6px', color:C.t2, cursor:'pointer'}} {...hoverStyle({width:'24px', height:'24px', display:'flex', alignItems:'center', justifyContent:'center', background:'transparent', border:'1px solid transparent', borderRadius:'6px', color:C.t2, cursor:'pointer'}, {borderColor:C.delBorder, color:(isLight?'#d93025':'#f0616d')})}><svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><polyline points="3 6 21 6" /><path d="M8 6V4h8v2" /><path d="M6 6l1 14h10l1-14" /></svg></button></div></React.Fragment>) : null}</div><div style={{background:C.bg2, border:'1px solid '+C.b1, borderRadius:'12px', overflow:'hidden'}}>{(grp.cats || []).map((c, cIdx) => (<React.Fragment key={cIdx}><div style={{display:'flex', alignItems:'center', justifyContent:'space-between', padding:'12px 16px', borderBottom:'1px solid '+C.b0}} {...hoverStyle({display:'flex', alignItems:'center', justifyContent:'space-between', padding:'12px 16px', borderBottom:'1px solid '+C.b0}, {background:C.bg1})}><div style={{minWidth:'0'}}><div style={{fontWeight:'600', fontSize:'13.5px'}}>{c.name}</div>{(c.hasTarget) ? (<React.Fragment><div style={{fontSize:'11px', color:C.t3, marginTop:'2px'}}>{c.targetText}</div></React.Fragment>) : null}</div><div style={{display:'flex', gap:'4px'}}><button onClick={c.onEdit} style={{width:'26px', height:'26px', display:'flex', alignItems:'center', justifyContent:'center', background:'transparent', border:'1px solid transparent', borderRadius:'6px', color:C.t2, cursor:'pointer'}} {...hoverStyle({width:'26px', height:'26px', display:'flex', alignItems:'center', justifyContent:'center', background:'transparent', border:'1px solid transparent', borderRadius:'6px', color:C.t2, cursor:'pointer'}, {borderColor:C.b4, color:C.t0})}><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M12 20h9" /><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z" /></svg></button><button onClick={c.onDelete} style={{width:'26px', height:'26px', display:'flex', alignItems:'center', justifyContent:'center', background:'transparent', border:'1px solid transparent', borderRadius:'6px', color:C.t2, cursor:'pointer'}} {...hoverStyle({width:'26px', height:'26px', display:'flex', alignItems:'center', justifyContent:'center', background:'transparent', border:'1px solid transparent', borderRadius:'6px', color:C.t2, cursor:'pointer'}, {borderColor:C.delBorder, color:(isLight?'#d93025':'#f0616d')})}><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><polyline points="3 6 21 6" /><path d="M8 6V4h8v2" /><path d="M6 6l1 14h10l1-14" /></svg></button></div></div></React.Fragment>))}{(grp.isEmptyReal) ? (<React.Fragment><div style={{padding:'14px 16px', fontSize:'12px', color:C.t3}}>Gruppo vuoto — assegna categorie modificandole.</div></React.Fragment>) : null}</div></div></React.Fragment>))}{(expenseEmpty) ? (<React.Fragment><div style={{padding:'24px', textAlign:'center', color:C.t2, fontSize:'13px', background:C.bg2, border:'1px solid '+C.b1, borderRadius:'12px'}}>Nessuna categoria</div></React.Fragment>) : null}{(hiddenCats && hiddenCats.length>0) ? (<React.Fragment><div style={{marginTop:'8px'}}><div style={{fontSize:'11px', fontWeight:'700', textTransform:'uppercase', letterSpacing:'0.5px', color:C.t3, marginBottom:'7px', paddingLeft:'2px'}}>Nascoste</div><div style={{background:C.bg2, border:'1px solid '+C.b1, borderRadius:'12px', overflow:'hidden'}}>{(hiddenCats || []).map((c, cIdx) => (<React.Fragment key={cIdx}><div style={{display:'flex', alignItems:'center', justifyContent:'space-between', padding:'12px 16px', borderBottom:'1px solid '+C.b0}}><span style={{fontWeight:'600', fontSize:'13.5px', color:C.t3}}>{c.name}</span><div style={{display:'flex', gap:'8px', alignItems:'center'}}><button onClick={c.onShow} style={{fontSize:'12px', color:(isLight?'#3d6fd6':'#5b8def'), background:'none', border:'none', cursor:'pointer', fontWeight:'600'}}>Mostra</button><button onClick={c.onDelete} style={{width:'26px', height:'26px', display:'flex', alignItems:'center', justifyContent:'center', background:'transparent', border:'1px solid transparent', borderRadius:'6px', color:C.t2, cursor:'pointer'}} {...hoverStyle({width:'26px', height:'26px', display:'flex', alignItems:'center', justifyContent:'center', background:'transparent', border:'1px solid transparent', borderRadius:'6px', color:C.t2, cursor:'pointer'}, {borderColor:C.delBorder, color:(isLight?'#d93025':'#f0616d')})}><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><polyline points="3 6 21 6" /><path d="M8 6V4h8v2" /><path d="M6 6l1 14h10l1-14" /></svg></button></div></div></React.Fragment>))}</div></div></React.Fragment>) : null}</div></div></div></React.Fragment>) : null}</>}</div></main>
    {isMobile?<FinanceNav app={this} mobile/>:null}
    {this.state.settingsOpen?<SettingsMenu app={this} C={C}/>:null}
{/* ============ MODALE ============ */}{(modalOpen&&!privacyMode) ? (<React.Fragment><div className="fp-modal-overlay" style={{position:'fixed', inset:'0', zIndex:'60', display:'flex', alignItems:'center', justifyContent:'center', padding:'20px', background:'rgba(0,0,0,0.6)', animation:'fpOverlay .18s ease'}} onClick={onBackdrop}><div style={{width:'100%', maxWidth:'460px', maxHeight:'90vh', overflowY:'auto', background:C.bg2, border:'1px solid '+C.b3, borderRadius:'16px', boxShadow:'0 24px 60px rgba(0,0,0,0.55)', animation:'fpFade .22s cubic-bezier(.2,.8,.3,1)'}} data-modal-card="1" role="dialog" aria-modal="true" aria-label={modalTitle}><div style={{display:'flex', alignItems:'center', justifyContent:'space-between', padding:'18px 20px', borderBottom:'1px solid '+C.b2}}><h2 style={{margin:'0', fontSize:'16px', fontWeight:'700'}}>{modalTitle}</h2><button onClick={onClose} style={{width:'30px', height:'30px', display:'flex', alignItems:'center', justifyContent:'center', background:'transparent', border:'none', borderRadius:'8px', color:C.t2, cursor:'pointer', fontSize:'20px'}} {...hoverStyle({width:'30px', height:'30px', display:'flex', alignItems:'center', justifyContent:'center', background:'transparent', border:'none', borderRadius:'8px', color:C.t2, cursor:'pointer', fontSize:'20px'}, {color:C.t0})}>×</button></div><div className="fp-modal-fields" style={{padding:'20px',display:'flex',flexDirection:'column',gap:'15px'}}>{this.state.modal.error?<div role="alert" style={{color:C.chipRed,border:'1px solid '+C.delBorder,borderRadius:9,padding:10,fontSize:13}}>{this.state.modal.error}</div>:null}{modalKind==='reconcile'?<div style={{display:'grid',gap:12}}>
  <b>{this.accById(data.accountId).name}</b>
  <label style={{display:'grid',gap:6,fontSize:12,color:C.t1}}>Data estratto conto<input type="date" data-field="date" value={data.date||''} onChange={onField} max={this.today()} style={{padding:10,background:C.bg0,border:'1px solid '+C.b2,borderRadius:9}}/></label>
  <label style={{display:'grid',gap:6,fontSize:12,color:C.t1}}>Saldo effettivo (€)<input inputMode="decimal" data-field="bankBalance" value={data.bankBalance||''} onChange={onField} style={{padding:10,background:C.bg0,border:'1px solid '+C.b2,borderRadius:9}}/></label>
  <div style={{padding:12,border:'1px solid '+C.b2,borderRadius:10,background:C.bg1,display:'grid',gap:8}}><div>Saldo contabile: <b>{this.fmtEur(this.bookBalance(this.accById(data.accountId),data.date))}</b></div>{parseAmount(data.bankBalance)!=null?<div>Differenza: <b style={{color:Math.abs(this.bookBalance(this.accById(data.accountId),data.date)-parseAmount(data.bankBalance))<.005?'#3ecf8e':C.chipRed}}>{this.fmtEur(parseAmount(data.bankBalance)-this.bookBalance(this.accById(data.accountId),data.date))}</b></div>:null}</div>
  <p style={{margin:0,fontSize:12,color:C.t2}}>Conferma solo se i saldi coincidono. Non verranno creati movimenti di rettifica né modificati gli stati dei giroconti.</p>
</div>:null}{/* ACCOUNT FORM */}{(isAccountModal) ? (<React.Fragment><label style={{display:'flex', flexDirection:'column', gap:'6px', fontSize:'12px', color:C.t1, fontWeight:'600'}}>Nome
              <input type="text" value={data.name} onChange={onField} data-field="name" placeholder="es. Conto Corrente" style={{padding:'10px 12px', background:C.bg0, border:'1px solid '+C.b2, borderRadius:'9px', fontSize:'14px'}} /></label><label style={{display:'flex', flexDirection:'column', gap:'6px', fontSize:'12px', color:C.t1, fontWeight:'600'}}>Banca / Istituto
              <input type="text" value={data.bank} onChange={onField} data-field="bank" placeholder="es. Intesa Sanpaolo" style={{padding:'10px 12px', background:C.bg0, border:'1px solid '+C.b2, borderRadius:'9px', fontSize:'14px'}} /></label><div style={{display:'flex', gap:'12px'}}><label style={{flex:'1', display:'flex', flexDirection:'column', gap:'6px', fontSize:'12px', color:C.t1, fontWeight:'600'}}>Tipo
                <select value={data.type} onChange={onField} data-field="type" style={{padding:'10px 12px', background:C.bg0, border:'1px solid '+C.b2, borderRadius:'9px', fontSize:'14px'}}>{(accountTypeOptions || []).map((opt, optIdx) => (<React.Fragment key={optIdx}><option value={opt.value}>{opt.label}</option></React.Fragment>))}</select></label><label style={{flex:'1', display:'flex', flexDirection:'column', gap:'6px', fontSize:'12px', color:C.t1, fontWeight:'600'}}>Saldo iniziale (€)
                <input type="text" inputMode="decimal" value={data.initialBalance} onChange={onField} data-field="initialBalance" placeholder="0,00" style={{padding:'10px 12px', background:C.bg0, border:'1px solid '+C.b2, borderRadius:'9px', fontSize:'14px', fontFamily:'\'JetBrains Mono\',monospace'}} /></label></div><label style={{display:'flex',flexDirection:'column',gap:6,fontSize:12,color:C.t1,fontWeight:600}}>Data di riferimento saldo iniziale<input type="date" data-field="initialDate" value={data.initialDate||''} max={this.today()} onChange={onField} style={{padding:10,background:C.bg0,border:'1px solid '+C.b2,borderRadius:9}}/><span style={{fontSize:11,color:C.t2,fontWeight:400}}>I movimenti a partire da questa data si aggiungono al saldo. Lasciala vuota solo per lo storico precedente.</span></label><label style={{display:'flex', alignItems:'center', justifyContent:'space-between', gap:'12px', padding:'11px 13px', background:C.bg0, border:'1px solid '+C.b2, borderRadius:'10px', cursor:'pointer'}}><span style={{fontSize:'13px', color:C.t0, fontWeight:'600'}}>Conto nel budget<span style={{display:'block', fontSize:'11px', color:C.t2, fontWeight:'500', marginTop:'2px'}}>Disattiva per conti di monitoraggio (investimenti, pensione)</span></span><input type="checkbox" checked={data.onBudget} onChange={onField} data-field="onBudget" style={{width:'18px', height:'18px', accentColor:'#3ecf8e', cursor:'pointer', flexShrink:'0'}} /></label><label style={{display:'flex', alignItems:'center', justifyContent:'space-between', gap:'12px', padding:'11px 13px', background:C.bg0, border:'1px solid '+C.b2, borderRadius:'10px', cursor:'pointer'}}><span style={{fontSize:'13px', color:C.t0, fontWeight:'600'}}>Mostra nei nuovi movimenti<span style={{display:'block', fontSize:'11px', color:C.t2, fontWeight:'500', marginTop:'2px'}}>Disattiva per conti chiusi o da tenere solo nello storico</span></span><input type="checkbox" checked={data.showInNewTransactions!==false} onChange={onField} data-field="showInNewTransactions" style={{width:'18px', height:'18px', accentColor:'#5b8def', cursor:'pointer', flexShrink:'0'}} /></label></React.Fragment>) : null}{/* TRANSACTION FORM */}{(isTransactionModal) ? (<React.Fragment><div style={{display:'flex', gap:'8px', background:C.bg0, border:'1px solid '+C.b2, borderRadius:'10px', padding:'4px'}}><button onClick={setTypeIncome} style={typeBtn.income}>Entrata</button><button onClick={setTypeExpense} style={typeBtn.expense}>Uscita</button><button onClick={setTypeTransfer} style={typeBtn.transfer}>Trasferimento</button></div><div style={{display:'flex', gap:'12px'}}><label style={{flex:'1', display:'flex', flexDirection:'column', gap:'6px', fontSize:'12px', color:C.t1, fontWeight:'600'}}>Data
                <input type="date" value={data.date} onChange={onField} data-field="date" style={{padding:'10px 12px', background:C.bg0, border:'1px solid '+C.b2, borderRadius:'9px', fontSize:'14px'}} /></label><label style={{flex:'1', display:'flex', flexDirection:'column', gap:'6px', fontSize:'12px', color:C.t1, fontWeight:'600'}}>Importo (€)
                <input type="text" inputMode="decimal" value={data.amount} onChange={onField} data-field="amount" placeholder="0,00" style={{padding:'10px 12px', background:C.bg0, border:'1px solid '+C.b2, borderRadius:'9px', fontSize:'14px', fontFamily:'\'JetBrains Mono\',monospace'}} /></label></div><label style={{display:'flex', flexDirection:'column', gap:'6px', fontSize:'12px', color:C.t1, fontWeight:'600'}}>Descrizione
              <input type="text" value={data.description} onChange={onField} data-field="description" placeholder="es. Spesa Esselunga" style={{padding:'10px 12px', background:C.bg0, border:'1px solid '+C.b2, borderRadius:'9px', fontSize:'14px'}} /></label><label style={{display:'flex', flexDirection:'column', gap:'6px', fontSize:'12px', color:C.t1, fontWeight:'600'}}>{accountFieldLabel}
              <select value={data.accountId} onChange={onField} data-field="accountId" style={{padding:'10px 12px', background:C.bg0, border:'1px solid '+C.b2, borderRadius:'9px', fontSize:'14px'}}>{(modalAccountOptions || []).map((opt, optIdx) => (<React.Fragment key={optIdx}><option value={opt.value}>{opt.label}</option></React.Fragment>))}</select></label>{(isTransferModal) ? (<React.Fragment><label style={{display:'flex', flexDirection:'column', gap:'6px', fontSize:'12px', color:C.t1, fontWeight:'600'}}>Conto di destinazione
                <select value={data.toAccountId} onChange={onField} data-field="toAccountId" style={{padding:'10px 12px', background:C.bg0, border:'1px solid '+C.b2, borderRadius:'9px', fontSize:'14px'}}>{(modalAccountOptions || []).map((opt, optIdx) => (<React.Fragment key={optIdx}><option value={opt.value}>{opt.label}</option></React.Fragment>))}</select></label></React.Fragment>) : null}{(showCategoryField) ? (<React.Fragment><label style={{display:'flex', flexDirection:'column', gap:'6px', fontSize:'12px', color:C.t1, fontWeight:'600'}}>Categoria
                <select value={data.categoryId} onChange={onField} data-field="categoryId" style={{padding:'10px 12px', background:C.bg0, border:'1px solid '+C.b2, borderRadius:'9px', fontSize:'14px'}}><option value="">— Nessuna —</option>{(modalCategoryOptions || []).map((opt, optIdx) => (<React.Fragment key={optIdx}><option value={opt.value}>{opt.label}</option></React.Fragment>))}</select></label></React.Fragment>) : null}<div style={{display:'grid',gap:10}}>
  {data.date>this.today()||data.planned||data.wasPlanned?<div style={{padding:10,borderRadius:9,border:'1px solid '+C.b2,background:C.bg1,fontSize:12,color:C.t1}}>{data.planned||data.date>this.today()?'Movimento programmato: non incide sui saldi finché non viene confermato.':'Movimento da registrare al salvataggio.'}
  {data.date<=this.today()?<label style={{display:'flex',alignItems:'center',gap:8,marginTop:9}}><input type="checkbox" checked={!data.planned} onChange={e=>this.onField({target:{dataset:{field:'planned'},type:'checkbox',checked:!e.target.checked}})}/>Conferma come avvenuto</label>:null}</div>:null}
  <button className="fp-outline" type="button" onClick={()=>this.setState({showAdvancedTxn:!this.state.showAdvancedTxn})}>{this.state.showAdvancedTxn?'Meno dettagli':'Altri dettagli · note, stato, ricorrenze'}</button>
  {this.state.showAdvancedTxn?<div style={{display:'grid',gap:12}}><label style={{display:'flex', flexDirection:'column', gap:'6px', fontSize:'12px', color:C.t1, fontWeight:'600'}}>Note
              <input type="text" value={data.notes} onChange={onField} data-field="notes" placeholder="Facoltative" style={{padding:'10px 12px', background:C.bg0, border:'1px solid '+C.b2, borderRadius:'9px', fontSize:'14px'}} /></label><div><div style={{fontSize:'12px', color:C.t1, fontWeight:'600', marginBottom:'6px'}}>Stato liquidazione</div><div style={{display:'flex', gap:'8px', background:C.bg0, border:'1px solid '+C.b2, borderRadius:'10px', padding:'4px'}}><button onClick={setClearedUncleared} style={clearedBtn.uncleared}>Non liquidato</button><button onClick={setClearedCleared} style={clearedBtn.cleared}>Liquidato</button><button onClick={setClearedReconciled} style={clearedBtn.reconciled}>Riconciliato</button></div></div>{this.state.modal.mode==='create'?<label style={{display:'flex',flexDirection:'column',gap:6,fontSize:12,color:C.t1,fontWeight:600}}>Programma ricorrenze mensili<select data-field="repeatMonths" value={data.repeatMonths||'0'} onChange={onField} style={{padding:10,background:C.bg0,border:'1px solid '+C.b2,borderRadius:9}}><option value="0">Nessuna</option><option value="3">Prossimi 3 mesi</option><option value="6">Prossimi 6 mesi</option><option value="12">Prossimi 12 mesi</option></select><span style={{fontWeight:400,fontSize:11}}>Le ricorrenze restano programmate fino alla conferma manuale.</span></label>:null}</div>:null}
</div></React.Fragment>) : null}{/* CATEGORY FORM */}{(isCategoryModal) ? (<React.Fragment><label style={{display:'flex', flexDirection:'column', gap:'6px', fontSize:'12px', color:C.t1, fontWeight:'600'}}>Nome
              <input type="text" value={data.name} onChange={onField} data-field="name" placeholder="es. Spesa alimentare" style={{padding:'10px 12px', background:C.bg0, border:'1px solid '+C.b2, borderRadius:'9px', fontSize:'14px'}} /></label><label style={{display:'flex', flexDirection:'column', gap:'6px', fontSize:'12px', color:C.t1, fontWeight:'600'}}>Tipo
              <select value={data.type} onChange={onField} data-field="type" style={{padding:'10px 12px', background:C.bg0, border:'1px solid '+C.b2, borderRadius:'9px', fontSize:'14px'}}><option value="Expense">Uscita</option><option value="Income">Entrata</option></select></label><label style={{display:'flex', flexDirection:'column', gap:'6px', fontSize:'12px', color:C.t1, fontWeight:'600'}}>Gruppo
              <input type="text" list="fp-groups" value={data.group} onChange={onField} data-field="group" placeholder="es. Obblighi fissi" style={{padding:'10px 12px', background:C.bg0, border:'1px solid '+C.b2, borderRadius:'9px', fontSize:'14px'}} /><datalist id="fp-groups">{(existingGroups || []).map((g, gIdx) => (<React.Fragment key={gIdx}><option value={g}></option></React.Fragment>))}</datalist></label>{(isExpenseCatModal) ? (<React.Fragment><label style={{display:'flex', flexDirection:'column', gap:'6px', fontSize:'12px', color:C.t1, fontWeight:'600'}}>Obiettivo mensile (€)
                <input type="text" inputMode="decimal" value={data.target} onChange={onField} data-field="target" placeholder="Facoltativo—quanto vuoi assegnare ogni mese" style={{padding:'10px 12px', background:C.bg0, border:'1px solid '+C.b2, borderRadius:'9px', fontSize:'14px', fontFamily:'\'JetBrains Mono\',monospace'}} /></label></React.Fragment>) : null}</React.Fragment>) : null}{/* MOVE FORM */}{(isMoveModal) ? (<React.Fragment><div style={{fontSize:'12.5px', color:C.t1, lineHeight:'1.6'}}>Sposta parte del denaro già assegnato a <b style={{color:C.t0}}>{moveFromName}</b> verso un'altra categoria — utile per coprire una categoria dove hai speso troppo questo mese.</div><div style={{padding:'10px 12px', background:C.bg0, border:'1px solid '+C.b2, borderRadius:'9px', display:'flex', justifyContent:'space-between', alignItems:'center'}}><span style={{fontSize:'12.5px', color:C.t1}}>Disponibile in {moveFromName}</span><span style={{fontFamily:'\'JetBrains Mono\',monospace', fontWeight:'600', fontSize:'13.5px'}}>{moveFromAvailText}</span></div><label style={{display:'flex', flexDirection:'column', gap:'6px', fontSize:'12px', color:C.t1, fontWeight:'600'}}>Sposta verso
              <select value={data.toCategoryId} onChange={onField} data-field="toCategoryId" style={{padding:'10px 12px', background:C.bg0, border:'1px solid '+C.b2, borderRadius:'9px', fontSize:'14px'}}><option value="">— Seleziona categoria —</option>{(moveToOptions || []).map((opt, optIdx) => (<React.Fragment key={optIdx}><option value={opt.value}>{opt.label}</option></React.Fragment>))}</select></label><label style={{display:'flex', flexDirection:'column', gap:'6px', fontSize:'12px', color:C.t1, fontWeight:'600'}}>Importo da spostare (€)
              <input type="text" inputMode="decimal" value={data.amount} onChange={onField} data-field="amount" placeholder="0,00" style={{padding:'10px 12px', background:C.bg0, border:'1px solid '+C.b2, borderRadius:'9px', fontSize:'14px', fontFamily:'\'JetBrains Mono\',monospace'}} /></label></React.Fragment>) : null}{/* IMPORT FORM */}{(isImportModal) ? (<React.Fragment><div style={{fontSize:'12.5px', color:C.t1, lineHeight:'1.6'}}>Carica un file <b style={{color:C.t0}}>CSV</b> (separatore <span style={{color:(isLight?'#3d6fd6':'#5b8def'), fontFamily:'\'JetBrains Mono\',monospace'}}>;</span>) oppure incolla i dati qui sotto. Il conto deve corrispondere per nome; le categorie mancanti vengono create.</div><div style={{background:C.bg0, border:'1px solid '+C.b2, borderRadius:'9px', padding:'10px 12px', fontFamily:'\'JetBrains Mono\',monospace', fontSize:'11px', color:C.t2, overflowX:'auto', whiteSpace:'nowrap'}}>Data;Descrizione;Conto;Conto destinazione;Tipo;Categoria;Importo;Note;Stato</div><div style={{display:'flex', gap:'12px', alignItems:'center', flexWrap:'wrap'}}><label style={{display:'inline-flex', alignItems:'center', gap:'7px', padding:'9px 14px', background:C.b1, border:'1px solid '+C.b3, borderRadius:'9px', color:C.t0, fontSize:'13px', fontWeight:'600', cursor:'pointer'}} {...hoverStyle({display:'inline-flex', alignItems:'center', gap:'7px', padding:'9px 14px', background:C.b1, border:'1px solid '+C.b3, borderRadius:'9px', color:C.t0, fontSize:'13px', fontWeight:'600', cursor:'pointer'}, {background:C.b2})}><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M12 16V4" /><polyline points="7 9 12 4 17 9" /><path d="M5 20h14" /></svg>
                Scegli file
                <input type="file" accept=".csv,text/csv" onChange={onImportFile} style={{display:'none'}} /></label><button onClick={onDownloadTemplate} style={{background:'none', border:'none', color:(isLight?'#3d6fd6':'#5b8def'), fontSize:'12.5px', fontWeight:'600', cursor:'pointer', padding:'0'}}>Scarica modello</button>{(importHasFile) ? (<React.Fragment><span style={{fontSize:'12px', color:(isLight?'#0b7d45':'#3ecf8e'), fontWeight:'600'}}>{importFileName}</span></React.Fragment>) : null}</div><textarea value={data.text} onChange={onField} data-field="text" placeholder="01/07/2026;Spesa;Revolut;;Uscita;Spesa alimentare;42,50;;Non liquidato" rows="5" style={{width:'100%', resize:'vertical', padding:'10px 12px', background:C.bg0, border:'1px solid '+C.b2, borderRadius:'9px', fontSize:'12px', color:C.t0, fontFamily:'\'JetBrains Mono\',monospace', lineHeight:'1.5'}}></textarea></React.Fragment>) : null}{/* GROUP FORM */}{(isGroupModal) ? (<React.Fragment><label style={{display:'flex', flexDirection:'column', gap:'6px', fontSize:'12px', color:C.t1, fontWeight:'600'}}>Nome del gruppo
              <input type="text" value={data.name} onChange={onField} data-field="name" placeholder="es. Obblighi fissi" style={{padding:'10px 12px', background:C.bg0, border:'1px solid '+C.b2, borderRadius:'9px', fontSize:'14px'}} /></label><label style={{display:'flex', flexDirection:'column', gap:'6px', fontSize:'12.5px', color:C.t1}}>Macro-gruppo (usato nella Dashboard)<select value={data.macro||''} onChange={onField} data-field="macro" style={{padding:'10px 12px', background:C.bg0, border:'1px solid '+C.b2, borderRadius:'9px', fontSize:'14px', color:C.t0}}><option value="">Da classificare</option>{MACROS.map(m => (<option key={m.key} value={m.key}>{m.label}</option>))}</select></label><div style={{fontSize:'12px', color:C.t2, lineHeight:'1.5'}}>I gruppi organizzano le categorie di uscita nel budget. Rinominando un gruppo, tutte le categorie collegate vengono aggiornate.</div></React.Fragment>) : null}</div><div style={{display:'flex', gap:'10px', justifyContent:'space-between', alignItems:'center', padding:'16px 20px', borderTop:'1px solid '+C.b2}}>{(canDelete) ? (<React.Fragment><button onClick={onModalDelete} style={{padding:'9px 14px', background:'transparent', border:'1px solid '+C.delBorder, borderRadius:'9px', color:(isLight?'#d93025':'#f0616d'), fontSize:'13px', fontWeight:'600', cursor:'pointer'}} {...hoverStyle({padding:'9px 14px', background:'transparent', border:'1px solid '+C.delBorder, borderRadius:'9px', color:(isLight?'#d93025':'#f0616d'), fontSize:'13px', fontWeight:'600', cursor:'pointer'}, {background:'#f0616d', color:'#fff', borderColor:'#f0616d'})}>Elimina</button></React.Fragment>) : null}<div style={{display:'flex', gap:'10px', marginLeft:'auto'}}><button onClick={onClose} style={{padding:'9px 16px', background:C.b1, border:'1px solid '+C.b3, borderRadius:'9px', color:C.t0, fontSize:'13px', fontWeight:'600', cursor:'pointer'}} {...hoverStyle({padding:'9px 16px', background:C.b1, border:'1px solid '+C.b3, borderRadius:'9px', color:C.t0, fontSize:'13px', fontWeight:'600', cursor:'pointer'}, {background:C.b2})}>Annulla</button><button onClick={onSave} style={{padding:'9px 18px', background:'#5b8def', border:'none', borderRadius:'9px', color:'#fff', fontSize:'13px', fontWeight:'600', cursor:'pointer'}} {...hoverStyle({padding:'9px 18px', background:'#5b8def', border:'none', borderRadius:'9px', color:'#fff', fontSize:'13px', fontWeight:'600', cursor:'pointer'}, {background:'#6f9bf2'})}>{saveLabel}</button></div></div></div></div></React.Fragment>) : null}</div></React.Fragment>
    );
  }
}

export default App;

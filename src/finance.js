/**
 * Finanza Personale — motore di calcolo condiviso.
 * Importi persistiti in euro (compatibilità con il database esistente);
 * le somme contabili vengono eseguite in centesimi interi.
 */
export const TYPES = ['Income', 'Expense', 'Transfer'];
export const INVEST_TYPES = { Broker: 1, Crypto: 1, 'Pension Fund': 1 };
export const LIQUID_TYPES = { 'Current Account': 1, Card: 1, Cash: 1, Deposit: 1 };

export function localTodayIso() {
  const d = new Date();
  return [d.getFullYear(), String(d.getMonth() + 1).padStart(2, '0'), String(d.getDate()).padStart(2, '0')].join('-');
}

export function parseAmount(value) {
  if (typeof value === 'number') {
    if (!Number.isFinite(value) || Math.abs(value) > Number.MAX_SAFE_INTEGER / 100) return null;
    return Math.sign(value) * Math.round((Math.abs(value) + Number.EPSILON) * 100) / 100;
  }
  let s = String(value ?? '').trim().replace(/^(?:EUR|€)\s*/i, '').replace(/\s*(?:EUR|€)$/i, '').trim();
  if (!s) return null;
  let normalized;
  if (/^[+-]?\d+(?:[,.]\d{1,2})?$/.test(s)) normalized = s.replace(',', '.');
  else if (/^[+-]?[1-9]\d{0,2}(?:\.\d{3})+(?:,\d{1,2})?$/.test(s)) normalized = s.replace(/\./g, '').replace(',', '.');
  else if (/^[+-]?\d{1,3}(?:,\d{3})+\.\d{1,2}$/.test(s)) normalized = s.replace(/,/g, '');
  else if (/^[+-]?\d{1,3}(?:[ \u00a0\u202f]\d{3})+(?:[,.]\d{1,2})?$/.test(s)) normalized = s.replace(/[ \u00a0\u202f]/g, '').replace(',', '.');
  else if (/^[+-]?[,.]\d{1,2}$/.test(s)) normalized = s.replace(',', '.');
  else return null;
  return parseAmount(Number(normalized));
}
export const cents = v => Math.round((parseAmount(v) ?? 0) * 100);
export const euros = c => c / 100;
export const money = v => euros(cents(v));
export const sumMoney = values => euros(values.reduce((acc, v) => acc + cents(v), 0));

export function parseDate(value, allowItalian = false) {
  const s = String(value ?? '').trim();
  let m = s.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  let y, mo, d;
  if (m) [, y, mo, d] = m;
  else if (allowItalian && (m = s.match(/^(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{2}|\d{4})$/))) {
    [, d, mo, y] = m;
    if (y.length === 2) y = '20' + y;
  } else return '';
  const yy = Number(y), mm = Number(mo), dd = Number(d);
  if (yy < 1900 || yy > 9999 || mm < 1 || mm > 12 || dd < 1 || dd > new Date(yy, mm, 0).getDate()) return '';
  return String(yy).padStart(4, '0') + '-' + String(mm).padStart(2, '0') + '-' + String(dd).padStart(2, '0');
}
export const validMonth = m => /^\d{4}-(0[1-9]|1[0-2])$/.test(String(m)) && Number(String(m).slice(0,4)) >= 1900;
export function monthEnd(m) {
  if (!validMonth(m)) return '';
  const [y, mo] = m.split('-').map(Number);
  return m + '-' + String(new Date(y, mo, 0).getDate()).padStart(2, '0');
}
export function addMonth(m, delta) {
  const [year, month] = m.split('-').map(Number);
  const index = year * 12 + month - 1 + delta;
  return String(Math.floor(index / 12)).padStart(4, '0') + '-' + String(((index % 12) + 12) % 12 + 1).padStart(2, '0');
}
export const asOfMonth = (month, today = localTodayIso()) => {
  const end = monthEnd(month);
  return end && end < today ? end : today;
};
export const isBudgetAccount = a => !!a && a.onBudget !== false;
export const isActual = (t, cutoff) => !!parseDate(t?.date) && !t.planned && t.date <= cutoff && TYPES.includes(t.type) && (parseAmount(t.amount) ?? 0) > 0;
export const categoryKey = (t, categoryMap) => {
  const c = categoryMap.get(t.categoryId);
  return c && c.type === t.type ? c.id : '__none__';
};
export function bookBalance(account, txns, cutoff = localTodayIso()) {
  if (!account || !account.id) return 0;
  if (account.initialDate && account.initialDate > cutoff) return 0;
  let amount = cents(account.initialBalance);
  for (const t of txns) {
    if (!isActual(t, cutoff) || (account.initialDate && t.date < account.initialDate)) continue;
    const a = cents(t.amount);
    if ((t.type === 'Expense' || t.type === 'Transfer') && t.accountId === account.id) amount -= a;
    if (t.type === 'Income' && t.accountId === account.id) amount += a;
    if (t.type === 'Transfer' && t.toAccountId === account.id) amount += a;
  }
  return euros(amount);
}
export function valuationDate(v, today = localTodayIso()) {
  if (parseDate(v.date)) return v.date;
  // Dati precedenti senza giorno: fine mese; per il mese in corso
  // si mantiene la precedente convenzione (valore indicativo odierno).
  return validMonth(v.month) ? asOfMonth(v.month, today) : '';
}
export function lastValuation(account, valuations, cutoff, today = localTodayIso()) {
  const eligible = valuations.filter(v => v.accountId === account.id && validMonth(v.month) && v.month <= cutoff.slice(0,7) && valuationDate(v, today) && valuationDate(v, today) <= cutoff && (!account.initialDate || valuationDate(v, today) >= account.initialDate));
  return eligible.sort((a,b) => valuationDate(a,today).localeCompare(valuationDate(b,today))).at(-1) || null;
}
export function accountValue(account, txns, valuations, cutoff = localTodayIso(), today = localTodayIso()) {
  const book = bookBalance(account, txns, cutoff);
  if (!account || !INVEST_TYPES[account.type]) return book;
  const last = lastValuation(account, valuations, cutoff, today);
  if (!last) return book;
  return sumMoney([last.value, book, -bookBalance(account, txns, valuationDate(last, today))]);
}
export function budgetMovementCategory(t, accountMap, categoryMap, historicalIds = new Set()) {
  const c = categoryMap.get(t.categoryId);
  // Solo movimenti che consumano fondi di un conto incluso nel budget.
  if (!isBudgetAccount(accountMap.get(t.accountId))) return '';
  const id=c?.type==='Expense'?c.id:historicalIds.has(t.categoryId)?t.categoryId:'__none__';
  if (t.type === 'Expense') return id;
  if (t.type === 'Transfer' && accountMap.has(t.toAccountId) && !isBudgetAccount(accountMap.get(t.toAccountId))) {
    return id;
  }
  return '';
}
export function buildIndex(txns, categories, accounts, cutoff = localTodayIso(), historicalIds = new Set()) {
  const expC = {}, incC = {}, incCatC = {}, budgetC = {}, byMonth = {};
  const catMap = new Map(categories.map(c => [c.id,c]));
  const accMap = new Map(accounts.map(a => [a.id,a]));
  // Oggetti senza prototype: gli ID storici provengono da dati utente.
  const add = (o,k,v) => { o[k] = (Object.hasOwn(o,k) ? o[k] : 0) + v; };
  const bucket = (o,m) => o[m] || (o[m] = Object.create(null));
  for (const t of txns) {
    if (!isActual(t, cutoff)) continue;
    const mo = t.date.slice(0,7), a = cents(t.amount);
    (byMonth[mo] || (byMonth[mo] = [])).push(t);
    if (t.type === 'Expense') add(bucket(expC, mo), categoryKey(t, catMap), a);
    else if (t.type === 'Income') {
      add(incC, mo, a);
      add(bucket(incCatC, mo), categoryKey(t, catMap), a);
    }
    const id = budgetMovementCategory(t, accMap, catMap, historicalIds);
    if (id) add(bucket(budgetC, mo), id, a);
  }
  const convert = o => Object.fromEntries(Object.entries(o).map(([m, v]) => [m, Object.fromEntries(Object.entries(v).map(([id,c]) => [id,euros(c)]))]));
  return { exp:convert(expC), inc:Object.fromEntries(Object.entries(incC).map(([m,c])=>[m,euros(c)])), incCat:convert(incCatC), budgetExp:convert(budgetC), byMonth };
}
export function buildBudgetLedger(accounts, categories, txns, budgets, cutoff = localTodayIso()) {
  const activeExpenseIds=new Set(categories.filter(c=>c.type==='Expense').map(c=>c.id));
  // Un ID rimosso può essere ancora presente nelle assegnazioni: per il
  // consuntivo rimane senza categoria, ma nel budget le sue spese storiche
  // devono consumare le somme assegnate. Non si liberano fondi automaticamente.
  const historicalIds=new Set(budgets.filter(b=>b.categoryId&&b.categoryId!=='__none__'&&validMonth(b.month)&&!activeExpenseIds.has(b.categoryId)).map(b=>b.categoryId));
  const index = buildIndex(txns, categories, accounts, cutoff, historicalIds);
  const byCategory = new Map(), assigned = new Map();
  const entry = (id, m) => {
    if (!byCategory.has(id)) byCategory.set(id,new Map());
    const mm = byCategory.get(id);
    if (!mm.has(m)) mm.set(m,{ assigned:0, spent:0 });
    return mm.get(m);
  };
  const ids = new Set(categories.filter(c => c.type === 'Expense').map(c=>c.id));
  for (const b of budgets) {
    if (!b.categoryId || !validMonth(b.month)) continue;
    ids.add(b.categoryId); // conserviamo anche fondi di categorie storiche o rimosse
    entry(b.categoryId,b.month).assigned = cents(b.assigned);
    assigned.set(b.categoryId+'|'+b.month, cents(b.assigned));
  }
  for (const [m, rows] of Object.entries(index.budgetExp)) {
    for (const [id, value] of Object.entries(rows)) entry(id,m).spent = cents(value);
  }
  const at = (id, month) => {
    const mm = byCategory.get(id) || new Map();
    let carry = 0, currentAssigned = 0, currentSpent = 0;
    for (const m of [...mm.keys()].sort()) {
      if (m > month) break;
      const r = mm.get(m);
      if (m === month) { currentAssigned = r.assigned; currentSpent = r.spent; }
      else carry = Math.max(0, carry + r.assigned - r.spent);
    }
    return { carry:euros(carry), assigned:euros(currentAssigned), spent:euros(currentSpent), available:euros(carry + currentAssigned - currentSpent) };
  };
  const cash = accountList => sumMoney(accountList.filter(isBudgetAccount).map(a => bookBalance(a,txns,cutoff)));
  const allocated = month => sumMoney([...ids].map(id => Math.max(0,at(id,month).available)));
  const ready = month => sumMoney([cash(accounts), -allocated(month)]);
  return { at, ids:[...ids], historicalIds, cash:cash(accounts), allocated, ready, index };
}
export function parseCsv(text) {
  const src = String(text ?? '').replace(/^\uFEFF/, '');
  const first=src.split(/\r?\n/,1)[0]||'';
  const counts={';':0,',':0,'\t':0};let inQuote=false;
  for(const ch of first){if(ch==='"')inQuote=!inQuote;else if(!inQuote&&Object.hasOwn(counts,ch))counts[ch]++;}
  const delim=Object.keys(counts).sort((a,b)=>counts[b]-counts[a])[0];
  const rows = []; let row = [], cell = '', quoted = false;
  const pushCell = () => { row.push(cell.trim()); cell=''; };
  const pushRow = () => { pushCell(); if (row.some(Boolean)) rows.push(row); row=[]; };
  for (let i=0;i<src.length;i++) {
    const ch=src[i];
    if (quoted) {
      if (ch === '"' && src[i+1] === '"') { cell += '"'; i++; }
      else if (ch === '"') quoted = false;
      else cell += ch;
    } else if (ch === '"' && !cell.trim()) quoted=true;
    else if (ch === delim) pushCell();
    else if (ch === '\n' || ch === '\r') { if (ch === '\r' && src[i+1] === '\n') i++; pushRow(); }
    else cell += ch;
  }
  if (quoted) throw new Error('CSV non valido: virgolette non chiuse.');
  if (cell || row.length) pushRow();
  return rows;
}
export function transactionFingerprint(t) {
  return JSON.stringify([t.date,t.accountId,t.type,t.type==='Transfer'?t.toAccountId||'':'',cents(t.amount),String(t.description||'').trim().toLocaleLowerCase('it-IT').replace(/\s+/g,' ')]);
}
export function estimateCoverage(liquid, monthlyExpenses) {
  const vals = monthlyExpenses.filter(x => Number.isFinite(x) && x >= 0);
  const total = sumMoney(vals);
  return total > 0 && vals.length ? Math.max(0, liquid) / (total / vals.length) : null;
}
export function validateBackup(raw) {
  const db = raw?.format === 'finanza-personale-backup' ? raw.data : raw;
  if (raw?.format === 'finanza-personale-backup' && raw.version !== 1) throw new Error('Versione del backup non supportata.');
  if (!db || typeof db !== 'object' || Array.isArray(db)) throw new Error('Il backup non contiene un archivio valido.');
  const required = ['Accounts','Transactions','Categories','Groups','Budgets','Settings'];
  for (const key of required) if (!Array.isArray(db[key])) throw new Error('Manca la tabella ' + key + '.');
  for (const key of ['CategoryNotes','Valuations','Recurring']) if (db[key] != null && !Array.isArray(db[key])) throw new Error('Tabella non valida: ' + key + '.');
  for (const key of [...required,'CategoryNotes','Valuations','Recurring']) {
    const rows = db[key] || []; const ids=new Set();
    for (const r of rows) {
      if (!r || typeof r.id !== 'string' || !r.id || ids.has(r.id)) throw new Error('Identificatore mancante o duplicato in ' + key + '.');
      ids.add(r.id);
    }
  }
  // Il backup deve poter ripristinare anche dati storici già presenti: eventuali
  // riferimenti mancanti vengono segnalati dall'app, non cancellati nel ripristino.
  for (const a of db.Accounts) if (parseAmount(a.initialBalance ?? 0)===null) throw new Error('Saldo iniziale non valido: '+a.name);
  for (const t of db.Transactions) if (t.date!=null&&typeof t.date!=='string' || t.amount!=null&&!['number','string'].includes(typeof t.amount)) throw new Error('Struttura del movimento non valida: '+(t.description||t.id));
  for (const b of db.Budgets) if (!validMonth(b.month) || parseAmount(b.assigned)===null) throw new Error('Assegnazione non valida.');
  for (const v of db.Valuations||[]) if (!validMonth(v.month) || parseAmount(v.value)===null || parseAmount(v.value)<0) throw new Error('Valutazione non valida.');
  return JSON.parse(JSON.stringify(db));
}

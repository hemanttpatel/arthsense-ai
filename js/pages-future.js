// =========================================================================
// ArthSense AI — Futuristic Intelligence Modules
// Voice Command, UPI/Bank SMS Parser, Tax Optimizer, Wealth Time Machine,
// Subscription Killer & Split-Bill UPI Settle
// =========================================================================

const SAMPLE_BANK_SMS = [
  {
    label: 'HDFC UPI Debit',
    text: 'INR 840.00 debited from A/c XX4821 on 11-12-26 to VPA swiggy@axisbank via UPI Ref 63451982. Avl Bal INR 1,44,160.'
  },
  {
    label: 'SBI Card Spend',
    text: 'Rs 3,499.00 spent on SBI Credit Card ending 7104 at AMAZON INDIA on 10/12/2026. Not you? Call 1800111109.'
  },
  {
    label: 'Freelance Credit',
    text: 'Acct XX4821 credited with INR 18,500.00 on 11-12-26 from STUDIO CRAFT DESIGN via IMPS Ref 992014.'
  }
];

function inferCategoryClient(text, txType) {
  if (txType === 'income') return 'Income';
  const low = String(text || '').toLowerCase();
  const map = {
    Food: ['swiggy', 'zomato', 'zepto', 'blinkit', 'bigbasket', 'cafe', 'coffee', 'dinner', 'lunch', 'food', 'chai'],
    Transport: ['uber', 'ola', 'rapido', 'metro', 'irctc', 'petrol', 'fuel', 'cab'],
    Shopping: ['amazon', 'flipkart', 'myntra', 'croma', 'apple', 'nike', 'shopping', 'laptop', 'phone'],
    Utilities: ['bescom', 'airtel', 'jio', 'act', 'electricity', 'broadband', 'recharge', 'wifi', 'bill'],
    Entertainment: ['netflix', 'spotify', 'prime', 'hotstar', 'youtube', 'pvr', 'movie'],
    Healthcare: ['apollo', 'pharmeasy', '1mg', 'hospital', 'pharmacy', 'doctor', 'dental'],
    Education: ['udemy', 'coursera', 'book', 'tuition', 'course'],
    Housing: ['rent', 'maintenance', 'society', 'flat']
  };
  for (const [cat, kws] of Object.entries(map)) {
    if (kws.some(k => low.includes(k))) return cat;
  }
  return 'Other';
}

function parseIndianSmsClient(rawText) {
  const raw = String(rawText || '').trim();
  const low = raw.toLowerCase();
  if (!raw) return null;

  const amtMatch = raw.match(/(?:rs\.?|inr|₹)\s*([0-9,]+(?:\.[0-9]{1,2})?)/i) || raw.match(/\b([0-9]{2,7}(?:,[0-9]{2,3})*(?:\.[0-9]{1,2})?)\b/);
  const amount = amtMatch ? Number(amtMatch[1].replace(/,/g, '')) : 0;
  const isCredit = /(credited|received|refund|deposited|cashback)/i.test(low) && !/(debited|spent|paid)/i.test(low);
  const type = isCredit ? 'income' : 'expense';

  let paymentMode = 'UPI';
  if (/credit card|cc |card ending/i.test(low)) paymentMode = 'Credit Card';
  else if (/debit card|atm/i.test(low)) paymentMode = 'Debit Card';
  else if (/neft|imps|rtgs|netbanking/i.test(low)) paymentMode = 'NetBanking';

  const merchMatch = raw.match(/(?:to|at|towards|from|vpa\s+)([A-Za-z0-9][A-Za-z0-9\s&.\-_]{1,36}?)(?:\s+(?:on|via|ref|upi|avl|bal|$))/i);
  const merchant = merchMatch ? merchMatch[1].replace(/[.:-]+$/, '').trim() : (isCredit ? 'Bank Credit' : 'UPI Merchant');
  const category = inferCategoryClient(`${raw} ${merchant}`, type);
  const today = new Date().toISOString().slice(0, 10);

  return {
    amount: Math.round(amount * 100) / 100,
    type,
    category,
    paymentMode,
    description: `${merchant} (${paymentMode})`.slice(0, 100),
    date: today
  };
}

function applySmsSample(idx, targetInputId) {
  const sample = SAMPLE_BANK_SMS[idx];
  const el = document.getElementById(targetInputId);
  if (sample && el) el.value = sample.text;
}

async function parseQuickAddSms() {
  const txt = document.getElementById('qaSmsInput')?.value.trim();
  if (!txt) {
    showToast('Paste a bank or UPI SMS first', 'warning');
    return;
  }
  let parsed = null;
  if (window.ArthAPI && window.ArthAPI.isBackendAvailable()) {
    try {
      const res = await window.ArthAPI.parseSms(txt);
      if (res && res.parsed) parsed = res.parsed;
    } catch (e) {}
  }
  if (!parsed) parsed = parseIndianSmsClient(txt);
  if (!parsed || parsed.amount <= 0) {
    showToast('Could not detect INR amount in SMS', 'error');
    return;
  }
  document.getElementById('qaType').value = parsed.type;
  document.getElementById('qaCat').value = parsed.category;
  document.getElementById('qaDesc').value = parsed.description;
  document.getElementById('qaAmt').value = parsed.amount;
  if (document.getElementById('qaMode')) document.getElementById('qaMode').value = parsed.paymentMode;
  if (document.getElementById('qaDate')) document.getElementById('qaDate').value = parsed.date;
  showToast(`Parsed ${formatINR(parsed.amount)} (${parsed.category}) — review & save!`, 'success');
}

async function parseAndLogLedgerSms() {
  const txtEl = document.getElementById('ledgerSmsInput');
  const txt = txtEl?.value.trim();
  if (!txt) {
    showToast('Paste an SMS message first', 'warning');
    return;
  }
  let parsed = null;
  if (window.ArthAPI && window.ArthAPI.isBackendAvailable()) {
    try {
      const res = await window.ArthAPI.parseSms(txt);
      if (res && res.parsed) parsed = res.parsed;
    } catch (e) {}
  }
  if (!parsed) parsed = parseIndianSmsClient(txt);
  if (!parsed || parsed.amount <= 0) {
    showToast('No valid INR amount found in SMS', 'error');
    return;
  }

  let createdTx = { id: 'sms' + Date.now(), ...parsed };
  if (window.ArthAPI && window.ArthAPI.isBackendAvailable()) {
    try {
      const res = await window.ArthAPI.createTx(createdTx);
      if (res && res.transaction) createdTx = res.transaction;
    } catch (err) {
      showToast(err.message || 'Could not log SMS transaction', 'error');
      return;
    }
  }
  state.transactions.unshift(createdTx);
  state.profile.existingSavings = createdTx.type === 'income'
    ? state.profile.existingSavings + createdTx.amount
    : Math.max(0, state.profile.existingSavings - createdTx.amount);
  saveState();
  updateAlertBadges();
  if (txtEl) txtEl.value = '';
  renderTransactions();
  showToast(`Logged ${formatINR(createdTx.amount)} from SMS`, 'success');
}

// -------------------------------------------------------------------------
// 1. VOICE-FIRST HINGLISH MONEY COMMAND (MIC-TO-LEDGER)
// -------------------------------------------------------------------------
let _activeRecognition = null;

function openVoiceCommandModal() {
  const modal = document.getElementById('voiceCmdModal');
  if (!modal) return;
  const inp = document.getElementById('voiceCmdInput');
  const status = document.getElementById('voiceStatusText');
  if (inp) inp.value = '';
  if (status) status.textContent = 'Speak in English/Hinglish or type a command below.';
  modal.classList.remove('hidden');
  modal.classList.add('flex');
  if (window.lucide) lucide.createIcons();
  setTimeout(() => { if (inp) inp.focus(); }, 40);
}

function closeVoiceCommandModal() {
  if (_activeRecognition) {
    try { _activeRecognition.stop(); } catch (e) {}
    _activeRecognition = null;
  }
  const modal = document.getElementById('voiceCmdModal');
  if (modal) {
    modal.classList.add('hidden');
    modal.classList.remove('flex');
  }
}

function startVoiceSpeechRecognition() {
  const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
  const status = document.getElementById('voiceStatusText');
  const inp = document.getElementById('voiceCmdInput');
  if (!SpeechRec) {
    if (status) status.textContent = 'Browser mic unavailable — type your command below and click Execute.';
    showToast('Speech API unavailable in this browser; type command below', 'info');
    return;
  }
  try {
    _activeRecognition = new SpeechRec();
    _activeRecognition.lang = state.assistantLang === 'hi' ? 'hi-IN' : 'en-IN';
    _activeRecognition.interimResults = true;
    _activeRecognition.maxAlternatives = 1;
    if (status) status.textContent = 'Listening... Say e.g. "Add 450 Zomato dinner"';
    _activeRecognition.onresult = ev => {
      const transcript = Array.from(ev.results).map(r => r[0].transcript).join(' ');
      if (inp) inp.value = transcript;
      if (ev.results[0].isFinal) {
        if (status) status.textContent = `Heard: "${transcript}" — executing...`;
        runVoiceCommand(transcript);
      }
    };
    _activeRecognition.onerror = () => {
      if (status) status.textContent = 'Could not capture audio — try typing a command below.';
    };
    _activeRecognition.start();
  } catch (e) {
    if (status) status.textContent = 'Mic permission blocked — type a command below.';
  }
}

function parseVoiceCommandClient(rawText) {
  const raw = String(rawText || '').trim();
  const low = raw.toLowerCase();
  if (!raw) return { intent: 'unknown' };

  const navTargets = {
    'tax-optimizer': ['tax', 'regime', '80c'],
    'wealth-timemachine': ['time machine', 'fire', 'retire'],
    'subscription-killer': ['subscription', 'ott', 'netflix'],
    'split-bill': ['split', 'roommate'],
    'crisis-radar': ['crisis', 'risk', 'radar'],
    'decision-replay': ['laptop', 'afford', 'buy'],
    overview: ['overview', 'dashboard']
  };
  if (/(open |show |go to |dikhao|kholo)/i.test(low)) {
    for (const [page, keys] of Object.entries(navTargets)) {
      if (keys.some(k => low.includes(k))) {
        return { intent: 'navigate', page, message: `Opening ${page.replace('-', ' ')}` };
      }
    }
  }
  if (/can i afford|afford/i.test(low)) {
    return { intent: 'copilot', question: raw, message: 'Routing to AI Financial Copilot' };
  }

  const normalized = low.replace(/(\d+(?:\.\d+)?)\s*k\b/g, (_, n) => String(Math.round(Number(n) * 1000)));
  const amtM = normalized.match(/([0-9,]+(?:\.[0-9]{1,2})?)/);
  const amount = amtM ? Number(amtM[1].replace(/,/g, '')) : 0;
  if (amount <= 0) return { intent: 'copilot', question: raw };

  const isIncome = /(received|income|salary|earned|bonus|refund|credit|mila|aaya)/i.test(low);
  const type = isIncome ? 'income' : 'expense';
  const paymentMode = /cash/i.test(low) ? 'Cash' : (/card/i.test(low) ? 'Credit Card' : (/netbanking|bank/i.test(low) ? 'NetBanking' : 'UPI'));
  const desc = raw
    .replace(/\b(add|log|spent|paid|received|income|expense|rs\.?|inr|rupees|via|upi|cash|card|today|aaj|ka|ke|ki)\b|₹|[0-9,]+(?:\.[0-9]+)?k?/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim() || (isIncome ? 'Voice Income' : 'Voice Expense');

  return {
    intent: 'add_tx',
    transaction: {
      description: desc.charAt(0).toUpperCase() + desc.slice(1),
      amount: Math.round(amount * 100) / 100,
      type,
      category: inferCategoryClient(raw, type),
      paymentMode,
      date: new Date().toISOString().slice(0, 10)
    }
  };
}

async function runVoiceCommand(overrideText) {
  const raw = String(overrideText ?? document.getElementById('voiceCmdInput')?.value ?? '').trim();
  if (!raw) return;

  let res = null;
  if (window.ArthAPI && window.ArthAPI.isBackendAvailable()) {
    try {
      res = await window.ArthAPI.parseVoice(raw);
    } catch (e) {}
  }
  if (!res) res = parseVoiceCommandClient(raw);

  if (res.intent === 'navigate' && res.page) {
    closeVoiceCommandModal();
    navigateTo(res.page);
    showToast(res.message || 'Navigated via Voice AI', 'info');
    return;
  }

  if (res.intent === 'add_tx' && res.transaction) {
    let tx = { id: 'voice' + Date.now(), ...res.transaction };
    if (window.ArthAPI && window.ArthAPI.isBackendAvailable()) {
      try {
        const created = await window.ArthAPI.createTx(tx);
        if (created && created.transaction) tx = created.transaction;
      } catch (err) {
        showToast(err.message || 'Could not log voice transaction', 'error');
        return;
      }
    }
    state.transactions.unshift(tx);
    state.profile.existingSavings = tx.type === 'income'
      ? state.profile.existingSavings + tx.amount
      : Math.max(0, state.profile.existingSavings - tx.amount);
    saveState();
    updateAlertBadges();
    closeVoiceCommandModal();
    navigateTo(currentPage, false);
    showToast(`Voice logged: ${tx.description} (${formatINR(tx.amount)})`, 'success');
    return;
  }

  closeVoiceCommandModal();
  navigateTo('assistant');
  if (typeof dispatchCopilotQuery === 'function') {
    dispatchCopilotQuery(res.question || raw);
  }
}

// -------------------------------------------------------------------------
// 2. INDIAN TAX REGIME OPTIMIZER (OLD VS NEW FY 2026-27)
// -------------------------------------------------------------------------
function computeTaxComparisonClient(annualIncome, ded) {
  const calcSlabs = (taxable, slabs) => {
    let rem = taxable;
    let tax = 0;
    for (const [w, r] of slabs) {
      if (rem <= 0) break;
      const chunk = Math.min(rem, w);
      tax += chunk * r;
      rem -= chunk;
    }
    return tax;
  };
  const inc = Math.max(0, Number(annualIncome) || 0);
  const s80c = Math.min(150000, Math.max(0, Number(ded.sec80c) || 0));
  const s80d = Math.min(75000, Math.max(0, Number(ded.sec80d) || 0));
  const nps = Math.min(50000, Math.max(0, Number(ded.nps) || 0));
  const hra = Math.max(0, Number(ded.hra) || 0);

  const newStd = Math.min(75000, inc);
  const newTaxable = Math.max(0, inc - newStd);
  let newBase = calcSlabs(newTaxable, [[400000, 0], [400000, 0.05], [400000, 0.1], [400000, 0.15], [400000, 0.2], [400000, 0.25], [Infinity, 0.3]]);
  if (newTaxable <= 1200000) newBase = 0;
  const newTax = Math.round(newBase * 1.04);

  const oldStd = Math.min(50000, inc);
  const totalOldDed = oldStd + s80c + s80d + nps + hra;
  const oldTaxable = Math.max(0, inc - totalOldDed);
  let oldBase = calcSlabs(oldTaxable, [[250000, 0], [250000, 0.05], [500000, 0.2], [Infinity, 0.3]]);
  if (oldTaxable <= 500000) oldBase = 0;
  const oldTax = Math.round(oldBase * 1.04);

  const recommended = newTax <= oldTax ? 'New Regime' : 'Old Regime';
  return {
    annualIncome: Math.round(inc),
    newRegime: { taxableIncome: Math.round(newTaxable), stdDeduction: Math.round(newStd), totalTax: newTax, effectivePct: Number(((newTax / Math.max(1, inc)) * 100).toFixed(1)) },
    oldRegime: { taxableIncome: Math.round(oldTaxable), totalDeductions: Math.round(totalOldDed), totalTax: oldTax, effectivePct: Number(((oldTax / Math.max(1, inc)) * 100).toFixed(1)) },
    recommended,
    taxSavings: Math.abs(oldTax - newTax),
    unusedRoom: { sec80c: Math.max(0, 150000 - s80c), nps: Math.max(0, 50000 - nps) }
  };
}

function renderTaxOptimizer() {
  const tp = state.taxProfile || { sec80c: 85000, sec80d: 25000, nps: 0, hra: 120000 };
  const annualIncome = (tp.annualIncome ?? (state.profile.monthlyIncome * 12));
  const res = computeTaxComparisonClient(annualIncome, tp);

  document.getElementById('mainContent').innerHTML = `
    <div class="card scroll-reveal p-5 border-cyan-500/30 flex flex-wrap items-center justify-between gap-4">
      <div>
        <span class="text-[11px] font-bold uppercase tracking-wider text-cyan-400">Indian Income Tax Regime Optimizer (FY 2026–27)</span>
        <h2 class="text-xl sm:text-2xl font-bold text-white mt-1">Recommended: <span class="text-teal-400">${res.recommended}</span></h2>
        <p class="text-xs text-slate-400 mt-0.5">Saves <strong class="font-mono-inr text-white">${formatINR(res.taxSavings)}/yr</strong> vs the alternative regime (deterministic slab estimate).</p>
      </div>
      <div class="px-4 py-2.5 rounded-xl bg-teal-500/15 border border-teal-500/30 text-right">
        <span class="text-[10px] uppercase text-teal-300 font-semibold block">Estimated Tax Saved</span>
        <strong class="font-mono-inr text-xl text-teal-400">${formatINR(res.taxSavings)}</strong>
      </div>
    </div>

    <div class="grid grid-cols-1 lg:grid-cols-12 gap-5">
      <div class="lg:col-span-5 card scroll-reveal p-5 space-y-3.5">
        <h3 class="text-sm font-semibold text-white">Annual Income &amp; Chapter VI-A Inputs</h3>
        <div>
          <label class="text-xs text-slate-400 block mb-1">Gross Annual Income (₹)</label>
          <input type="number" min="0" step="25000" value="${annualIncome}" oninput="state.taxProfile.annualIncome=Number(this.value)||0; saveState(); renderTaxOptimizer();" class="w-full px-3 py-2 rounded-xl bg-[#0B1224] border border-slate-700 text-sm text-white font-mono-inr" />
        </div>
        <div class="grid grid-cols-2 gap-3">
          <div>
            <label class="text-xs text-slate-400 block mb-1">80C (EPF/ELSS, max ₹1.5L)</label>
            <input type="number" min="0" max="150000" step="5000" value="${tp.sec80c}" oninput="state.taxProfile.sec80c=Number(this.value)||0; saveState(); renderTaxOptimizer();" class="w-full px-3 py-2 rounded-xl bg-[#0B1224] border border-slate-700 text-sm text-white font-mono-inr" />
          </div>
          <div>
            <label class="text-xs text-slate-400 block mb-1">80D Health Insurance (₹)</label>
            <input type="number" min="0" max="75000" step="2500" value="${tp.sec80d}" oninput="state.taxProfile.sec80d=Number(this.value)||0; saveState(); renderTaxOptimizer();" class="w-full px-3 py-2 rounded-xl bg-[#0B1224] border border-slate-700 text-sm text-white font-mono-inr" />
          </div>
          <div>
            <label class="text-xs text-slate-400 block mb-1">NPS 80CCD(1B) (max ₹50k)</label>
            <input type="number" min="0" max="50000" step="5000" value="${tp.nps}" oninput="state.taxProfile.nps=Number(this.value)||0; saveState(); renderTaxOptimizer();" class="w-full px-3 py-2 rounded-xl bg-[#0B1224] border border-slate-700 text-sm text-white font-mono-inr" />
          </div>
          <div>
            <label class="text-xs text-slate-400 block mb-1">HRA Exemption (₹)</label>
            <input type="number" min="0" step="5000" value="${tp.hra}" oninput="state.taxProfile.hra=Number(this.value)||0; saveState(); renderTaxOptimizer();" class="w-full px-3 py-2 rounded-xl bg-[#0B1224] border border-slate-700 text-sm text-white font-mono-inr" />
          </div>
        </div>
        <div class="p-3 rounded-xl bg-[#0B1224] border border-slate-800 text-xs space-y-1">
          <p class="text-slate-300 font-semibold">Tax-Saving Room Before Mar 31:</p>
          <p class="text-slate-400">• Section 80C remaining: <strong class="font-mono-inr text-cyan-400">${formatINR(res.unusedRoom.sec80c)}</strong></p>
          <p class="text-slate-400">• Additional NPS 80CCD(1B): <strong class="font-mono-inr text-teal-400">${formatINR(res.unusedRoom.nps)}</strong></p>
        </div>
      </div>

      <div class="lg:col-span-7 space-y-4">
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div class="card scroll-reveal p-4 ${res.recommended === 'New Regime' ? 'border-teal-500/50' : ''}">
            <div class="flex justify-between items-center text-xs"><span class="font-semibold text-white">New Tax Regime</span><span class="px-2 py-0.5 rounded bg-blue-500/15 text-blue-400">${res.newRegime.effectivePct}% eff.</span></div>
            <p class="font-mono-inr text-2xl font-bold text-white mt-2">${formatINR(res.newRegime.totalTax)}</p>
            <p class="text-xs text-slate-400 mt-1">Taxable after ₹75k std ded: <span class="font-mono-inr">${formatINR(res.newRegime.taxableIncome)}</span></p>
          </div>
          <div class="card scroll-reveal p-4 ${res.recommended === 'Old Regime' ? 'border-teal-500/50' : ''}">
            <div class="flex justify-between items-center text-xs"><span class="font-semibold text-white">Old Tax Regime</span><span class="px-2 py-0.5 rounded bg-cyan-500/15 text-cyan-400">${res.oldRegime.effectivePct}% eff.</span></div>
            <p class="font-mono-inr text-2xl font-bold text-white mt-2">${formatINR(res.oldRegime.totalTax)}</p>
            <p class="text-xs text-slate-400 mt-1">Total deductions claimed: <span class="font-mono-inr">${formatINR(res.oldRegime.totalDeductions)}</span></p>
          </div>
        </div>
        <div class="card scroll-reveal p-5">
          <h3 class="text-sm font-semibold text-white mb-3">Annual Tax &amp; Take-Home Comparison</h3>
          <div class="h-56"><canvas id="chartTaxCompare"></canvas></div>
        </div>
      </div>
    </div>
  `;
  if (window.lucide) lucide.createIcons();
  if (typeof destroyCharts === 'function') destroyCharts();

  charts.tax = new Chart(document.getElementById('chartTaxCompare'), {
    type: 'bar',
    data: {
      labels: ['New Regime', 'Old Regime'],
      datasets: [
        { label: 'Take-Home After Tax (₹)', data: [res.annualIncome - res.newRegime.totalTax, res.annualIncome - res.oldRegime.totalTax], backgroundColor: '#14B8A6', borderRadius: 6 },
        { label: 'Estimated Tax + Cess (₹)', data: [res.newRegime.totalTax, res.oldRegime.totalTax], backgroundColor: '#F59E0B', borderRadius: 6 }
      ]
    },
    options: baseChartOptions(true)
  });
  if (typeof observeScrollReveal === 'function') observeScrollReveal();
}

// -------------------------------------------------------------------------
// 3. WEALTH & FIRE TIME MACHINE (2027 -> 2045)
// -------------------------------------------------------------------------
function renderWealthTimeMachine() {
  const m = computeCoreMetrics();
  const tm = state.timeMachine || { horizonYears: 15, stepUpPct: 10, carPurchase: true, homePurchase: true, sabbatical: false };
  const years = Number(tm.horizonYears) || 15;
  const stepUp = (Number(tm.stepUpPct) || 0) / 100;
  const currentAge = 27;

  const labels = [];
  const nominalSeries = [];
  const realSeries = [];
  let wealth = m.totalBalance;
  let annualContrib = Math.max(0, m.monthlySurplus * 12);
  let fireYear = null;
  const annualExpBase = m.monthlyExpenses * 12;

  for (let y = 0; y <= years; y++) {
    const calYear = 2026 + y;
    labels.push(String(calYear));
    if (y > 0) {
      wealth = wealth * 1.11 + annualContrib;
      if (tm.carPurchase && y === 2) wealth -= 800000;
      if (tm.homePurchase && y === 4) wealth -= 1800000;
      if (tm.sabbatical && y === 5) wealth -= annualExpBase * 0.5;
      annualContrib *= (1 + stepUp);
    }
    const realWealth = wealth / Math.pow(1.06, y);
    const fireTarget = annualExpBase * Math.pow(1.06, y) * 25;
    if (!fireYear && wealth >= fireTarget) fireYear = calYear;
    nominalSeries.push(Math.round(wealth));
    realSeries.push(Math.round(realWealth));
  }

  document.getElementById('mainContent').innerHTML = `
    <div class="grid grid-cols-1 sm:grid-cols-3 gap-4">
      <div class="card scroll-reveal p-4"><span class="text-xs text-slate-400">Projected ${2026 + years} Corpus</span><p class="font-mono-inr text-2xl font-bold text-teal-400 mt-1">${formatINR(nominalSeries[nominalSeries.length - 1])}</p></div>
      <div class="card scroll-reveal p-4"><span class="text-xs text-slate-400">Today's Purchasing Power (6% Infl.)</span><p class="font-mono-inr text-2xl font-bold text-cyan-400 mt-1">${formatINR(realSeries[realSeries.length - 1])}</p></div>
      <div class="card scroll-reveal p-4"><span class="text-xs text-slate-400">Estimated FIRE Freedom</span><p class="font-mono-inr text-2xl font-bold text-white mt-1">${fireYear ? `${fireYear} (Age ${currentAge + (fireYear - 2026)})` : `Beyond ${2026 + years}`}</p></div>
    </div>

    <div class="grid grid-cols-1 lg:grid-cols-12 gap-5">
      <div class="lg:col-span-4 card scroll-reveal p-5 space-y-4">
        <h3 class="text-sm font-semibold text-white">Timeline &amp; Life Milestones</h3>
        <div>
          <div class="flex justify-between text-xs mb-1"><span class="text-slate-400">Time Horizon</span><strong class="font-mono-inr text-blue-400">${years} Yrs (${2026 + years})</strong></div>
          <input type="range" min="5" max="25" value="${years}" oninput="state.timeMachine.horizonYears=Number(this.value); saveState(); renderWealthTimeMachine();" class="w-full" />
        </div>
        <div>
          <div class="flex justify-between text-xs mb-1"><span class="text-slate-400">Annual Savings Step-Up</span><strong class="font-mono-inr text-teal-400">${tm.stepUpPct}% / yr</strong></div>
          <input type="range" min="0" max="20" step="1" value="${tm.stepUpPct}" oninput="state.timeMachine.stepUpPct=Number(this.value); saveState(); renderWealthTimeMachine();" class="w-full" />
        </div>
        <div class="space-y-2 pt-2 border-t border-slate-800 text-xs">
          <label class="flex items-center justify-between p-2.5 rounded-xl bg-[#0B1224] border border-slate-800 cursor-pointer">
            <span class="text-slate-200">2028: First Car (-₹8,00,000)</span>
            <input type="checkbox" ${tm.carPurchase ? 'checked' : ''} onchange="state.timeMachine.carPurchase=this.checked; saveState(); renderWealthTimeMachine();" />
          </label>
          <label class="flex items-center justify-between p-2.5 rounded-xl bg-[#0B1224] border border-slate-800 cursor-pointer">
            <span class="text-slate-200">2030: Home Downpayment (-₹18,00,000)</span>
            <input type="checkbox" ${tm.homePurchase ? 'checked' : ''} onchange="state.timeMachine.homePurchase=this.checked; saveState(); renderWealthTimeMachine();" />
          </label>
          <label class="flex items-center justify-between p-2.5 rounded-xl bg-[#0B1224] border border-slate-800 cursor-pointer">
            <span class="text-slate-200">2031: 6-Mo Career Sabbatical</span>
            <input type="checkbox" ${tm.sabbatical ? 'checked' : ''} onchange="state.timeMachine.sabbatical=this.checked; saveState(); renderWealthTimeMachine();" />
          </label>
        </div>
      </div>

      <div class="lg:col-span-8 card scroll-reveal p-5">
        <div class="flex items-center justify-between mb-3">
          <h3 class="text-sm font-semibold text-white">Net-Worth Time Machine (11% Compound Est.)</h3>
          <span class="text-[11px] text-slate-400">Deterministic Simulation</span>
        </div>
        <div class="h-72"><canvas id="chartTimeMachine"></canvas></div>
      </div>
    </div>
  `;
  if (window.lucide) lucide.createIcons();
  if (typeof destroyCharts === 'function') destroyCharts();

  charts.timeMachine = new Chart(document.getElementById('chartTimeMachine'), {
    type: 'line',
    data: {
      labels,
      datasets: [
        { label: 'Projected Net Worth (₹)', data: nominalSeries, borderColor: '#14B8A6', backgroundColor: 'rgba(20,184,166,0.14)', fill: true, tension: 0.35 },
        { label: 'Inflation-Adjusted (Today ₹)', data: realSeries, borderColor: '#3B82F6', borderDash: [5, 4], tension: 0.35 }
      ]
    },
    options: baseChartOptions(true)
  });
  if (typeof observeScrollReveal === 'function') observeScrollReveal();
}

// -------------------------------------------------------------------------
// 4. SUBSCRIPTION KILLER & SILENT DRAIN DETECTOR
// -------------------------------------------------------------------------
function toggleSubKillerActive(recId) {
  const rec = state.recurring.find(r => r.id === recId);
  if (!rec) return;
  rec.active = !rec.active;
  if (!rec.active) {
    state.pinnedRules.unshift({
      id: 'mem' + Date.now(),
      text: `Paused subscription "${rec.name}" saving ${formatINR(rec.amount * 12)}/yr.`
    });
  }
  saveState();
  updateAlertBadges();
  renderSubscriptionKiller();
  showToast(rec.active ? `Reactivated ${rec.name}` : `Cancelled ${rec.name} — saved ${formatINR(rec.amount)}/mo!`, rec.active ? 'info' : 'success');
}

function convertSubToSip(recId) {
  const rec = state.recurring.find(r => r.id === recId);
  if (!rec) return;
  rec.active = false;
  const amt = Math.max(500, Math.round(rec.amount));
  const fiveYr = Math.round(amt * ((Math.pow(1.01, 60) - 1) / 0.01) * 1.01);
  state.sipPlans.push({ id: 'sip' + Date.now(), name: `Redirected from ${rec.name}`, monthly: amt, expectedReturn: 12, stepUpPct: 5, active: true });
  state.swapHistory.unshift({ id: 'sw' + Date.now(), from: rec.name, to: 'Nifty 50 Index SIP', monthlyAmount: amt, rate: 12, fiveYearValue: fiveYr, date: new Date().toISOString().slice(0, 10) });
  saveState();
  renderSubscriptionKiller();
  showToast(`Swapped ${rec.name} into ${formatINR(amt)}/mo SIP (5-yr est. ${formatINR(fiveYr)})`, 'success');
}

function renderSubscriptionKiller() {
  const subs = state.recurring.filter(r => !r.essential);
  const activeSubs = subs.filter(r => r.active);
  const monthlyDrain = activeSubs.reduce((s, r) => s + Number(r.amount || 0), 0);
  const fiveYrSip = Math.round(monthlyDrain * ((Math.pow(1.01, 60) - 1) / 0.01) * 1.01);

  document.getElementById('mainContent').innerHTML = `
    <div class="grid grid-cols-1 sm:grid-cols-3 gap-4">
      <div class="card scroll-reveal p-4"><span class="text-xs text-slate-400">Active Non-Essential Subs</span><p class="font-mono-inr text-2xl font-bold text-amber-400 mt-1">${formatINR(monthlyDrain)}/mo</p></div>
      <div class="card scroll-reveal p-4"><span class="text-xs text-slate-400">Annual Subscription Drain</span><p class="font-mono-inr text-2xl font-bold text-red-400 mt-1">${formatINR(monthlyDrain * 12)}/yr</p></div>
      <div class="card scroll-reveal p-4"><span class="text-xs text-slate-400">5-Yr 12% SIP Opportunity Cost</span><p class="font-mono-inr text-2xl font-bold text-teal-400 mt-1">${formatINR(fiveYrSip)}</p></div>
    </div>

    <div class="card scroll-reveal p-5 space-y-3">
      <div class="flex items-center justify-between">
        <h3 class="text-sm font-semibold text-white">Detected Subscriptions &amp; Silent Drains</h3>
        <span class="text-xs text-slate-400">${activeSubs.length} active / ${subs.length} tracked</span>
      </div>
      <div class="space-y-2.5">
        ${subs.map(r => {
          const opp5Yr = Math.round(r.amount * ((Math.pow(1.01, 60) - 1) / 0.01) * 1.01);
          return `
            <div class="p-3.5 rounded-xl bg-[#0B1224] border ${r.active ? 'border-slate-800' : 'border-teal-500/30 opacity-75'} flex flex-wrap items-center justify-between gap-3">
              <div>
                <div class="flex items-center gap-2">
                  <strong class="text-sm text-white">${escapeHtml(r.name)}</strong>
                  <span class="text-[10px] px-2 py-0.5 rounded-full ${r.active ? 'bg-amber-500/15 text-amber-300' : 'bg-teal-500/15 text-teal-400'}">${r.active ? `Day ${r.day} Renewal` : 'Paused / Saved'}</span>
                </div>
                <p class="text-xs text-slate-400 mt-0.5">${formatINR(r.amount)}/mo • ${formatINR(r.amount * 12)}/yr • 5-yr SIP cost: <strong class="font-mono-inr text-cyan-400">${formatINR(opp5Yr)}</strong></p>
              </div>
              <div class="flex items-center gap-2">
                ${r.active ? `<button onclick="convertSubToSip('${r.id}')" class="px-3 py-1.5 rounded-lg bg-teal-600/90 hover:bg-teal-500 text-white text-xs font-semibold">Swap to SIP</button>` : ''}
                <button onclick="toggleSubKillerActive('${r.id}')" class="px-3 py-1.5 rounded-lg ${r.active ? 'bg-red-500/15 text-red-300 border border-red-500/30' : 'bg-slate-800 text-slate-200'} text-xs font-semibold">${r.active ? 'Kill Sub' : 'Resume'}</button>
              </div>
            </div>
          `;
        }).join('')}
      </div>
    </div>
  `;
  if (window.lucide) lucide.createIcons();
  if (typeof observeScrollReveal === 'function') observeScrollReveal();
}

// -------------------------------------------------------------------------
// 5. QUICK SPLIT-BILL & UPI SETTLE TRACKER
// -------------------------------------------------------------------------
function addSplitBill(e) {
  e.preventDefault();
  const title = document.getElementById('sbTitle').value.trim();
  const total = Number(document.getElementById('sbTotal').value);
  const friendsRaw = document.getElementById('sbFriends').value.trim();
  const upiId = document.getElementById('sbUpi').value.trim() || 'aarav@okicici';
  if (!title || total <= 0) return;

  const friends = friendsRaw ? friendsRaw.split(',').map(s => s.trim()).filter(Boolean) : ['Friend 1', 'Friend 2'];
  const perPerson = Math.round((total / (friends.length + 1)) * 100) / 100;
  state.splitBills = state.splitBills || [];
  state.splitBills.unshift({ id: 'sb' + Date.now(), title, total, friends, perPerson, paidBy: 'You', settledCount: 0, upiId });
  saveState();
  renderSplitBill();
  showToast(`Split created: ${formatINR(perPerson)} per person`, 'success');
}

async function markSplitFriendSettled(billId) {
  const sb = (state.splitBills || []).find(b => b.id === billId);
  if (!sb || sb.settledCount >= sb.friends.length) return;
  sb.settledCount += 1;

  let tx = {
    id: 'split' + Date.now(),
    date: new Date().toISOString().slice(0, 10),
    description: `Split Settled: ${sb.title}`,
    category: 'Income',
    type: 'income',
    paymentMode: 'UPI',
    amount: sb.perPerson
  };
  if (window.ArthAPI && window.ArthAPI.isBackendAvailable()) {
    try {
      const res = await window.ArthAPI.createTx(tx);
      if (res && res.transaction) tx = res.transaction;
    } catch (e) {}
  }
  state.transactions.unshift(tx);
  state.profile.existingSavings += tx.amount;
  saveState();
  updateAlertBadges();
  renderSplitBill();
  showToast(`Received ${formatINR(sb.perPerson)} settlement via UPI`, 'success');
}

function copyUpiDeepLink(upiId, amount, note) {
  const link = `upi://pay?pa=${encodeURIComponent(upiId)}&pn=ArthSense%20User&am=${amount}&cu=INR&tn=${encodeURIComponent(note)}`;
  if (navigator.clipboard) navigator.clipboard.writeText(link).catch(() => {});
  showToast('UPI deep-link copied to clipboard!', 'info');
}

function renderSplitBill() {
  const list = state.splitBills || [];
  const totalOwed = list.reduce((s, b) => s + Math.max(0, b.friends.length - b.settledCount) * b.perPerson, 0);

  document.getElementById('mainContent').innerHTML = `
    <div class="card scroll-reveal p-4 border-blue-500/30 flex flex-wrap items-center justify-between gap-3">
      <div>
        <span class="text-[11px] font-bold uppercase text-cyan-400">Split-Bill &amp; UPI Settle Tracker</span>
        <h2 class="text-lg font-bold text-white mt-0.5">Pending Reimbursements: <span class="font-mono-inr text-teal-400">${formatINR(totalOwed)}</span></h2>
      </div>
      <span class="text-xs text-slate-400">Settled shares log directly as UPI reimbursements.</span>
    </div>

    <form onsubmit="addSplitBill(event)" class="card scroll-reveal p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end">
      <div><label class="text-xs text-slate-400 block mb-1">Bill / Trip Name</label><input id="sbTitle" required placeholder="e.g., Goa Dinner" class="w-full px-3 py-2 rounded-xl bg-[#0B1224] border border-slate-700 text-sm text-white" /></div>
      <div><label class="text-xs text-slate-400 block mb-1">Total Amount (₹)</label><input id="sbTotal" type="number" min="10" required placeholder="3600" class="w-full px-3 py-2 rounded-xl bg-[#0B1224] border border-slate-700 text-sm text-white" /></div>
      <div class="lg:col-span-2"><label class="text-xs text-slate-400 block mb-1">Friends (comma-separated, excluding you)</label><input id="sbFriends" required placeholder="Riya, Kabir" class="w-full px-3 py-2 rounded-xl bg-[#0B1224] border border-slate-700 text-sm text-white" /></div>
      <div class="flex gap-2">
        <input id="sbUpi" value="aarav@okicici" placeholder="Your UPI ID" class="w-full px-2.5 py-2 rounded-xl bg-[#0B1224] border border-slate-700 text-xs text-white" />
        <button type="submit" class="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-sm font-semibold shrink-0">Split</button>
      </div>
    </form>

    <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
      ${list.map(b => {
        const remainingFriends = Math.max(0, b.friends.length - b.settledCount);
        const pendingAmt = remainingFriends * b.perPerson;
        return `
          <div class="card scroll-reveal p-4 space-y-3">
            <div class="flex items-start justify-between">
              <div>
                <h3 class="text-sm font-semibold text-white">${escapeHtml(b.title)}</h3>
                <p class="text-xs text-slate-400">Total ${formatINR(b.total)} • Split ${b.friends.length + 1} ways (${formatINR(b.perPerson)} each)</p>
              </div>
              <span class="px-2 py-0.5 rounded-full text-[11px] font-semibold ${remainingFriends === 0 ? 'bg-teal-500/15 text-teal-400' : 'bg-amber-500/15 text-amber-300'}">${remainingFriends === 0 ? 'All Settled' : `${remainingFriends} Pending (${formatINR(pendingAmt)})`}</span>
            </div>
            <div class="flex flex-wrap gap-1.5 text-[11px]">
              ${b.friends.map((f, i) => `<span class="px-2 py-0.5 rounded-lg ${i < b.settledCount ? 'bg-teal-500/15 text-teal-400 line-through' : 'bg-slate-800 text-slate-300'}">${escapeHtml(f)}: ${formatINR(b.perPerson)}</span>`).join('')}
            </div>
            <div class="flex flex-wrap gap-2 pt-2 border-t border-slate-800">
              <button onclick="copyUpiDeepLink('${escapeHtml(b.upiId)}', ${b.perPerson}, '${escapeHtml(b.title)}')" class="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-cyan-400 text-xs font-semibold">Copy UPI Link</button>
              ${remainingFriends > 0 ? `<button onclick="markSplitFriendSettled('${b.id}')" class="px-3 py-1.5 rounded-lg bg-teal-600 hover:bg-teal-500 text-white text-xs font-semibold">+ Mark 1 Settled (${formatINR(b.perPerson)})</button>` : ''}
            </div>
          </div>
        `;
      }).join('')}
    </div>
  `;
  if (window.lucide) lucide.createIcons();
  if (typeof observeScrollReveal === 'function') observeScrollReveal();
}

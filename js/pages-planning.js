// =========================================================================
// ArthSense AI — Simulator, Crisis Radar, Spending, Goals, DNA & Assistant
// =========================================================================

// -------------------------------------------------------------------------
// 1. WHAT-IF SIMULATOR (5 Hackathon Presets + Health Score Delta)
// -------------------------------------------------------------------------
let whatIfPresetMonthsZero = 0;
let activeWhatIfToggles = new Set();

const WHATIF_TOGGLES = [
  { id: 'salary_20', label: 'Salary +20%' },
  { id: 'rent_15', label: 'Rent +15%' },
  { id: 'exp_minus_15', label: 'Expenses -15%' },
  { id: 'sip_15k', label: 'Start ₹15k SIP' },
  { id: 'medical_60k', label: '₹60k Medical Shock' },
  { id: 'lose_2mo', label: '2-Mo Income Loss' }
];

function calcWhatIfSeries(cfg, zeroIncomeMonths = 0) {
  const m = computeCoreMetrics();
  const inc = m.monthlyIncome * (1 + cfg.incomePct / 100);
  const exp = m.monthlyExpenses * (1 + cfg.expensePct / 100);
  const net = inc - exp + cfg.savingsAdd - cfg.debtAdd;
  const arr = [];
  let bal = m.totalSavings - cfg.unexpected;
  for (let i = 1; i <= 12; i++) {
    const mNet = i <= zeroIncomeMonths ? -exp + cfg.savingsAdd - cfg.debtAdd : net;
    bal += mNet;
    arr.push(Math.round(bal));
  }
  const simRate = inc > 0 ? (net / inc) * 100 : 0;
  const simScore = Math.max(15, Math.min(98, Math.round(50 + Math.min(25, Math.max(0, simRate) * 0.65) + Math.min(20, (Math.max(0, bal) / m.essentialMonthly) * 0.6) - (zeroIncomeMonths * 5))));
  return { arr, end: arr[11], net, simScore };
}

function renderSimulator() {
  const m = computeCoreMetrics();
  const w = state.whatIf;
  const opt = calcWhatIfSeries(w.optimistic);
  const real = calcWhatIfSeries(w.realistic, whatIfPresetMonthsZero);
  const str = calcWhatIfSeries(w.stress);
  const spread = opt.end - str.end;
  const base12Mo = m.totalSavings + m.monthlySurplus * 12;
  const realDiff = real.end - base12Mo;
  const scoreDelta = real.simScore - m.healthScore;

  const renderCol = (key, title, badgeClass, data) => `
    <div class="card scroll-reveal p-4 space-y-2.5">
      <div class="flex items-center justify-between">
        <h3 class="text-sm font-bold text-white">${title}</h3>
        <span id="wi_end_${key}" class="text-xs px-2 py-0.5 rounded-full border ${badgeClass}">${formatINR(data.end)}</span>
      </div>
      <div>
        <div class="flex justify-between text-xs mb-1"><span class="text-slate-400">Income</span><span id="wi_lbl_${key}_incomePct" class="text-slate-200 font-medium">${w[key].incomePct}%</span></div>
        <input type="range" min="-40" max="40" step="2" value="${w[key].incomePct}" oninput="updateWhatIf('${key}','incomePct',Number(this.value))" class="w-full" />
      </div>
      <div>
        <div class="flex justify-between text-xs mb-1"><span class="text-slate-400">Expenses</span><span id="wi_lbl_${key}_expensePct" class="text-slate-200 font-medium">${w[key].expensePct}%</span></div>
        <input type="range" min="-30" max="35" step="2" value="${w[key].expensePct}" oninput="updateWhatIf('${key}','expensePct',Number(this.value))" class="w-full" />
      </div>
      <div>
        <div class="flex justify-between text-xs mb-1"><span class="text-slate-400">Extra Save</span><span id="wi_lbl_${key}_savingsAdd" class="text-slate-200 font-medium">${formatINR(w[key].savingsAdd)}</span></div>
        <input type="range" min="-15000" max="25000" step="1000" value="${w[key].savingsAdd}" oninput="updateWhatIf('${key}','savingsAdd',Number(this.value))" class="w-full" />
      </div>
      <div>
        <div class="flex justify-between text-xs mb-1"><span class="text-slate-400">Loan Pay</span><span id="wi_lbl_${key}_debtAdd" class="text-slate-200 font-medium">${formatINR(w[key].debtAdd)}</span></div>
        <input type="range" min="0" max="20000" step="1000" value="${w[key].debtAdd}" oninput="updateWhatIf('${key}','debtAdd',Number(this.value))" class="w-full" />
      </div>
      <div>
        <div class="flex justify-between text-xs mb-1"><span class="text-slate-400">Surprise Cost</span><span id="wi_lbl_${key}_unexpected" class="text-slate-200 font-medium">${formatINR(w[key].unexpected)}</span></div>
        <input type="range" min="0" max="150000" step="5000" value="${w[key].unexpected}" oninput="updateWhatIf('${key}','unexpected',Number(this.value))" class="w-full" />
      </div>
      <div class="pt-2 border-t border-slate-800 flex justify-between text-xs">
        <span class="text-slate-400">Net/Mo</span>
        <span id="wi_net_${key}" class="font-semibold ${data.net >= 0 ? 'text-teal-400' : 'text-red-400'}">${formatINR(data.net)}</span>
      </div>
    </div>
  `;

  document.getElementById('mainContent').innerHTML = `
    <div class="flex flex-wrap items-center justify-between gap-2">
      <div class="flex flex-wrap gap-1.5">
        ${WHATIF_TOGGLES.map(t => {
          const active = activeWhatIfToggles.has(t.id);
          return `<button onclick="toggleWhatIfScenario('${t.id}')" class="px-2.5 py-1.5 rounded-xl border text-xs font-medium transition ${active ? 'bg-blue-600 text-white border-blue-500' : 'bg-[#0F172A] text-slate-300 border-slate-800 hover:border-slate-700'}">${active ? '✓ ' : ''}${t.label}</button>`;
        }).join('')}
      </div>
      <div class="flex items-center gap-2">
        <span class="text-xs px-3 py-1.5 rounded-xl bg-blue-500/15 text-blue-300 border border-blue-500/30">Spread: <strong id="wiSpread">${formatINR(spread)}</strong></span>
        <button onclick="resetWhatIfScenarios()" class="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-medium text-slate-200">Reset</button>
      </div>
    </div>

    <!-- Current vs Simulated Position Summary -->
    <div class="grid grid-cols-2 sm:grid-cols-4 gap-3">
      <div class="card scroll-reveal p-3.5"><span class="text-[11px] text-slate-400">Current 12-Mo</span><strong class="block text-base text-white mt-0.5">${formatINR(base12Mo)}</strong></div>
      <div class="card scroll-reveal p-3.5"><span class="text-[11px] text-slate-400">Simulated 12-Mo</span><strong id="wiSimTotal" class="block text-base text-blue-400 mt-0.5">${formatINR(real.end)}</strong></div>
      <div class="card scroll-reveal p-3.5"><span class="text-[11px] text-slate-400">Future Savings Diff</span><strong id="wiSimDiff" class="block text-base ${realDiff >= 0 ? 'text-teal-400' : 'text-red-400'} mt-0.5">${realDiff >= 0 ? '+' : ''}${formatINR(realDiff)}</strong></div>
      <div class="card scroll-reveal p-3.5"><span class="text-[11px] text-slate-400">Health Score Shift</span><strong id="wiScoreShift" class="block text-base ${scoreDelta >= 0 ? 'text-teal-400' : 'text-amber-400'} mt-0.5">${m.healthScore} → ${real.simScore} (${scoreDelta >= 0 ? '+' : ''}${scoreDelta})</strong></div>
    </div>

    <div class="grid grid-cols-1 lg:grid-cols-3 gap-4">
      ${renderCol('optimistic', 'Optimistic', 'bg-teal-500/15 text-teal-400 border-teal-500/30', opt)}
      ${renderCol('realistic', 'Simulated', 'bg-blue-500/15 text-blue-400 border-blue-500/30', real)}
      ${renderCol('stress', 'Stress', 'bg-red-500/15 text-red-400 border-red-500/30', str)}
    </div>

    <div class="card scroll-reveal p-4 sm:p-5">
      <h3 class="text-sm font-semibold text-white mb-3">12-Month Cashflow Comparison</h3>
      <div class="relative h-64"><canvas id="chartWhatIf"></canvas></div>
    </div>
  `;

  lucide.createIcons();
  charts.whatIf = new Chart(document.getElementById('chartWhatIf'), {
    type: 'line',
    data: {
      labels: Array.from({ length: 12 }, (_, i) => `M${i + 1}`),
      datasets: [
        { label: 'Optimistic', data: opt.arr, borderColor: '#14B8A6', tension: 0.3 },
        { label: 'Simulated', data: real.arr, borderColor: '#3B82F6', tension: 0.3 },
        { label: 'Stress', data: str.arr, borderColor: '#EF4444', tension: 0.3 }
      ]
    },
    options: baseChartOptions(true)
  });
}

function toggleWhatIfScenario(id) {
  if (activeWhatIfToggles.has(id)) activeWhatIfToggles.delete(id);
  else activeWhatIfToggles.add(id);

  let incPct = 0, expPct = 0, savAdd = 0, unexpected = 0;
  whatIfPresetMonthsZero = activeWhatIfToggles.has('lose_2mo') ? 2 : 0;
  if (activeWhatIfToggles.has('salary_20')) incPct += 20;
  if (activeWhatIfToggles.has('rent_15')) expPct += 5;
  if (activeWhatIfToggles.has('exp_minus_15')) expPct -= 15;
  if (activeWhatIfToggles.has('sip_15k')) savAdd += 15000;
  if (activeWhatIfToggles.has('medical_60k')) unexpected += 60000;

  state.whatIf.realistic = { incomePct: incPct, expensePct: expPct, savingsAdd: savAdd, debtAdd: 0, unexpected };
  saveState();
  destroyCharts();
  renderSimulator();
}

function applyWhatIfPreset(preset) {
  toggleWhatIfScenario(preset);
}

function updateWhatIf(scenario, field, value) {
  state.whatIf[scenario][field] = value;
  saveState();

  const m = computeCoreMetrics();
  const w = state.whatIf;
  const opt = calcWhatIfSeries(w.optimistic);
  const real = calcWhatIfSeries(w.realistic, whatIfPresetMonthsZero);
  const str = calcWhatIfSeries(w.stress);
  const map = { optimistic: opt, realistic: real, stress: str };

  const cfg = w[scenario];
  const lbl = document.getElementById(`wi_lbl_${scenario}_${field}`);
  if (lbl) {
    lbl.textContent = (field === 'incomePct' || field === 'expensePct') ? `${cfg[field]}%` : formatINR(cfg[field]);
  }

  ['optimistic', 'realistic', 'stress'].forEach(k => {
    const endEl = document.getElementById(`wi_end_${k}`);
    if (endEl) endEl.textContent = formatINR(map[k].end);
    const netEl = document.getElementById(`wi_net_${k}`);
    if (netEl) {
      netEl.textContent = formatINR(map[k].net);
      netEl.className = `font-semibold ${map[k].net >= 0 ? 'text-teal-400' : 'text-red-400'}`;
    }
  });

  const base12Mo = m.totalSavings + m.monthlySurplus * 12;
  const realDiff = real.end - base12Mo;
  const scoreDelta = real.simScore - m.healthScore;

  const setTxt = (id, t, cls) => { const el = document.getElementById(id); if (el) { el.textContent = t; if (cls) el.className = cls; } };
  setTxt('wiSpread', formatINR(opt.end - str.end));
  setTxt('wiSimTotal', formatINR(real.end));
  setTxt('wiSimDiff', `${realDiff >= 0 ? '+' : ''}${formatINR(realDiff)}`, `block text-base ${realDiff >= 0 ? 'text-teal-400' : 'text-red-400'} mt-0.5`);
  setTxt('wiScoreShift', `${m.healthScore} → ${real.simScore} (${scoreDelta >= 0 ? '+' : ''}${scoreDelta})`, `block text-base ${scoreDelta >= 0 ? 'text-teal-400' : 'text-amber-400'} mt-0.5`);

  if (charts.whatIf) {
    charts.whatIf.data.datasets[0].data = opt.arr;
    charts.whatIf.data.datasets[1].data = real.arr;
    charts.whatIf.data.datasets[2].data = str.arr;
    charts.whatIf.update('none');
  }
}

function resetWhatIfScenarios() {
  whatIfPresetMonthsZero = 0;
  activeWhatIfToggles.clear();
  state.whatIf = JSON.parse(JSON.stringify(DEFAULT_STATE.whatIf));
  saveState();
  destroyCharts();
  renderSimulator();
  showToast('Scenarios reset', 'info');
}

// -------------------------------------------------------------------------
// 2. CRISIS RADAR
// -------------------------------------------------------------------------
function renderCrisisRadar() {
  const risks = computeRisks();
  const cluster5to12 = state.recurring.filter(r => r.active && r.day >= 5 && r.day <= 12).reduce((s, r) => s + r.amount, 0);
  const expTxs = state.transactions.filter(t => t.type === 'expense');
  const avgExp = expTxs.length ? expTxs.reduce((s, t) => s + t.amount, 0) / expTxs.length : 0;
  const outliers = expTxs.filter(t => t.amount > avgExp * 2 && t.category !== 'Housing');
  const badgeMap = {
    Low: 'bg-teal-500/15 text-teal-400 border-teal-500/30',
    Medium: 'bg-blue-500/15 text-blue-400 border-blue-500/30',
    High: 'bg-amber-500/15 text-amber-400 border-amber-500/30',
    Critical: 'bg-red-500/15 text-red-400 border-red-500/30'
  };

  document.getElementById('mainContent').innerHTML = `
    ${outliers.length ? `
      <div class="card scroll-reveal p-4 border-amber-500/35 flex flex-wrap items-center justify-between gap-2">
        <div>
          <span class="text-[10px] font-bold uppercase text-amber-400">Statistical Anomaly Watch (&gt;2× Avg Tx ${formatINR(avgExp)})</span>
          <p class="text-xs text-white mt-0.5">${outliers.slice(0, 2).map(o => `${escapeHtml(o.description)} (${formatINR(o.amount)})`).join(' • ')}</p>
        </div>
        <button onclick="navigateTo('transactions')" class="px-3 py-1 rounded-lg bg-amber-500/15 text-amber-300 text-xs font-semibold">Inspect Ledger</button>
      </div>
    ` : ''}

    <div class="card scroll-reveal p-4 sm:p-5">
      <div class="flex flex-wrap items-center justify-between gap-2 mb-3">
        <h3 class="text-sm font-semibold text-white">30-Day Bill Map</h3>
        <span class="text-xs text-amber-400 font-medium">5th–12th: ${formatINR(cluster5to12)}</span>
      </div>
      <div class="bill-grid-30">
        ${Array.from({ length: 30 }, (_, idx) => {
          const day = idx + 1;
          const bills = state.recurring.filter(r => r.active && r.day === day);
          const total = bills.reduce((s, b) => s + b.amount, 0);
          const bg =
            total > 15000 ? 'bg-red-500/25 border-red-500/50 text-red-300' :
            total > 0 ? 'bg-amber-500/20 border-amber-500/40 text-amber-300' :
            'bg-[#0B1220] border-slate-800 text-slate-500';
          return `<div class="p-2 rounded-lg border text-center ${bg}" title="${escapeHtml(bills.map(b => b.name + ': ' + formatINR(b.amount)).join(', ') || 'No bills')}">
            <div class="text-[10px] font-semibold">D${day}</div>
            <div class="text-[10px] mt-0.5 truncate">${total > 0 ? '₹' + Math.round(total / 1000) + 'k' : '—'}</div>
          </div>`;
        }).join('')}
      </div>
    </div>

    <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
      ${risks.map(r => {
        const reviewed = (state.reviewedRisks || []).includes(r.title);
        return `
        <div class="card scroll-reveal p-4 sm:p-5 flex flex-col justify-between space-y-2.5 ${reviewed ? 'opacity-65' : ''}">
          <div>
            <div class="flex items-center justify-between gap-2 mb-1.5">
              <span class="text-xs text-slate-400">${escapeHtml(r.category)}</span>
              <span class="text-xs font-semibold px-2.5 py-0.5 rounded-full border ${badgeMap[r.level] || badgeMap.Medium}">${reviewed ? 'Reviewed' : r.level}</span>
            </div>
            <h3 class="text-sm font-semibold text-white">${escapeHtml(r.title)}</h3>
            <p class="mt-2 p-2.5 rounded-xl bg-[#0B1220]/90 border border-slate-800 text-xs text-slate-300">${escapeHtml(r.evidence)}</p>
          </div>
          <div class="pt-2 border-t border-slate-800 flex items-center justify-between gap-2">
            <p class="text-xs text-teal-400 flex-1">${escapeHtml(r.action)}</p>
            <div class="flex gap-1.5 shrink-0">
              <button onclick="toggleRiskReviewed('${r.title.replace(/'/g, "\\'")}')" class="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-[11px] text-slate-300">${reviewed ? 'Reopen' : 'Mark Reviewed'}</button>
              <button onclick="navigateTo('${r.targetPage}')" class="px-2.5 py-1 rounded-lg bg-blue-600 hover:bg-blue-500 text-[11px] text-white">Fix</button>
            </div>
          </div>
        </div>
      `;
      }).join('')}
    </div>
  `;
  lucide.createIcons();
}

function toggleRiskReviewed(title) {
  if (!Array.isArray(state.reviewedRisks)) state.reviewedRisks = [];
  if (state.reviewedRisks.includes(title)) {
    state.reviewedRisks = state.reviewedRisks.filter(x => x !== title);
  } else {
    state.reviewedRisks.push(title);
  }
  saveState();
  updateAlertBadges();
  renderCrisisRadar();
}

// -------------------------------------------------------------------------
// 3. SPENDING INTELLIGENCE (ESSENTIAL VS NON-ESSENTIAL + TOP CATEGORIES + ADD/DELETE)
// -------------------------------------------------------------------------
let spendFilterCat = 'All';
let sipCutMonthly = 2500;

function calcSipFutureValue(pmt, yrs) {
  const r = 0.12 / 12;
  const n = yrs * 12;
  return Math.round(pmt * ((Math.pow(1 + r, n) - 1) / r) * (1 + r));
}

function renderSpending() {
  const categories = ['All', 'Food', 'Shopping', 'Transport', 'Housing', 'Education', 'Entertainment', 'Healthcare', 'Utilities', 'Other'];
  const filtered = state.transactions.filter(t => t.type === 'expense' && (spendFilterCat === 'All' || t.category === spendFilterCat));
  const subTotal = state.recurring.filter(r => r.active).reduce((s, r) => s + r.amount, 0);

  const series = getDynamicMonthlySeries();
  const nov = state.monthlyHistory[4], dec = series[series.length - 1];
  const essentialSum = dec.housing + dec.utilities + dec.healthcare + dec.other + Math.round(dec.food * 0.45);
  const nonEssentialSum = dec.shopping + dec.entertainment + dec.education + dec.transport + Math.round(dec.food * 0.55);
  const essPct = Math.round((essentialSum / Math.max(1, essentialSum + nonEssentialSum)) * 100);

  const topCats = [
    { name: 'Housing', amt: dec.housing },
    { name: 'Food', amt: dec.food },
    { name: 'EMI/Other', amt: dec.other },
    { name: 'Shopping', amt: dec.shopping }
  ].sort((a, b) => b.amt - a.amt);

  document.getElementById('mainContent').innerHTML = `
    <!-- Essential vs Non-Essential + Top Categories + Unusual Flag -->
    <div class="grid grid-cols-1 lg:grid-cols-3 gap-4">
      <div class="card scroll-reveal p-4 space-y-2">
        <div class="flex justify-between text-xs"><span class="text-slate-400">Essential vs Non-Essential</span><strong class="text-white">${essPct}% / ${100 - essPct}%</strong></div>
        <div class="w-full h-2.5 rounded-full bg-amber-500/40 overflow-hidden"><div class="h-full bg-blue-500" style="width:${essPct}%"></div></div>
        <div class="flex justify-between text-[11px] text-slate-400"><span>Essential: ${formatINR(essentialSum)}</span><span>Discretionary: ${formatINR(nonEssentialSum)}</span></div>
      </div>
      <div class="card scroll-reveal p-4 space-y-1.5">
        <span class="text-xs text-slate-400 block">Top Categories (Dec)</span>
        <div class="flex flex-wrap gap-1.5">
          ${topCats.map(c => `<span class="text-[11px] px-2 py-0.5 rounded-lg bg-[#0B1220] border border-slate-800 text-white">${c.name}: <strong class="text-teal-400">${formatINR(c.amt)}</strong></span>`).join('')}
        </div>
      </div>
      <div class="card scroll-reveal p-4 border-amber-500/30 flex items-center justify-between">
        <div>
          <span class="text-[10px] font-bold uppercase text-amber-400">Unusual Expense Flag</span>
          <p class="text-xs font-medium text-white mt-0.5">Food rose +18% (${formatINR(dec.food)} vs ${formatINR(nov.food)})</p>
        </div>
        <i data-lucide="alert-circle" class="w-5 h-5 text-amber-400 shrink-0"></i>
      </div>
    </div>

    <!-- SIP Converter Strip -->
    <div class="card scroll-reveal p-4 border-teal-500/25 bg-gradient-to-r from-[#111C2E] to-teal-950/25">
      <div class="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div class="flex-1">
          <span class="text-xs font-semibold text-white">Save <span id="sipMonthlyVal" class="text-teal-400">${formatINR(sipCutMonthly)}/mo</span> in 12% SIP</span>
          <input type="range" min="500" max="15000" step="500" value="${sipCutMonthly}" oninput="updateSipConverterInPlace(Number(this.value))" class="w-full max-w-md mt-2 block" />
        </div>
        <div class="grid grid-cols-3 gap-2.5 shrink-0 text-center">
          <div class="px-3 py-2 rounded-xl bg-[#0B1220] border border-slate-800"><span class="text-[10px] text-slate-400 block">3 Yr</span><strong id="sipVal3" class="text-xs sm:text-sm text-white">${formatINR(calcSipFutureValue(sipCutMonthly, 3))}</strong></div>
          <div class="px-3 py-2 rounded-xl bg-[#0B1220] border border-slate-800"><span class="text-[10px] text-slate-400 block">5 Yr</span><strong id="sipVal5" class="text-xs sm:text-sm text-teal-400">${formatINR(calcSipFutureValue(sipCutMonthly, 5))}</strong></div>
          <div class="px-3 py-2 rounded-xl bg-[#0B1220] border border-slate-800"><span class="text-[10px] text-slate-400 block">10 Yr</span><strong id="sipVal10" class="text-xs sm:text-sm text-blue-400">${formatINR(calcSipFutureValue(sipCutMonthly, 10))}</strong></div>
        </div>
      </div>
    </div>

    <div class="grid grid-cols-1 lg:grid-cols-12 gap-5">
      <div class="lg:col-span-6 card scroll-reveal p-4 sm:p-5">
        <h3 class="text-sm font-semibold text-white mb-3">Dec vs Nov Spending</h3>
        <div class="relative h-64"><canvas id="chartSpendCompare"></canvas></div>
      </div>

      <div class="lg:col-span-6 card scroll-reveal p-4 sm:p-5">
        <h3 class="text-sm font-semibold text-white mb-3">Weekday vs Weekend Spend</h3>
        <div class="relative h-64"><canvas id="chartWeekdayWeekend"></canvas></div>
      </div>

      <!-- Category Spending Heatmap + Merchant Breakdown -->
      <div class="lg:col-span-6 card scroll-reveal p-4 sm:p-5 space-y-3">
        <div class="flex items-center justify-between">
          <h3 class="text-sm font-semibold text-white">Category × Week Heatmap</h3>
          <span class="text-[11px] text-slate-400">Dec Intensity</span>
        </div>
        <div class="grid grid-cols-5 gap-1.5 text-[11px]">
          <div class="text-slate-400 font-semibold">Category</div>
          <div class="text-center text-slate-400">W1</div>
          <div class="text-center text-slate-400">W2</div>
          <div class="text-center text-slate-400">W3</div>
          <div class="text-center text-slate-400">W4</div>
          ${[
            ['Food', [4250, 3800, 3200, 5150]],
            ['Housing', [28000, 0, 0, 0]],
            ['Shopping', [1200, 1800, 900, 2900]],
            ['Transport', [1100, 850, 750, 900]]
          ].map(([cat, wks]) => `
            <div class="text-white font-medium py-1.5">${cat}</div>
            ${wks.map(v => {
              const cls = v > 5000 ? 'bg-red-500/35 text-red-200 border-red-500/40' : v > 2500 ? 'bg-amber-500/30 text-amber-200 border-amber-500/40' : v > 0 ? 'bg-blue-500/20 text-blue-200 border-blue-500/30' : 'bg-[#0B1220] text-slate-500 border-slate-800';
              return `<div class="p-1.5 rounded-lg border text-center font-mono-inr ${cls}">${v ? '₹' + Math.round(v / 100) / 10 + 'k' : '—'}</div>`;
            }).join('')}
          `).join('')}
        </div>
      </div>

      <div class="lg:col-span-6 card scroll-reveal p-4 sm:p-5 space-y-2.5">
        <h3 class="text-sm font-semibold text-white">Merchant-Level Analysis</h3>
        <div class="space-y-2 text-xs">
          <div class="flex justify-between p-2.5 rounded-xl bg-[#0B1220] border border-slate-800"><span class="text-white">Swiggy & Zomato</span><strong class="font-mono-inr text-amber-400">₹9,650 (58% of Food)</strong></div>
          <div class="flex justify-between p-2.5 rounded-xl bg-[#0B1220] border border-slate-800"><span class="text-white">BigBasket Groceries</span><strong class="font-mono-inr text-teal-400">₹6,800 (Essential)</strong></div>
          <div class="flex justify-between p-2.5 rounded-xl bg-[#0B1220] border border-slate-800"><span class="text-white">Myntra & Retail</span><strong class="font-mono-inr text-blue-400">₹7,200 (Discretionary)</strong></div>
        </div>
      </div>

      <div class="lg:col-span-12 card scroll-reveal p-4 sm:p-5 space-y-3">
        <div class="flex items-center justify-between">
          <h3 class="text-sm font-semibold text-white">Recurring Bills & Subscriptions</h3>
          <span class="text-xs font-semibold text-amber-400">${formatINR(subTotal)}/mo</span>
        </div>

        <form onsubmit="addRecurringBill(event)" class="grid grid-cols-12 gap-2">
          <input id="recName" required placeholder="Bill name" class="col-span-5 px-2.5 py-1.5 rounded-lg bg-[#0B1220] border border-slate-700 text-xs text-white" />
          <input id="recAmount" type="number" min="50" required placeholder="₹/mo" class="col-span-3 px-2.5 py-1.5 rounded-lg bg-[#0B1220] border border-slate-700 text-xs text-white" />
          <input id="recDay" type="number" min="1" max="30" required placeholder="Day" value="15" class="col-span-2 px-2.5 py-1.5 rounded-lg bg-[#0B1220] border border-slate-700 text-xs text-white" />
          <button type="submit" class="col-span-2 px-2 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold">Add</button>
        </form>

        <div class="space-y-2 max-h-52 overflow-y-auto pr-1">
          ${state.recurring.map(r => `
            <div class="flex items-center justify-between p-2 rounded-xl bg-[#0B1220] border border-slate-800">
              <div class="min-w-0 pr-2">
                <p class="text-xs font-medium text-white truncate">${escapeHtml(r.name)}</p>
                <p class="text-[11px] text-slate-400">Day ${r.day} • ${escapeHtml(r.category)}</p>
              </div>
              <div class="flex items-center gap-1.5 shrink-0">
                <span class="text-xs font-semibold text-slate-200">${formatINR(r.amount)}</span>
                <button onclick="toggleRecurring('${r.id}')" class="px-2 py-0.5 rounded-lg text-[11px] font-medium ${r.active ? 'bg-teal-500/15 text-teal-400 border border-teal-500/30' : 'bg-slate-800 text-slate-400'}">
                  ${r.active ? 'On' : 'Off'}
                </button>
                <button onclick="deleteRecurringBill('${r.id}')" title="Remove" class="text-slate-500 hover:text-red-400 p-0.5">
                  <i data-lucide="x" class="w-3.5 h-3.5"></i>
                </button>
              </div>
            </div>
          `).join('')}
        </div>
      </div>
    </div>

    <!-- Expense Transactions with Inline Add & Delete -->
    <div class="card scroll-reveal p-4 sm:p-5 space-y-3">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <h3 class="text-sm font-semibold text-white">Expenses (${filtered.length})</h3>
        <div class="flex items-center gap-2">
          <button onclick="openQuickAddModal()" class="px-3 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold">+ Add Expense</button>
          <select onchange="spendFilterCat=this.value; destroyCharts(); renderSpending();" class="bg-[#111C2E] border border-slate-800 text-xs text-slate-200 rounded-xl px-2.5 py-1.5">
            ${categories.map(c => `<option value="${c}" ${spendFilterCat === c ? 'selected' : ''}>${c}</option>`).join('')}
          </select>
        </div>
      </div>
      <div class="overflow-x-auto">
        <table class="w-full text-left text-xs sm:text-sm">
          <thead class="text-slate-400 border-b border-slate-800">
            <tr><th class="py-2">Date</th><th class="py-2">Description</th><th class="py-2">Category</th><th class="py-2 text-right">Amount</th><th class="py-2 text-right"></th></tr>
          </thead>
          <tbody class="divide-y divide-slate-800/70">
            ${filtered.length ? filtered.map(t => `
              <tr>
                <td class="py-2 text-slate-400 whitespace-nowrap">${escapeHtml(t.date)}</td>
                <td class="py-2 text-white font-medium">${escapeHtml(t.description)}</td>
                <td class="py-2"><span class="px-2 py-0.5 rounded bg-slate-800 text-slate-300 text-xs">${escapeHtml(t.category)}</span></td>
                <td class="py-2 text-right font-semibold text-amber-400 whitespace-nowrap">-${formatINR(t.amount)}</td>
                <td class="py-2 text-right"><button onclick="deleteSpendingTx('${t.id}')" class="text-red-400 hover:text-red-300 text-xs">Delete</button></td>
              </tr>
            `).join('') : `<tr><td colspan="5" class="py-5 text-center text-slate-500">No expenses in ${escapeHtml(spendFilterCat)}.</td></tr>`}
          </tbody>
        </table>
      </div>
    </div>
  `;

  lucide.createIcons();
  charts.spendComp = new Chart(document.getElementById('chartSpendCompare'), {
    type: 'bar',
    data: {
      labels: ['Housing', 'Food', 'Shopping', 'Utilities', 'Fun', 'Learning', 'Health', 'Travel'],
      datasets: [
        { label: 'Nov', data: [nov.housing, nov.food, nov.shopping, nov.utilities, nov.entertainment, nov.education, nov.healthcare, nov.transport], backgroundColor: '#64748B', borderRadius: 5 },
        { label: 'Dec', data: [dec.housing, dec.food, dec.shopping, dec.utilities, dec.entertainment, dec.education, dec.healthcare, dec.transport], backgroundColor: '#3B82F6', borderRadius: 5 }
      ]
    },
    options: baseChartOptions(true)
  });

  charts.weekdayWeekend = new Chart(document.getElementById('chartWeekdayWeekend'), {
    type: 'bar',
    data: {
      labels: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'],
      datasets: [
        {
          label: 'Avg Daily Spend',
          data: [1850, 1420, 1650, 2100, 2950, 4800, 4450],
          backgroundColor: ['#3B82F6', '#3B82F6', '#3B82F6', '#3B82F6', '#06B6D4', '#F59E0B', '#F59E0B'],
          borderRadius: 6
        }
      ]
    },
    options: baseChartOptions(true)
  });
}

function deleteSpendingTx(id) {
  openConfirmModal('Delete Expense', 'Remove this transaction?', () => {
    const tx = state.transactions.find(t => t.id === id);
    if (tx) state.profile.existingSavings += tx.type === 'income' ? -tx.amount : tx.amount;
    state.transactions = state.transactions.filter(t => t.id !== id);
    saveState();
    updateAlertBadges();
    destroyCharts();
    renderSpending();
    showToast('Expense removed', 'info');
  });
}

function updateSipConverterInPlace(val) {
  sipCutMonthly = val;
  const setTxt = (id, t) => { const el = document.getElementById(id); if (el) el.textContent = t; };
  setTxt('sipMonthlyVal', `${formatINR(val)}/mo`);
  setTxt('sipVal3', formatINR(calcSipFutureValue(val, 3)));
  setTxt('sipVal5', formatINR(calcSipFutureValue(val, 5)));
  setTxt('sipVal10', formatINR(calcSipFutureValue(val, 10)));
}

function toggleRecurring(id) {
  const item = state.recurring.find(r => r.id === id);
  if (!item) return;
  item.active = !item.active;
  saveState();
  updateAlertBadges();
  destroyCharts();
  renderSpending();
  showToast(`${item.name} ${item.active ? 'enabled' : 'paused'}`, 'info');
}

function addRecurringBill(e) {
  e.preventDefault();
  const name = document.getElementById('recName').value.trim();
  const amount = Number(document.getElementById('recAmount').value) || 0;
  const day = Math.max(1, Math.min(30, Number(document.getElementById('recDay').value) || 15));
  if (!name || amount <= 0) return;
  state.recurring.push({ id: 'r' + Date.now(), name, amount, day, category: 'Entertainment', essential: false, active: true });
  saveState();
  updateAlertBadges();
  destroyCharts();
  renderSpending();
  showToast('Bill added', 'success');
}

function deleteRecurringBill(id) {
  state.recurring = state.recurring.filter(r => r.id !== id);
  saveState();
  updateAlertBadges();
  destroyCharts();
  renderSpending();
  showToast('Bill removed', 'info');
}

// -------------------------------------------------------------------------
// 4. SAVINGS & GOALS (TARGET DATE + REQUIRED MONTHLY SAVINGS)
// -------------------------------------------------------------------------
function monthsBetweenNowAnd(dateStr) {
  const now = new Date(2026, 11, 9);
  const target = new Date(dateStr || '2027-09-30');
  const diff = (target.getFullYear() - now.getFullYear()) * 12 + (target.getMonth() - now.getMonth());
  return Math.max(1, diff);
}

let goalTrimMonthly = 4000;

function renderGoals() {
  const m = computeCoreMetrics();
  const totalCommitted = state.goals.reduce((s, g) => s + g.monthly, 0);
  const hasCollision = totalCommitted > m.monthlySurplus;

  document.getElementById('mainContent').innerHTML = `
    <div class="card scroll-reveal p-4 border ${hasCollision ? 'border-red-500/40 bg-red-950/20' : 'border-teal-500/40 bg-teal-950/20'} flex flex-wrap items-center justify-between gap-3">
      <div>
        <span class="text-xs font-bold uppercase ${hasCollision ? 'text-red-400' : 'text-teal-400'}">${hasCollision ? 'Over Budget' : 'Within Surplus'}</span>
        <p class="text-sm text-white font-medium mt-0.5">${formatINR(totalCommitted)}/mo needed • ${formatINR(m.monthlySurplus)}/mo surplus</p>
      </div>
      <div class="flex items-center gap-3">
        <span class="text-xl font-bold ${hasCollision ? 'text-red-400' : 'text-teal-400'}">${m.monthlySurplus > 0 ? Math.round((totalCommitted / m.monthlySurplus) * 100) : 100}%</span>
        ${hasCollision ? `<button onclick="rebalanceGoals()" class="px-3.5 py-2 rounded-xl bg-teal-600 hover:bg-teal-500 text-white text-xs font-semibold">Auto-Rebalance</button>` : ''}
      </div>
    </div>

    <!-- Goal Optimization Engine Accelerator -->
    <div class="card scroll-reveal p-4 border-cyan-500/25 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
      <div>
        <span class="text-[10px] font-bold uppercase text-cyan-400">Goal Optimization Engine</span>
        <p class="text-xs text-white mt-0.5">Trimming <strong id="goalTrimVal" class="font-mono-inr text-teal-400">${formatINR(goalTrimMonthly)}/mo</strong> discretionary spend adds <strong id="goalTrimBoost" class="font-mono-inr text-cyan-400">${formatINR(goalTrimMonthly * 12)}/yr</strong> to goals.</p>
      </div>
      <input type="range" min="0" max="15000" step="1000" value="${goalTrimMonthly}" oninput="goalTrimMonthly=Number(this.value); renderGoals();" class="w-full sm:w-64" />
    </div>

    <form onsubmit="addGoal(event)" class="card scroll-reveal p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3 items-end">
      <div class="lg:col-span-2">
        <label class="text-xs text-slate-400 block mb-1">Goal</label>
        <input id="goalName" required placeholder="e.g., Europe Trip" class="w-full px-3 py-2 rounded-xl bg-[#0B1220] border border-slate-700 text-sm text-white" />
      </div>
      <div><label class="text-xs text-slate-400 block mb-1">Target (₹)</label><input id="goalTarget" type="number" min="1000" required placeholder="80000" class="w-full px-3 py-2 rounded-xl bg-[#0B1220] border border-slate-700 text-sm text-white" /></div>
      <div><label class="text-xs text-slate-400 block mb-1">Saved (₹)</label><input id="goalSaved" type="number" min="0" required value="10000" class="w-full px-3 py-2 rounded-xl bg-[#0B1220] border border-slate-700 text-sm text-white" /></div>
      <div><label class="text-xs text-slate-400 block mb-1">Target Date</label><input id="goalDate" type="date" required value="2027-08-31" class="w-full px-3 py-2 rounded-xl bg-[#0B1220] border border-slate-700 text-xs text-white" /></div>
      <button type="submit" class="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-sm font-semibold">Add Goal</button>
    </form>

    <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
      ${state.goals.map(g => {
        const remaining = Math.max(0, g.target - g.saved);
        const monthsUntil = monthsBetweenNowAnd(g.targetDate);
        const reqMonthly = remaining === 0 ? 0 : Math.ceil(remaining / monthsUntil);
        const pct = Math.min(100, Math.round((g.saved / Math.max(1, g.target)) * 100));
        return `
          <div class="card scroll-reveal p-4 space-y-2.5">
            <div class="flex items-start justify-between">
              <div>
                <span class="text-[10px] font-semibold px-2 py-0.5 rounded bg-blue-500/15 text-blue-400">${escapeHtml(g.priority)} • Due ${escapeHtml(g.targetDate)}</span>
                <h3 class="text-sm font-semibold text-white mt-1">${escapeHtml(g.name)}</h3>
              </div>
              <div class="flex items-center gap-1">
                <button onclick="contributeToGoal('${g.id}', 5000)" class="px-2 py-1 rounded-lg bg-teal-500/15 hover:bg-teal-500/25 text-teal-400 text-[11px] font-semibold">+₹5k</button>
                <button onclick="deleteGoal('${g.id}')" class="text-slate-500 hover:text-red-400 p-1"><i data-lucide="trash-2" class="w-4 h-4"></i></button>
              </div>
            </div>
            <div class="flex justify-between text-xs text-slate-400">
              <span>${formatINR(g.saved)} / ${formatINR(g.target)}</span>
              <span class="text-teal-400 font-semibold">${pct}%</span>
            </div>
            <div class="w-full h-2 rounded-full bg-slate-800 overflow-hidden"><div class="h-full bg-gradient-to-r from-blue-500 to-teal-400" style="width:${pct}%"></div></div>
            <div class="flex justify-between text-xs pt-1">
              <span class="text-slate-400">Required: <strong class="text-white">${formatINR(reqMonthly)}/mo</strong></span>
              <span class="text-slate-400">Optimized: <strong class="text-teal-400">${Math.max(1, Math.ceil(remaining / Math.max(500, g.monthly + Math.round(goalTrimMonthly / Math.max(1, state.goals.length)))))} mo</strong></span>
            </div>
          </div>
        `;
      }).join('')}
    </div>
  `;
  lucide.createIcons();
}

async function addGoal(e) {
  e.preventDefault();
  const name = document.getElementById('goalName').value.trim();
  const target = Number(document.getElementById('goalTarget').value);
  const saved = Number(document.getElementById('goalSaved').value);
  const targetDate = document.getElementById('goalDate').value || '2027-08-31';
  const monthsUntil = monthsBetweenNowAnd(targetDate);
  const monthly = Math.max(500, Math.ceil(Math.max(0, target - saved) / monthsUntil));

  let createdGoal = {
    id: 'g' + Date.now(),
    name, target, saved, monthly, targetDate, priority: 'Medium'
  };
  if (window.ArthAPI && window.ArthAPI.isBackendAvailable()) {
    try {
      const res = await window.ArthAPI.createGoal(createdGoal);
      if (res && res.goal) createdGoal = res.goal;
    } catch (err) {
      showToast(err.message || 'Failed to save goal', 'error');
      return;
    }
  }

  state.goals.push(createdGoal);
  saveState();
  updateAlertBadges();
  renderGoals();
  showToast(`Goal added (${formatINR(monthly)}/mo required)`, 'success');
}

async function contributeToGoal(id, amount) {
  const g = state.goals.find(x => x.id === id);
  if (!g) return;
  if (window.ArthAPI && window.ArthAPI.isBackendAvailable()) {
    try {
      const res = await window.ArthAPI.contributeGoal(id, amount);
      if (res && res.goal) {
        g.saved = res.goal.saved;
      } else {
        g.saved = Math.min(g.target, g.saved + amount);
      }
    } catch (err) {
      showToast(err.message || 'Contribution failed', 'error');
      return;
    }
  } else {
    g.saved = Math.min(g.target, g.saved + amount);
  }
  saveState();
  renderGoals();
  showToast(`+${formatINR(amount)} added`, 'success');
}

function deleteGoal(id) {
  openConfirmModal('Delete Goal', 'Remove this goal?', async () => {
    if (window.ArthAPI && window.ArthAPI.isBackendAvailable()) {
      try {
        await window.ArthAPI.deleteGoal(id);
      } catch (err) {
        showToast(err.message || 'Delete goal failed', 'error');
        return;
      }
    }
    state.goals = state.goals.filter(g => g.id !== id);
    saveState();
    updateAlertBadges();
    renderGoals();
    showToast('Goal removed', 'info');
  });
}

async function rebalanceGoals() {
  if (window.ArthAPI && window.ArthAPI.isBackendAvailable()) {
    try {
      const res = await window.ArthAPI.rebalanceGoals();
      if (res && res.goals) {
        state.goals = res.goals;
        saveState();
        updateAlertBadges();
        renderGoals();
        showToast('Goals balanced on server', 'success');
        return;
      }
    } catch (err) {
      showToast(err.message || 'Server rebalance fallback used', 'warning');
    }
  }
  const m = computeCoreMetrics();
  const total = state.goals.reduce((s, g) => s + g.monthly, 0);
  if (total <= 0 || m.monthlySurplus <= 0) {
    showToast('Increase surplus first', 'warning');
    return;
  }
  const factor = (m.monthlySurplus * 0.95) / total;
  state.goals.forEach(g => {
    g.monthly = Math.max(1000, Math.round((g.monthly * factor) / 500) * 500);
  });
  saveState();
  updateAlertBadges();
  renderGoals();
  showToast('Goals balanced', 'success');
}

// -------------------------------------------------------------------------
// 5. FINANCIAL BEHAVIOUR DNA (PROFILES + EXPLANATION)
// -------------------------------------------------------------------------
function renderBehaviourDNA() {
  const dna = computeBehaviourDNA();
  const light = isLightMode();
  const sixAxes = [...dna.axes, Math.min(96, 65 + state.goals.length * 5)];
  const sixLabels = [...dna.labels, 'Goal Focus'];

  document.getElementById('mainContent').innerHTML = `
    <div class="card scroll-reveal p-5 border-blue-500/30 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
      <div>
        <span class="text-[11px] font-bold uppercase text-teal-400">Your Financial DNA Profile</span>
        <h2 class="text-xl font-bold text-white mt-0.5">${escapeHtml(dna.profileType)}</h2>
        <p class="text-xs sm:text-sm text-slate-300 mt-1">${escapeHtml(dna.reason)}</p>
      </div>
      <span class="text-xs px-3 py-1.5 rounded-xl bg-teal-500/15 border border-teal-500/30 text-teal-400 font-semibold shrink-0">Payday Velocity: 46% in W1</span>
    </div>

    <div class="grid grid-cols-1 lg:grid-cols-12 gap-5">
      <div class="lg:col-span-6 card scroll-reveal p-4 sm:p-5">
        <h3 class="text-sm font-semibold text-white mb-3">6-Axis Habit Radar</h3>
        <div class="relative h-72"><canvas id="chartBehaviourRadar"></canvas></div>
      </div>
      <div class="lg:col-span-6 space-y-4">
        <div class="card scroll-reveal p-4 grid grid-cols-2 gap-2.5 text-xs">
          <div class="p-3 rounded-xl bg-[#0B1220] border border-slate-800"><span class="text-slate-400 block">Spending Discipline</span><strong class="text-blue-400 text-base">${dna.spendingDiscipline}/100</strong></div>
          <div class="p-3 rounded-xl bg-[#0B1220] border border-slate-800"><span class="text-slate-400 block">Saving Consistency</span><strong class="text-teal-400 text-base">${dna.savingConsistency}/100</strong></div>
          <div class="p-3 rounded-xl bg-[#0B1220] border border-slate-800"><span class="text-slate-400 block">Budget Control</span><strong class="text-amber-400 text-base">${dna.budgetControl}/100</strong></div>
          <div class="p-3 rounded-xl bg-[#0B1220] border border-slate-800"><span class="text-slate-400 block">Financial Risk Behavior</span><strong class="text-white text-base">${dna.riskBehaviour}/100</strong></div>
        </div>
        <div class="card scroll-reveal p-4 sm:p-5">
          <h3 class="text-sm font-semibold text-white mb-2">Weekly Spending Pattern</h3>
          <div class="relative h-44"><canvas id="chartWeekDecay"></canvas></div>
        </div>
      </div>
    </div>
  `;

  lucide.createIcons();
  charts.radar = new Chart(document.getElementById('chartBehaviourRadar'), {
    type: 'radar',
    data: {
      labels: sixLabels,
      datasets: [
        {
          label: 'Score',
          data: sixAxes,
          backgroundColor: 'rgba(59, 130, 246, 0.22)',
          borderColor: '#3B82F6',
          pointBackgroundColor: '#14B8A6'
        }
      ]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      scales: {
        r: {
          min: 0,
          max: 100,
          grid: { color: light ? 'rgba(15,23,42,0.12)' : 'rgba(148,163,184,0.14)' },
          angleLines: { color: light ? 'rgba(15,23,42,0.12)' : 'rgba(148,163,184,0.14)' },
          pointLabels: { color: light ? '#334155' : '#CBD5E1', font: { size: 11 } },
          ticks: { display: false }
        }
      },
      plugins: { legend: { display: false } }
    }
  });

  charts.decay = new Chart(document.getElementById('chartWeekDecay'), {
    type: 'bar',
    data: {
      labels: ['W1', 'W2', 'W3', 'W4'],
      datasets: [
        {
          label: 'Avg Spend',
          data: [36500, 18200, 9800, 15500],
          backgroundColor: ['#3B82F6', '#6366F1', '#14B8A6', '#F59E0B'],
          borderRadius: 6
        }
      ]
    },
    options: baseChartOptions(true)
  });
}

// -------------------------------------------------------------------------
// 6. AI FINANCIAL ASSISTANT (DEMO RULE-BASED ENGINE, ENGLISH & HINDI)
// -------------------------------------------------------------------------
function getAssistantPrompts(lang) {
  return lang === 'hi'
    ? [
        'मेरा सबसे ज्यादा पैसा कहाँ जा रहा है?',
        'क्या मैं ₹75,000 का लैपटॉप खरीद सकता हूँ?',
        'मैं हर महीने ₹10,000 कैसे बचा सकता हूँ?',
        'मेरा सबसे बड़ा वित्तीय जोखिम क्या है?',
        'मेरी बचत मुझे कितने समय तक चला सकती है?',
        'मेरे अगले 12 महीनों का अनुमान बताएं',
        'मेरा वित्तीय हेल्थ स्कोर समझाएं',
        'मेरे लिए एक बचत योजना बनाएं'
      ]
    : [
        'Where does most of my money go?',
        'Can I afford a ₹75,000 laptop?',
        'How can I save ₹10,000 every month?',
        'What is my biggest financial risk?',
        'How long can my savings support me?',
        'Predict my next 12 months.',
        'Explain my financial health score.',
        'Create a savings plan for me.'
      ];
}

function renderAssistant() {
  const m = computeCoreMetrics();
  const lang = state.assistantLang;
  const prompts = getAssistantPrompts(lang);

  document.getElementById('mainContent').innerHTML = `
    <div class="flex flex-wrap items-center justify-between gap-2">
      <span class="text-[11px] font-medium px-2.5 py-1 rounded-full bg-amber-500/15 text-amber-400 border border-amber-500/30">Demo AI Mode • Grounded in Dashboard Math (Not Financial Advice)</span>
      <div class="flex items-center gap-2">
        <button onclick="clearAssistantChat()" class="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs text-slate-300">Clear</button>
        <div class="flex items-center gap-1 bg-[#111C2E] p-1 rounded-xl border border-slate-800">
          <button onclick="state.assistantLang='en'; saveState(); renderAssistant();" class="px-3 py-1 rounded-lg text-xs font-semibold ${lang === 'en' ? 'bg-blue-600 text-white' : 'text-slate-400'}">English</button>
          <button onclick="state.assistantLang='hi'; saveState(); renderAssistant();" class="px-3 py-1 rounded-lg text-xs font-semibold ${lang === 'hi' ? 'bg-blue-600 text-white' : 'text-slate-400'}">हिन्दी</button>
        </div>
      </div>
    </div>

    <div class="grid grid-cols-1 lg:grid-cols-12 gap-5">
      <div class="lg:col-span-8 card p-4 sm:p-5 flex flex-col h-[480px]">
        <div id="chatScroll" class="flex-1 overflow-y-auto space-y-3 pr-1">
          ${state.chatMessages.map(msg => `
            <div class="flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}">
              <div class="max-w-[85%] rounded-2xl px-4 py-2.5 text-xs sm:text-sm ${msg.role === 'user' ? 'bg-blue-600 text-white' : 'bg-[#0B1220] border border-slate-800 text-slate-200'}">
                <p class="leading-relaxed whitespace-pre-line">${escapeHtml(msg.text)}</p>
                ${msg.cards ? `<div class="grid grid-cols-2 gap-2 mt-2.5">${msg.cards.map(c => `<div class="p-2 rounded-xl bg-[#111C2E] border border-slate-700/70"><span class="text-[10px] text-slate-400 block">${escapeHtml(c.label)}</span><strong class="text-xs sm:text-sm text-teal-400">${escapeHtml(c.value)}</strong></div>`).join('')}</div>` : ''}
              </div>
            </div>
          `).join('')}
        </div>
        <form onsubmit="sendAssistantMessage(event)" class="mt-3 pt-3 border-t border-slate-800 flex gap-2">
          <input id="chatInput" required placeholder="${lang === 'hi' ? 'अपना प्रश्न पूछें...' : 'Ask anything about your money...'}" class="flex-1 px-4 py-2 rounded-xl bg-[#0B1220] border border-slate-700 text-sm text-white focus:outline-none focus:border-blue-500" />
          <button type="submit" class="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-sm font-semibold">Send</button>
        </form>
      </div>
      <div class="lg:col-span-4 space-y-4">
        <div class="card p-4">
          <h3 class="text-sm font-semibold text-white mb-2.5">${lang === 'hi' ? 'सुझाए गए प्रश्न' : 'Quick Questions'}</h3>
          <div class="space-y-2">
            ${prompts.map((q, i) => `<button onclick="askSuggested(${i})" class="w-full text-left p-2.5 rounded-xl bg-[#0B1220] hover:bg-slate-800/80 border border-slate-800 text-xs text-slate-300 transition">${escapeHtml(q)}</button>`).join('')}
          </div>
        </div>
        <div class="card p-4 space-y-2 text-xs">
          <div class="flex justify-between"><span class="text-slate-400">Surplus</span><strong class="text-teal-400">${formatINR(m.monthlySurplus)}</strong></div>
          <div class="flex justify-between"><span class="text-slate-400">Savings</span><strong class="text-white">${formatINR(m.totalSavings)}</strong></div>
          <div class="flex justify-between"><span class="text-slate-400">Runway</span><strong class="text-blue-400">${m.runwayMonths.toFixed(1)} Mo</strong></div>
        </div>
      </div>
    </div>
  `;

  lucide.createIcons();
  const cs = document.getElementById('chatScroll');
  if (cs) cs.scrollTop = cs.scrollHeight;
}

async function dispatchCopilotQuery(text) {
  state.chatMessages.push({ role: 'user', text });
  if (window.ArthAPI && window.ArthAPI.isBackendAvailable()) {
    try {
      const res = await window.ArthAPI.askCopilot(text, state.assistantLang || 'en');
      const r = res && (res.reply || res);
      if (r && r.text) {
        state.chatMessages.push({
          role: 'assistant',
          text: r.text,
          cards: r.cards
        });
        saveState();
        renderAssistant();
        return;
      }
    } catch (err) {
      // Fall back to deterministic client engine transparently
    }
  }
  const reply = generateGroundedReply(text);
  state.chatMessages.push({ role: 'assistant', text: reply.text, cards: reply.cards });
  saveState();
  renderAssistant();
}

function sendAssistantMessage(e) {
  e.preventDefault();
  const input = document.getElementById('chatInput');
  const text = input.value.trim();
  if (!text) return;
  dispatchCopilotQuery(text);
}

function askSuggested(index) {
  const prompts = getAssistantPrompts(state.assistantLang);
  const q = prompts[index];
  if (!q) return;
  dispatchCopilotQuery(q);
}

function clearAssistantChat() {
  state.chatMessages = [DEFAULT_STATE.chatMessages[0]];
  saveState();
  renderAssistant();
  showToast('Chat cleared', 'info');
}

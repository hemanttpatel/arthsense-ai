// =========================================================================
// ArthSense AI — Signature Modules:
// 1. Financial Flight Plan
// 2. Decision Replay ("See Impact Before You Act")
// 3. Executive Financial Scorecard (Print / PDF Ready)
// =========================================================================

// -------------------------------------------------------------------------
// 1. YOUR FINANCIAL FLIGHT PLAN
// -------------------------------------------------------------------------
function computeFlightPlanMetrics() {
  const m = computeCoreMetrics();
  const fp = state.flightPlan || { targetSavings: 600000, targetDate: '2027-12-31', plannedPurchase: 60000 };
  const target = Math.max(10000, Number(fp.targetSavings) || 600000);
  const planned = Math.max(0, Number(fp.plannedPurchase) || 0);
  const monthsLeft = monthsBetweenNowAnd(fp.targetDate || '2027-12-31');
  const totalNeeded = Math.max(0, target + planned - m.totalSavings);
  const requiredMonthly = Math.ceil(totalNeeded / monthsLeft);
  const gap = requiredMonthly - m.monthlySurplus;
  const feasible = gap <= 0;

  return { m, fp, target, planned, monthsLeft, totalNeeded, requiredMonthly, gap, feasible };
}

function renderFlightPlan() {
  const d = computeFlightPlanMetrics();
  const labels = Array.from({ length: d.monthsLeft }, (_, i) => `M${i + 1}`);
  const requiredPath = labels.map((_, i) => Math.round(d.m.totalSavings + d.requiredMonthly * (i + 1)));
  const currentPath = labels.map((_, i) => Math.round(d.m.totalSavings + d.m.monthlySurplus * (i + 1)));

  const m1Buf = Math.min(d.target, d.m.totalSavings + d.m.monthlySurplus);
  const m3Mile = Math.min(d.target, d.m.totalSavings + d.m.monthlySurplus * 3);
  const m6Opt = Math.min(d.target, d.m.totalSavings + d.m.monthlySurplus * 6);

  document.getElementById('mainContent').innerHTML = `
    <div class="card scroll-reveal p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5 items-end">
      <div>
        <label class="text-xs text-slate-400 block mb-1">Target Savings (₹)</label>
        <input type="number" min="10000" step="10000" value="${d.target}" oninput="state.flightPlan.targetSavings=Number(this.value)||10000; saveState(); renderFlightPlan();" class="w-full px-3 py-2 rounded-xl bg-[#0B1224] border border-slate-700 text-sm text-white" />
      </div>
      <div>
        <label class="text-xs text-slate-400 block mb-1">Target Date</label>
        <input type="date" value="${escapeHtml(d.fp.targetDate)}" onchange="state.flightPlan.targetDate=this.value; saveState(); destroyCharts(); renderFlightPlan();" class="w-full px-3 py-2 rounded-xl bg-[#0B1224] border border-slate-700 text-sm text-white" />
      </div>
      <div>
        <label class="text-xs text-slate-400 block mb-1">Planned Purchases (₹)</label>
        <input type="number" min="0" step="5000" value="${d.planned}" oninput="state.flightPlan.plannedPurchase=Number(this.value)||0; saveState(); destroyCharts(); renderFlightPlan();" class="w-full px-3 py-2 rounded-xl bg-[#0B1224] border border-slate-700 text-sm text-white" />
      </div>
      <div class="p-2.5 rounded-xl bg-[#0B1224] border border-slate-800 flex items-center justify-between">
        <span class="text-xs text-slate-400">Feasibility</span>
        <span class="text-xs font-bold px-2.5 py-0.5 rounded-full ${d.feasible ? 'bg-teal-500/15 text-teal-400' : 'bg-amber-500/15 text-amber-400'}">${d.feasible ? 'On Track' : 'Needs Adjustment'}</span>
      </div>
    </div>

    <div class="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
      <div class="card scroll-reveal p-4"><span class="text-xs text-slate-400">Required / Month</span><p class="font-mono-inr text-xl font-bold text-white mt-1">${formatINR(d.requiredMonthly)}</p></div>
      <div class="card scroll-reveal p-4"><span class="text-xs text-slate-400">Current Surplus / Mo</span><p class="font-mono-inr text-xl font-bold text-teal-400 mt-1">${formatINR(d.m.monthlySurplus)}</p></div>
      <div class="card scroll-reveal p-4"><span class="text-xs text-slate-400">Monthly Gap</span><p class="font-mono-inr text-xl font-bold ${d.gap <= 0 ? 'text-teal-400' : 'text-amber-400'} mt-1">${d.gap <= 0 ? 'Surplus +' + formatINR(Math.abs(d.gap)) : '-' + formatINR(d.gap)}</p></div>
      <div class="card scroll-reveal p-4"><span class="text-xs text-slate-400">Time Horizon</span><p class="font-mono-inr text-xl font-bold text-cyan-400 mt-1">${d.monthsLeft} Months</p></div>
    </div>

    <!-- 4-Stage Milestone Flight Path -->
    <div class="card scroll-reveal p-5 space-y-3">
      <div class="flex items-center justify-between">
        <h3 class="text-sm font-semibold text-white flex items-center gap-2"><i data-lucide="plane-takeoff" class="w-4 h-4 text-cyan-400"></i> Milestone Flight Path</h3>
        <span class="text-xs text-slate-400">${d.feasible ? 'Current pace reaches target ahead of schedule' : `Trim ${formatINR(d.gap)}/mo discretionary spend to close gap`}</span>
      </div>
      <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div class="p-3.5 rounded-xl bg-[#0B1224] border border-blue-500/30">
          <span class="text-[10px] font-bold uppercase text-blue-400">Month 1 • Buffer</span>
          <p class="font-mono-inr text-base font-bold text-white mt-1">${formatINR(m1Buf)}</p>
          <p class="text-[11px] text-slate-400 mt-0.5">Lock automated SIP & emergency cushion</p>
        </div>
        <div class="p-3.5 rounded-xl bg-[#0B1224] border border-cyan-500/30">
          <span class="text-[10px] font-bold uppercase text-cyan-400">Month 3 • Milestone</span>
          <p class="font-mono-inr text-base font-bold text-white mt-1">${formatINR(m3Mile)}</p>
          <p class="text-[11px] text-slate-400 mt-0.5">Absorb planned purchases cleanly</p>
        </div>
        <div class="p-3.5 rounded-xl bg-[#0B1224] border border-indigo-500/30">
          <span class="text-[10px] font-bold uppercase text-indigo-400">Month 6 • Optimize</span>
          <p class="font-mono-inr text-base font-bold text-white mt-1">${formatINR(m6Opt)}</p>
          <p class="text-[11px] text-slate-400 mt-0.5">Rebalance surplus & prepay high EMI</p>
        </div>
        <div class="p-3.5 rounded-xl bg-[#0B1224] border border-teal-500/40">
          <span class="text-[10px] font-bold uppercase text-teal-400">Arrival • ${escapeHtml(d.fp.targetDate)}</span>
          <p class="font-mono-inr text-base font-bold text-teal-400 mt-1">${formatINR(d.target)}</p>
          <p class="text-[11px] text-slate-400 mt-0.5">Target reserve + purchases funded</p>
        </div>
      </div>
    </div>

    <div class="card scroll-reveal p-5">
      <h3 class="text-sm font-semibold text-white mb-3">Flight Trajectory: Current Pace vs Required Pace</h3>
      <div class="relative h-64"><canvas id="chartFlightPlan"></canvas></div>
    </div>
  `;

  lucide.createIcons();
  charts.flightPlan = new Chart(document.getElementById('chartFlightPlan'), {
    type: 'line',
    data: {
      labels,
      datasets: [
        { label: 'Required Path', data: requiredPath, borderColor: '#06B6D4', borderDash: [5, 4], tension: 0.25 },
        { label: 'Current Pace', data: currentPath, borderColor: '#14B8A6', backgroundColor: 'rgba(20, 184, 166, 0.14)', fill: true, tension: 0.25 }
      ]
    },
    options: baseChartOptions(true)
  });
}

// -------------------------------------------------------------------------
// 2. DECISION REPLAY ("SEE IMPACT BEFORE YOU ACT")
// -------------------------------------------------------------------------
const REPLAY_PRESETS = {
  laptop_75k: { title: 'Buy ₹75,000 Laptop', cost: 75000, monthlyDelta: 0 },
  vacation_65k: { title: 'Take ₹65,000 Vacation', cost: 65000, monthlyDelta: 0 },
  sip_15k: { title: 'Start ₹15,000 Monthly SIP', cost: 0, monthlyDelta: -15000 },
  rent_up_8k: { title: 'Upgrade Rent (+₹8,000/mo)', cost: 0, monthlyDelta: -8000 }
};

function applyReplayPreset(key) {
  const p = REPLAY_PRESETS[key];
  if (!p) return;
  state.decisionReplay = { preset: key, ...p };
  saveState();
  destroyCharts();
  renderDecisionReplay();
}

function renderDecisionReplay() {
  const m = computeCoreMetrics();
  const dr = state.decisionReplay || { preset: 'laptop_75k', title: 'Buy ₹75,000 Laptop', cost: 75000, monthlyDelta: 0 };

  const newBalance = Math.max(0, m.totalBalance - (Number(dr.cost) || 0));
  const newSavings = Math.max(0, m.totalSavings - Math.max(0, (Number(dr.cost) || 0) - m.liquidCash));
  const newSurplus = m.monthlySurplus + (Number(dr.monthlyDelta) || 0);
  const newExpenses = m.monthlyExpenses - Math.min(0, Number(dr.monthlyDelta) || 0);
  const newRunway = newExpenses > 0 ? newSavings / newExpenses : 0;
  const newRate = m.monthlyIncome > 0 ? (newSurplus / m.monthlyIncome) * 100 : 0;
  const newHealth = Math.max(15, Math.min(98, Math.round(m.healthScore + (newSurplus - m.monthlySurplus) / 2500 - ((Number(dr.cost) || 0) / 35000))));
  const goalDelayMonths = dr.cost > 0 ? Math.max(0, Math.ceil(dr.cost / Math.max(5000, m.monthlySurplus))) : (dr.monthlyDelta < 0 ? 1 : 0);

  const horizonPts = [1, 3, 6, 12];
  const baselineTimeline = horizonPts.map(mo => Math.round(m.totalBalance + m.monthlySurplus * mo));
  const postDecisionTimeline = horizonPts.map(mo => Math.round(m.totalBalance - (Number(dr.cost) || 0) + newSurplus * mo));

  document.getElementById('mainContent').innerHTML = `
    <div class="flex flex-wrap items-center justify-between gap-2">
      <div class="flex flex-wrap gap-2">
        ${Object.entries(REPLAY_PRESETS).map(([k, v]) => `
          <button onclick="applyReplayPreset('${k}')" class="px-3 py-1.5 rounded-xl text-xs font-semibold border transition ${dr.preset === k ? 'bg-blue-600 text-white border-blue-500' : 'bg-[#0F172A] text-slate-300 border-slate-800 hover:border-slate-700'}">
            ${escapeHtml(v.title)}
          </button>
        `).join('')}
      </div>
    </div>

    <div class="card scroll-reveal p-4 grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
      <div>
        <label class="text-xs text-slate-400 block mb-1">Decision Title</label>
        <input value="${escapeHtml(dr.title)}" oninput="state.decisionReplay.title=this.value; state.decisionReplay.preset='custom'; saveState();" class="w-full px-3 py-2 rounded-xl bg-[#0B1224] border border-slate-700 text-sm text-white" />
      </div>
      <div>
        <label class="text-xs text-slate-400 block mb-1">One-Time Cost (₹)</label>
        <input type="number" min="0" step="5000" value="${dr.cost}" oninput="state.decisionReplay.cost=Number(this.value)||0; state.decisionReplay.preset='custom'; saveState(); destroyCharts(); renderDecisionReplay();" class="w-full px-3 py-2 rounded-xl bg-[#0B1224] border border-slate-700 text-sm text-white" />
      </div>
      <div>
        <label class="text-xs text-slate-400 block mb-1">Monthly Cashflow Shift (₹/mo)</label>
        <input type="number" step="1000" value="${dr.monthlyDelta}" oninput="state.decisionReplay.monthlyDelta=Number(this.value)||0; state.decisionReplay.preset='custom'; saveState(); destroyCharts(); renderDecisionReplay();" class="w-full px-3 py-2 rounded-xl bg-[#0B1224] border border-slate-700 text-sm text-white" />
      </div>
    </div>

    <!-- Side-by-Side Current vs Post-Decision Deltas -->
    <div class="grid grid-cols-2 lg:grid-cols-5 gap-3.5">
      <div class="card scroll-reveal p-4"><span class="text-[11px] text-slate-400">Net Balance</span><p class="font-mono-inr text-base font-bold text-white mt-1">${formatINR(m.totalBalance)} → <span class="text-amber-400">${formatINR(newBalance)}</span></p></div>
      <div class="card scroll-reveal p-4"><span class="text-[11px] text-slate-400">Monthly Surplus</span><p class="font-mono-inr text-base font-bold text-white mt-1">${formatINR(m.monthlySurplus)} → <span class="${newSurplus >= 0 ? 'text-teal-400' : 'text-red-400'}">${formatINR(newSurplus)}</span></p></div>
      <div class="card scroll-reveal p-4"><span class="text-[11px] text-slate-400">Emergency Runway</span><p class="font-mono-inr text-base font-bold text-white mt-1">${m.runwayMonths.toFixed(2)}m → <span class="text-cyan-400">${newRunway.toFixed(2)}m</span></p></div>
      <div class="card scroll-reveal p-4"><span class="text-[11px] text-slate-400">Goal Delay</span><p class="font-mono-inr text-base font-bold ${goalDelayMonths > 0 ? 'text-amber-400' : 'text-teal-400'} mt-1">+${goalDelayMonths} Months</p></div>
      <div class="card scroll-reveal p-4 col-span-2 lg:col-span-1"><span class="text-[11px] text-slate-400">Health Index</span><p class="font-mono-inr text-base font-bold text-white mt-1">${m.healthScore} → <span class="${newHealth >= m.healthScore ? 'text-teal-400' : 'text-amber-400'}">${newHealth}</span></p></div>
    </div>

    <!-- 1 / 3 / 6 / 12-Month Impact Timeline + Chart -->
    <div class="grid grid-cols-1 lg:grid-cols-12 gap-5">
      <div class="lg:col-span-4 card scroll-reveal p-4 space-y-2.5">
        <h3 class="text-sm font-semibold text-white">1 / 3 / 6 / 12-Month Impact</h3>
        ${horizonPts.map((mo, i) => `
          <div class="p-3 rounded-xl bg-[#0B1224] border border-slate-800 flex items-center justify-between text-xs">
            <span class="font-semibold text-slate-300">Month ${mo}</span>
            <div class="font-mono-inr text-right">
              <div class="text-white">${formatINR(postDecisionTimeline[i])}</div>
              <div class="text-[10px] text-amber-400">${formatINR(postDecisionTimeline[i] - baselineTimeline[i])} vs baseline</div>
            </div>
          </div>
        `).join('')}
      </div>
      <div class="lg:col-span-8 card scroll-reveal p-4 sm:p-5">
        <h3 class="text-sm font-semibold text-white mb-3">Replay Curve: Baseline vs "${escapeHtml(dr.title)}"</h3>
        <div class="relative h-64"><canvas id="chartDecisionReplay"></canvas></div>
      </div>
    </div>
  `;

  lucide.createIcons();
  charts.replay = new Chart(document.getElementById('chartDecisionReplay'), {
    type: 'line',
    data: {
      labels: ['Month 1', 'Month 3', 'Month 6', 'Month 12'],
      datasets: [
        { label: 'Without Decision', data: baselineTimeline, borderColor: '#14B8A6', borderDash: [5, 4], tension: 0.3 },
        { label: 'After Decision', data: postDecisionTimeline, borderColor: '#3B82F6', backgroundColor: 'rgba(59, 130, 246, 0.16)', fill: true, tension: 0.3 }
      ]
    },
    options: baseChartOptions(true)
  });
}

// -------------------------------------------------------------------------
// 3. EXECUTIVE FINANCIAL SCORECARD (PRINT / SAVE PDF READY)
// -------------------------------------------------------------------------
function renderScorecard() {
  const m = computeCoreMetrics();
  const dna = computeBehaviourDNA();
  const series = getDynamicMonthlySeries();
  const dec = series[series.length - 1];
  const nov = state.monthlyHistory[4] || dec;
  const topCat = [
    { name: 'Housing', amt: dec.housing },
    { name: 'Food', amt: dec.food },
    { name: 'EMI/SIP', amt: dec.other },
    { name: 'Shopping', amt: dec.shopping }
  ].sort((a, b) => b.amt - a.amt)[0];
  const prevSurplus = nov.income - nov.expenses;
  const momDelta = m.monthlySurplus - prevSurplus;

  document.getElementById('mainContent').innerHTML = `
    <div class="flex items-center justify-between gap-3 no-print">
      <span class="text-xs text-slate-400">Executive Monthly Financial Scorecard • ${escapeHtml(state.profile.name)}</span>
      <button onclick="window.print()" class="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold flex items-center gap-2">
        <i data-lucide="printer" class="w-4 h-4"></i>
        <span>Print / Save PDF</span>
      </button>
    </div>

    <div class="card scroll-reveal p-6 space-y-6 print-bill-area">
      <div class="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-slate-800">
        <div>
          <span class="text-[11px] font-bold uppercase tracking-wider text-cyan-400">ArthSense AI Monthly Report Card</span>
          <h2 class="text-2xl font-bold text-white mt-1">${escapeHtml(state.profile.name)} — Dec 2026</h2>
          <p class="text-xs text-slate-400 mt-0.5">${escapeHtml(state.profile.role)} • DNA Profile: <strong class="text-teal-400">${escapeHtml(dna.profileType)}</strong></p>
        </div>
        <div class="text-right">
          <span class="text-xs text-slate-400 block">Overall Health Index</span>
          <strong class="font-mono-inr text-3xl font-extrabold text-teal-400">${m.healthScore}/100</strong>
          <span class="block text-xs text-white font-semibold">${m.scoreLabel}</span>
        </div>
      </div>

      <div class="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div class="p-4 rounded-xl bg-[#0B1224] border border-slate-800"><span class="text-xs text-slate-400">Savings Rate</span><strong class="font-mono-inr block text-xl text-teal-400 mt-1">${m.savingsRate.toFixed(1)}%</strong></div>
        <div class="p-4 rounded-xl bg-[#0B1224] border border-slate-800"><span class="text-xs text-slate-400">Top Category</span><strong class="block text-xl text-white mt-1">${topCat.name} (${formatINR(topCat.amt)})</strong></div>
        <div class="p-4 rounded-xl bg-[#0B1224] border border-slate-800"><span class="text-xs text-slate-400">MoM Surplus Shift</span><strong class="font-mono-inr block text-xl ${momDelta >= 0 ? 'text-teal-400' : 'text-amber-400'} mt-1">${momDelta >= 0 ? '+' : ''}${formatINR(momDelta)}</strong></div>
        <div class="p-4 rounded-xl bg-[#0B1224] border border-slate-800"><span class="text-xs text-slate-400">Emergency Runway</span><strong class="font-mono-inr block text-xl text-cyan-400 mt-1">${m.runwayMonths.toFixed(2)} Mo</strong></div>
      </div>

      <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div class="p-4 rounded-xl bg-[#0B1224] border border-slate-800 space-y-2">
          <h3 class="text-sm font-semibold text-white">Biggest Wealth Opportunity</h3>
          <p class="text-xs text-slate-300 leading-relaxed">
            Redirecting <strong class="font-mono-inr text-teal-400">${formatINR(m.activeSubs)}/mo</strong> from optional subscriptions and capping Food delivery by ₹2,500/mo adds <strong class="font-mono-inr text-white">₹6.2L+</strong> over 5 years in a 12% index SIP.
          </p>
        </div>
        <div class="p-4 rounded-xl bg-[#0B1224] border border-slate-800 space-y-2">
          <h3 class="text-sm font-semibold text-white">Key Sub-Scores</h3>
          <div class="text-xs space-y-1 text-slate-300">
            <div class="flex justify-between"><span>Savings Discipline</span><strong class="font-mono-inr text-teal-400">${m.healthBreakdown.savingsDiscipline}/100</strong></div>
            <div class="flex justify-between"><span>Debt Burden Health</span><strong class="font-mono-inr text-blue-400">${m.healthBreakdown.debtBurdenScore}/100</strong></div>
            <div class="flex justify-between"><span>Liquidity & Runway</span><strong class="font-mono-inr text-cyan-400">${m.healthBreakdown.emergencyStrength}/100</strong></div>
          </div>
        </div>
      </div>
    </div>
  `;
  lucide.createIcons();
}

// -------------------------------------------------------------------------
// 4. FRAUD & ANOMALY WATCH (RULE-BASED MVP ANOMALY DETECTION)
// -------------------------------------------------------------------------
function detectTransactionAnomalies() {
  const expTxs = state.transactions.filter(t => t.type === 'expense');
  const nonHousing = expTxs.filter(t => t.category !== 'Housing');
  const avgExp = nonHousing.length ? nonHousing.reduce((s, t) => s + t.amount, 0) / nonHousing.length : 5000;

  const anomalies = [];

  // 1. Substantially above typical spending (>2x non-housing average)
  nonHousing.forEach(t => {
    if (t.amount > avgExp * 2) {
      anomalies.push({
        id: 'anom_high_' + t.id,
        severity: 'High',
        type: 'High Spend Outlier',
        title: `${t.description} (${formatINR(t.amount)})`,
        reason: `Amount is ${(t.amount / Math.max(1, avgExp)).toFixed(1)}× higher than your average non-housing transaction (${formatINR(avgExp)}).`,
        date: t.date
      });
    }
  });

  // 2. Potential duplicate entries (same amount & category)
  const seen = {};
  expTxs.forEach(t => {
    const key = `${t.category}_${t.amount}`;
    if (seen[key]) {
      anomalies.push({
        id: 'anom_dup_' + t.id,
        severity: 'Moderate',
        type: 'Potential Duplicate',
        title: `${t.description} (${formatINR(t.amount)})`,
        reason: `Matches an earlier ${t.category} charge of ${formatINR(t.amount)} (${seen[key].date}).`,
        date: t.date
      });
    } else {
      seen[key] = t;
    }
  });

  // 3. Unusual category spending spike (Food +18% MoM)
  const series = getDynamicMonthlySeries();
  const dec = series[series.length - 1];
  const nov = state.monthlyHistory[4] || dec;
  if (dec.food > nov.food * 1.15) {
    anomalies.push({
      id: 'anom_cat_food',
      severity: 'Moderate',
      type: 'Category Spike',
      title: `Food Category Spike (${formatINR(dec.food)})`,
      reason: `Food spending rose ${Math.round(((dec.food - nov.food) / nov.food) * 100)}% vs Nov (${formatINR(nov.food)}).`,
      date: '2026-12'
    });
  }

  // 4. Optional recurring commitments check
  state.recurring.filter(r => r.active && !r.essential && r.amount >= 3000).forEach(r => {
    anomalies.push({
      id: 'anom_rec_' + r.id,
      severity: 'Low',
      type: 'Recurring Commitment',
      title: `${r.name} (${formatINR(r.amount)}/mo)`,
      reason: `High-value optional recurring charge scheduled on day ${r.day} each month.`,
      date: `Day ${r.day}`
    });
  });

  return anomalies;
}

function renderAnomalyWatch() {
  const dismissed = state.dismissedAnomalies || [];
  const allAnoms = detectTransactionAnomalies();
  const activeAnoms = allAnoms.filter(a => !dismissed.includes(a.id));
  const tone = {
    High: 'bg-red-500/15 text-red-400 border-red-500/30',
    Moderate: 'bg-amber-500/15 text-amber-400 border-amber-500/30',
    Low: 'bg-blue-500/15 text-blue-400 border-blue-500/30'
  };

  document.getElementById('mainContent').innerHTML = `
    <div class="card scroll-reveal p-4 border-amber-500/25 flex flex-wrap items-center justify-between gap-3">
      <div>
        <span class="text-[10px] font-bold uppercase tracking-wider text-amber-400">Rule-Based Anomaly Detection (MVP)</span>
        <p class="text-xs text-slate-300 mt-0.5">Flags statistical outliers, potential duplicates & category spikes. Not bank-grade fraud detection.</p>
      </div>
      ${dismissed.length ? `<button onclick="restoreDismissedAnomalies()" class="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs text-slate-200">Restore Dismissed (${dismissed.length})</button>` : ''}
    </div>

    <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
      ${activeAnoms.length ? activeAnoms.map(a => `
        <div class="card scroll-reveal p-4 space-y-2.5 flex flex-col justify-between">
          <div>
            <div class="flex items-center justify-between gap-2">
              <span class="text-[11px] text-slate-400">${escapeHtml(a.type)} • ${escapeHtml(a.date)}</span>
              <span class="text-[10px] font-bold uppercase px-2 py-0.5 rounded-full border ${tone[a.severity] || tone.Low}">${a.severity}</span>
            </div>
            <h3 class="text-sm font-semibold text-white mt-1">${escapeHtml(a.title)}</h3>
            <p class="text-xs text-slate-300 mt-1.5 p-2.5 rounded-xl bg-[#0B1224] border border-slate-800">${escapeHtml(a.reason)}</p>
          </div>
          <div class="flex justify-end gap-2 pt-2 border-t border-slate-800">
            <button onclick="dismissAnomaly('${a.id}')" class="px-3 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs text-slate-200">Review & Dismiss</button>
            <button onclick="navigateTo('transactions')" class="px-3 py-1 rounded-lg bg-blue-600 hover:bg-blue-500 text-xs text-white">Inspect</button>
          </div>
        </div>
      `).join('') : `
        <div class="card p-8 text-center md:col-span-2">
          <p class="text-sm font-semibold text-teal-400">All anomaly alerts reviewed</p>
          <p class="text-xs text-slate-400 mt-1">No unreviewed outliers or duplicate charges detected.</p>
        </div>
      `}
    </div>
  `;
  lucide.createIcons();
}

function dismissAnomaly(id) {
  if (!Array.isArray(state.dismissedAnomalies)) state.dismissedAnomalies = [];
  if (!state.dismissedAnomalies.includes(id)) state.dismissedAnomalies.push(id);
  saveState();
  renderAnomalyWatch();
  showToast('Alert dismissed', 'info');
}

function restoreDismissedAnomalies() {
  state.dismissedAnomalies = [];
  saveState();
  renderAnomalyWatch();
  showToast('Alerts restored', 'info');
}

// -------------------------------------------------------------------------
// 5. USER PROFILE MODULE
// -------------------------------------------------------------------------
function renderProfile() {
  const p = state.profile;
  const m = computeCoreMetrics();
  const sess = getActiveSession() || { name: p.name, email: 'demo@arthsense.ai', isDemo: true };
  const dna = computeBehaviourDNA();

  document.getElementById('mainContent').innerHTML = `
    <div class="grid grid-cols-1 lg:grid-cols-12 gap-5">
      <div class="lg:col-span-5 card scroll-reveal p-6 space-y-4">
        <div class="flex items-center gap-4">
          <div class="w-16 h-16 rounded-2xl bg-gradient-to-tr from-blue-600 via-cyan-500 to-teal-400 flex items-center justify-center text-xl font-bold text-white shadow-lg">
            ${getUserInitials(p.name)}
          </div>
          <div>
            <h2 class="text-lg font-bold text-white">${escapeHtml(p.name)}</h2>
            <p class="text-xs text-slate-400">${escapeHtml(p.role)}</p>
            <span class="inline-block mt-1.5 text-[10px] font-semibold px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-400 border border-amber-500/30">
              ${sess.isDemo ? 'Demo Account Mode' : 'Local Demo Session'}
            </span>
          </div>
        </div>
        <div class="space-y-2 pt-3 border-t border-slate-800 text-xs">
          <div class="flex justify-between"><span class="text-slate-400">Session Email</span><strong class="text-white">${escapeHtml(sess.email)}</strong></div>
          <div class="flex justify-between"><span class="text-slate-400">DNA Archetype</span><strong class="text-teal-400">${escapeHtml(dna.profileType)}</strong></div>
          <div class="flex justify-between"><span class="text-slate-400">Risk Sensitivity</span><strong class="text-blue-400 capitalize">${escapeHtml(p.riskSensitivity)}</strong></div>
        </div>
        <div class="flex gap-2 pt-2">
          <button onclick="navigateTo('settings')" class="flex-1 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold">Edit Financial Profile</button>
          <button onclick="logoutDemoSession()" class="px-4 py-2 rounded-xl bg-red-500/15 hover:bg-red-500/25 border border-red-500/30 text-red-400 text-xs font-semibold">Logout</button>
        </div>
      </div>

      <div class="lg:col-span-7 card scroll-reveal p-6 space-y-4">
        <h3 class="text-sm font-semibold text-white">Account Financial Snapshot</h3>
        <div class="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs">
          <div class="p-3.5 rounded-xl bg-[#0B1224] border border-slate-800"><span class="text-slate-400 block">Total Net Balance</span><strong class="font-mono-inr text-base text-white mt-1 block">${formatINR(m.totalBalance)}</strong></div>
          <div class="p-3.5 rounded-xl bg-[#0B1224] border border-slate-800"><span class="text-slate-400 block">Monthly Income</span><strong class="font-mono-inr text-base text-teal-400 mt-1 block">${formatINR(m.monthlyIncome)}</strong></div>
          <div class="p-3.5 rounded-xl bg-[#0B1224] border border-slate-800"><span class="text-slate-400 block">Monthly Expenses</span><strong class="font-mono-inr text-base text-amber-400 mt-1 block">${formatINR(m.monthlyExpenses)}</strong></div>
          <div class="p-3.5 rounded-xl bg-[#0B1224] border border-slate-800"><span class="text-slate-400 block">Money Health</span><strong class="font-mono-inr text-base text-cyan-400 mt-1 block">${m.healthScore}/100</strong></div>
          <div class="p-3.5 rounded-xl bg-[#0B1224] border border-slate-800"><span class="text-slate-400 block">Active Goals</span><strong class="font-mono-inr text-base text-white mt-1 block">${state.goals.length}</strong></div>
          <div class="p-3.5 rounded-xl bg-[#0B1224] border border-slate-800"><span class="text-slate-400 block">Logged Entries</span><strong class="font-mono-inr text-base text-white mt-1 block">${state.transactions.length}</strong></div>
        </div>
      </div>
    </div>
  `;
  lucide.createIcons();
}

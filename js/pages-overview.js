// =========================================================================
// ArthSense AI — Overview Command Center, Smart Buy Advisor & Digital Twin 2.0
// =========================================================================

function buildSparklineSVG(points, strokeColor) {
  if (!points || points.length < 2) return '';
  const min = Math.min(...points);
  const max = Math.max(...points);
  const range = Math.max(1, max - min);
  const w = 72, h = 22;
  const coords = points.map((v, i) => {
    const x = (i / (points.length - 1)) * w;
    const y = h - 3 - ((v - min) / range) * (h - 6);
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  }).join(' ');
  return `<svg class="w-16 h-6 shrink-0 opacity-90" viewBox="0 0 ${w} ${h}" fill="none"><polyline points="${coords}" stroke="${strokeColor}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" /></svg>`;
}

function renderOverview() {
  const m = computeCoreMetrics();
  const twin = computeDigitalTwinProjection();
  const hist = getDynamicMonthlySeries();
  const activeRisks = computeRisks().filter(r => !state.reviewedRisks.includes(r.title) && (r.level === 'Critical' || r.level === 'High'));
  const light = isLightMode();
  const periodLabel =
    state.period === 'last_3_months' ? '3-Mo' :
    state.period === 'fy_2026' ? 'FY' : 'Monthly';

  const dec = hist[hist.length - 1];
  const nov = state.monthlyHistory[4] || dec;
  const topCats = [
    { name: 'Housing', amt: dec.housing },
    { name: 'Food', amt: dec.food },
    { name: 'EMI/SIP', amt: dec.other },
    { name: 'Shopping', amt: dec.shopping }
  ].sort((a, b) => b.amt - a.amt).slice(0, 3);

  const tickerItems = [
    `Balance: ${formatINR(m.totalBalance)}`,
    `Health Index: ${m.healthScore}/100 (${m.scoreLabel})`,
    `Cash Surplus: ${formatINR(m.monthlySurplus)}/mo`,
    `Emergency Runway: ${m.runwayMonths.toFixed(2)} Months`,
    `Upcoming Bills: ${formatINR(m.upcomingBillsTotal)}`,
    `Active SIPs: ${formatINR((state.sipPlans || []).filter(s => s.active).reduce((a, b) => a + b.monthly, 0))}/mo`,
    `Goals Progress: ${m.goalsOverallPct}%`
  ];
  const tickerHtml = [...tickerItems, ...tickerItems]
    .map(item => `<span class="px-3 py-1 rounded-full bg-[#0F172A]/80 border border-slate-800 text-[11px] font-medium text-slate-300 whitespace-nowrap">${escapeHtml(item)}</span>`)
    .join('');

  let runSav = Math.max(0, m.totalSavings - hist.reduce((s, h) => s + h.actualSavings, 0) + hist[0].actualSavings);
  const savSeries = hist.map((h, idx) => {
    if (idx === hist.length - 1) return m.totalSavings;
    if (idx > 0) runSav += h.actualSavings;
    return Math.max(0, Math.round(runSav));
  });

  const nextBill = state.recurring.find(r => r.active);
  const activeSubsList = state.recurring.filter(r => r.active && !r.essential);
  const unusualFoodPct = nov.food > 0 ? Math.round(((dec.food - nov.food) / nov.food) * 100) : 0;

  const wealthMode = state.wealthMode || 'balanced';
  const modeProjectionEnd =
    wealthMode === 'conservative' ? twin.endConservative :
    wealthMode === 'aggressive' ? twin.endAggressive : twin.endBalance;

  document.getElementById('mainContent').innerHTML = `
    <!-- Moving-Item Live Ticker -->
    <div class="ticker-wrap rounded-xl py-1 no-print">
      <div class="ticker-track">${tickerHtml}</div>
    </div>

    <!-- 6 Live KPI Cards with Inline Sparklines -->
    <div class="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3.5">
      <div class="card card-hover scroll-reveal p-4">
        <div class="flex items-center justify-between text-xs text-slate-400">
          <span>Total Balance</span>
          <span class="p-1.5 rounded-lg bg-blue-500/15 text-blue-400"><i data-lucide="wallet" class="w-3.5 h-3.5"></i></span>
        </div>
        <p class="font-mono-inr text-lg sm:text-xl font-bold text-white mt-1.5">${formatINR(m.totalBalance)}</p>
        <div class="flex items-center justify-between mt-1">
          <span class="text-[11px] text-teal-400 flex items-center gap-0.5"><i data-lucide="trending-up" class="w-3 h-3"></i> +11.4%</span>
          ${buildSparklineSVG([310, 345, 378, 415, 452, Math.round(m.totalBalance / 1000)], '#3B82F6')}
        </div>
      </div>

      <div class="card card-hover scroll-reveal p-4">
        <div class="flex items-center justify-between text-xs text-slate-400">
          <span>${periodLabel} Income</span>
          <span class="p-1.5 rounded-lg bg-teal-500/15 text-teal-400"><i data-lucide="arrow-down-left" class="w-3.5 h-3.5"></i></span>
        </div>
        <p class="font-mono-inr text-lg sm:text-xl font-bold text-white mt-1.5">${formatINR(m.periodIncome)}</p>
        <div class="flex items-center justify-between mt-1">
          <span class="text-[11px] text-teal-400 flex items-center gap-0.5"><i data-lucide="arrow-up-right" class="w-3 h-3"></i> +4.2%</span>
          ${buildSparklineSVG(hist.map(h => h.income), '#14B8A6')}
        </div>
      </div>

      <div class="card card-hover scroll-reveal p-4">
        <div class="flex items-center justify-between text-xs text-slate-400">
          <span>${periodLabel} Expenses</span>
          <span class="p-1.5 rounded-lg bg-amber-500/15 text-amber-400"><i data-lucide="arrow-up-right" class="w-3.5 h-3.5"></i></span>
        </div>
        <p class="font-mono-inr text-lg sm:text-xl font-bold text-white mt-1.5">${formatINR(m.periodExpenses)}</p>
        <div class="flex items-center justify-between mt-1">
          <span class="text-[11px] text-amber-400 flex items-center gap-0.5"><i data-lucide="activity" class="w-3 h-3"></i> +4.7%</span>
          ${buildSparklineSVG(hist.map(h => h.expenses), '#F59E0B')}
        </div>
      </div>

      <div class="card card-hover scroll-reveal p-4">
        <div class="flex items-center justify-between text-xs text-slate-400">
          <span>Total Savings</span>
          <span class="p-1.5 rounded-lg bg-indigo-500/15 text-indigo-400"><i data-lucide="piggy-bank" class="w-3.5 h-3.5"></i></span>
        </div>
        <p class="font-mono-inr text-lg sm:text-xl font-bold text-white mt-1.5">${formatINR(m.totalSavings)}</p>
        <div class="flex items-center justify-between mt-1">
          <span class="text-[11px] text-teal-400 flex items-center gap-0.5"><i data-lucide="shield-check" class="w-3 h-3"></i> ${m.runwayMonths.toFixed(2)}m</span>
          ${buildSparklineSVG(savSeries, '#06B6D4')}
        </div>
      </div>

      <div class="card card-hover scroll-reveal p-4">
        <div class="flex items-center justify-between text-xs text-slate-400">
          <span>Savings Rate</span>
          <span class="p-1.5 rounded-lg bg-teal-500/15 text-teal-400"><i data-lucide="percent" class="w-3.5 h-3.5"></i></span>
        </div>
        <p class="font-mono-inr text-lg sm:text-xl font-bold text-teal-400 mt-1.5">${m.savingsRate.toFixed(1)}%</p>
        <div class="flex items-center justify-between mt-1">
          <span class="text-[11px] text-teal-400">Goal 30%+</span>
          ${buildSparklineSVG(hist.map(h => Math.round(((h.income - h.expenses) / Math.max(1, h.income)) * 100)), '#22C55E')}
        </div>
      </div>

      <div class="card card-hover scroll-reveal p-4">
        <div class="flex items-center justify-between text-xs text-slate-400">
          <span>Cash Surplus</span>
          <span class="p-1.5 rounded-lg bg-cyan-500/15 text-cyan-400"><i data-lucide="trending-up" class="w-3.5 h-3.5"></i></span>
        </div>
        <p class="font-mono-inr text-lg sm:text-xl font-bold ${m.monthlySurplus >= 0 ? 'text-teal-400' : 'text-red-400'} mt-1.5">${formatINR(m.periodSurplus)}</p>
        <div class="flex items-center justify-between mt-1">
          <span class="text-[11px] text-slate-400">${formatINR(m.monthlySurplus)}/mo</span>
          ${buildSparklineSVG(hist.map(h => h.income - h.expenses), '#14B8A6')}
        </div>
      </div>
    </div>

    <!-- AI Money Health Index (5 Breakdown Bars) + Predictive Wealth Engine -->
    <div class="grid grid-cols-1 lg:grid-cols-12 gap-4">
      <div class="lg:col-span-5 card scroll-reveal p-5 space-y-3">
        <div class="flex items-center gap-4">
          <div class="relative w-20 h-20 shrink-0">
            <svg class="w-20 h-20 -rotate-90" viewBox="0 0 36 36">
              <path class="text-slate-800" stroke="currentColor" stroke-width="3.5" fill="none" d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831" />
              <path class="text-teal-400" stroke="currentColor" stroke-width="3.5" stroke-dasharray="${m.healthScore}, 100" stroke-linecap="round" fill="none" d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831" />
            </svg>
            <div class="absolute inset-0 flex flex-col items-center justify-center">
              <span class="font-mono-inr text-lg font-bold text-white">${m.healthScore}</span>
              <span class="text-[9px] text-slate-400">/100</span>
            </div>
          </div>
          <div class="min-w-0">
            <span class="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-teal-500/15 text-teal-400 border border-teal-500/30">${m.scoreLabel}</span>
            <h2 class="text-sm font-semibold text-white mt-1">AI Money Health Index</h2>
            <p class="text-[11px] text-slate-400 mt-0.5">${escapeHtml(m.healthBreakdown.explanation)}</p>
          </div>
        </div>

        <div class="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-2 text-[11px]">
          <div>
            <div class="flex justify-between text-slate-300 mb-0.5"><span>Savings Discipline</span><strong class="font-mono-inr text-teal-400">${m.healthBreakdown.savingsDiscipline}%</strong></div>
            <div class="w-full h-1.5 rounded-full bg-slate-800 overflow-hidden"><div class="h-full bg-teal-400" style="width:${m.healthBreakdown.savingsDiscipline}%"></div></div>
          </div>
          <div>
            <div class="flex justify-between text-slate-300 mb-0.5"><span>Debt Burden</span><strong class="font-mono-inr text-blue-400">${m.healthBreakdown.debtBurdenScore}%</strong></div>
            <div class="w-full h-1.5 rounded-full bg-slate-800 overflow-hidden"><div class="h-full bg-blue-400" style="width:${m.healthBreakdown.debtBurdenScore}%"></div></div>
          </div>
          <div>
            <div class="flex justify-between text-slate-300 mb-0.5"><span>Liquidity</span><strong class="font-mono-inr text-cyan-400">${m.healthBreakdown.liquidityScore}%</strong></div>
            <div class="w-full h-1.5 rounded-full bg-slate-800 overflow-hidden"><div class="h-full bg-cyan-400" style="width:${m.healthBreakdown.liquidityScore}%"></div></div>
          </div>
          <div>
            <div class="flex justify-between text-slate-300 mb-0.5"><span>Emergency Strength</span><strong class="font-mono-inr text-teal-400">${m.healthBreakdown.emergencyStrength}%</strong></div>
            <div class="w-full h-1.5 rounded-full bg-slate-800 overflow-hidden"><div class="h-full bg-teal-400" style="width:${m.healthBreakdown.emergencyStrength}%"></div></div>
          </div>
          <div class="sm:col-span-2">
            <div class="flex justify-between text-slate-300 mb-0.5"><span>Spending Control</span><strong class="font-mono-inr text-blue-400">${m.healthBreakdown.spendingControl}%</strong></div>
            <div class="w-full h-1.5 rounded-full bg-slate-800 overflow-hidden"><div class="h-full bg-blue-400" style="width:${m.healthBreakdown.spendingControl}%"></div></div>
          </div>
        </div>
      </div>

      <div class="lg:col-span-7 card scroll-reveal p-5 border-blue-500/25 bg-gradient-to-r from-blue-950/50 via-[#111C2E] to-teal-950/30 flex flex-col justify-between gap-3.5">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <div>
            <div class="flex items-center gap-2">
              <h2 class="text-sm font-semibold text-white">Predictive Wealth Engine (12-Mo)</h2>
              <span class="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-blue-500/15 text-blue-300 border border-blue-500/30">Deterministic Estimates</span>
            </div>
            <p class="text-[11px] text-slate-400 mt-0.5">6-month historical trajectory vs 12-month conservative, balanced & aggressive SIP models.</p>
          </div>
          <div class="flex bg-[#0B1224] p-0.5 rounded-xl border border-slate-800 text-[11px] font-semibold">
            ${['conservative', 'balanced', 'aggressive'].map(mode => `
              <button onclick="setWealthMode('${mode}')" class="px-2.5 py-1 rounded-lg capitalize ${wealthMode === mode ? 'bg-blue-600 text-white' : 'text-slate-400'}">${mode}</button>
            `).join('')}
          </div>
        </div>

        <div class="grid grid-cols-3 gap-3 text-xs">
          <div class="p-3 rounded-xl bg-[#0B1224]/90 border border-slate-800">
            <span class="text-slate-400 block">Current Net Worth</span>
            <strong class="font-mono-inr text-sm sm:text-base text-white mt-0.5 block">${formatINR(m.totalBalance)}</strong>
          </div>
          <div class="p-3 rounded-xl bg-[#0B1224]/90 border border-slate-800">
            <span class="text-slate-400 block">12-Mo Projected</span>
            <strong class="font-mono-inr text-sm sm:text-base text-teal-400 mt-0.5 block">${formatINR(modeProjectionEnd)}</strong>
          </div>
          <div class="p-3 rounded-xl bg-[#0B1224]/90 border border-slate-800">
            <span class="text-slate-400 block">Est. Cumulative Save</span>
            <strong class="font-mono-inr text-sm sm:text-base text-cyan-400 mt-0.5 block">+${formatINR(twin.cumulativeSurplus)}</strong>
          </div>
        </div>

        <div class="flex flex-wrap justify-between items-center gap-2 pt-1 text-xs">
          <div class="flex gap-2">
            <button onclick="navigateTo('flight-plan')" class="px-3 py-1.5 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-semibold">Flight Plan</button>
            <button onclick="navigateTo('decision-replay')" class="px-3 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold">Decision Replay</button>
            <button onclick="navigateTo('swap-system')" class="px-3 py-1.5 rounded-xl bg-teal-600 hover:bg-teal-500 text-white text-xs font-semibold">Swap to SIP</button>
          </div>
          <button onclick="navigateTo('scorecard')" class="text-cyan-400 hover:text-cyan-300 font-semibold">View Executive Scorecard →</button>
        </div>
      </div>
    </div>

    <!-- 4 Core Charts (Live State Bound) -->
    <div class="grid grid-cols-1 lg:grid-cols-2 gap-5">
      <div class="card scroll-reveal p-4 sm:p-5">
        <div class="flex items-center justify-between mb-3">
          <h3 class="text-sm font-semibold text-white">1. Income vs Expenses</h3>
          <span class="font-mono-inr text-xs text-teal-400 font-medium">+${formatINR(m.monthlySurplus)}/mo</span>
        </div>
        <div class="relative h-60"><canvas id="chartIncomeExpense"></canvas></div>
      </div>

      <div class="card scroll-reveal p-4 sm:p-5">
        <div class="flex items-center justify-between mb-3">
          <h3 class="text-sm font-semibold text-white">2. Monthly Cashflow Forecast (Deterministic)</h3>
          <span class="text-xs text-blue-400 font-medium">3-Mode Estimate</span>
        </div>
        <div class="relative h-60"><canvas id="chartCashflowTrend"></canvas></div>
      </div>

      <div class="card scroll-reveal p-4 sm:p-5">
        <div class="flex items-center justify-between mb-3">
          <h3 class="text-sm font-semibold text-white">3. Spending Split by Category</h3>
          <span class="font-mono-inr text-xs text-slate-400">${formatINR(m.monthlyExpenses)}</span>
        </div>
        <div class="relative h-60"><canvas id="chartSpendingDoughnut"></canvas></div>
      </div>

      <div class="card scroll-reveal p-4 sm:p-5">
        <div class="flex items-center justify-between mb-3">
          <h3 class="text-sm font-semibold text-white">4. Savings Growth Trend</h3>
          <span class="text-xs text-teal-400 font-medium">Goal: ₹4.5L Shield</span>
        </div>
        <div class="relative h-60"><canvas id="chartSavingsArea"></canvas></div>
      </div>
    </div>

    <!-- 8 Live Intelligence Widgets -->
    <div class="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5">
      <button onclick="navigateTo('assistant')" class="card card-hover scroll-reveal p-4 text-left space-y-1">
        <span class="text-[10px] font-bold uppercase text-cyan-400">1. AI Insight of the Day</span>
        <p class="text-xs font-semibold text-white">Swapping ₹2,500/mo delivery to 12% SIP adds ₹2.06L in 5 yrs.</p>
      </button>

      <button onclick="navigateTo('crisis-radar')" class="card card-hover scroll-reveal p-4 text-left space-y-1">
        <span class="text-[10px] font-bold uppercase text-red-400">2. Crisis Radar Alerts</span>
        <p class="text-xs font-semibold text-white">${activeRisks.length} active alerts • ${activeRisks[0] ? escapeHtml(activeRisks[0].title) : 'All clear'}</p>
      </button>

      <div class="card scroll-reveal p-4 space-y-1.5">
        <div class="flex items-center justify-between">
          <span class="text-[10px] font-bold uppercase text-amber-400">3. Upcoming Bills (${m.upcomingBillsCount})</span>
          ${nextBill ? `<button onclick="payUpcomingBill('${nextBill.id}')" class="px-2 py-0.5 rounded-lg bg-teal-600 hover:bg-teal-500 text-white text-[10px] font-semibold">Pay</button>` : ''}
        </div>
        <p class="text-xs font-semibold text-white truncate">${nextBill ? `${escapeHtml(nextBill.name.split('(')[0])} (${formatINR(nextBill.amount)})` : 'All paid'}</p>
      </div>

      <button onclick="navigateTo('spending')" class="card card-hover scroll-reveal p-4 text-left space-y-1">
        <span class="text-[10px] font-bold uppercase text-blue-400">4. Active Subscriptions (${activeSubsList.length})</span>
        <p class="text-xs font-semibold text-white"><span class="font-mono-inr">${formatINR(m.activeSubs)}</span>/mo optional recurring</p>
      </button>

      <button onclick="navigateTo('goals')" class="card card-hover scroll-reveal p-4 text-left space-y-1.5">
        <div class="flex justify-between text-[10px] font-bold uppercase text-teal-400"><span>5. Savings Goal Progress</span><span>${m.goalsOverallPct}%</span></div>
        <div class="w-full h-1.5 rounded-full bg-slate-800 overflow-hidden"><div class="h-full bg-teal-400" style="width:${m.goalsOverallPct}%"></div></div>
        <p class="text-[11px] text-slate-400">${state.goals.length} active milestones</p>
      </button>

      <button onclick="navigateTo('runway')" class="card card-hover scroll-reveal p-4 text-left space-y-1">
        <span class="text-[10px] font-bold uppercase text-teal-400">6. Emergency Runway</span>
        <p class="font-mono-inr text-sm font-bold text-white">${m.runwayMonths.toFixed(2)} months</p>
        <p class="text-[11px] text-slate-400">${formatINR(m.totalSavings)} ÷ ${formatINR(m.monthlyExpenses)}/mo</p>
      </button>

      <button onclick="navigateTo('spending')" class="card card-hover scroll-reveal p-4 text-left space-y-1">
        <span class="text-[10px] font-bold uppercase text-indigo-400">7. Top Categories</span>
        <p class="text-xs font-semibold text-white">${topCats.map(c => `${c.name} ${formatINR(c.amt)}`).join(' • ')}</p>
      </button>

      <button onclick="navigateTo('crisis-radar')" class="card card-hover scroll-reveal p-4 text-left space-y-1">
        <span class="text-[10px] font-bold uppercase text-amber-400">8. Unusual Transaction Alert</span>
        <p class="text-xs font-semibold text-white">Food spend ${unusualFoodPct >= 0 ? '+' : ''}${unusualFoodPct}% vs Nov (${formatINR(dec.food)})</p>
      </button>
    </div>

    <!-- Live Financial Intelligence Feed (§6.D) -->
    <div class="card scroll-reveal p-4 sm:p-5 space-y-2.5">
      <div class="flex items-center justify-between">
        <h3 class="text-sm font-semibold text-white flex items-center gap-2"><i data-lucide="activity" class="w-4 h-4 text-cyan-400"></i> Financial Intelligence Feed</h3>
        <span class="text-[10px] text-slate-400 uppercase tracking-wider">Live Data Signals</span>
      </div>
      <div class="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-2.5 text-xs">
        <div class="p-3 rounded-xl bg-[#0B1224] border border-slate-800"><strong class="text-amber-400">Food Spend +${unusualFoodPct}%:</strong> ${formatINR(dec.food)} in Dec vs ${formatINR(nov.food)} in Nov.</div>
        <div class="p-3 rounded-xl bg-[#0B1224] border border-slate-800"><strong class="text-teal-400">Savings Rate ${m.savingsRate.toFixed(1)}%:</strong> Exceeds your 30% benchmark (+${(m.savingsRate - 30).toFixed(1)}%).</div>
        <div class="p-3 rounded-xl bg-[#0B1224] border border-slate-800"><strong class="text-cyan-400">Emergency Runway (${m.runwayMonths.toFixed(2)} Mo):</strong> ${m.runwayMonths >= 6 ? 'Meets 6-mo target.' : `Needs ${formatINR(Math.max(0, m.monthlyExpenses * 6 - m.totalSavings))} to hit 6 mo.`}</div>
      </div>
    </div>
  `;

  lucide.createIcons();

  charts.incExp = new Chart(document.getElementById('chartIncomeExpense'), {
    type: 'bar',
    data: {
      labels: hist.map(h => h.month.replace(' 2026', '')),
      datasets: [
        { label: 'Income', data: hist.map(h => h.income), backgroundColor: '#14B8A6', borderRadius: 6 },
        { label: 'Expenses', data: hist.map(h => h.expenses), backgroundColor: '#3B82F6', borderRadius: 6 }
      ]
    },
    options: baseChartOptions(true)
  });

  const histLabels = hist.map(h => h.month.replace(' 2026', ''));
  const trendLabels = [...histLabels, ...twin.labels.slice(0, 12)];
  const nullPadPast = Array(Math.min(12, twin.labels.length)).fill(null);
  const nullPadFuture = Array(Math.max(0, histLabels.length - 1)).fill(null);

  charts.trend = new Chart(document.getElementById('chartCashflowTrend'), {
    type: 'line',
    data: {
      labels: trendLabels,
      datasets: [
        {
          label: 'Historical Net Worth',
          data: [...savSeries.map(v => v + m.liquidCash), ...nullPadPast],
          borderColor: '#14B8A6',
          backgroundColor: 'rgba(20, 184, 166, 0.12)',
          tension: 0.35,
          fill: true
        },
        {
          label: 'Conservative Est.',
          data: [...nullPadFuture, m.totalBalance, ...twin.conservativeArr.slice(0, 12)],
          borderColor: '#64748B',
          borderDash: [4, 4],
          tension: 0.35
        },
        {
          label: 'Balanced Est.',
          data: [...nullPadFuture, m.totalBalance, ...twin.projectedBalance.slice(0, 12)],
          borderColor: '#3B82F6',
          borderDash: [6, 4],
          tension: 0.35
        },
        {
          label: 'Aggressive SIP Est.',
          data: [...nullPadFuture, m.totalBalance, ...twin.aggressiveArr.slice(0, 12)],
          borderColor: '#06B6D4',
          borderDash: [3, 3],
          tension: 0.35
        }
      ]
    },
    options: baseChartOptions(true)
  });

  charts.doughnut = new Chart(document.getElementById('chartSpendingDoughnut'), {
    type: 'doughnut',
    data: {
      labels: ['Housing', 'Food', 'EMI/Other', 'Shopping', 'Utilities', 'Fun', 'Learning', 'Health', 'Travel'],
      datasets: [
        {
          data: [dec.housing, dec.food, dec.other, dec.shopping, dec.utilities, dec.entertainment, dec.education, dec.healthcare, dec.transport],
          backgroundColor: ['#3B82F6', '#F59E0B', '#6366F1', '#EC4899', '#06B6D4', '#8B5CF6', '#14B8A6', '#EF4444', '#64748B'],
          borderWidth: 0
        }
      ]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      cutout: '66%',
      plugins: {
        legend: { position: 'right', labels: { color: light ? '#334155' : '#CBD5E1', font: { size: 11 }, boxWidth: 10 } },
        tooltip: baseChartOptions(true).plugins.tooltip
      }
    }
  });

  charts.savingsArea = new Chart(document.getElementById('chartSavingsArea'), {
    type: 'line',
    data: {
      labels: histLabels,
      datasets: [
        {
          label: 'Total Savings',
          data: savSeries,
          borderColor: '#14B8A6',
          backgroundColor: 'rgba(20, 184, 166, 0.2)',
          fill: true,
          tension: 0.35
        }
      ]
    },
    options: baseChartOptions(true)
  });
}

function setWealthMode(mode) {
  state.wealthMode = mode;
  saveState();
  destroyCharts();
  renderOverview();
  observeScrollReveal();
}

async function payUpcomingBill(billId) {
  const bill = state.recurring.find(r => r.id === billId);
  if (!bill) return;
  const today = new Date().toISOString().slice(0, 10);
  let createdTx = {
    id: 'billpay' + Date.now(),
    date: today,
    description: `Paid: ${bill.name}`,
    category: bill.category || 'Utilities',
    type: 'expense',
    paymentMode: 'UPI',
    amount: bill.amount
  };
  if (window.ArthAPI && window.ArthAPI.isBackendAvailable()) {
    try {
      const res = await window.ArthAPI.createTx(createdTx);
      if (res && res.transaction) createdTx = res.transaction;
    } catch (err) {
      showToast(err.message || 'Failed to record bill payment on server', 'error');
      return;
    }
  }
  state.transactions.unshift(createdTx);
  state.profile.liquidCash = Math.max(0, (state.profile.liquidCash ?? 145000) - bill.amount);
  saveState();
  updateAlertBadges();
  destroyCharts();
  renderOverview();
  observeScrollReveal();
  showToast(`Paid ${bill.name} (${formatINR(bill.amount)})`, 'success');
}

// =========================================================================
// SMART BUY ADVISOR PRO
// =========================================================================
function renderPurchaseAdvisor() {
  const d = computeSmartBuyDecision();
  document.getElementById('mainContent').innerHTML = `
    <div class="card scroll-reveal p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3.5 items-end">
      <div class="lg:col-span-2">
        <label class="text-xs text-slate-400 block mb-1">Product / Purchase</label>
        <input id="paName" value="${escapeHtml(d.pa.itemName)}" oninput="state.purchaseAdvisor.itemName=this.value; saveState();" class="w-full px-3 py-2 rounded-xl bg-[#0B1224] border border-slate-700 text-sm text-white focus:outline-none focus:border-blue-500" />
      </div>
      <div>
        <label class="text-xs text-slate-400 block mb-1">Price (₹)</label>
        <input id="paPrice" type="number" min="1000" step="1000" value="${d.price}" oninput="state.purchaseAdvisor.price=Number(this.value)||1000; saveState(); updatePurchaseAdvisorInPlace();" class="w-full px-3 py-2 rounded-xl bg-[#0B1224] border border-slate-700 text-sm text-white focus:outline-none focus:border-blue-500" />
      </div>
      <div>
        <label class="text-xs text-slate-400 block mb-1">Income (₹)</label>
        <input id="paIncome" type="number" min="1000" step="1000" value="${d.income}" oninput="state.purchaseAdvisor.customIncome=Number(this.value)||0; saveState(); updatePurchaseAdvisorInPlace();" class="w-full px-3 py-2 rounded-xl bg-[#0B1224] border border-slate-700 text-sm text-white focus:outline-none focus:border-blue-500" />
      </div>
      <div>
        <label class="text-xs text-slate-400 block mb-1">Savings (₹)</label>
        <input id="paSavings" type="number" min="0" step="5000" value="${d.savings}" oninput="state.purchaseAdvisor.customSavings=Number(this.value)||0; saveState(); updatePurchaseAdvisorInPlace();" class="w-full px-3 py-2 rounded-xl bg-[#0B1224] border border-slate-700 text-sm text-white focus:outline-none focus:border-blue-500" />
      </div>
      <div>
        <label class="text-xs text-slate-400 block mb-1">Expenses (₹)</label>
        <input id="paExpenses" type="number" min="0" step="1000" value="${d.expenses}" oninput="state.purchaseAdvisor.customExpenses=Number(this.value)||0; saveState(); updatePurchaseAdvisorInPlace();" class="w-full px-3 py-2 rounded-xl bg-[#0B1224] border border-slate-700 text-sm text-white focus:outline-none focus:border-blue-500" />
      </div>
      <div>
        <label class="text-xs text-slate-400 block mb-1">EMI Tenure</label>
        <select onchange="state.purchaseAdvisor.emiMonths=Number(this.value); saveState(); updatePurchaseAdvisorInPlace();" class="w-full px-3 py-2 rounded-xl bg-[#0B1224] border border-slate-700 text-sm text-white">
          ${[3, 6, 9, 12, 18, 24].map(x => `<option value="${x}" ${d.pa.emiMonths === x ? 'selected' : ''}>${x} Months</option>`).join('')}
        </select>
      </div>
      <div>
        <label class="text-xs text-slate-400 block mb-1">EMI Interest</label>
        <select onchange="state.purchaseAdvisor.emiRate=Number(this.value); saveState(); updatePurchaseAdvisorInPlace();" class="w-full px-3 py-2 rounded-xl bg-[#0B1224] border border-slate-700 text-sm text-white">
          <option value="0" ${d.pa.emiRate === 0 ? 'selected' : ''}>0% No-Cost</option>
          <option value="12" ${d.pa.emiRate === 12 ? 'selected' : ''}>12% p.a.</option>
          <option value="15" ${d.pa.emiRate === 15 ? 'selected' : ''}>15% Card</option>
        </select>
      </div>
      <div class="lg:col-span-4 flex flex-wrap justify-end gap-2">
        <button type="button" onclick="resetPurchaseInputs()" class="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-200">Sync Profile</button>
        <button type="button" onclick="createGoalFromAdvisor()" class="px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-500 text-white text-xs sm:text-sm font-semibold">+ Save as Goal</button>
      </div>
    </div>

    <div id="paVerdictBanner" class="card scroll-reveal p-5"></div>
    <div id="paCardsContainer" class="grid grid-cols-1 md:grid-cols-3 gap-4"></div>
  `;
  updatePurchaseAdvisorInPlace();
  lucide.createIcons();
}

function resetPurchaseInputs() {
  delete state.purchaseAdvisor.customIncome;
  delete state.purchaseAdvisor.customSavings;
  delete state.purchaseAdvisor.customExpenses;
  saveState();
  renderPurchaseAdvisor();
  showToast('Synced with profile numbers', 'info');
}

function updatePurchaseAdvisorInPlace() {
  const d = computeSmartBuyDecision();
  const verdictLabel =
    d.recommendation === 'Affordable' ? 'BUY NOW' :
    d.recommendation === 'Caution' ? 'WAIT & SAVE' : 'NOT RECOMMENDED';
  const verdictEl = document.getElementById('paVerdictBanner');
  if (verdictEl) {
    const toneMap = {
      'Affordable': 'bg-teal-500/15 text-teal-400 border-teal-500/30',
      'Caution': 'bg-amber-500/15 text-amber-400 border-amber-500/30',
      'Not Recommended': 'bg-red-500/15 text-red-400 border-red-500/30'
    };
    verdictEl.innerHTML = `
      <div class="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div class="space-y-1">
          <div class="flex items-center gap-2.5">
            <span class="text-xs font-bold uppercase px-2.5 py-0.5 rounded-full border ${toneMap[d.recommendation]}">${verdictLabel}</span>
            <span class="text-xs text-slate-400">Affordability Score: <strong class="font-mono-inr text-white">${d.affordabilityScore}/100</strong></span>
          </div>
          <p class="text-xs sm:text-sm text-slate-300">${escapeHtml(d.explanation)}</p>
        </div>
        <div class="grid grid-cols-3 gap-2.5 shrink-0 text-center text-xs">
          <div class="px-3 py-2 rounded-xl bg-[#0B1224] border border-slate-800"><span class="text-slate-400 block">Savings Impact</span><strong class="font-mono-inr text-amber-400">-${d.savingsDropPct}%</strong></div>
          <div class="px-3 py-2 rounded-xl bg-[#0B1224] border border-slate-800"><span class="text-slate-400 block">Runway After</span><strong class="font-mono-inr ${d.runwayAfterCash < 3.5 ? 'text-red-400' : 'text-teal-400'}">${d.runwayAfterCash.toFixed(1)} Mo</strong></div>
          <div class="px-3 py-2 rounded-xl bg-[#0B1224] border border-slate-800"><span class="text-slate-400 block">3-Yr Opp. Cost</span><strong class="font-mono-inr text-cyan-400">${formatINR(d.sip3YrIfSkipped)}</strong></div>
        </div>
      </div>
    `;
  }

  const el = document.getElementById('paCardsContainer');
  if (!el) return;
  el.innerHTML = `
    <div class="card p-5 border-teal-500/40 bg-teal-950/15 space-y-2.5">
      <div class="flex items-center justify-between">
        <span class="text-xs font-bold uppercase text-teal-400">Save First</span>
        <span class="text-[11px] px-2 py-0.5 rounded-full bg-teal-500/20 text-teal-300">Zero Risk</span>
      </div>
      <h3 class="text-lg font-bold text-white">Wait ${d.waitMonths} Months</h3>
      <p class="text-xs text-slate-400">Save <strong class="font-mono-inr text-white">${formatINR(Math.round(d.price / d.waitMonths))}/mo</strong> from surplus.</p>
      <div class="pt-2 border-t border-slate-800 text-xs flex justify-between">
        <span class="text-slate-400">Runway</span>
        <strong class="font-mono-inr text-teal-400">${d.currentRunway.toFixed(1)} Mo</strong>
      </div>
    </div>

    <div class="card p-5 space-y-2.5">
      <div class="flex items-center justify-between">
        <span class="text-xs font-bold uppercase text-blue-400">EMI Option</span>
        <span class="text-[11px] px-2 py-0.5 rounded-full bg-blue-500/15 text-blue-300">${d.months} Mo</span>
      </div>
      <h3 class="font-mono-inr text-lg font-bold text-white">${formatINR(d.emiMonthly)}/mo</h3>
      <p class="text-xs text-slate-400">Uses ${d.surplusPct}% of monthly surplus.</p>
      <div class="pt-2 border-t border-slate-800 text-xs flex justify-between">
        <span class="text-slate-400">Extra Interest</span>
        <strong class="font-mono-inr text-amber-400">${formatINR(d.totalEmiCost - d.price)}</strong>
      </div>
    </div>

    <div class="card p-5 space-y-2.5">
      <div class="flex items-center justify-between">
        <span class="text-xs font-bold uppercase text-amber-400">Buy Now (Upfront)</span>
        <span class="text-[11px] px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-300">Instant</span>
      </div>
      <h3 class="font-mono-inr text-lg font-bold text-white">${formatINR(d.price)}</h3>
      <p class="text-xs text-slate-400">3-Yr 12% SIP value: <span class="font-mono-inr">${formatINR(d.sip3YrIfSkipped)}</span>.</p>
      <div class="pt-2 border-t border-slate-800 text-xs flex justify-between">
        <span class="text-slate-400">New Runway</span>
        <strong class="font-mono-inr ${d.runwayAfterCash < 4 ? 'text-red-400' : 'text-amber-300'}">${d.runwayAfterCash.toFixed(1)} Mo</strong>
      </div>
    </div>
  `;
}

async function createGoalFromAdvisor() {
  const d = computeSmartBuyDecision();
  const name = (d.pa.itemName || 'Planned Purchase').trim();
  const monthly = Math.max(1000, Math.round(d.price / d.waitMonths));
  let createdGoal = {
    id: 'g' + Date.now(),
    name,
    target: d.price,
    saved: 0,
    monthly,
    targetDate: '2027-08-31',
    priority: 'Medium'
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
  showToast(`Goal "${name}" added`, 'success');
  navigateTo('goals');
}

// =========================================================================
// FINANCIAL DIGITAL TWIN 2.0 (CONSERVATIVE / BALANCED / AGGRESSIVE)
// =========================================================================
const TWIN_RISK_COLORS = {
  Low: 'bg-teal-500/15 text-teal-400 border-teal-500/30',
  Moderate: 'bg-blue-500/15 text-blue-400 border-blue-500/30',
  High: 'bg-amber-500/15 text-amber-400 border-amber-500/30',
  Critical: 'bg-red-500/15 text-red-400 border-red-500/30'
};

function renderDigitalTwin() {
  const p = state.profile;
  const m = computeCoreMetrics();
  const t = state.twin;
  const sim = computeDigitalTwinProjection();

  document.getElementById('mainContent').innerHTML = `
    <div class="flex flex-wrap items-center justify-between gap-2">
      <div class="text-xs text-slate-400 flex flex-wrap gap-3">
        <span>Income <strong class="font-mono-inr text-white">${formatINR(m.monthlyIncome)}</strong></span>
        <span>Expenses <strong class="font-mono-inr text-white">${formatINR(m.monthlyExpenses)}</strong></span>
        <span>Savings <strong class="font-mono-inr text-teal-400">${formatINR(m.totalSavings)}</strong></span>
        <span>Debt <strong class="font-mono-inr text-amber-400">${formatINR(p.outstandingDebt)}</strong></span>
        <span>Runway <strong class="font-mono-inr text-cyan-400">${m.runwayMonths.toFixed(2)} Mo</strong></span>
      </div>
      <div class="flex flex-wrap items-center gap-1.5">
        <div class="flex bg-[#0F172A] p-0.5 rounded-xl border border-slate-800">
          ${[[12, '1 Yr'], [36, '3 Yr'], [60, '5 Yr']].map(([mo, lbl]) => `
            <button onclick="updateTwinHorizon(${mo})" class="px-2.5 py-1 rounded-lg text-xs font-semibold ${t.horizonMonths === mo ? 'bg-blue-600 text-white' : 'text-slate-400'}">${lbl}</button>
          `).join('')}
        </div>
        <button onclick="applyTwinPreset('reset')" class="px-2.5 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-medium text-slate-200">Reset</button>
        <button onclick="applyTwinPreset('medical')" class="px-2.5 py-1.5 rounded-xl bg-red-500/15 border border-red-500/30 text-xs font-medium text-red-300">₹55k Medical</button>
        <button onclick="applyTwinPreset('freelance')" class="px-2.5 py-1.5 rounded-xl bg-teal-500/15 border border-teal-500/30 text-xs font-medium text-teal-300">+₹25k Freelance</button>
        <button onclick="applyTwinPreset('job_loss')" class="px-2.5 py-1.5 rounded-xl bg-red-500/15 border border-red-500/30 text-xs font-medium text-red-300">3-Mo Pause</button>
      </div>
    </div>

    <div class="grid grid-cols-1 lg:grid-cols-12 gap-5">
      <div class="lg:col-span-4 card scroll-reveal p-5 space-y-3.5">
        <h3 class="text-sm font-semibold text-white">Digital Twin 2.0 Controls</h3>
        <div>
          <div class="flex justify-between text-xs mb-1"><span class="text-slate-400">Income Growth %</span><span id="lbl_incomeDeltaPct" class="font-mono-inr font-semibold text-blue-400">${t.incomeDeltaPct > 0 ? '+' : ''}${t.incomeDeltaPct}%</span></div>
          <input type="range" min="-30" max="35" step="1" value="${t.incomeDeltaPct}" oninput="updateTwinVar('incomeDeltaPct', Number(this.value))" class="w-full" />
        </div>
        <div>
          <div class="flex justify-between text-xs mb-1"><span class="text-slate-400">Expense Inflation %</span><span id="lbl_inflationPct" class="font-mono-inr font-semibold text-amber-400">${t.inflationPct ?? 6}%</span></div>
          <input type="range" min="2" max="12" step="0.5" value="${t.inflationPct ?? 6}" oninput="updateTwinVar('inflationPct', Number(this.value))" class="w-full" />
        </div>
        <div>
          <div class="flex justify-between text-xs mb-1"><span class="text-slate-400">SIP Step-Up % / Yr</span><span id="lbl_sipStepUpPct" class="font-mono-inr font-semibold text-teal-400">+${t.sipStepUpPct ?? 10}%</span></div>
          <input type="range" min="0" max="25" step="2" value="${t.sipStepUpPct ?? 10}" oninput="updateTwinVar('sipStepUpPct', Number(this.value))" class="w-full" />
        </div>
        <div>
          <div class="flex justify-between text-xs mb-1"><span class="text-slate-400">Lifestyle Creep %</span><span id="lbl_lifestyleCreepPct" class="font-mono-inr font-semibold text-amber-400">${t.lifestyleCreepPct ?? 3}%</span></div>
          <input type="range" min="0" max="15" step="1" value="${t.lifestyleCreepPct ?? 3}" oninput="updateTwinVar('lifestyleCreepPct', Number(this.value))" class="w-full" />
        </div>
        <div>
          <div class="flex justify-between text-xs mb-1"><span class="text-slate-400">Medical / Shock</span><span id="lbl_unexpectedMedical" class="font-mono-inr font-semibold text-red-400">${formatINR(t.unexpectedMedical)}</span></div>
          <input type="range" min="0" max="200000" step="5000" value="${t.unexpectedMedical}" oninput="updateTwinVar('unexpectedMedical', Number(this.value))" class="w-full" />
        </div>
        <div>
          <div class="flex justify-between text-xs mb-1"><span class="text-slate-400">Income Pause</span><span id="lbl_incomeLossMonths" class="font-mono-inr font-semibold text-red-400">${t.incomeLossMonths} Mo</span></div>
          <input type="range" min="0" max="6" step="1" value="${t.incomeLossMonths}" oninput="updateTwinVar('incomeLossMonths', Number(this.value))" class="w-full" />
        </div>
      </div>

      <div class="lg:col-span-8 space-y-4">
        <div class="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div class="card scroll-reveal p-3.5"><p class="text-[11px] text-slate-400">Balanced (${sim.horizon}M)</p><p id="twinEndBalance" class="font-mono-inr text-lg font-bold ${sim.endBalance >= 0 ? 'text-teal-400' : 'text-red-400'} mt-0.5">${formatINR(sim.endBalance)}</p></div>
          <div class="card scroll-reveal p-3.5"><p class="text-[11px] text-slate-400">Conservative</p><p id="twinEndCons" class="font-mono-inr text-lg font-bold text-slate-200 mt-0.5">${formatINR(sim.endConservative)}</p></div>
          <div class="card scroll-reveal p-3.5"><p class="text-[11px] text-slate-400">Aggressive SIP</p><p id="twinEndAgg" class="font-mono-inr text-lg font-bold text-cyan-400 mt-0.5">${formatINR(sim.endAggressive)}</p></div>
          <div class="card scroll-reveal p-3.5"><p class="text-[11px] text-slate-400">Risk Level</p><span id="twinRiskBadge" class="inline-block mt-1 text-xs font-semibold px-2.5 py-0.5 rounded-full border ${TWIN_RISK_COLORS[sim.riskLevel]}">${sim.riskLevel}</span></div>
        </div>

        <div class="card scroll-reveal p-4 sm:p-5">
          <div class="flex items-center justify-between mb-3">
            <h3 class="text-sm font-semibold text-white">3-Scenario Trajectory (Deterministic Estimate)</h3>
            <span class="text-xs text-slate-400">Surplus: <strong id="twinSurplus" class="font-mono-inr ${sim.simSurplus >= 0 ? 'text-teal-400' : 'text-red-400'}">${formatINR(sim.simSurplus)}</strong></span>
          </div>
          <div class="relative h-64"><canvas id="chartTwinProjection"></canvas></div>
        </div>

        <div class="card scroll-reveal p-4">
          <ul id="twinActionsList" class="space-y-1.5 text-xs text-slate-300">
            ${sim.actions.map(a => `<li class="flex items-start gap-2"><span class="w-1.5 h-1.5 rounded-full bg-blue-400 mt-1.5 shrink-0"></span><span>${escapeHtml(a)}</span></li>`).join('')}
          </ul>
        </div>
      </div>
    </div>
  `;

  lucide.createIcons();
  charts.twin = new Chart(document.getElementById('chartTwinProjection'), {
    type: 'line',
    data: {
      labels: sim.labels,
      datasets: [
        { label: 'Aggressive SIP', data: sim.aggressiveArr, borderColor: '#06B6D4', borderDash: [4, 4], tension: 0.3, fill: false },
        { label: 'Balanced', data: sim.projectedBalance, borderColor: '#3B82F6', backgroundColor: 'rgba(59, 130, 246, 0.14)', borderWidth: 2.5, tension: 0.3, fill: true },
        { label: 'Conservative', data: sim.conservativeArr, borderColor: '#64748B', borderDash: [4, 4], tension: 0.3, fill: false }
      ]
    },
    options: baseChartOptions(true)
  });
}

function updateTwinInPlace() {
  const t = state.twin;
  const sim = computeDigitalTwinProjection();

  const lbl = (id, txt) => { const el = document.getElementById(id); if (el) el.textContent = txt; };
  lbl('lbl_incomeDeltaPct', `${t.incomeDeltaPct > 0 ? '+' : ''}${t.incomeDeltaPct}%`);
  lbl('lbl_inflationPct', `${t.inflationPct ?? 6}%`);
  lbl('lbl_sipStepUpPct', `+${t.sipStepUpPct ?? 10}%`);
  lbl('lbl_lifestyleCreepPct', `${t.lifestyleCreepPct ?? 3}%`);
  lbl('lbl_unexpectedMedical', formatINR(t.unexpectedMedical));
  lbl('lbl_incomeLossMonths', `${t.incomeLossMonths} Mo`);

  const endEl = document.getElementById('twinEndBalance');
  if (endEl) {
    endEl.textContent = formatINR(sim.endBalance);
    endEl.className = `font-mono-inr text-lg font-bold ${sim.endBalance >= 0 ? 'text-teal-400' : 'text-red-400'} mt-0.5`;
  }
  lbl('twinEndCons', formatINR(sim.endConservative));
  lbl('twinEndAgg', formatINR(sim.endAggressive));

  const riskEl = document.getElementById('twinRiskBadge');
  if (riskEl) {
    riskEl.textContent = sim.riskLevel;
    riskEl.className = `inline-block mt-1 text-xs font-semibold px-2.5 py-0.5 rounded-full border ${TWIN_RISK_COLORS[sim.riskLevel]}`;
  }

  const surpEl = document.getElementById('twinSurplus');
  if (surpEl) {
    surpEl.textContent = formatINR(sim.simSurplus);
    surpEl.className = `font-mono-inr ${sim.simSurplus >= 0 ? 'text-teal-400' : 'text-red-400'}`;
  }

  const actEl = document.getElementById('twinActionsList');
  if (actEl) {
    actEl.innerHTML = sim.actions.map(a => `<li class="flex items-start gap-2"><span class="w-1.5 h-1.5 rounded-full bg-blue-400 mt-1.5 shrink-0"></span><span>${escapeHtml(a)}</span></li>`).join('');
  }

  if (charts.twin) {
    charts.twin.data.labels = sim.labels;
    charts.twin.data.datasets[0].data = sim.aggressiveArr;
    charts.twin.data.datasets[1].data = sim.projectedBalance;
    charts.twin.data.datasets[2].data = sim.conservativeArr;
    charts.twin.update('none');
  }
}

function updateTwinVar(key, val) {
  state.twin[key] = val;
  saveState();
  updateTwinInPlace();
}

function updateTwinHorizon(horizon) {
  state.twin.horizonMonths = horizon;
  saveState();
  destroyCharts();
  renderDigitalTwin();
}

function applyTwinPreset(preset) {
  const horizon = state.twin.horizonMonths || 12;
  state.twin = {
    incomeDeltaPct: 8, rentDeltaPct: 0, inflationPct: 6, sipStepUpPct: 10,
    lifestyleCreepPct: 3, unexpectedMedical: 0, newSubscription: 0,
    freelanceBoost: 0, incomeLossMonths: 0, horizonMonths: horizon
  };
  if (preset === 'medical') state.twin.unexpectedMedical = 55000;
  if (preset === 'freelance') state.twin.freelanceBoost = 25000;
  if (preset === 'job_loss') state.twin.incomeLossMonths = 3;
  saveState();
  destroyCharts();
  renderDigitalTwin();
  showToast('Scenario updated', 'info');
}

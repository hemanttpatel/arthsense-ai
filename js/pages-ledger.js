// =========================================================================
// ArthSense AI — Emergency Runway, Memory, Transactions & Settings (Lean UI)
// =========================================================================

// -------------------------------------------------------------------------
// 1. EMERGENCY RUNWAY
// -------------------------------------------------------------------------
let runwayCutPct = 0;

function renderRunway() {
  const m = computeCoreMetrics();
  const normalSpend = m.monthlyExpenses;
  const leanSpend = Math.round(normalSpend * 0.8);
  const bareSpend = Math.round(normalSpend * 0.6);

  const normalMo = normalSpend > 0 ? m.totalSavings / normalSpend : 0;
  const leanMo = leanSpend > 0 ? m.totalSavings / leanSpend : 0;
  const bareMo = bareSpend > 0 ? m.totalSavings / bareSpend : 0;

  const adjEssential = Math.round(normalSpend * (1 - runwayCutPct / 100));
  const months = adjEssential > 0 ? m.totalSavings / adjEssential : 0;
  const labels = Array.from({ length: 12 }, (_, i) => `M${i + 1}`);
  const depletion = labels.map((_, i) => Math.max(0, Math.round(m.totalSavings - adjEssential * (i + 1))));

  document.getElementById('mainContent').innerHTML = `
    <div class="grid grid-cols-1 sm:grid-cols-3 gap-4">
      <div class="card scroll-reveal p-4"><p class="text-xs text-slate-400">Normal (${formatINR(normalSpend)}/mo)</p><p class="font-mono-inr text-2xl font-bold text-amber-400 mt-1">${normalMo.toFixed(2)} Mo</p><p class="text-[11px] text-slate-400 mt-1">Target: 6.00 Months</p></div>
      <div class="card scroll-reveal p-4"><p class="text-xs text-slate-400">Lean -20% (${formatINR(leanSpend)}/mo)</p><p class="font-mono-inr text-2xl font-bold text-blue-400 mt-1">${leanMo.toFixed(2)} Mo</p><p class="text-[11px] text-slate-400 mt-1">Trim discretionary spend</p></div>
      <div class="card scroll-reveal p-4 border-teal-500/30"><p class="text-xs text-slate-400">Bare-Bones -40% (${formatINR(bareSpend)}/mo)</p><p id="rwMonths" class="font-mono-inr text-2xl font-bold text-teal-400 mt-1">${bareMo.toFixed(2)} Mo</p><p class="text-[11px] text-teal-400 mt-1">Essentials only survival</p></div>
    </div>

    <div class="grid grid-cols-1 lg:grid-cols-2 gap-5">
      <div class="card scroll-reveal p-4 sm:p-5 space-y-4">
        <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <h3 class="text-sm font-semibold text-white">Custom Cut (<span id="rwAdjEssential" class="font-mono-inr text-cyan-400">${formatINR(adjEssential)}/mo</span> • <span id="rwCustomMo" class="font-mono-inr text-teal-400">${months.toFixed(2)} Mo</span>)</h3>
          <div class="flex items-center gap-2 w-full sm:w-48">
            <input type="range" min="0" max="40" step="5" value="${runwayCutPct}" oninput="updateRunwayInPlace(Number(this.value))" class="w-full" />
            <span id="rwCutLabel" class="font-mono-inr text-xs font-bold text-blue-400 w-9 text-right">-${runwayCutPct}%</span>
          </div>
        </div>
        <div class="relative h-64"><canvas id="chartRunway"></canvas></div>
      </div>

      <div class="card scroll-reveal p-4 sm:p-5 space-y-4">
        <h3 class="text-sm font-semibold text-white">Emergency Runway Comparison (Target: 6 Mo)</h3>
        <div class="relative h-64"><canvas id="chartRunwayCompare"></canvas></div>
      </div>
    </div>
  `;

  lucide.createIcons();
  charts.runway = new Chart(document.getElementById('chartRunway'), {
    type: 'line',
    data: {
      labels,
      datasets: [
        {
          label: 'Savings Left',
          data: depletion,
          borderColor: '#F59E0B',
          backgroundColor: 'rgba(245, 158, 11, 0.16)',
          fill: true,
          tension: 0.25
        }
      ]
    },
    options: baseChartOptions(true)
  });

  charts.runwayCompare = new Chart(document.getElementById('chartRunwayCompare'), {
    type: 'bar',
    data: {
      labels: ['Normal', 'Lean (-20%)', 'Bare-Bones (-40%)', '6-Mo Target'],
      datasets: [
        {
          label: 'Months',
          data: [Number(normalMo.toFixed(2)), Number(leanMo.toFixed(2)), Number(bareMo.toFixed(2)), 6],
          backgroundColor: ['#F59E0B', '#3B82F6', '#14B8A6', '#06B6D4'],
          borderRadius: 6
        }
      ]
    },
    options: baseChartOptions(false)
  });
}

function updateRunwayInPlace(val) {
  runwayCutPct = val;
  const m = computeCoreMetrics();
  const adjEssential = Math.round(m.monthlyExpenses * (1 - runwayCutPct / 100));
  const months = adjEssential > 0 ? m.totalSavings / adjEssential : 0;
  const depletion = Array.from({ length: 12 }, (_, i) => Math.max(0, Math.round(m.totalSavings - adjEssential * (i + 1))));

  const essEl = document.getElementById('rwAdjEssential');
  if (essEl) essEl.textContent = `${formatINR(adjEssential)}/mo`;
  const moEl = document.getElementById('rwCustomMo');
  if (moEl) moEl.textContent = `${months.toFixed(2)} Mo`;
  const cutEl = document.getElementById('rwCutLabel');
  if (cutEl) cutEl.textContent = `-${runwayCutPct}%`;

  if (charts.runway) {
    charts.runway.data.datasets[0].data = depletion;
    charts.runway.update('none');
  }
}

// -------------------------------------------------------------------------
// 2. FINANCIAL MEMORY
// -------------------------------------------------------------------------
let compareMonthA = 'Oct 2026';
let compareMonthB = 'Dec 2026';

function renderMemory() {
  const hist = state.monthlyHistory;
  const mA = hist.find(h => h.month === compareMonthA) || hist[3];
  const mB = hist.find(h => h.month === compareMonthB) || hist[5];
  const incDiff = mB.income - mA.income;
  const expDiff = mB.expenses - mA.expenses;
  const savDiff = mB.actualSavings - mA.actualSavings;

  document.getElementById('mainContent').innerHTML = `
    <div class="flex items-center justify-end gap-2">
      <select onchange="compareMonthA=this.value; destroyCharts(); renderMemory();" class="bg-[#111C2E] border border-slate-800 text-xs rounded-xl px-3 py-1.5 text-white">
        ${hist.map(h => `<option value="${h.month}" ${h.month === compareMonthA ? 'selected' : ''}>${h.month}</option>`).join('')}
      </select>
      <span class="text-xs text-slate-400">vs</span>
      <select onchange="compareMonthB=this.value; destroyCharts(); renderMemory();" class="bg-[#111C2E] border border-slate-800 text-xs rounded-xl px-3 py-1.5 text-white">
        ${hist.map(h => `<option value="${h.month}" ${h.month === compareMonthB ? 'selected' : ''}>${h.month}</option>`).join('')}
      </select>
    </div>

    <div class="grid grid-cols-1 md:grid-cols-3 gap-4">
      <div class="card p-4">
        <p class="text-xs text-slate-400">Income Diff</p>
        <p class="text-xl font-bold ${incDiff >= 0 ? 'text-teal-400' : 'text-amber-400'} mt-1">${incDiff >= 0 ? '+' : ''}${formatINR(incDiff)}</p>
      </div>
      <div class="card p-4">
        <p class="text-xs text-slate-400">Expense Diff</p>
        <p class="text-xl font-bold ${expDiff <= 0 ? 'text-teal-400' : 'text-amber-400'} mt-1">${expDiff >= 0 ? '+' : ''}${formatINR(expDiff)}</p>
      </div>
      <div class="card p-4">
        <p class="text-xs text-slate-400">Savings Diff</p>
        <p class="text-xl font-bold ${savDiff >= 0 ? 'text-teal-400' : 'text-red-400'} mt-1">${savDiff >= 0 ? '+' : ''}${formatINR(savDiff)}</p>
      </div>
    </div>

    <div class="card p-4 sm:p-5">
      <h3 class="text-sm font-semibold text-white mb-3">Forecast vs Actual</h3>
      <div class="relative h-60"><canvas id="chartMemoryForecast"></canvas></div>
    </div>

    <div class="card scroll-reveal p-4 sm:p-5 space-y-3">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <h3 class="text-sm font-semibold text-white">Pinned Financial Rules</h3>
        <form onsubmit="addPinnedRule(event)" class="flex gap-2">
          <input id="newRuleInput" required placeholder="Pin a financial rule..." class="px-3 py-1.5 rounded-xl bg-[#0B1224] border border-slate-700 text-xs text-white w-56" />
          <button type="submit" class="px-3 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold">Pin Rule</button>
        </form>
      </div>
      <div class="space-y-2">
        ${(state.pinnedRules || []).map((rule, idx) => `
          <div class="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-[#0B1224] border border-slate-800 text-xs">
            <span class="text-slate-200"><strong class="text-cyan-400 mr-1.5">★</strong>${escapeHtml(rule)}</span>
            <button onclick="removePinnedRule(${idx})" class="text-slate-500 hover:text-red-400 p-0.5"><i data-lucide="x" class="w-3.5 h-3.5"></i></button>
          </div>
        `).join('')}
      </div>
    </div>

    <div class="card p-4 sm:p-5 overflow-x-auto">
      <table class="w-full text-left text-xs sm:text-sm">
        <thead class="text-slate-400 border-b border-slate-800">
          <tr><th class="py-2">Month</th><th class="py-2">Action</th><th class="py-2">Result</th><th class="py-2 text-right">Saved</th></tr>
        </thead>
        <tbody class="divide-y divide-slate-800/70">
          ${hist.map(h => `
            <tr>
              <td class="py-2 font-medium text-white whitespace-nowrap">${escapeHtml(h.month)}</td>
              <td class="py-2 text-slate-300">${escapeHtml(h.recommendation)}</td>
              <td class="py-2 text-teal-400 whitespace-nowrap">${escapeHtml(h.outcome)}</td>
              <td class="py-2 text-right font-semibold text-white whitespace-nowrap">${formatINR(h.actualSavings)}</td>
            </tr>
          `).join('')}
        </tbody>
      </table>
    </div>
  `;

  lucide.createIcons();
  charts.mem = new Chart(document.getElementById('chartMemoryForecast'), {
    type: 'line',
    data: {
      labels: hist.map(h => h.month.replace(' 2026', '')),
      datasets: [
        { label: 'Forecast', data: hist.map(h => h.forecastSavings), borderColor: '#64748B', borderDash: [5, 5], tension: 0.3 },
        { label: 'Actual', data: hist.map(h => h.actualSavings), borderColor: '#14B8A6', backgroundColor: 'rgba(20,184,166,0.15)', fill: true, tension: 0.3 }
      ]
    },
    options: baseChartOptions(true)
  });
}

function addPinnedRule(e) {
  e.preventDefault();
  const inp = document.getElementById('newRuleInput');
  const txt = inp.value.trim();
  if (!txt) return;
  if (!Array.isArray(state.pinnedRules)) state.pinnedRules = [];
  state.pinnedRules.unshift(txt);
  saveState();
  destroyCharts();
  renderMemory();
  showToast('Rule pinned', 'success');
}

function removePinnedRule(idx) {
  state.pinnedRules = (state.pinnedRules || []).filter((_, i) => i !== idx);
  saveState();
  destroyCharts();
  renderMemory();
}

// -------------------------------------------------------------------------
// 3. TRANSACTION HISTORY + CSV IMPORT & EXPORT
// -------------------------------------------------------------------------
let editingTxId = null;
let txSearchQuery = '';
let txTypeFilter = 'all';
let txMonthFilter = 'all';
let selectedTxIds = new Set();

function renderTransactions() {
  const cats = ['Food', 'Shopping', 'Transport', 'Housing', 'Education', 'Entertainment', 'Healthcare', 'Utilities', 'Other', 'Income'];
  const editTx = editingTxId ? state.transactions.find(t => t.id === editingTxId) : null;

  const q = txSearchQuery.trim().toLowerCase();
  const visibleTx = state.transactions.filter(t => {
    const matchesType = txTypeFilter === 'all' || t.type === txTypeFilter;
    const matchesQuery = !q || t.description.toLowerCase().includes(q) || t.category.toLowerCase().includes(q) || t.date.includes(q);
    return matchesType && matchesQuery;
  });

  document.getElementById('mainContent').innerHTML = `
    <div class="flex flex-wrap items-center justify-end gap-2">
      <button onclick="exportTransactionsCSV()" class="px-3.5 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-teal-400 border border-slate-700">Export CSV</button>
      <button onclick="loadSampleCsvPreview()" class="px-3.5 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-blue-400 border border-slate-700">Sample CSV</button>
    </div>

    <form onsubmit="saveTransaction(event)" class="card p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3 items-end">
      <div>
        <label class="text-xs text-slate-400 block mb-1">Type</label>
        <select id="txType" class="w-full px-3 py-2 rounded-xl bg-[#0B1220] border border-slate-700 text-sm text-white">
          <option value="expense" ${editTx?.type === 'expense' ? 'selected' : ''}>Expense</option>
          <option value="income" ${editTx?.type === 'income' ? 'selected' : ''}>Income</option>
        </select>
      </div>
      <div>
        <label class="text-xs text-slate-400 block mb-1">Category</label>
        <select id="txCat" class="w-full px-3 py-2 rounded-xl bg-[#0B1220] border border-slate-700 text-sm text-white">
          ${cats.map(c => `<option value="${c}" ${editTx?.category === c ? 'selected' : ''}>${c}</option>`).join('')}
        </select>
      </div>
      <div class="lg:col-span-2">
        <label class="text-xs text-slate-400 block mb-1">Description</label>
        <input id="txDesc" required value="${editTx ? escapeHtml(editTx.description) : ''}" placeholder="e.g., Swiggy Dinner" class="w-full px-3 py-2 rounded-xl bg-[#0B1220] border border-slate-700 text-sm text-white" />
      </div>
      <div>
        <label class="text-xs text-slate-400 block mb-1">Amount & Mode</label>
        <div class="flex gap-1.5">
          <input id="txAmt" type="number" min="1" required value="${editTx ? editTx.amount : ''}" placeholder="1500" class="w-full px-2.5 py-2 rounded-xl bg-[#0B1220] border border-slate-700 text-sm text-white" />
          <select id="txMode" class="px-2 py-2 rounded-xl bg-[#0B1220] border border-slate-700 text-xs text-white">
            ${['UPI', 'Credit Card', 'Debit Card', 'NetBanking', 'Cash'].map(pm => `<option value="${pm}" ${(editTx?.paymentMode || 'UPI') === pm ? 'selected' : ''}>${pm}</option>`).join('')}
          </select>
        </div>
      </div>
      <div class="flex gap-2">
        <input id="txDate" type="date" required value="${editTx ? editTx.date : '2026-12-09'}" class="w-full px-2.5 py-2 rounded-xl bg-[#0B1220] border border-slate-700 text-xs text-white" />
        <button type="submit" class="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-sm font-semibold shrink-0">${editTx ? 'Update' : 'Add'}</button>
        ${editTx ? `<button type="button" onclick="editingTxId=null; renderTransactions();" class="px-2.5 py-2 rounded-xl bg-slate-800 text-slate-300 text-xs">Cancel</button>` : ''}
      </div>
    </form>

    <div class="card p-4 space-y-3 border-cyan-500/20">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <h3 class="text-sm font-semibold text-white flex items-center gap-2"><i data-lucide="message-square-text" class="w-4 h-4 text-cyan-400"></i> Instant Bank / UPI SMS Smart Parser</h3>
        <div class="flex flex-wrap gap-1.5">
          <button type="button" onclick="applySmsSample(0, 'ledgerSmsInput')" class="px-2 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-[11px] text-cyan-300">Sample HDFC UPI</button>
          <button type="button" onclick="applySmsSample(1, 'ledgerSmsInput')" class="px-2 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-[11px] text-amber-300">Sample SBI Card</button>
          <button type="button" onclick="applySmsSample(2, 'ledgerSmsInput')" class="px-2 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-[11px] text-teal-300">Sample IMPS Credit</button>
        </div>
      </div>
      <div class="flex flex-col sm:flex-row gap-2">
        <input id="ledgerSmsInput" placeholder="Paste any Indian bank/UPI SMS alert (e.g., INR 840 debited to swiggy@axisbank via UPI)..." class="flex-1 px-3 py-2 rounded-xl bg-[#0B1220] border border-slate-700 text-xs text-white focus:outline-none focus:border-cyan-500" />
        <button type="button" onclick="parseAndLogLedgerSms()" class="px-4 py-2 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-semibold shrink-0">Parse &amp; Log</button>
      </div>
    </div>

    <div class="card p-4 space-y-3">
      <div id="csvDropZone" class="border-2 border-dashed border-slate-700 hover:border-blue-500/60 rounded-xl p-4 text-center cursor-pointer bg-[#0B1220]/50 transition">
        <p class="text-xs sm:text-sm font-medium text-white flex items-center justify-center gap-2">
          <i data-lucide="upload-cloud" class="w-4 h-4 text-blue-400"></i>
          Drop CSV or click to import
        </p>
        <input id="csvFileInput" type="file" accept=".csv" class="hidden" />
      </div>
      ${pendingCsvData ? `
        <div class="p-3 rounded-xl bg-[#0B1220] border border-blue-500/30 flex flex-wrap items-center justify-between gap-2">
          <span class="text-xs text-white">${pendingCsvData.rows.length} rows (${pendingCsvData.duplicates} duplicates skipped)</span>
          <div class="flex gap-2">
            <button onclick="pendingCsvData=null; renderTransactions();" class="px-3 py-1 rounded-lg bg-slate-800 text-xs text-slate-300">Cancel</button>
            <button onclick="confirmCsvImport()" class="px-3.5 py-1 rounded-lg bg-teal-600 hover:bg-teal-500 text-xs font-semibold text-white">Import</button>
          </div>
        </div>
      ` : ''}
    </div>

    <div class="card p-4 sm:p-5 space-y-3">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <div class="flex items-center gap-2.5">
          <h3 class="text-sm font-semibold text-white">Entries (<span id="txCountLabel">${visibleTx.length}</span>)</h3>
          <button id="bulkDeleteBtn" onclick="bulkDeleteSelectedTx()" class="${selectedTxIds.size ? '' : 'hidden'} px-2.5 py-1 rounded-lg bg-red-600 hover:bg-red-500 text-white text-xs font-semibold">Delete Selected (${selectedTxIds.size})</button>
        </div>
        <div class="flex flex-wrap gap-2">
          <input id="txSearchInput" type="search" value="${escapeHtml(txSearchQuery)}" oninput="txSearchQuery=this.value; updateTxTableInPlace();" placeholder="Search..." class="px-3 py-1.5 rounded-xl bg-[#0B1220] border border-slate-700 text-xs text-white w-40 focus:outline-none focus:border-blue-500" />
          <select onchange="txMonthFilter=this.value; updateTxTableInPlace();" class="bg-[#0B1220] border border-slate-700 text-xs text-slate-200 rounded-xl px-2.5 py-1.5">
            <option value="all" ${txMonthFilter === 'all' ? 'selected' : ''}>All Months</option>
            <option value="2026-12" ${txMonthFilter === '2026-12' ? 'selected' : ''}>Dec 2026</option>
            <option value="2026-11" ${txMonthFilter === '2026-11' ? 'selected' : ''}>Nov 2026</option>
          </select>
          <select onchange="txTypeFilter=this.value; updateTxTableInPlace();" class="bg-[#0B1220] border border-slate-700 text-xs text-slate-200 rounded-xl px-2.5 py-1.5">
            <option value="all" ${txTypeFilter === 'all' ? 'selected' : ''}>All</option>
            <option value="expense" ${txTypeFilter === 'expense' ? 'selected' : ''}>Expense</option>
            <option value="income" ${txTypeFilter === 'income' ? 'selected' : ''}>Income</option>
          </select>
        </div>
      </div>

      <div class="overflow-x-auto">
        <table class="w-full text-left text-xs sm:text-sm">
          <thead class="text-slate-400 border-b border-slate-800">
            <tr><th class="py-2 w-7"><input type="checkbox" onclick="toggleSelectAllTx(this.checked)" /></th><th class="py-2">Date</th><th class="py-2">Description</th><th class="py-2">Category</th><th class="py-2 text-right">Amount</th><th class="py-2 text-right">Actions</th></tr>
          </thead>
          <tbody id="txTableBody" class="divide-y divide-slate-800/70"></tbody>
        </table>
      </div>
    </div>
  `;

  updateTxTableInPlace();
  lucide.createIcons();

  const dz = document.getElementById('csvDropZone');
  const fi = document.getElementById('csvFileInput');
  dz.onclick = () => fi.click();
  dz.ondragover = e => { e.preventDefault(); dz.classList.add('border-blue-500'); };
  dz.ondragleave = () => dz.classList.remove('border-blue-500');
  dz.ondrop = e => {
    e.preventDefault();
    dz.classList.remove('border-blue-500');
    if (e.dataTransfer.files[0]) parseCsvFile(e.dataTransfer.files[0]);
  };
  fi.onchange = e => {
    if (e.target.files[0]) parseCsvFile(e.target.files[0]);
  };
}

function updateTxTableInPlace() {
  const tbody = document.getElementById('txTableBody');
  if (!tbody) return;
  const q = txSearchQuery.trim().toLowerCase();
  const visibleTx = state.transactions.filter(t => {
    const matchesType = txTypeFilter === 'all' || t.type === txTypeFilter;
    const matchesMonth = txMonthFilter === 'all' || String(t.date || '').startsWith(txMonthFilter);
    const matchesQuery = !q || t.description.toLowerCase().includes(q) || t.category.toLowerCase().includes(q) || t.date.includes(q);
    return matchesType && matchesMonth && matchesQuery;
  });

  const cntEl = document.getElementById('txCountLabel');
  if (cntEl) cntEl.textContent = String(visibleTx.length);
  const bulkBtn = document.getElementById('bulkDeleteBtn');
  if (bulkBtn) {
    bulkBtn.classList.toggle('hidden', selectedTxIds.size === 0);
    bulkBtn.textContent = `Delete Selected (${selectedTxIds.size})`;
  }

  tbody.innerHTML = visibleTx.length
    ? visibleTx.map(t => `
      <tr>
        <td class="py-2"><input type="checkbox" ${selectedTxIds.has(t.id) ? 'checked' : ''} onchange="toggleTxSelect('${t.id}', this.checked)" /></td>
        <td class="py-2 text-slate-400 whitespace-nowrap">${escapeHtml(t.date)}</td>
        <td class="py-2 text-white font-medium">${escapeHtml(t.description)} <span class="text-[10px] text-slate-400 ml-1">${escapeHtml(t.paymentMode || 'UPI')}</span></td>
        <td class="py-2"><span class="px-2 py-0.5 rounded bg-slate-800 text-slate-300 text-xs">${escapeHtml(t.category)}</span></td>
        <td class="py-2 text-right font-mono-inr font-semibold whitespace-nowrap ${t.type === 'income' ? 'text-teal-400' : 'text-slate-200'}">${t.type === 'income' ? '+' : '-'}${formatINR(t.amount)}</td>
        <td class="py-2 text-right space-x-2 whitespace-nowrap">
          <button onclick="editingTxId='${t.id}'; renderTransactions();" class="text-blue-400 hover:text-blue-300 text-xs">Edit</button>
          <button onclick="deleteTransaction('${t.id}')" class="text-red-400 hover:text-red-300 text-xs">Delete</button>
        </td>
      </tr>
    `).join('')
    : `<tr><td colspan="6" class="py-5 text-center text-slate-500">No entries found.</td></tr>`;
}

function toggleTxSelect(id, checked) {
  if (checked) selectedTxIds.add(id);
  else selectedTxIds.delete(id);
  updateTxTableInPlace();
}

function toggleSelectAllTx(checked) {
  selectedTxIds.clear();
  if (checked) state.transactions.forEach(t => selectedTxIds.add(t.id));
  updateTxTableInPlace();
}

function bulkDeleteSelectedTx() {
  if (!selectedTxIds.size) return;
  openConfirmModal('Bulk Delete', `Remove ${selectedTxIds.size} selected transactions?`, async () => {
    const idsToDelete = Array.from(selectedTxIds);
    if (window.ArthAPI && window.ArthAPI.isBackendAvailable()) {
      try {
        await window.ArthAPI.bulkDeleteTx(idsToDelete);
      } catch (err) {
        showToast(err.message || 'Bulk delete failed', 'error');
        return;
      }
    }
    state.transactions.forEach(tx => {
      if (selectedTxIds.has(tx.id)) {
        state.profile.existingSavings = Math.max(0, state.profile.existingSavings + (tx.type === 'income' ? -tx.amount : tx.amount));
      }
    });
    state.transactions = state.transactions.filter(t => !selectedTxIds.has(t.id));
    selectedTxIds.clear();
    saveState();
    updateAlertBadges();
    renderTransactions();
    showToast('Selected entries deleted', 'info');
  });
}

async function saveTransaction(e) {
  e.preventDefault();
  const type = document.getElementById('txType').value;
  const category = document.getElementById('txCat').value;
  const description = document.getElementById('txDesc').value.trim();
  const amount = Number(document.getElementById('txAmt').value);
  const paymentMode = document.getElementById('txMode')?.value || 'UPI';
  const date = document.getElementById('txDate').value;

  if (!description || amount <= 0) return;

  if (editingTxId) {
    const targetId = editingTxId;
    if (window.ArthAPI && window.ArthAPI.isBackendAvailable()) {
      try {
        await window.ArthAPI.updateTx(targetId, { type, category, description, amount, paymentMode, date });
      } catch (err) {
        showToast(err.message || 'Update failed', 'error');
        return;
      }
    }
    const idx = state.transactions.findIndex(t => t.id === targetId);
    if (idx !== -1) {
      const old = state.transactions[idx];
      state.profile.existingSavings += old.type === 'income' ? -old.amount : old.amount;
      state.profile.existingSavings = Math.max(0, state.profile.existingSavings + (type === 'income' ? amount : -amount));
      state.transactions[idx] = { ...old, type, category, description, amount, paymentMode, date };
    }
    editingTxId = null;
    showToast('Updated', 'success');
  } else {
    let createdTx = { id: 't' + Date.now(), type, category, description, amount, paymentMode, date };
    if (window.ArthAPI && window.ArthAPI.isBackendAvailable()) {
      try {
        const res = await window.ArthAPI.createTx(createdTx);
        if (res && res.transaction) createdTx = res.transaction;
      } catch (err) {
        showToast(err.message || 'Failed to add transaction', 'error');
        return;
      }
    }
    state.transactions.unshift(createdTx);
    state.profile.existingSavings = type === 'income'
      ? state.profile.existingSavings + amount
      : Math.max(0, state.profile.existingSavings - amount);
    showToast('Added', 'success');
  }

  saveState();
  updateAlertBadges();
  renderTransactions();
}

function deleteTransaction(id) {
  openConfirmModal('Delete Entry', 'Remove this transaction?', async () => {
    if (window.ArthAPI && window.ArthAPI.isBackendAvailable()) {
      try {
        await window.ArthAPI.deleteTx(id);
      } catch (err) {
        showToast(err.message || 'Delete failed', 'error');
        return;
      }
    }
    const tx = state.transactions.find(t => t.id === id);
    if (tx) {
      state.profile.existingSavings = Math.max(
        0,
        state.profile.existingSavings + (tx.type === 'income' ? -tx.amount : tx.amount)
      );
    }
    state.transactions = state.transactions.filter(t => t.id !== id);
    saveState();
    renderTransactions();
    showToast('Deleted', 'info');
  });
}

function parseCsvText(text) {
  const rows = text
    .trim()
    .split(/\r?\n/)
    .slice(1)
    .map(line => {
      const [date, description, category, type, amount] = line.split(',').map(s => (s || '').replace(/^"|"$/g, '').trim());
      const amt = Number(amount) || 0;
      const isDup = state.transactions.some(
        t => t.date === date && t.amount === amt && t.description.toLowerCase() === description.toLowerCase()
      );
      return {
        date: date || '2026-12-09',
        description: description || 'Imported',
        category: category || 'Other',
        type: (type || 'expense').toLowerCase() === 'income' ? 'income' : 'expense',
        amount: amt,
        isDup
      };
    })
    .filter(r => r.amount > 0);

  pendingCsvData = { rows, duplicates: rows.filter(r => r.isDup).length };
  renderTransactions();
}

function parseCsvFile(file) {
  const r = new FileReader();
  r.onload = e => parseCsvText(e.target.result);
  r.readAsText(file);
}

function loadSampleCsvPreview() {
  parseCsvText(
    `Date,Description,Category,Type,Amount\n2026-12-09,Zomato Order,Food,expense,840\n2026-12-05,House Rent Transfer — Indiranagar,Housing,expense,28000\n2026-12-04,Freelance Audit,Income,income,18000`
  );
  showToast('Sample CSV loaded', 'info');
}

async function confirmCsvImport() {
  if (!pendingCsvData) return;
  const fresh = pendingCsvData.rows.filter(r => !r.isDup);
  if (window.ArthAPI && window.ArthAPI.isBackendAvailable() && fresh.length) {
    try {
      const csvLines = ['Date,Description,Category,Type,Amount', ...fresh.map(r => `${r.date},"${String(r.description).replace(/"/g, '""')}",${r.category},${r.type},${r.amount}`)];
      const res = await window.ArthAPI.importCsv(csvLines.join('\n'));
      await hydrateStateFromBackend();
      pendingCsvData = null;
      renderTransactions();
      showToast(`Imported ${(res && res.imported) ?? fresh.length} rows`, 'success');
      return;
    } catch (err) {
      showToast(err.message || 'CSV import failed', 'error');
      return;
    }
  }
  fresh.forEach((r, i) => {
    state.transactions.unshift({ id: 'csv' + Date.now() + i, date: r.date, description: r.description, category: r.category, type: r.type, amount: r.amount });
    state.profile.existingSavings = r.type === 'income'
      ? state.profile.existingSavings + r.amount
      : Math.max(0, state.profile.existingSavings - r.amount);
  });
  pendingCsvData = null;
  saveState();
  renderTransactions();
  showToast(`Imported ${fresh.length} rows`, 'success');
}

// -------------------------------------------------------------------------
// 4. SETTINGS & THEME / BACKUP
// -------------------------------------------------------------------------
function renderSettings() {
  const p = state.profile;
  const isLight = state.theme === 'light';

  document.getElementById('mainContent').innerHTML = `
    <form onsubmit="saveProfileSettings(event)" class="card p-5 grid grid-cols-1 sm:grid-cols-2 gap-4">
      <div><label class="text-xs text-slate-400 block mb-1">Name</label><input id="setName" required value="${escapeHtml(p.name)}" class="w-full px-3 py-2 rounded-xl bg-[#0B1220] border border-slate-700 text-sm text-white" /></div>
      <div><label class="text-xs text-slate-400 block mb-1">Role & City</label><input id="setRole" required value="${escapeHtml(p.role)}" class="w-full px-3 py-2 rounded-xl bg-[#0B1220] border border-slate-700 text-sm text-white" /></div>
      <div><label class="text-xs text-slate-400 block mb-1">Monthly Income (₹)</label><input id="setIncome" type="number" min="0" required value="${p.monthlyIncome}" class="w-full px-3 py-2 rounded-xl bg-[#0B1220] border border-slate-700 text-sm text-white" /></div>
      <div><label class="text-xs text-slate-400 block mb-1">Fixed Expenses (₹)</label><input id="setFixed" type="number" min="0" required value="${p.fixedExpenses}" class="w-full px-3 py-2 rounded-xl bg-[#0B1220] border border-slate-700 text-sm text-white" /></div>
      <div><label class="text-xs text-slate-400 block mb-1">Variable Expenses (₹)</label><input id="setVar" type="number" min="0" required value="${p.variableExpenses}" class="w-full px-3 py-2 rounded-xl bg-[#0B1220] border border-slate-700 text-sm text-white" /></div>
      <div><label class="text-xs text-slate-400 block mb-1">Savings (₹)</label><input id="setSavings" type="number" min="0" required value="${p.existingSavings}" class="w-full px-3 py-2 rounded-xl bg-[#0B1220] border border-slate-700 text-sm text-white" /></div>
      <div><label class="text-xs text-slate-400 block mb-1">Checking / Liquid Cash (₹)</label><input id="setLiquidCash" type="number" min="0" required value="${p.liquidCash ?? 145000}" class="w-full px-3 py-2 rounded-xl bg-[#0B1220] border border-slate-700 text-sm text-white" /></div>
      <div><label class="text-xs text-slate-400 block mb-1">Loan Left (₹)</label><input id="setDebt" type="number" min="0" required value="${p.outstandingDebt}" class="w-full px-3 py-2 rounded-xl bg-[#0B1220] border border-slate-700 text-sm text-white" /></div>
      <div><label class="text-xs text-slate-400 block mb-1">Monthly EMI (₹)</label><input id="setDebtPay" type="number" min="0" required value="${p.monthlyDebtPayment}" class="w-full px-3 py-2 rounded-xl bg-[#0B1220] border border-slate-700 text-sm text-white" /></div>
      <div>
        <label class="text-xs text-slate-400 block mb-1">Risk Mode</label>
        <select id="setRisk" class="w-full px-3 py-2 rounded-xl bg-[#0B1220] border border-slate-700 text-sm text-white">
          <option value="conservative" ${p.riskSensitivity === 'conservative' ? 'selected' : ''}>Conservative</option>
          <option value="balanced" ${p.riskSensitivity === 'balanced' ? 'selected' : ''}>Balanced</option>
          <option value="aggressive" ${p.riskSensitivity === 'aggressive' ? 'selected' : ''}>Growth</option>
        </select>
      </div>
      <div>
        <label class="text-xs text-slate-400 block mb-1">Theme</label>
        <button type="button" onclick="toggleTheme()" class="w-full px-3 py-2 rounded-xl bg-[#0B1220] border border-slate-700 text-sm text-white text-left flex items-center justify-between">
          <span>${isLight ? 'Light Mode' : 'Dark Mode'}</span>
          <i data-lucide="${isLight ? 'sun' : 'moon'}" class="w-4 h-4 text-blue-400"></i>
        </button>
      </div>

      <div class="sm:col-span-2 flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-slate-800">
        <div class="flex flex-wrap gap-2">
          <button type="button" onclick="resetAllDemoData()" class="px-3.5 py-2 rounded-xl bg-red-500/15 hover:bg-red-500/25 border border-red-500/30 text-red-400 text-xs font-semibold">Reset</button>
          <button type="button" onclick="exportBackupJSON()" class="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold">Export JSON</button>
          <label class="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-blue-400 text-xs font-semibold cursor-pointer">
            Restore JSON
            <input type="file" accept=".json" onchange="handleBackupImport(event)" class="hidden" />
          </label>
        </div>
        <button type="submit" class="px-5 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-sm font-semibold">Save</button>
      </div>
    </form>
  `;
  lucide.createIcons();
}

function saveProfileSettings(e) {
  e.preventDefault();
  state.profile.name = document.getElementById('setName').value.trim() || 'Aarav Sharma';
  state.profile.role = document.getElementById('setRole').value.trim() || 'Product Designer • Bengaluru';
  state.profile.monthlyIncome = Number(document.getElementById('setIncome').value) || 0;
  state.profile.fixedExpenses = Number(document.getElementById('setFixed').value) || 0;
  state.profile.variableExpenses = Number(document.getElementById('setVar').value) || 0;
  state.profile.existingSavings = Number(document.getElementById('setSavings').value) || 0;
  state.profile.liquidCash = Number(document.getElementById('setLiquidCash').value) || 0;
  state.profile.outstandingDebt = Number(document.getElementById('setDebt').value) || 0;
  state.profile.monthlyDebtPayment = Number(document.getElementById('setDebtPay').value) || 0;
  state.profile.riskSensitivity = document.getElementById('setRisk').value;

  syncProfileChrome();
  updateAlertBadges();
  saveState();
  showToast('Saved', 'success');
}

function handleBackupImport(e) {
  const file = e.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = ev => {
    try {
      const parsed = JSON.parse(ev.target.result);
      if (!parsed.profile || !Array.isArray(parsed.transactions)) throw new Error('Invalid format');
      localStorage.setItem(STORAGE_KEY, JSON.stringify(parsed));
      state = loadState();
      applyTheme(state.theme || 'dark');
      syncProfileChrome();
      updateAlertBadges();
      navigateTo('overview');
      showToast('Backup restored', 'success');
    } catch (err) {
      showToast('Invalid backup file', 'error');
    }
  };
  reader.readAsText(file);
}

function resetAllDemoData() {
  openConfirmModal('Reset Demo Data', 'Restore factory defaults?', async () => {
    if (window.ArthAPI && window.ArthAPI.isBackendAvailable()) {
      try {
        await window.ArthAPI.demoReset();
        state = cloneDefaultState();
        await hydrateStateFromBackend();
        applyTheme(state.theme);
        syncProfileChrome();
        updateAlertBadges();
        navigateTo('overview');
        showToast('Demo data restored on server', 'info');
        return;
      } catch (err) {
        showToast(err.message || 'Reset is restricted or failed on server; resetting local view', 'warning');
      }
    }
    state = cloneDefaultState();
    saveState();
    applyTheme(state.theme);
    syncProfileChrome();
    updateAlertBadges();
    navigateTo('overview');
    showToast('Restored', 'info');
  });
}

// =========================================================================
// ArthSense AI — Smart Swap & SIP (SYAP) System
// Swap wasteful expenses/goals into compounding Systematic Investment Plans
// =========================================================================

let swapDraft = {
  fromLabel: 'Weekend Food Delivery',
  monthlyAmt: 2500,
  ratePct: 12,
  targetFund: 'Nifty 50 Index SIP'
};

function calcSipFV(monthlyAmt, annualRatePct, years) {
  const r = (annualRatePct / 100) / 12;
  const n = years * 12;
  if (r <= 0) return Math.round(monthlyAmt * n);
  return Math.round(monthlyAmt * ((Math.pow(1 + r, n) - 1) / r) * (1 + r));
}

function renderSwapSystem() {
  const sips = state.sipPlans || [];
  const swaps = state.swapHistory || [];
  const activeSipTotal = sips.filter(s => s.active).reduce((sum, s) => sum + (Number(s.monthly) || 0), 0);
  const optionalBills = state.recurring.filter(r => r.active && !r.essential);

  const fv1 = calcSipFV(swapDraft.monthlyAmt, swapDraft.ratePct, 1);
  const fv3 = calcSipFV(swapDraft.monthlyAmt, swapDraft.ratePct, 3);
  const fv5 = calcSipFV(swapDraft.monthlyAmt, swapDraft.ratePct, 5);
  const fv10 = calcSipFV(swapDraft.monthlyAmt, swapDraft.ratePct, 10);

  document.getElementById('mainContent').innerHTML = `
    <!-- Top Summary Strip -->
    <div class="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
      <div class="card scroll-reveal p-4">
        <span class="text-xs text-slate-400">Active Monthly SIPs</span>
        <p class="font-mono-inr text-2xl font-bold text-teal-400 mt-1">${formatINR(activeSipTotal)}/mo</p>
      </div>
      <div class="card scroll-reveal p-4">
        <span class="text-xs text-slate-400">5-Yr Projected SIP Corpus</span>
        <p class="font-mono-inr text-2xl font-bold text-white mt-1">${formatINR(calcSipFV(activeSipTotal, 12, 5))}</p>
      </div>
      <div class="card scroll-reveal p-4">
        <span class="text-xs text-slate-400">Swaps Executed</span>
        <p class="font-mono-inr text-2xl font-bold text-cyan-400 mt-1">${swaps.length}</p>
      </div>
    </div>

    <div class="grid grid-cols-1 lg:grid-cols-12 gap-5">
      <!-- Expense-to-SIP Swap Engine -->
      <div class="lg:col-span-6 card scroll-reveal p-5 space-y-4">
        <div class="flex items-center justify-between">
          <h3 class="text-sm font-semibold text-white flex items-center gap-2">
            <i data-lucide="repeat" class="w-4 h-4 text-teal-400"></i>
            Expense-to-SIP Swap Engine
          </h3>
          <span class="text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-teal-500/15 text-teal-400 border border-teal-500/30">Smart Swap</span>
        </div>

        <form onsubmit="executeExpenseSwap(event)" class="space-y-3">
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label class="text-xs text-slate-400 block mb-1">Swap From (Expense / Habit)</label>
              <input id="swapFromInput" required value="${escapeHtml(swapDraft.fromLabel)}" oninput="swapDraft.fromLabel=this.value" class="w-full px-3 py-2 rounded-xl bg-[#0B1224] border border-slate-700 text-xs sm:text-sm text-white" />
            </div>
            <div>
              <label class="text-xs text-slate-400 block mb-1">Swap Into (SIP Plan)</label>
              <input id="swapToInput" required value="${escapeHtml(swapDraft.targetFund)}" oninput="swapDraft.targetFund=this.value" class="w-full px-3 py-2 rounded-xl bg-[#0B1224] border border-slate-700 text-xs sm:text-sm text-white" />
            </div>
          </div>

          ${optionalBills.length ? `
            <div class="flex flex-wrap gap-1.5">
              ${optionalBills.map(b => `
                <button type="button" onclick="prefillSwapFromBill('${b.id}')" class="text-[11px] px-2.5 py-1 rounded-lg bg-[#0B1224] hover:bg-slate-800 border border-slate-800 text-slate-300">
                  Swap ${escapeHtml(b.name.split('(')[0].trim())} (${formatINR(b.amount)})
                </button>
              `).join('')}
            </div>
          ` : ''}

          <div class="grid grid-cols-2 gap-3">
            <div>
              <label class="text-xs text-slate-400 block mb-1">Monthly Amount (₹)</label>
              <input id="swapAmtInput" type="number" min="500" step="500" required value="${swapDraft.monthlyAmt}" oninput="updateSwapPreviewInPlace(Number(this.value), swapDraft.ratePct)" class="w-full px-3 py-2 rounded-xl bg-[#0B1224] border border-slate-700 text-sm text-white" />
            </div>
            <div>
              <label class="text-xs text-slate-400 block mb-1">Expected Return (% p.a.)</label>
              <select id="swapRateSelect" onchange="updateSwapPreviewInPlace(swapDraft.monthlyAmt, Number(this.value))" class="w-full px-3 py-2 rounded-xl bg-[#0B1224] border border-slate-700 text-sm text-white">
                <option value="10" ${swapDraft.ratePct === 10 ? 'selected' : ''}>10% Conservative</option>
                <option value="12" ${swapDraft.ratePct === 12 ? 'selected' : ''}>12% Nifty Index</option>
                <option value="15" ${swapDraft.ratePct === 15 ? 'selected' : ''}>15% Flexi/Midcap</option>
              </select>
            </div>
          </div>

          <div class="grid grid-cols-4 gap-2 text-center pt-1">
            <div class="p-2.5 rounded-xl bg-[#0B1224] border border-slate-800"><span class="text-[10px] text-slate-400 block">1 Yr</span><strong id="swFv1" class="font-mono-inr text-xs text-white">${formatINR(fv1)}</strong></div>
            <div class="p-2.5 rounded-xl bg-[#0B1224] border border-slate-800"><span class="text-[10px] text-slate-400 block">3 Yr</span><strong id="swFv3" class="font-mono-inr text-xs text-blue-400">${formatINR(fv3)}</strong></div>
            <div class="p-2.5 rounded-xl bg-[#0B1224] border border-slate-800"><span class="text-[10px] text-slate-400 block">5 Yr</span><strong id="swFv5" class="font-mono-inr text-xs text-teal-400">${formatINR(fv5)}</strong></div>
            <div class="p-2.5 rounded-xl bg-[#0B1224] border border-slate-800"><span class="text-[10px] text-slate-400 block">10 Yr</span><strong id="swFv10" class="font-mono-inr text-xs text-cyan-400">${formatINR(fv10)}</strong></div>
          </div>

          <button type="submit" class="w-full py-2.5 rounded-xl bg-gradient-to-r from-teal-600 to-blue-600 hover:from-teal-500 hover:to-blue-500 text-white text-xs sm:text-sm font-semibold transition">
            Execute Swap → Start SIP
          </button>
        </form>
      </div>

      <!-- Active SIP Portfolio + Goal Allocation Swap -->
      <div class="lg:col-span-6 space-y-5">
        <div class="card scroll-reveal p-5 space-y-3">
          <div class="flex items-center justify-between">
            <h3 class="text-sm font-semibold text-white">SIP Portfolio</h3>
            <span class="font-mono-inr text-xs text-teal-400 font-semibold">${formatINR(activeSipTotal)}/mo</span>
          </div>

          <form onsubmit="addNewSipPlan(event)" class="grid grid-cols-12 gap-2">
            <input id="newSipName" required placeholder="New SIP name" class="col-span-6 px-2.5 py-1.5 rounded-lg bg-[#0B1224] border border-slate-700 text-xs text-white" />
            <input id="newSipAmt" type="number" min="500" step="500" required placeholder="₹/mo" class="col-span-3 px-2.5 py-1.5 rounded-lg bg-[#0B1224] border border-slate-700 text-xs text-white" />
            <button type="submit" class="col-span-3 px-2 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold">+ Add SIP</button>
          </form>

          <div class="space-y-2 max-h-48 overflow-y-auto pr-1">
            ${sips.map(s => `
              <div class="flex items-center justify-between p-2.5 rounded-xl bg-[#0B1224] border border-slate-800">
                <div class="min-w-0 pr-2">
                  <p class="text-xs font-semibold text-white truncate">${escapeHtml(s.name)}</p>
                  <p class="text-[11px] text-slate-400">${s.expectedReturn}% est. • +${s.stepUpPct}%/yr step-up</p>
                </div>
                <div class="flex items-center gap-2 shrink-0">
                  <strong class="font-mono-inr text-xs text-teal-400">${formatINR(s.monthly)}</strong>
                  <button onclick="toggleSipPlan('${s.id}')" class="px-2 py-0.5 rounded-lg text-[11px] font-medium ${s.active ? 'bg-teal-500/15 text-teal-400 border border-teal-500/30' : 'bg-slate-800 text-slate-400'}">
                    ${s.active ? 'Active' : 'Paused'}
                  </button>
                  <button onclick="deleteSipPlan('${s.id}')" class="text-slate-500 hover:text-red-400 p-0.5"><i data-lucide="x" class="w-3.5 h-3.5"></i></button>
                </div>
              </div>
            `).join('')}
          </div>
        </div>

        <!-- Goal Priority Swap -->
        ${state.goals.length >= 2 ? `
          <form onsubmit="swapGoalBudget(event)" class="card scroll-reveal p-4 space-y-3">
            <h3 class="text-sm font-semibold text-white">Goal Budget Swap</h3>
            <div class="grid grid-cols-1 sm:grid-cols-3 gap-2.5 items-end">
              <div>
                <label class="text-[11px] text-slate-400 block mb-1">From Goal</label>
                <select id="swapGoalFrom" class="w-full px-2.5 py-1.5 rounded-xl bg-[#0B1224] border border-slate-700 text-xs text-white">
                  ${state.goals.map(g => `<option value="${g.id}">${escapeHtml(g.name)} (${formatINR(g.monthly)})</option>`).join('')}
                </select>
              </div>
              <div>
                <label class="text-[11px] text-slate-400 block mb-1">To Goal</label>
                <select id="swapGoalTo" class="w-full px-2.5 py-1.5 rounded-xl bg-[#0B1224] border border-slate-700 text-xs text-white">
                  ${state.goals.map((g, idx) => `<option value="${g.id}" ${idx === 1 ? 'selected' : ''}>${escapeHtml(g.name)}</option>`).join('')}
                </select>
              </div>
              <div class="flex gap-2">
                <input id="swapGoalAmt" type="number" min="500" step="500" value="2000" required class="w-24 px-2.5 py-1.5 rounded-xl bg-[#0B1224] border border-slate-700 text-xs text-white" />
                <button type="submit" class="flex-1 px-3 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold">Swap</button>
              </div>
            </div>
          </form>
        ` : ''}
      </div>
    </div>

    <!-- Swap History Log -->
    <div class="card scroll-reveal p-4 sm:p-5">
      <h3 class="text-sm font-semibold text-white mb-3">Swap Ledger (${swaps.length})</h3>
      <div class="space-y-2">
        ${swaps.length ? swaps.map(sw => `
          <div class="flex flex-wrap items-center justify-between gap-2 p-2.5 rounded-xl bg-[#0B1224] border border-slate-800 text-xs">
            <div>
              <span class="text-slate-400">${escapeHtml(sw.date)}</span>
              <strong class="text-white ml-2">${escapeHtml(sw.from)}</strong>
              <span class="text-teal-400 mx-1">→</span>
              <strong class="text-cyan-400">${escapeHtml(sw.to)}</strong>
            </div>
            <div class="font-mono-inr">
              <span class="text-white">${formatINR(sw.monthlyAmount)}/mo</span>
              <span class="text-teal-400 ml-2">(5-Yr: ${formatINR(sw.fiveYearValue)})</span>
            </div>
          </div>
        `).join('') : `<p class="text-xs text-slate-500">No swaps logged yet.</p>`}
      </div>
    </div>
  `;
  lucide.createIcons();
}

function updateSwapPreviewInPlace(amt, rate) {
  swapDraft.monthlyAmt = Math.max(500, Number(amt) || 500);
  swapDraft.ratePct = Number(rate) || 12;
  const setTxt = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
  setTxt('swFv1', formatINR(calcSipFV(swapDraft.monthlyAmt, swapDraft.ratePct, 1)));
  setTxt('swFv3', formatINR(calcSipFV(swapDraft.monthlyAmt, swapDraft.ratePct, 3)));
  setTxt('swFv5', formatINR(calcSipFV(swapDraft.monthlyAmt, swapDraft.ratePct, 5)));
  setTxt('swFv10', formatINR(calcSipFV(swapDraft.monthlyAmt, swapDraft.ratePct, 10)));
}

function prefillSwapFromBill(billId) {
  const bill = state.recurring.find(r => r.id === billId);
  if (!bill) return;
  swapDraft.fromLabel = bill.name.split('(')[0].trim();
  swapDraft.monthlyAmt = bill.amount;
  const fromEl = document.getElementById('swapFromInput');
  const amtEl = document.getElementById('swapAmtInput');
  if (fromEl) fromEl.value = swapDraft.fromLabel;
  if (amtEl) amtEl.value = swapDraft.monthlyAmt;
  updateSwapPreviewInPlace(swapDraft.monthlyAmt, swapDraft.ratePct);
}

function executeExpenseSwap(e) {
  e.preventDefault();
  const from = document.getElementById('swapFromInput').value.trim();
  const to = document.getElementById('swapToInput').value.trim();
  const amt = Math.max(500, Number(document.getElementById('swapAmtInput').value) || 500);
  const rate = Number(document.getElementById('swapRateSelect').value) || 12;
  const fiveYearValue = calcSipFV(amt, rate, 5);

  // Pause matching optional recurring bill if found
  const matchBill = state.recurring.find(r => r.active && !r.essential && r.name.toLowerCase().includes(from.toLowerCase()));
  if (matchBill) matchBill.active = false;

  state.sipPlans.unshift({ id: 's' + Date.now(), name: to, monthly: amt, expectedReturn: rate, stepUpPct: 10, active: true });
  state.swapHistory.unshift({
    id: 'sw' + Date.now(),
    from, to, monthlyAmount: amt, rate, fiveYearValue,
    date: new Date().toISOString().slice(0, 10)
  });

  saveState();
  updateAlertBadges();
  renderSwapSystem();
  showToast(`Swapped ${formatINR(amt)}/mo into ${to}`, 'success');
}

function addNewSipPlan(e) {
  e.preventDefault();
  const name = document.getElementById('newSipName').value.trim();
  const monthly = Math.max(500, Number(document.getElementById('newSipAmt').value) || 500);
  if (!name) return;
  state.sipPlans.unshift({ id: 's' + Date.now(), name, monthly, expectedReturn: 12, stepUpPct: 10, active: true });
  saveState();
  renderSwapSystem();
  showToast(`Added ${name}`, 'success');
}

function toggleSipPlan(id) {
  const s = state.sipPlans.find(x => x.id === id);
  if (!s) return;
  s.active = !s.active;
  saveState();
  renderSwapSystem();
}

function deleteSipPlan(id) {
  state.sipPlans = state.sipPlans.filter(x => x.id !== id);
  saveState();
  renderSwapSystem();
}

function swapGoalBudget(e) {
  e.preventDefault();
  const fromId = document.getElementById('swapGoalFrom').value;
  const toId = document.getElementById('swapGoalTo').value;
  const amt = Math.max(500, Number(document.getElementById('swapGoalAmt').value) || 500);
  if (fromId === toId) {
    showToast('Choose two different goals', 'warning');
    return;
  }
  const fromGoal = state.goals.find(g => g.id === fromId);
  const toGoal = state.goals.find(g => g.id === toId);
  if (!fromGoal || !toGoal) return;
  const transfer = Math.min(amt, Math.max(0, fromGoal.monthly - 500));
  if (transfer <= 0) {
    showToast('Source goal is already at minimum ₹500/mo', 'warning');
    return;
  }
  fromGoal.monthly -= transfer;
  toGoal.monthly += transfer;
  saveState();
  renderSwapSystem();
  showToast(`Moved ${formatINR(transfer)}/mo from ${fromGoal.name} to ${toGoal.name}`, 'success');
}

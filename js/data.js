// =========================================================================
// ArthSense AI — Data Layer, Persistence & Export Utilities
// =========================================================================

const STORAGE_KEY = 'arthsense_ai_state_v2';

const DEFAULT_STATE = {
  profile: {
    name: 'Aarav Sharma',
    role: 'Product Designer • Bengaluru',
    monthlyIncome: 125000,
    fixedExpenses: 48500,
    variableExpenses: 31500,
    existingSavings: 340000,
    liquidCash: 145000,
    outstandingDebt: 185000,
    monthlyDebtPayment: 12500,
    riskSensitivity: 'balanced'
  },
  period: 'this_month',
  theme: 'dark',
  wealthMode: 'balanced',
  sidebarCollapsed: false,
  assistantLang: 'en',
  reviewedRisks: [],
  dismissedAnomalies: [],
  pinnedRules: [
    'Keep at least 4 months of emergency runway untouched before big purchases.',
    'Shift ₹15,000 monthly SIP to the 18th to smooth out early-month cashflow.'
  ],
  flightPlan: {
    targetSavings: 600000,
    targetDate: '2027-12-31',
    plannedPurchase: 60000
  },
  decisionReplay: {
    preset: 'laptop_75k',
    title: 'Buy ₹75,000 Laptop',
    cost: 75000,
    monthlyDelta: 0
  },
  purchaseAdvisor: {
    itemName: 'MacBook / Work Laptop',
    price: 60000,
    emiMonths: 6,
    emiRate: 0
  },
  twin: {
    incomeDeltaPct: 8,
    rentDeltaPct: 0,
    inflationPct: 6,
    sipStepUpPct: 10,
    lifestyleCreepPct: 3,
    unexpectedMedical: 0,
    newSubscription: 0,
    freelanceBoost: 0,
    incomeLossMonths: 0,
    horizonMonths: 12
  },
  whatIf: {
    optimistic: { incomePct: 15, expensePct: -10, savingsAdd: 8000, debtAdd: 4000, unexpected: 0 },
    realistic:  { incomePct: 5,  expensePct: 4,   savingsAdd: 2000, debtAdd: 0,    unexpected: 12000 },
    stress:     { incomePct: -20, expensePct: 12, savingsAdd: -5000, debtAdd: 0,   unexpected: 45000 }
  },
  goals: [
    { id: 'g1', name: 'MacBook Pro / Work Laptop', target: 60000, saved: 28000, monthly: 8000, targetDate: '2027-04-30', priority: 'High' },
    { id: 'g2', name: '6-Month Emergency Shield', target: 450000, saved: 340000, monthly: 15000, targetDate: '2027-08-31', priority: 'Critical' },
    { id: 'g3', name: 'AI & Design Certification', target: 90000, saved: 25000, monthly: 10000, targetDate: '2027-06-30', priority: 'Medium' },
    { id: 'g4', name: 'Close Personal Loan Early', target: 185000, saved: 40000, monthly: 12500, targetDate: '2027-11-30', priority: 'High' },
    { id: 'g5', name: 'Ladakh Bike & Trek Trip', target: 55000, saved: 12000, monthly: 7000, targetDate: '2027-05-15', priority: 'Low' }
  ],
  recurring: [
    { id: 'r1', name: 'House Rent (Indiranagar 2BHK)', amount: 28000, day: 5, category: 'Housing', essential: true, active: true },
    { id: 'r2', name: 'Personal Loan EMI (HDFC)', amount: 12500, day: 7, category: 'Other', essential: true, active: true },
    { id: 'r3', name: 'Nifty 50 & FlexiCap SIP', amount: 15000, day: 10, category: 'Other', essential: false, active: true },
    { id: 'r4', name: 'ACT Fibernet & Jio Postpaid', amount: 1899, day: 12, category: 'Utilities', essential: true, active: true },
    { id: 'r5', name: 'Cult.fit + OTT Bundle (Netflix/Prime)', amount: 2499, day: 15, category: 'Entertainment', essential: false, active: true },
    { id: 'r6', name: 'Cloud & AI Tools (Figma/GPT)', amount: 3400, day: 18, category: 'Education', essential: false, active: true },
    { id: 'r7', name: 'Parents Health Insurance', amount: 2800, day: 22, category: 'Healthcare', essential: true, active: true }
  ],
  transactions: [
    { id: 't1', date: '2026-12-01', description: 'Monthly Salary Credit — Studio Craft', category: 'Income', type: 'income', amount: 110000 },
    { id: 't2', date: '2026-12-02', description: 'UI Consulting Retainer (Freelance)', category: 'Income', type: 'income', amount: 15000 },
    { id: 't3', date: '2026-12-03', description: 'Swiggy & Zomato Orders (Week 1)', category: 'Food', type: 'expense', amount: 4250 },
    { id: 't4', date: '2026-12-05', description: 'House Rent Transfer — Indiranagar', category: 'Housing', type: 'expense', amount: 28000 },
    { id: 't5', date: '2026-12-06', description: 'Metro Card & Uber Commute', category: 'Transport', type: 'expense', amount: 3100 },
    { id: 't6', date: '2026-12-07', description: 'HDFC Personal Loan EMI', category: 'Other', type: 'expense', amount: 12500 },
    { id: 't7', date: '2026-12-08', description: 'BigBasket Monthly Groceries', category: 'Food', type: 'expense', amount: 6800 },
    { id: 't8', date: '2026-12-08', description: 'BESCOM Electricity & Water Bill', category: 'Utilities', type: 'expense', amount: 2450 },
    { id: 't9', date: '2026-12-09', description: 'Apollo Pharmacy & Dental Checkup', category: 'Healthcare', type: 'expense', amount: 3800 },
    { id: 't10', date: '2026-11-28', description: 'End-of-Month Dining & Cafe Outings', category: 'Food', type: 'expense', amount: 5400 },
    { id: 't11', date: '2026-11-25', description: 'Myntra Winter Apparel', category: 'Shopping', type: 'expense', amount: 7200 },
    { id: 't12', date: '2026-11-20', description: 'Coursera & Design Systems Course', category: 'Education', type: 'expense', amount: 4100 },
    { id: 't13', date: '2026-11-18', description: 'Cloud & AI Subscriptions', category: 'Education', type: 'expense', amount: 3400 },
    { id: 't14', date: '2026-11-15', description: 'Cult.fit & OTT Streaming', category: 'Entertainment', type: 'expense', amount: 2499 },
    { id: 't15', date: '2026-11-12', description: 'ACT Fibernet & Mobile', category: 'Utilities', type: 'expense', amount: 1899 },
    { id: 't16', date: '2026-11-05', description: 'House Rent Transfer', category: 'Housing', type: 'expense', amount: 28000 },
    { id: 't17', date: '2026-11-01', description: 'Monthly Salary Credit', category: 'Income', type: 'income', amount: 110000 }
  ],
  monthlyHistory: [
    { month: 'Jul 2026', income: 115000, expenses: 74200, forecastSavings: 38000, actualSavings: 40800, food: 12200, shopping: 6400, housing: 28000, transport: 4200, entertainment: 4100, utilities: 4200, healthcare: 2100, education: 3000, other: 10000, recommendation: 'Shift ₹5,000 idle cash to liquid fund', outcome: 'Earned +₹1,420 extra' },
    { month: 'Aug 2026', income: 122000, expenses: 79500, forecastSavings: 41000, actualSavings: 42500, food: 13800, shopping: 8900, housing: 28000, transport: 4500, entertainment: 4800, utilities: 4300, healthcare: 1800, education: 3400, other: 10000, recommendation: 'Cap weekend delivery at ₹3,500', outcome: 'Overspent by ₹1,100' },
    { month: 'Sep 2026', income: 118000, expenses: 84100, forecastSavings: 39000, actualSavings: 33900, food: 15100, shopping: 11200, housing: 28000, transport: 4100, entertainment: 5200, utilities: 4400, healthcare: 2700, education: 3400, other: 10000, recommendation: 'Pause unused OTT add-ons', outcome: 'Saved ₹1,200/mo' },
    { month: 'Oct 2026', income: 130000, expenses: 88200, forecastSavings: 44000, actualSavings: 41800, food: 14900, shopping: 13500, housing: 28000, transport: 4900, entertainment: 5900, utilities: 4500, healthcare: 2400, education: 4100, other: 10000, recommendation: 'Pre-fund Diwali gifting budget', outcome: 'Zero card debt' },
    { month: 'Nov 2026', income: 125000, expenses: 76400, forecastSavings: 45000, actualSavings: 48600, food: 13900, shopping: 7200, housing: 28000, transport: 3800, entertainment: 3900, utilities: 4300, healthcare: 2200, education: 4100, other: 9000, recommendation: 'Redirect bonus to Emergency Fund', outcome: '+₹18,000 added' },
    { month: 'Dec 2026', income: 125000, expenses: 80000, forecastSavings: 46000, actualSavings: 45000, food: 16400, shopping: 6800, housing: 28000, transport: 3600, entertainment: 4200, utilities: 4350, healthcare: 3800, education: 3850, other: 9000, recommendation: 'Stagger Dec 5–12 bill cluster', outcome: 'In Progress' }
  ],
  chatMessages: [
    {
      role: 'assistant',
      text: 'Namaste Aarav! Your money health score is 82/100. Ask me if you can afford something, how an income drop affects you, or where to save first.',
      cards: [
        { label: 'Monthly Surplus', value: '₹45,000', tone: 'teal' },
        { label: 'Safety Runway', value: '5.5 Months', tone: 'blue' }
      ]
    }
  ],
  productCatalog: [
    { barcode: '8901058851234', name: 'Maggi Noodles (Pack)', price: 70 },
    { barcode: '8901030812345', name: 'Amul Toned Milk (1L)', price: 66 },
    { barcode: '8901491101234', name: 'Basmati Rice (1kg)', price: 145 },
    { barcode: '8901725123456', name: 'Filter Coffee (200g)', price: 240 },
    { barcode: '8906009123456', name: 'Olive Oil (500ml)', price: 499 },
    { barcode: '8901425001234', name: 'Whole Wheat Bread', price: 55 }
  ],
  currentBill: [
    { id: 'b1', barcode: '8901030812345', name: 'Amul Toned Milk (1L)', price: 66, qty: 2 },
    { id: 'b2', barcode: '8901425001234', name: 'Whole Wheat Bread', price: 55, qty: 1 }
  ],
  billSettings: {
    taxPct: 0,
    discountPct: 0,
    merchantName: 'ArthSense Retail Studio',
    merchantGstin: '29AABCA1234F1Z5',
    customerNote: ''
  },
  savedBills: [],
  sipPlans: [
    { id: 's1', name: 'Nifty 50 Index Fund SIP', monthly: 10000, expectedReturn: 12, stepUpPct: 10, active: true },
    { id: 's2', name: 'Parag Parikh FlexiCap SIP', monthly: 5000, expectedReturn: 13, stepUpPct: 10, active: true }
  ],
  swapHistory: [
    { id: 'sw1', from: 'Late-Night Food Delivery', to: 'Nifty 50 Index SIP', monthlyAmount: 2500, rate: 12, fiveYearValue: 206216, date: '2026-12-01' }
  ],
  taxProfile: { sec80c: 85000, sec80d: 25000, nps: 0, hra: 120000 },
  timeMachine: { horizonYears: 15, stepUpPct: 10, carPurchase: true, homePurchase: true, sabbatical: false },
  splitBills: [
    { id: 'sb1', title: 'Coorg Weekend Trip', total: 9600, friends: ['Riya', 'Kabir', 'Meera'], perPerson: 2400, paidBy: 'You', settledCount: 1, upiId: 'aarav@okicici' }
  ]
};

function cloneDefaultState() {
  return JSON.parse(JSON.stringify(DEFAULT_STATE));
}

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return cloneDefaultState();
    const parsed = JSON.parse(raw);
    const base = cloneDefaultState();
    return {
      ...base,
      ...parsed,
      profile: { ...base.profile, ...(parsed.profile || {}) },
      purchaseAdvisor: { ...base.purchaseAdvisor, ...(parsed.purchaseAdvisor || {}) },
      twin: { ...base.twin, ...(parsed.twin || {}) },
      whatIf: {
        optimistic: { ...base.whatIf.optimistic, ...(parsed.whatIf?.optimistic || {}) },
        realistic: { ...base.whatIf.realistic, ...(parsed.whatIf?.realistic || {}) },
        stress: { ...base.whatIf.stress, ...(parsed.whatIf?.stress || {}) }
      },
      goals: Array.isArray(parsed.goals) ? parsed.goals : base.goals,
      recurring: Array.isArray(parsed.recurring) ? parsed.recurring : base.recurring,
      transactions: Array.isArray(parsed.transactions) ? parsed.transactions : base.transactions,
      monthlyHistory: Array.isArray(parsed.monthlyHistory) ? parsed.monthlyHistory : base.monthlyHistory,
      chatMessages: Array.isArray(parsed.chatMessages) && parsed.chatMessages.length ? parsed.chatMessages : base.chatMessages,
      productCatalog: Array.isArray(parsed.productCatalog) ? parsed.productCatalog : base.productCatalog,
      currentBill: Array.isArray(parsed.currentBill) ? parsed.currentBill : base.currentBill,
      billSettings: { ...base.billSettings, ...(parsed.billSettings || {}) },
      savedBills: Array.isArray(parsed.savedBills) ? parsed.savedBills : base.savedBills,
      sipPlans: Array.isArray(parsed.sipPlans) ? parsed.sipPlans : base.sipPlans,
      swapHistory: Array.isArray(parsed.swapHistory) ? parsed.swapHistory : base.swapHistory,
      reviewedRisks: Array.isArray(parsed.reviewedRisks) ? parsed.reviewedRisks : base.reviewedRisks,
      dismissedAnomalies: Array.isArray(parsed.dismissedAnomalies) ? parsed.dismissedAnomalies : base.dismissedAnomalies,
      pinnedRules: Array.isArray(parsed.pinnedRules) ? parsed.pinnedRules : base.pinnedRules,
      flightPlan: { ...base.flightPlan, ...(parsed.flightPlan || {}) },
      decisionReplay: { ...base.decisionReplay, ...(parsed.decisionReplay || {}) },
      taxProfile: { ...base.taxProfile, ...(parsed.taxProfile || {}) },
      timeMachine: { ...base.timeMachine, ...(parsed.timeMachine || {}) },
      splitBills: Array.isArray(parsed.splitBills) ? parsed.splitBills : base.splitBills
    };
  } catch (e) {
    return cloneDefaultState();
  }
}

const _storeListeners = new Set();

function saveState() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch (e) {
    // Ignore quota errors cleanly
  }
  if (window.ArthAPI && window.ArthAPI.isBackendAvailable && window.ArthAPI.isBackendAvailable()) {
    window.ArthAPI.scheduleWorkspaceSync(state);
  }
  _storeListeners.forEach(fn => { try { fn(state); } catch (e) {} });
}

async function hydrateStateFromBackend() {
  if (!window.ArthAPI || !window.ArthAPI.isBackendAvailable()) return state;
  try {
    const res = await window.ArthAPI.hydrateWorkspace();
    if (res && res.workspace) {
      const ws = res.workspace;
      const base = cloneDefaultState();
      state = {
        ...base,
        ...state,
        ...ws,
        profile: { ...base.profile, ...(state.profile || {}), ...(ws.profile || {}) },
        twin: { ...base.twin, ...(state.twin || {}), ...(ws.twin || {}) },
        flightPlan: { ...base.flightPlan, ...(state.flightPlan || {}), ...(ws.flightPlan || {}) },
        scorecardNotes: { ...base.scorecardNotes, ...(state.scorecardNotes || {}), ...(ws.scorecardNotes || {}) },
        billDraft: { ...base.billDraft, ...(state.billDraft || {}), ...(ws.billDraft || {}) }
      };
      try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch (e) {}
      _storeListeners.forEach(fn => { try { fn(state); } catch (e) {} });
    }
  } catch (e) {
    console.warn('Backend workspace hydration failed, continuing with local state:', e.message);
  }
  return state;
}

window.ArthStore = {
  getState: () => state,
  subscribe: fn => { _storeListeners.add(fn); return () => _storeListeners.delete(fn); },
  save: saveState,
  hydrate: hydrateStateFromBackend,
  reset: () => {
    state = cloneDefaultState();
    saveState();
    return state;
  }
};

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function triggerFileDownload(filename, content, mimeType) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

function exportTransactionsCSV() {
  const header = 'Date,Description,Category,Type,Amount';
  const rows = state.transactions.map(t => {
    const desc = `"${String(t.description || '').replace(/"/g, '""')}"`;
    return [t.date, desc, t.category, t.type, t.amount].join(',');
  });
  triggerFileDownload('arthsense-transactions.csv', [header, ...rows].join('\n'), 'text/csv;charset=utf-8;');
  showToast('Exported transactions CSV', 'success');
}

function exportBackupJSON() {
  triggerFileDownload('arthsense-backup.json', JSON.stringify(state, null, 2), 'application/json');
  showToast('Full backup downloaded', 'success');
}

// =========================================================================
// ArthSense AI — App Controller, Auth Gate, Search, Scroll Motion & Chrome
// =========================================================================

let state = loadState();
let currentPage = 'overview';
let pendingCsvData = null;
let scrollRevealObserver = null;

const PAGE_TITLES = {
  'overview': 'Overview',
  'digital-twin': 'Financial Digital Twin',
  'flight-plan': 'Financial Flight Plan',
  'decision-replay': 'Decision Replay',
  'scorecard': 'Financial Scorecard',
  'purchase-advisor': 'Smart Buy Advisor',
  'simulator': 'What-If Simulator',
  'crisis-radar': 'Crisis Radar',
  'anomaly-watch': 'Fraud & Anomaly Watch',
  'spending': 'Spending Intelligence',
  'goals': 'Savings & Goals',
  'behaviour-dna': 'Financial Behaviour DNA',
  'assistant': 'AI Financial Assistant',
  'runway': 'Emergency Runway',
  'memory': 'Financial Memory',
  'transactions': 'Transaction History',
  'bill-maker': 'Bill Maker & Scanner',
  'swap-system': 'Smart Swap & SIP (SYAP)',
  'tax-optimizer': 'Tax Optimizer (FY 2026–27)',
  'wealth-timemachine': 'Wealth & FIRE Time Machine',
  'subscription-killer': 'Subscription Killer',
  'split-bill': 'Split-Bill & UPI Settle',
  'settings': 'Settings',
  'profile': 'User Profile'
};

const JURY_STEPS = [
  { page: 'overview', title: 'Step 1/9: Command Center Overview', desc: '6 live KPIs with sparklines, 4 Chart.js visuals & 8 intelligence widgets.' },
  { page: 'overview', title: 'Step 2/9: AI Money Health Index', desc: 'Deterministic 82/100 score across 5 financial stability sub-bars.' },
  { page: 'digital-twin', title: 'Step 3/9: Predictive Digital Twin 2.0', desc: 'Compare 1Y / 3Y / 5Y Conservative, Balanced & Aggressive SIP curves.' },
  { page: 'flight-plan', title: 'Step 4/9: Financial Flight Plan', desc: 'Goal gap calculation & 4-stage milestone flight path.' },
  { page: 'decision-replay', title: 'Step 5/9: Decision Replay', desc: 'See 1/3/6/12-month impact before buying a ₹75k laptop or starting a SIP.' },
  { page: 'simulator', title: 'Step 6/9: Combinable What-If Simulator', desc: 'Combine salary hikes, rent changes & shocks side-by-side.' },
  { page: 'crisis-radar', title: 'Step 7/9: Crisis Radar & Anomaly Watch', desc: 'Early risk alerts, outlier detection & 30-day bill cluster map.' },
  { page: 'assistant', title: 'Step 8/9: AI Financial Copilot (EN / हिन्दी)', desc: 'Grounded bilingual Q&A using live portfolio numbers.' },
  { page: 'scorecard', title: 'Step 9/9: Executive Financial Scorecard', desc: 'Print/PDF-ready monthly report card & wealth summary.' }
];
let juryStepIdx = 0;

function startJuryDemoMode() {
  juryStepIdx = 0;
  document.getElementById('juryDemoBanner')?.classList.remove('hidden');
  renderJuryStep();
}

function renderJuryStep() {
  const step = JURY_STEPS[juryStepIdx] || JURY_STEPS[0];
  const tEl = document.getElementById('juryStepTitle');
  const dEl = document.getElementById('juryStepDesc');
  if (tEl) tEl.textContent = step.title;
  if (dEl) dEl.textContent = `— ${step.desc}`;
  if (currentPage !== step.page) navigateTo(step.page);
}

function nextJuryStep() {
  juryStepIdx = (juryStepIdx + 1) % JURY_STEPS.length;
  renderJuryStep();
}

function prevJuryStep() {
  juryStepIdx = (juryStepIdx - 1 + JURY_STEPS.length) % JURY_STEPS.length;
  renderJuryStep();
}

function stopJuryDemoMode() {
  document.getElementById('juryDemoBanner')?.classList.add('hidden');
}

function toggleGlobalLanguage() {
  state.assistantLang = state.assistantLang === 'hi' ? 'en' : 'hi';
  saveState();
  syncProfileChrome();
  if (currentPage === 'assistant') renderAssistant();
  showToast(state.assistantLang === 'hi' ? 'भाषा: हिन्दी' : 'Language: English', 'info');
}

function showToast(message, type = 'success') {
  const container = document.getElementById('toastContainer');
  const colors = {
    success: 'border-teal-500/40 bg-[#0F2426] text-teal-200',
    warning: 'border-amber-500/40 bg-[#261E0F] text-amber-200',
    error: 'border-red-500/40 bg-[#261116] text-red-200',
    info: 'border-blue-500/40 bg-[#101E36] text-blue-200'
  };
  const el = document.createElement('div');
  el.className = `pointer-events-auto px-4 py-3 rounded-xl border shadow-xl text-xs sm:text-sm font-medium flex items-center gap-2.5 fade-in ${colors[type] || colors.info}`;
  el.innerHTML = `<span class="w-2 h-2 rounded-full bg-current shrink-0"></span><span class="flex-1">${escapeHtml(message)}</span>`;
  container.appendChild(el);
  setTimeout(() => {
    el.style.opacity = '0';
    el.style.transition = 'opacity 0.25s ease';
    setTimeout(() => el.remove(), 260);
  }, 3200);
}

function openConfirmModal(title, message, onConfirm) {
  const modal = document.getElementById('confirmModal');
  document.getElementById('confirmTitle').textContent = title;
  document.getElementById('confirmMessage').textContent = message;
  modal.classList.remove('hidden');
  modal.classList.add('flex');
  const okBtn = document.getElementById('confirmOkBtn');
  const cancelBtn = document.getElementById('confirmCancelBtn');
  const cleanup = () => {
    modal.classList.add('hidden');
    modal.classList.remove('flex');
    okBtn.onclick = null;
    cancelBtn.onclick = null;
  };
  okBtn.onclick = () => {
    cleanup();
    onConfirm();
  };
  cancelBtn.onclick = cleanup;
}

function openQuickAddModal() {
  const modal = document.getElementById('quickAddModal');
  document.getElementById('qaDesc').value = '';
  document.getElementById('qaAmt').value = '';
  const smsEl = document.getElementById('qaSmsInput');
  if (smsEl) smsEl.value = '';
  modal.classList.remove('hidden');
  modal.classList.add('flex');
  setTimeout(() => document.getElementById('qaDesc').focus(), 40);
}

function closeQuickAddModal() {
  const modal = document.getElementById('quickAddModal');
  modal.classList.add('hidden');
  modal.classList.remove('flex');
}

function applyTheme(theme) {
  const isLight = theme === 'light';
  document.documentElement.classList.toggle('light', isLight);
  document.documentElement.classList.toggle('dark', !isLight);
  const btn = document.getElementById('themeToggleBtn');
  if (btn) {
    btn.innerHTML = `<i data-lucide="${isLight ? 'moon' : 'sun'}" class="w-4 h-4"></i>`;
    btn.title = isLight ? 'Switch to Dark Mode' : 'Switch to Light Mode';
    lucide.createIcons();
  }
}

function toggleTheme() {
  state.theme = state.theme === 'light' ? 'dark' : 'light';
  saveState();
  applyTheme(state.theme);
  navigateTo(currentPage, false);
}

function applySidebarCollapsedState() {
  const sidebar = document.getElementById('sidebar');
  const btn = document.getElementById('collapseSidebarBtn');
  if (!sidebar) return;
  const collapsed = Boolean(state.sidebarCollapsed);
  sidebar.classList.toggle('collapsed', collapsed);
  if (btn) {
    btn.innerHTML = `<i data-lucide="${collapsed ? 'panel-left-open' : 'panel-left-close'}" class="w-4 h-4"></i>`;
    btn.title = collapsed ? 'Expand Sidebar' : 'Collapse Sidebar';
    lucide.createIcons();
  }
}

function toggleSidebarCollapse() {
  state.sidebarCollapsed = !state.sidebarCollapsed;
  saveState();
  applySidebarCollapsedState();
}

function syncProfileChrome() {
  const p = state.profile;
  const firstName = String(p.name || 'Aarav').trim().split(/\s+/)[0];
  const initials = getUserInitials(p.name);
  document.getElementById('sidebarUserName').textContent = p.name;
  document.getElementById('sidebarUserRole').textContent = p.role;
  document.getElementById('sidebarAvatar').textContent = initials;
  const headerAv = document.getElementById('headerAvatar');
  if (headerAv) headerAv.textContent = initials;
  document.getElementById('headerSubtitle').textContent = `Welcome, ${firstName}`;
  const dateEl = document.getElementById('currentDateDisplay');
  if (dateEl) {
    const now = new Date();
    const dStr = now.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
    const tStr = now.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true });
    dateEl.textContent = `${dStr} • ${tStr} IST`;
  }
  const periodEl = document.getElementById('periodSelector');
  if (periodEl && periodEl.value !== state.period) periodEl.value = state.period;
  const langBtn = document.getElementById('langToggleBtn');
  if (langBtn) langBtn.textContent = state.assistantLang === 'hi' ? 'हिन्दी' : 'EN';
}

function updateAlertBadges() {
  const risks = computeRisks().filter(r => !(state.reviewedRisks || []).includes(r.title));
  const activeCount = risks.filter(r => r.level !== 'Low').length;
  const badge = document.getElementById('navRiskBadge');
  const dot = document.getElementById('notifDot');
  if (badge) {
    badge.textContent = String(activeCount);
    badge.classList.toggle('hidden', activeCount === 0);
  }
  if (dot) {
    dot.textContent = String(activeCount);
    dot.classList.toggle('hidden', activeCount === 0);
  }
}

function observeScrollReveal() {
  if (scrollRevealObserver) {
    scrollRevealObserver.disconnect();
  }
  const items = document.querySelectorAll('#mainContent .scroll-reveal');
  if (!items.length) return;

  if (!('IntersectionObserver' in window)) {
    items.forEach(el => el.classList.add('in-view'));
    return;
  }

  scrollRevealObserver = new IntersectionObserver(
    entries => {
      entries.forEach((entry, idx) => {
        if (entry.isIntersecting) {
          entry.target.style.transitionDelay = `${Math.min(idx * 35, 160)}ms`;
          entry.target.classList.add('in-view');
          scrollRevealObserver.unobserve(entry.target);
        }
      });
    },
    { threshold: 0.02, rootMargin: '80px 0px 80px 0px' }
  );

  items.forEach(el => {
    const rect = el.getBoundingClientRect();
    if (rect.top < window.innerHeight + 60) {
      el.classList.add('in-view');
    } else {
      scrollRevealObserver.observe(el);
    }
  });
}

function navigateTo(page, updateHash = true) {
  if (!getActiveSession()) {
    showAuthView('login');
    return;
  }

  const validPage = PAGE_TITLES[page] ? page : 'overview';
  if (validPage !== 'bill-maker' && typeof stopBillScanner === 'function') {
    stopBillScanner();
  }
  currentPage = validPage;
  destroyCharts();

  document.querySelectorAll('#sidebarNav .nav-item').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.page === validPage);
  });
  document.getElementById('pageTitle').textContent = PAGE_TITLES[validPage];
  closeMobileSidebar();

  if (updateHash && window.location.hash !== '#' + validPage) {
    history.pushState(null, '', '#' + validPage);
  }

  const map = {
    'overview': renderOverview,
    'digital-twin': renderDigitalTwin,
    'flight-plan': renderFlightPlan,
    'decision-replay': renderDecisionReplay,
    'scorecard': renderScorecard,
    'purchase-advisor': renderPurchaseAdvisor,
    'simulator': renderSimulator,
    'crisis-radar': renderCrisisRadar,
    'anomaly-watch': renderAnomalyWatch,
    'spending': renderSpending,
    'goals': renderGoals,
    'behaviour-dna': renderBehaviourDNA,
    'assistant': renderAssistant,
    'runway': renderRunway,
    'memory': renderMemory,
    'transactions': renderTransactions,
    'bill-maker': renderBillMaker,
    'swap-system': renderSwapSystem,
    'tax-optimizer': renderTaxOptimizer,
    'wealth-timemachine': renderWealthTimeMachine,
    'subscription-killer': renderSubscriptionKiller,
    'split-bill': renderSplitBill,
    'settings': renderSettings,
    'profile': renderProfile
  };
  (map[validPage] || renderOverview)();
  observeScrollReveal();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function openMobileSidebar() {
  document.getElementById('sidebar').classList.remove('-translate-x-full');
  document.getElementById('mobileBackdrop').classList.remove('hidden');
}

function closeMobileSidebar() {
  document.getElementById('sidebar').classList.add('-translate-x-full');
  document.getElementById('mobileBackdrop').classList.add('hidden');
}

function populateNotifications() {
  const risks = computeRisks().filter(r => r.level !== 'Low');
  const list = document.getElementById('notifList');
  if (!risks.length) {
    list.innerHTML = `<p class="text-slate-400 text-center py-4">No urgent warnings right now.</p>`;
    return;
  }
  list.innerHTML = risks.map(r => `
    <button onclick="document.getElementById('notifPanel').classList.add('hidden'); navigateTo('${r.targetPage}');" class="w-full text-left p-2.5 rounded-xl bg-[#0B1220] hover:bg-slate-800/70 border border-slate-800 transition">
      <div class="flex justify-between items-center gap-2">
        <strong class="text-white">${escapeHtml(r.title)}</strong>
        <span class="text-[10px] font-semibold ${r.level === 'Critical' ? 'text-red-400' : 'text-amber-400'}">${r.level}</span>
      </div>
      <p class="text-slate-400 mt-1">${escapeHtml(r.evidence)}</p>
    </button>
  `).join('');
}

function runGlobalSearch(query) {
  const box = document.getElementById('globalSearchResults');
  if (!box) return;
  const q = String(query || '').trim().toLowerCase();
  if (!q) {
    box.classList.add('hidden');
    return;
  }

  const results = [];
  Object.entries(PAGE_TITLES).forEach(([slug, title]) => {
    if (title.toLowerCase().includes(q) || slug.includes(q)) {
      results.push({ kind: 'Page', label: title, meta: 'Navigate', page: slug });
    }
  });
  state.transactions.forEach(t => {
    if (t.description.toLowerCase().includes(q) || t.category.toLowerCase().includes(q)) {
      results.push({ kind: 'Transaction', label: t.description, meta: `${formatINR(t.amount)} • ${t.date}`, page: 'transactions' });
    }
  });
  state.goals.forEach(g => {
    if (g.name.toLowerCase().includes(q)) {
      results.push({ kind: 'Goal', label: g.name, meta: `${formatINR(g.saved)} / ${formatINR(g.target)}`, page: 'goals' });
    }
  });
  state.productCatalog.forEach(p => {
    if (p.name.toLowerCase().includes(q) || (p.barcode && p.barcode.includes(q))) {
      results.push({ kind: 'Product', label: p.name, meta: formatINR(p.price), page: 'bill-maker' });
    }
  });

  const sliced = results.slice(0, 8);
  box.innerHTML = sliced.length
    ? sliced.map(r => `
      <button onclick="selectGlobalSearch('${r.page}')" class="w-full text-left px-3 py-2 rounded-lg hover:bg-slate-800/70 flex items-center justify-between gap-2 text-xs">
        <div class="min-w-0">
          <span class="text-[10px] font-bold uppercase text-blue-400 mr-1.5">${r.kind}</span>
          <span class="text-white font-medium truncate">${escapeHtml(r.label)}</span>
        </div>
        <span class="text-[11px] text-slate-400 shrink-0">${escapeHtml(r.meta)}</span>
      </button>
    `).join('')
    : `<p class="text-xs text-slate-400 p-3 text-center">No matches for "${escapeHtml(query)}"</p>`;
  box.classList.remove('hidden');
}

function selectGlobalSearch(page) {
  const inp = document.getElementById('globalSearchInput');
  const box = document.getElementById('globalSearchResults');
  if (inp) inp.value = '';
  if (box) box.classList.add('hidden');
  navigateTo(page);
}

window.addEventListener('DOMContentLoaded', async () => {
  document.querySelectorAll('#sidebarNav .nav-item').forEach(btn => {
    btn.addEventListener('click', () => navigateTo(btn.dataset.page));
  });

  document.getElementById('openSidebarBtn').addEventListener('click', openMobileSidebar);
  document.getElementById('closeSidebarBtn').addEventListener('click', closeMobileSidebar);
  document.getElementById('mobileBackdrop').addEventListener('click', closeMobileSidebar);
  document.getElementById('collapseSidebarBtn').addEventListener('click', toggleSidebarCollapse);
  document.getElementById('themeToggleBtn').addEventListener('click', toggleTheme);

  document.getElementById('periodSelector').addEventListener('change', e => {
    state.period = e.target.value;
    saveState();
    if (currentPage === 'overview') {
      destroyCharts();
      renderOverview();
      observeScrollReveal();
    }
  });

  // Profile Menu Popover
  const profileBtn = document.getElementById('profileMenuBtn');
  const profilePanel = document.getElementById('profileMenuPanel');
  profileBtn.addEventListener('click', e => {
    e.stopPropagation();
    profilePanel.classList.toggle('hidden');
    lucide.createIcons();
  });

  // Notifications Panel
  const notifPanel = document.getElementById('notifPanel');
  const notifBtn = document.getElementById('notifBtn');
  notifBtn.addEventListener('click', e => {
    e.stopPropagation();
    populateNotifications();
    notifPanel.classList.toggle('hidden');
  });
  document.getElementById('closeNotifBtn').addEventListener('click', () => notifPanel.classList.add('hidden'));

  // Global Search
  const searchInput = document.getElementById('globalSearchInput');
  const searchBox = document.getElementById('globalSearchResults');
  if (searchInput) {
    searchInput.addEventListener('input', e => runGlobalSearch(e.target.value));
    searchInput.addEventListener('focus', e => { if (e.target.value.trim()) runGlobalSearch(e.target.value); });
  }

  document.addEventListener('keydown', e => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      if (searchInput) searchInput.focus();
    }
  });

  document.addEventListener('click', e => {
    if (!notifPanel.classList.contains('hidden') && !notifPanel.contains(e.target) && !notifBtn.contains(e.target)) {
      notifPanel.classList.add('hidden');
    }
    if (!profilePanel.classList.contains('hidden') && !profilePanel.contains(e.target) && !profileBtn.contains(e.target)) {
      profilePanel.classList.add('hidden');
    }
    if (searchBox && !searchBox.classList.contains('hidden') && !searchBox.contains(e.target) && e.target !== searchInput) {
      searchBox.classList.add('hidden');
    }
  });

  // Scroll-to-top button visibility
  window.addEventListener('scroll', () => {
    const topBtn = document.getElementById('scrollTopBtn');
    if (topBtn) topBtn.classList.toggle('hidden', window.scrollY < 260);
  });

  // Quick Add Entry Modal
  document.getElementById('quickAddTxBtn').addEventListener('click', openQuickAddModal);
  document.getElementById('quickAddCloseBtn').addEventListener('click', closeQuickAddModal);
  document.getElementById('quickAddCancelBtn').addEventListener('click', closeQuickAddModal);
  document.getElementById('quickAddForm').addEventListener('submit', async e => {
    e.preventDefault();
    const type = document.getElementById('qaType').value;
    const category = document.getElementById('qaCat').value;
    const description = document.getElementById('qaDesc').value.trim();
    const amount = Number(document.getElementById('qaAmt').value);
    const paymentMode = document.getElementById('qaMode')?.value || 'UPI';
    const date = document.getElementById('qaDate').value;
    if (!description || amount <= 0) return;

    let createdTx = { id: 't' + Date.now(), type, category, description, amount, paymentMode, date };
    if (window.ArthAPI && window.ArthAPI.isBackendAvailable()) {
      try {
        const res = await window.ArthAPI.createTx(createdTx);
        if (res && res.transaction) createdTx = res.transaction;
      } catch (err) {
        showToast(err.message || 'Could not save transaction to server', 'error');
        return;
      }
    }

    state.transactions.unshift(createdTx);
    state.profile.existingSavings = type === 'income'
      ? state.profile.existingSavings + amount
      : Math.max(0, state.profile.existingSavings - amount);
    saveState();
    updateAlertBadges();
    closeQuickAddModal();
    navigateTo(currentPage, false);
    showToast(`${type === 'income' ? '+' : '-'}${formatINR(amount)} added to ledger`, 'success');
  });

  window.addEventListener('hashchange', () => {
    const hashPage = window.location.hash.replace(/^#/, '');
    if (hashPage && hashPage !== currentPage) navigateTo(hashPage, false);
  });

  // Check Flask backend availability & authenticate session cleanly
  const backendUp = window.ArthAPI ? await window.ArthAPI.checkBackend() : false;
  if (backendUp) {
    try {
      const meRes = await window.ArthAPI.me();
      if (meRes && meRes.user) {
        currentSessionUser = {
          name: meRes.user.name || meRes.user.full_name || 'Aarav Sharma',
          email: meRes.user.email,
          isDemo: !!(meRes.user.isDemo ?? meRes.user.is_demo)
        };
        await hydrateStateFromBackend();
        enterDashboardApp();
        return;
      }
    } catch (err) {
      // Not logged in yet on server
    }
    applyTheme(state.theme || 'dark');
    showAuthView('login');
  } else if (getActiveSession()) {
    enterDashboardApp();
  } else {
    applyTheme(state.theme || 'dark');
    showAuthView('login');
  }
});

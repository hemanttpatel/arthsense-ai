// =========================================================================
// ArthSense AI — User-Friendly Authentication (Flask Sessions + Demo Mode)
// =========================================================================

const AUTH_FALLBACK_KEY = 'arthsense_demo_auth_v1';
const DEMO_FIXED_EMAIL = 'demo@arthsense.ai';
const DEMO_FIXED_PASS = 'DemoUser@2026';

let currentSessionUser = null;

async function hashPasswordFallback(password) {
  if (window.crypto && window.crypto.subtle) {
    const data = new TextEncoder().encode('arthsense-demo-salt:' + password);
    const hashBuffer = await window.crypto.subtle.digest('SHA-256', data);
    return Array.from(new Uint8Array(hashBuffer)).map(b => b.toString(16).padStart(2, '0')).join('');
  }
  let h = 2166136261;
  for (let i = 0; i < password.length; i++) {
    h ^= password.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return 'fnv1a_' + (h >>> 0).toString(16);
}

function loadFallbackStore() {
  try {
    const raw = localStorage.getItem(AUTH_FALLBACK_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      return { users: Array.isArray(parsed.users) ? parsed.users : [], session: parsed.session || null };
    }
  } catch (e) {}
  return { users: [], session: null };
}

function saveFallbackStore(store) {
  try { localStorage.setItem(AUTH_FALLBACK_KEY, JSON.stringify(store)); } catch (e) {}
}

async function ensureFallbackDemoSeeded() {
  const store = loadFallbackStore();
  if (!store.users.some(u => u.email === DEMO_FIXED_EMAIL)) {
    const pwHash = await hashPasswordFallback(DEMO_FIXED_PASS);
    store.users.push({ name: 'Aarav Sharma', email: DEMO_FIXED_EMAIL, passwordHash: pwHash, isDemo: true });
    saveFallbackStore(store);
  }
}

function getActiveSession() {
  if (currentSessionUser) return currentSessionUser;
  if (window.ArthAPI && window.ArthAPI.isBackendAvailable()) return null;
  const store = loadFallbackStore();
  if (store.session) return store.session;
  try {
    const ss = sessionStorage.getItem(AUTH_FALLBACK_KEY + '_temp');
    return ss ? JSON.parse(ss) : null;
  } catch (e) {
    return null;
  }
}

function setFallbackSession(sessionObj, rememberMe = true) {
  const store = loadFallbackStore();
  if (rememberMe) {
    store.session = sessionObj;
    saveFallbackStore(store);
    try { sessionStorage.removeItem(AUTH_FALLBACK_KEY + '_temp'); } catch (e) {}
  } else {
    store.session = null;
    saveFallbackStore(store);
    try { sessionStorage.setItem(AUTH_FALLBACK_KEY + '_temp', JSON.stringify(sessionObj)); } catch (e) {}
  }
}

function evaluatePasswordStrength(pw) {
  let score = 0;
  if (pw.length >= 6) score++;
  if (pw.length >= 8 && /[A-Z]/.test(pw) && /[a-z]/.test(pw)) score++;
  if (/\d/.test(pw)) score++;
  if (/[^A-Za-z0-9]/.test(pw)) score++;
  const labels = ['Too Short', 'Weak', 'Fair', 'Strong', 'Very Strong'];
  const colors = ['bg-red-500', 'bg-red-500', 'bg-amber-500', 'bg-blue-500', 'bg-teal-400'];
  return { score, label: labels[score], color: colors[score], pct: Math.max(15, score * 25) };
}

function buildAuthFormMarkup(mode) {
  if (mode === 'register') {
    return `
      <form id="registerForm" onsubmit="handleDemoRegister(event)" class="space-y-3.5 fade-in">
        <div>
          <label for="regName" class="text-xs font-medium text-slate-300 block mb-1">Full Name</label>
          <input id="regName" type="text" autocomplete="name" required minlength="2" maxlength="80" placeholder="e.g., Priya Nair" class="w-full px-3.5 py-2.5 rounded-xl bg-[#050A18] border border-slate-700/90 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 transition" />
        </div>
        <div>
          <label for="regEmail" class="text-xs font-medium text-slate-300 block mb-1">Email Address</label>
          <input id="regEmail" type="email" autocomplete="email" required placeholder="you@example.com" class="w-full px-3.5 py-2.5 rounded-xl bg-[#050A18] border border-slate-700/90 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 transition" />
        </div>
        <div>
          <label for="regPassword" class="text-xs font-medium text-slate-300 block mb-1">Password</label>
          <div class="relative">
            <input id="regPassword" type="password" autocomplete="new-password" required minlength="6" oninput="updatePasswordStrengthUI(this.value)" placeholder="Min 6 characters (use letters & numbers)" class="w-full px-3.5 py-2.5 pr-16 rounded-xl bg-[#050A18] border border-slate-700/90 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 transition" />
            <button type="button" onclick="togglePasswordVisibility('regPassword', this)" class="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-slate-400 hover:text-cyan-400 font-semibold px-1.5 py-0.5 rounded transition">Show</button>
          </div>
          <div class="mt-1.5 flex items-center gap-2">
            <div class="flex-1 h-1.5 rounded-full bg-slate-800 overflow-hidden">
              <div id="pwStrengthBar" class="h-full bg-red-500 transition-all duration-200" style="width: 15%"></div>
            </div>
            <span id="pwStrengthLabel" class="text-[10px] text-slate-400">Too Short</span>
          </div>
        </div>
        <div>
          <label for="regConfirm" class="text-xs font-medium text-slate-300 block mb-1">Confirm Password</label>
          <div class="relative">
            <input id="regConfirm" type="password" autocomplete="new-password" required minlength="6" placeholder="Repeat password" class="w-full px-3.5 py-2.5 pr-16 rounded-xl bg-[#050A18] border border-slate-700/90 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 transition" />
            <button type="button" onclick="togglePasswordVisibility('regConfirm', this)" class="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-slate-400 hover:text-cyan-400 font-semibold px-1.5 py-0.5 rounded transition">Show</button>
          </div>
        </div>
        <label class="flex items-start gap-2 text-xs text-slate-300 cursor-pointer pt-0.5 select-none">
          <input id="regTerms" type="checkbox" required checked class="mt-0.5 w-4 h-4 rounded border-slate-700 bg-[#050A18] text-blue-600" />
          <span>I understand my data stays isolated inside my personal workspace.</span>
        </label>
        <button id="regSubmitBtn" type="submit" class="w-full py-3 rounded-xl bg-gradient-to-r from-blue-600 via-blue-500 to-cyan-500 hover:from-blue-500 hover:to-cyan-400 text-white text-sm font-semibold shadow-lg shadow-blue-600/25 transition-all">
          Create Account &amp; Enter Dashboard
        </button>
      </form>
    `;
  }

  if (mode === 'forgot') {
    return `
      <form id="forgotForm" onsubmit="handleDemoForgot(event)" class="space-y-4 fade-in">
        <div class="flex items-center justify-between pb-1 border-b border-slate-800/80">
          <span class="text-xs font-semibold text-amber-300">Development Reset Mode</span>
          <button type="button" onclick="showAuthView('login')" class="text-xs text-blue-400 hover:text-blue-300 font-medium">← Back to Sign In</button>
        </div>
        <div>
          <label for="forgotEmail" class="text-xs font-medium text-slate-300 block mb-1.5">Registered Email</label>
          <input id="forgotEmail" type="email" autocomplete="email" required placeholder="you@example.com" class="w-full px-3.5 py-2.5 rounded-xl bg-[#050A18] border border-slate-700/90 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 transition" />
        </div>
        <div>
          <label for="forgotNewPw" class="text-xs font-medium text-slate-300 block mb-1.5">New Password</label>
          <div class="relative">
            <input id="forgotNewPw" type="password" autocomplete="new-password" required minlength="6" placeholder="Min 6 characters" class="w-full px-3.5 py-2.5 pr-16 rounded-xl bg-[#050A18] border border-slate-700/90 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 transition" />
            <button type="button" onclick="togglePasswordVisibility('forgotNewPw', this)" class="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-slate-400 hover:text-cyan-400 font-semibold px-1.5 py-0.5 rounded transition">Show</button>
          </div>
        </div>
        <button type="submit" class="w-full py-3 rounded-xl bg-gradient-to-r from-blue-600 to-cyan-600 hover:from-blue-500 hover:to-cyan-500 text-white text-sm font-semibold shadow-lg shadow-blue-600/25 transition">
          Update Password
        </button>
      </form>
    `;
  }

  return `
    <div class="space-y-4 fade-in">
      <form id="loginForm" onsubmit="handleDemoLogin(event)" class="space-y-4">
        <div>
          <label for="loginEmail" class="text-xs font-medium text-slate-300 block mb-1.5">Email Address</label>
          <div class="relative">
            <span class="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none">
              <svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect width="20" height="16" x="2" y="4" rx="2"/><path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7"/></svg>
            </span>
            <input id="loginEmail" type="email" autocomplete="email" required placeholder="demo@arthsense.ai" class="w-full pl-10 pr-3.5 py-2.5 rounded-xl bg-[#050A18] border border-slate-700/90 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 transition" />
          </div>
        </div>

        <div>
          <div class="flex items-center justify-between mb-1.5">
            <label for="loginPassword" class="text-xs font-medium text-slate-300">Password</label>
            <button type="button" onclick="showAuthView('forgot')" class="text-xs text-blue-400 hover:text-blue-300 font-medium transition">Forgot password?</button>
          </div>
          <div class="relative">
            <span class="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none">
              <svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect width="18" height="11" x="3" y="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>
            </span>
            <input id="loginPassword" type="password" autocomplete="current-password" required minlength="6" placeholder="••••••••••••" class="w-full pl-10 pr-16 py-2.5 rounded-xl bg-[#050A18] border border-slate-700/90 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 transition" />
            <button type="button" onclick="togglePasswordVisibility('loginPassword', this)" class="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-slate-400 hover:text-cyan-400 font-semibold px-1.5 py-0.5 rounded transition">Show</button>
          </div>
        </div>

        <div class="flex items-center justify-between text-xs pt-0.5">
          <label class="flex items-center gap-2 text-slate-300 cursor-pointer select-none">
            <input id="loginRemember" type="checkbox" checked class="w-4 h-4 rounded border-slate-700 bg-[#050A18] text-blue-600 focus:ring-blue-500/30" />
            <span>Keep me signed in for 30 days</span>
          </label>
        </div>

        <button id="loginSubmitBtn" type="submit" class="w-full py-3 rounded-xl bg-gradient-to-r from-blue-600 via-blue-500 to-cyan-500 hover:from-blue-500 hover:to-cyan-400 text-white text-sm font-semibold shadow-lg shadow-blue-600/25 hover:shadow-blue-500/40 transition-all flex items-center justify-center gap-2">
          <span>Sign In to Dashboard</span>
          <svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M5 12h14"/><path d="m12 5 7 7-7 7"/></svg>
        </button>
      </form>

      <!-- Divider -->
      <div class="relative flex items-center py-0.5">
        <div class="flex-grow border-t border-slate-800"></div>
        <span class="flex-shrink mx-3 text-[11px] uppercase tracking-wider text-slate-500 font-semibold">Instant Preview</span>
        <div class="flex-grow border-t border-slate-800"></div>
      </div>

      <!-- Streamlined 1-Click Demo Card -->
      <div class="auth-demo-card p-3.5 rounded-xl bg-gradient-to-r from-teal-950/40 to-cyan-950/30 border border-teal-500/30 space-y-2.5">
        <div class="flex items-center justify-between text-xs">
          <span class="font-semibold text-teal-300 flex items-center gap-1.5">
            <span class="w-2 h-2 rounded-full bg-teal-400"></span>
            Demo Sandbox (Aarav Sharma)
          </span>
          <button type="button" onclick="fillFixedDemoCredentials()" class="text-cyan-400 hover:text-cyan-300 font-semibold underline underline-offset-2 transition">
            Auto-Fill Fields
          </button>
        </div>
        <div class="text-[11px] text-slate-400 font-mono-inr flex flex-wrap justify-between gap-1 bg-[#050A18]/60 px-2.5 py-1.5 rounded-lg border border-slate-800/80">
          <span>ID: <strong class="text-slate-200">${DEMO_FIXED_EMAIL}</strong></span>
          <span>Pass: <strong class="text-slate-200">${DEMO_FIXED_PASS}</strong></span>
        </div>
        <button id="quickDemoBtn" type="button" onclick="enterAsDemoUser()" class="w-full py-2.5 rounded-xl bg-teal-600/90 hover:bg-teal-500 text-white text-xs sm:text-sm font-semibold shadow-md shadow-teal-900/30 transition-all">
          1-Click Demo Login (Aarav Sharma)
        </button>
      </div>
    </div>
  `;
}

function showAuthView(mode = 'login') {
  const gate = document.getElementById('authGate');
  const shell = document.getElementById('appShell');
  if (!gate || !shell) return;

  gate.classList.remove('hidden');
  gate.classList.add('flex', 'relative', 'overflow-hidden');
  shell.classList.add('hidden');

  const isLogin = mode === 'login';
  const isRegister = mode === 'register';
  const isForgot = mode === 'forgot';
  const isBackend = window.ArthAPI && window.ArthAPI.isBackendAvailable();
  const isLight = state && state.theme === 'light';

  const headingTitle = isLogin ? 'Welcome back' : (isRegister ? 'Create your account' : 'Reset your password');
  const headingSub = isLogin
    ? 'Sign in to access your AI Financial Command Center.'
    : (isRegister
      ? 'Launch your isolated personal finance workspace in seconds.'
      : 'Development reset updates your SQLite workspace password directly.');

  // Mount split-screen gateway once so switching forms preserves the Left Showcase panel
  if (!document.getElementById('authSplitShell')) {
    gate.innerHTML = `
      <div class="pointer-events-none absolute -top-32 -left-32 w-96 h-96 rounded-full bg-blue-600/15 blur-3xl"></div>
      <div class="pointer-events-none absolute -bottom-32 -right-32 w-96 h-96 rounded-full bg-teal-500/15 blur-3xl"></div>

      <div id="authSplitShell" class="auth-split-shell relative z-10 w-full max-w-6xl grid grid-cols-1 lg:grid-cols-[55%_45%] rounded-2xl border border-slate-800/90 shadow-2xl overflow-hidden fade-in">
        <!-- LEFT SECTION (55% Desktop): Brand & Predictive AI Showcase -->
        <div class="auth-left-panel hidden lg:flex flex-col justify-between p-8 xl:p-10 bg-gradient-to-br from-[#0B152C] via-[#091122] to-[#050A18] border-r border-slate-800/80 relative overflow-hidden">
          <div class="pointer-events-none absolute inset-0 opacity-20" style="background-image: radial-gradient(#38bdf8 0.75px, transparent 0.75px); background-size: 20px 20px;"></div>

          <!-- Brand Header -->
          <div class="relative z-10 flex items-center justify-between gap-3">
            <div class="flex items-center gap-3">
              <div class="w-11 h-11 rounded-xl bg-gradient-to-br from-blue-500 via-cyan-500 to-teal-400 flex items-center justify-center shadow-lg shadow-blue-500/30">
                <svg class="w-6 h-6 text-white" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round">
                  <path d="M3 17l6-6 4 4 8-8"></path>
                  <path d="M17 7h4v4"></path>
                </svg>
              </div>
              <div>
                <div class="flex items-center gap-2">
                  <span class="font-bold text-xl tracking-tight text-white">ArthSense AI</span>
                  <span class="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-md bg-cyan-500/15 text-cyan-300 border border-cyan-500/30">Command OS</span>
                </div>
                <p class="text-xs text-slate-400">Don't Just Track Money. Predict Its Future.</p>
              </div>
            </div>
            <span class="text-[10px] font-semibold px-2.5 py-1 rounded-full ${isBackend ? 'bg-teal-500/15 text-teal-400 border border-teal-500/30' : 'bg-amber-500/15 text-amber-300 border border-amber-500/30'}">
              ${isBackend ? 'Flask + SQLite' : 'Demo Mode'}
            </span>
          </div>

          <!-- Hero Copy + Original SVG AI Neural-Finance Visualization -->
          <div class="relative z-10 space-y-5 my-6">
            <div class="space-y-2.5">
              <span class="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-teal-500/10 border border-teal-500/25 text-teal-300 text-xs font-medium">
                <span class="w-1.5 h-1.5 rounded-full bg-teal-400 animate-pulse"></span>
                AI Financial Intelligence Gateway
              </span>
              <h2 class="text-2xl xl:text-3xl font-bold text-white leading-snug tracking-tight">
                Your Money Has a Future.<br>
                <span class="bg-gradient-to-r from-blue-400 via-cyan-300 to-teal-300 bg-clip-text text-transparent">See It Before It Happens.</span>
              </h2>
              <p class="text-sm text-slate-400 leading-relaxed max-w-xl">
                An intelligent financial platform that transforms everyday financial data into actionable insights, smarter decisions and future-ready wealth strategies.
              </p>
            </div>

            <!-- Original SVG Neural-Finance Trajectory & Forecast Matrix -->
            <div class="p-4 rounded-xl bg-[#050A18]/85 border border-slate-800/90 shadow-xl space-y-3">
              <div class="flex items-center justify-between text-xs">
                <span class="text-slate-300 font-medium flex items-center gap-2">
                  <span class="w-2 h-2 rounded-full bg-cyan-400"></span>
                  Neural-Finance Trajectory Engine
                </span>
                <span class="px-2 py-0.5 rounded-full bg-teal-500/15 text-teal-400 font-mono-inr font-semibold text-[11px]">36.0% Savings Rate</span>
              </div>

              <svg viewBox="0 0 420 120" class="w-full h-28 overflow-visible" role="img" aria-label="AI Financial Predictive Cashflow Curve">
                <defs>
                  <linearGradient id="arthSplineStroke" x1="0%" y1="0%" x2="100%" y2="0%">
                    <stop offset="0%" stop-color="#3B82F6"/>
                    <stop offset="55%" stop-color="#06B6D4"/>
                    <stop offset="100%" stop-color="#14B8A6"/>
                  </linearGradient>
                  <linearGradient id="arthSplineArea" x1="0%" y1="0%" x2="0%" y2="100%">
                    <stop offset="0%" stop-color="#06B6D4" stop-opacity="0.28"/>
                    <stop offset="100%" stop-color="#050A18" stop-opacity="0"/>
                  </linearGradient>
                </defs>
                <g stroke="#1E293B" stroke-width="1" stroke-dasharray="3 3" opacity="0.7">
                  <line x1="0" y1="25" x2="420" y2="25"/>
                  <line x1="0" y1="60" x2="420" y2="60"/>
                  <line x1="0" y1="95" x2="420" y2="95"/>
                </g>
                <path d="M10,96 C70,92 105,74 160,68 C215,62 245,42 300,34 C345,28 380,18 410,14 L410,112 L10,112 Z" fill="url(#arthSplineArea)"/>
                <path d="M10,96 C70,92 105,74 160,68 C215,62 245,42 300,34" fill="none" stroke="url(#arthSplineStroke)" stroke-width="2.6" stroke-linecap="round"/>
                <path d="M300,34 C345,28 380,18 410,14" fill="none" stroke="#14B8A6" stroke-width="2.6" stroke-dasharray="5 4" stroke-linecap="round"/>
                <!-- Neural signal nodes -->
                <circle cx="95" cy="79" r="3.5" fill="#3B82F6"/>
                <circle cx="205" cy="59" r="4" fill="#06B6D4"/>
                <circle cx="300" cy="34" r="5" fill="#14B8A6"/>
                <circle cx="300" cy="34" r="10" fill="none" stroke="#14B8A6" stroke-opacity="0.4" stroke-width="1.5"/>
                <circle cx="410" cy="14" r="4.5" fill="#22C55E"/>
                <text x="12" y="18" fill="#94A3B8" font-size="9.5" font-family="JetBrains Mono, monospace">NET WORTH ₹4.85L → EST. ₹10.4L</text>
                <text x="312" y="50" fill="#5EEAD4" font-size="9" font-family="JetBrains Mono, monospace">+₹45k/mo</text>
              </svg>

              <div class="grid grid-cols-3 gap-2.5 pt-1">
                <div class="p-2.5 rounded-lg bg-[#0B1224] border border-slate-800/70">
                  <p class="text-[10px] text-slate-400">Emergency Runway</p>
                  <p class="text-sm font-bold text-white font-mono-inr mt-0.5">4.25 Mos</p>
                </div>
                <div class="p-2.5 rounded-lg bg-[#0B1224] border border-slate-800/70">
                  <p class="text-[10px] text-slate-400">Health Index</p>
                  <p class="text-sm font-bold text-teal-400 font-mono-inr mt-0.5">83 / 100</p>
                </div>
                <div class="p-2.5 rounded-lg bg-[#0B1224] border border-slate-800/70">
                  <p class="text-[10px] text-slate-400">Cash Surplus</p>
                  <p class="text-sm font-bold text-cyan-400 font-mono-inr mt-0.5">₹45,000/m</p>
                </div>
              </div>
            </div>
          </div>

          <!-- Bottom Footer -->
          <div class="relative z-10 flex items-center justify-between text-xs text-slate-500 pt-4 border-t border-slate-800/70">
            <span>Built for Indian Personal Finance (₹ INR)</span>
            <span class="px-2 py-0.5 rounded bg-slate-800/80 text-slate-300 font-mono-inr text-[11px]">${isBackend ? 'Server Session Active' : 'Local Demo Fallback'}</span>
          </div>
        </div>

        <!-- RIGHT SECTION (45% Desktop): Gateway Controls & Swappable Form Slot -->
        <div class="p-6 sm:p-8 xl:p-9 flex flex-col justify-center space-y-5 bg-[#0B1224]">
          <!-- Mobile Compact Brand Header -->
          <div class="flex lg:hidden items-center justify-between gap-2 pb-2 border-b border-slate-800/80">
            <div class="flex items-center gap-2.5">
              <div class="w-9 h-9 rounded-xl bg-gradient-to-br from-blue-500 via-cyan-500 to-teal-400 flex items-center justify-center shadow-lg shadow-blue-500/25">
                <svg class="w-5 h-5 text-white" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
                  <path d="M3 17l6-6 4 4 8-8"></path>
                  <path d="M17 7h4v4"></path>
                </svg>
              </div>
              <div>
                <div class="flex items-center gap-1.5">
                  <span class="font-bold text-base text-white">ArthSense AI</span>
                  <span class="text-[9px] font-semibold uppercase px-1.5 py-0.5 rounded bg-cyan-500/15 text-cyan-400 border border-cyan-500/30">OS</span>
                </div>
                <p class="text-[11px] text-slate-400">Your Money Has a Future.</p>
              </div>
            </div>
            <span class="text-[10px] font-semibold px-2 py-0.5 rounded-full ${isBackend ? 'bg-teal-500/15 text-teal-400 border border-teal-500/30' : 'bg-amber-500/15 text-amber-300 border border-amber-500/30'}">
              ${isBackend ? 'Flask + SQLite' : 'Demo Mode'}
            </span>
          </div>

          <!-- Header & Light/Dark Toggle -->
          <div class="flex items-start justify-between gap-2">
            <div>
              <h1 id="authHeadingTitle" class="text-xl sm:text-2xl font-bold text-white tracking-tight">${headingTitle}</h1>
              <p id="authHeadingSub" class="text-xs sm:text-sm text-slate-400 mt-1">${headingSub}</p>
            </div>
            <button id="authThemeBtn" type="button" onclick="toggleAuthTheme()" title="Switch Light/Dark Theme" class="shrink-0 px-2.5 py-1.5 rounded-xl bg-[#050A18] border border-slate-700/80 text-xs text-slate-300 hover:border-blue-500 transition flex items-center gap-1.5">
              <i id="authThemeIcon" data-lucide="${isLight ? 'moon' : 'sun'}" class="w-3.5 h-3.5 text-cyan-400"></i>
              <span id="authThemeLabel" class="hidden sm:inline">${isLight ? 'Dark' : 'Light'}</span>
            </button>
          </div>

          <!-- Segmented Tabs -->
          <div id="authTabsWrap" class="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-[#050A18] border border-slate-800 text-xs font-semibold">
            <button id="authTabLogin" type="button" onclick="showAuthView('login')" class="py-2.5 rounded-lg transition-all">Sign In</button>
            <button id="authTabRegister" type="button" onclick="showAuthView('register')" class="py-2.5 rounded-lg transition-all">Create Account</button>
          </div>

          <!-- Alert Boxes -->
          <div id="authErrorBox" role="alert" class="hidden p-3 rounded-xl bg-red-500/15 border border-red-500/30 text-xs text-red-300"></div>
          <div id="authSuccessBox" role="status" class="hidden p-3 rounded-xl bg-teal-500/15 border border-teal-500/30 text-xs text-teal-300"></div>

          <!-- Swappable Right Form Container -->
          <div id="authRightSlot"></div>
        </div>
      </div>
    `;
  }

  // Update only right-panel heading, tab state, alerts, and form container
  const titleEl = document.getElementById('authHeadingTitle');
  const subEl = document.getElementById('authHeadingSub');
  const tabsWrap = document.getElementById('authTabsWrap');
  const tabLogin = document.getElementById('authTabLogin');
  const tabReg = document.getElementById('authTabRegister');
  const errBox = document.getElementById('authErrorBox');
  const okBox = document.getElementById('authSuccessBox');
  const rightSlot = document.getElementById('authRightSlot');

  if (titleEl) titleEl.textContent = headingTitle;
  if (subEl) subEl.textContent = headingSub;
  if (errBox) errBox.classList.add('hidden');
  if (okBox) okBox.classList.add('hidden');

  if (tabsWrap) tabsWrap.classList.toggle('hidden', isForgot);
  const activeTabCls = 'py-2.5 rounded-lg transition-all bg-gradient-to-r from-blue-600 to-cyan-600 text-white shadow-md shadow-blue-600/20';
  const idleTabCls = 'py-2.5 rounded-lg transition-all text-slate-400 hover:text-white hover:bg-slate-800/50';
  if (tabLogin) tabLogin.className = isLogin ? activeTabCls : idleTabCls;
  if (tabReg) tabReg.className = isRegister ? activeTabCls : idleTabCls;

  if (rightSlot) rightSlot.innerHTML = buildAuthFormMarkup(mode);
  if (window.lucide) lucide.createIcons();
}

function toggleAuthTheme() {
  state.theme = state.theme === 'light' ? 'dark' : 'light';
  saveState();
  applyTheme(state.theme);
  const isLight = state.theme === 'light';
  const lbl = document.getElementById('authThemeLabel');
  const btn = document.getElementById('authThemeBtn');
  if (lbl) lbl.textContent = isLight ? 'Dark' : 'Light';
  if (btn) {
    btn.innerHTML = `<i id="authThemeIcon" data-lucide="${isLight ? 'moon' : 'sun'}" class="w-3.5 h-3.5 text-cyan-400"></i><span id="authThemeLabel" class="hidden sm:inline">${isLight ? 'Dark' : 'Light'}</span>`;
  }
  if (window.lucide) lucide.createIcons();
}

function fillFixedDemoCredentials() {
  if (!document.getElementById('loginForm')) {
    showAuthView('login');
  }
  const emailEl = document.getElementById('loginEmail');
  const pwEl = document.getElementById('loginPassword');
  const submitEl = document.getElementById('loginSubmitBtn');
  if (emailEl) emailEl.value = DEMO_FIXED_EMAIL;
  if (pwEl) pwEl.value = DEMO_FIXED_PASS;
  showAuthFeedback('success', 'Demo credentials filled! Click "Sign In to Dashboard" or press Enter.');
  if (submitEl) submitEl.focus();
}

function showAuthFeedback(type, message) {
  const errBox = document.getElementById('authErrorBox');
  const okBox = document.getElementById('authSuccessBox');
  if (errBox) errBox.classList.add('hidden');
  if (okBox) okBox.classList.add('hidden');
  const target = type === 'error' ? errBox : okBox;
  if (target) {
    target.textContent = message;
    target.classList.remove('hidden');
  }
}

function togglePasswordVisibility(inputId, btn) {
  const inp = document.getElementById(inputId);
  if (!inp) return;
  const isPw = inp.type === 'password';
  inp.type = isPw ? 'text' : 'password';
  btn.textContent = isPw ? 'Hide' : 'Show';
}

function updatePasswordStrengthUI(pw) {
  const res = evaluatePasswordStrength(pw);
  const bar = document.getElementById('pwStrengthBar');
  const lbl = document.getElementById('pwStrengthLabel');
  if (bar) {
    bar.style.width = res.pct + '%';
    bar.className = `h-full ${res.color} transition-all duration-200`;
  }
  if (lbl) lbl.textContent = res.label;
}

async function handleDemoRegister(e) {
  e.preventDefault();
  const name = document.getElementById('regName').value.trim();
  const email = document.getElementById('regEmail').value.trim().toLowerCase();
  const pw = document.getElementById('regPassword').value;
  const confirm = document.getElementById('regConfirm').value;
  const terms = document.getElementById('regTerms').checked;

  if (pw !== confirm) { showAuthFeedback('error', 'Passwords do not match.'); return; }
  if (!terms) { showAuthFeedback('error', 'Please accept the workspace notice.'); return; }

  const btn = document.getElementById('regSubmitBtn');
  if (btn) { btn.disabled = true; btn.textContent = 'Creating account...'; }

  try {
    if (window.ArthAPI && window.ArthAPI.isBackendAvailable()) {
      const res = await window.ArthAPI.register({ fullName: name, email, password: pw });
      currentSessionUser = res.user;
      await hydrateStateFromBackend();
      enterDashboardApp(true);
      showToast(`Welcome, ${name}!`, 'success');
      return;
    }

    await ensureFallbackDemoSeeded();
    const store = loadFallbackStore();
    if (store.users.some(u => u.email === email)) {
      throw new Error('An account with this email already exists.');
    }
    const passwordHash = await hashPasswordFallback(pw);
    store.users.push({ name, email, passwordHash, isDemo: false });
    saveFallbackStore(store);

    state.profile.name = name;
    saveState();
    currentSessionUser = { name, email, isDemo: false };
    setFallbackSession(currentSessionUser, true);
    enterDashboardApp(true);
    showToast(`Welcome, ${name}!`, 'success');
  } catch (err) {
    if (btn) { btn.disabled = false; btn.textContent = 'Create Account & Enter'; }
    showAuthFeedback('error', err.message || 'Registration failed.');
  }
}

async function handleDemoLogin(e) {
  e.preventDefault();
  const email = document.getElementById('loginEmail').value.trim().toLowerCase();
  const pw = document.getElementById('loginPassword').value;
  const remember = document.getElementById('loginRemember').checked;

  const btn = document.getElementById('loginSubmitBtn');
  if (btn) { btn.disabled = true; btn.textContent = 'Signing in...'; }

  try {
    if (window.ArthAPI && window.ArthAPI.isBackendAvailable()) {
      const res = await window.ArthAPI.login({ email, password: pw, remember });
      currentSessionUser = res.user;
      await hydrateStateFromBackend();
      enterDashboardApp(true);
      showToast(`Signed in as ${res.user.name}`, 'success');
      return;
    }

    await ensureFallbackDemoSeeded();
    const store = loadFallbackStore();
    const user = store.users.find(u => u.email === email);
    const pwHash = await hashPasswordFallback(pw);
    if (!user || user.passwordHash !== pwHash) {
      throw new Error(`Invalid credentials. Try Demo ID (${DEMO_FIXED_EMAIL} / ${DEMO_FIXED_PASS}) or click 1-Click Demo Login.`);
    }

    state.profile.name = user.name;
    saveState();
    currentSessionUser = { name: user.name, email: user.email, isDemo: Boolean(user.isDemo) };
    setFallbackSession(currentSessionUser, remember);
    enterDashboardApp(true);
    showToast(`Signed in as ${user.name}`, 'success');
  } catch (err) {
    if (btn) { btn.disabled = false; btn.textContent = 'Sign In to Dashboard'; }
    showAuthFeedback('error', err.message || 'Sign in failed.');
  }
}

async function handleDemoForgot(e) {
  e.preventDefault();
  const email = document.getElementById('forgotEmail').value.trim().toLowerCase();
  const newPw = document.getElementById('forgotNewPw').value;
  try {
    if (window.ArthAPI && window.ArthAPI.isBackendAvailable()) {
      const res = await window.ArthAPI.forgotPassword({ email, newPassword: newPw });
      showAuthView('login');
      showAuthFeedback('success', res.message);
      return;
    }
    const store = loadFallbackStore();
    const user = store.users.find(u => u.email === email);
    if (!user) throw new Error('No account found for that email.');
    user.passwordHash = await hashPasswordFallback(newPw);
    saveFallbackStore(store);
    showAuthView('login');
    showAuthFeedback('success', 'Password updated. You can now sign in.');
  } catch (err) {
    showAuthFeedback('error', err.message || 'Password reset failed.');
  }
}

async function enterAsDemoUser() {
  const btn = document.getElementById('quickDemoBtn');
  if (btn) { btn.disabled = true; btn.textContent = 'Launching Demo...'; }
  try {
    if (window.ArthAPI && window.ArthAPI.isBackendAvailable()) {
      const res = await window.ArthAPI.demoLogin();
      currentSessionUser = res.user;
      await hydrateStateFromBackend();
      enterDashboardApp(true);
      showToast('Signed into Demo Account (SQLite)', 'info');
      return;
    }

    await ensureFallbackDemoSeeded();
    currentSessionUser = { name: state.profile.name || 'Aarav Sharma', email: DEMO_FIXED_EMAIL, isDemo: true };
    setFallbackSession(currentSessionUser, true);
    enterDashboardApp(true);
    showToast('Entered Demo Mode', 'info');
  } catch (err) {
    if (btn) { btn.disabled = false; btn.textContent = '1-Click Demo Login (Aarav Sharma)'; }
    showAuthFeedback('error', err.message || 'Could not launch demo.');
  }
}

async function logoutDemoSession() {
  try {
    if (window.ArthAPI && window.ArthAPI.isBackendAvailable()) {
      await window.ArthAPI.logout();
    }
  } catch (e) {}
  currentSessionUser = null;
  const store = loadFallbackStore();
  store.session = null;
  saveFallbackStore(store);
  try { sessionStorage.removeItem(AUTH_FALLBACK_KEY + '_temp'); } catch (e) {}
  if (typeof stopBillScanner === 'function') stopBillScanner();
  history.replaceState(null, '', '#overview');
  showAuthView('login');
  showToast('Signed out', 'info');
}

function enterDashboardApp(forceOverview = false) {
  // Standalone /login page redirects directly to the dashboard shell after auth
  if (!document.getElementById('mainContent')) {
    window.location.href = '/#overview';
    return;
  }
  const gate = document.getElementById('authGate');
  const shell = document.getElementById('appShell');
  if (gate) { gate.classList.add('hidden'); gate.classList.remove('flex'); }
  if (shell) shell.classList.remove('hidden');

  applyTheme(state.theme || 'dark');
  applySidebarCollapsedState();
  syncProfileChrome();
  updateAlertBadges();

  const hashPage = window.location.hash.replace(/^#/, '');
  const initialPage = forceOverview ? 'overview' : (hashPage || 'overview');
  navigateTo(initialPage, true);
}

function openDemoTourModal() { startJuryDemoMode(); }
function closeDemoTourModal() { stopJuryDemoMode(); }
function jumpDemoTourStep(page) { navigateTo(page); }

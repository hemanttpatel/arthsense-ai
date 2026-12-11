// =========================================================================
// ArthSense AI — Bill Maker & Product Scanner
// =========================================================================

let html5ScannerInstance = null;
let isScannerRunning = false;
let lastScannedCode = '';
let lastScannedAt = 0;

function playScanBeep() {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(1040, ctx.currentTime);
    gain.gain.setValueAtTime(0.08, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.12);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.12);
  } catch (e) {}
}

function computeBillTotals() {
  const items = state.currentBill || [];
  const productCount = items.length;
  const totalQty = items.reduce((s, it) => s + Math.max(0, Number(it.qty) || 0), 0);
  const subtotal = items.reduce((s, it) => s + (Number(it.price) || 0) * (Number(it.qty) || 0), 0);
  const discPct = Math.max(0, Math.min(100, Number(state.billSettings?.discountPct) || 0));
  const taxPct = Math.max(0, Math.min(50, Number(state.billSettings?.taxPct) || 0));
  const discountAmt = (subtotal * discPct) / 100;
  const afterDisc = Math.max(0, subtotal - discountAmt);
  const taxAmt = (afterDisc * taxPct) / 100;
  const grandTotal = Math.round(afterDisc + taxAmt);
  return { productCount, totalQty, subtotal, discPct, discountAmt, taxPct, taxAmt, grandTotal };
}

function renderBillMaker() {
  const t = computeBillTotals();
  const bs = state.billSettings || { taxPct: 0, discountPct: 0, customerNote: '' };

  document.getElementById('mainContent').innerHTML = `
    <!-- Live Counters & Grand Total Strip -->
    <div class="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
      <div class="card p-4">
        <span class="text-xs text-slate-400">Products</span>
        <p id="billProductCount" class="text-2xl font-bold text-white mt-1">${t.productCount}</p>
      </div>
      <div class="card p-4">
        <span class="text-xs text-slate-400">Total Quantity</span>
        <p id="billTotalQty" class="text-2xl font-bold text-blue-400 mt-1">${t.totalQty}</p>
      </div>
      <div class="card p-4">
        <span class="text-xs text-slate-400">Subtotal</span>
        <p id="billSubtotal" class="text-2xl font-bold text-white mt-1">${formatINR(t.subtotal)}</p>
      </div>
      <div class="card p-4 border-teal-500/35 bg-teal-950/15">
        <span class="text-xs text-teal-400 font-semibold">Grand Total</span>
        <p id="billGrandTotal" class="text-2xl font-bold text-teal-400 mt-1">${formatINR(t.grandTotal)}</p>
      </div>
    </div>

    <div class="grid grid-cols-1 lg:grid-cols-12 gap-5">
      <!-- Left: Scanner & Product Entry -->
      <div class="lg:col-span-5 space-y-4 no-print">
        <!-- Camera & Barcode Scanner Card -->
        <div class="card p-4 space-y-3">
          <div class="flex items-center justify-between gap-2">
            <h3 class="text-sm font-semibold text-white flex items-center gap-2">
              <i data-lucide="scan-barcode" class="w-4 h-4 text-blue-400"></i>
              Product Scanner
            </h3>
            <div class="flex items-center gap-1.5">
              <button type="button" onclick="simulateReceiptExtraction()" class="px-2.5 py-1.5 rounded-xl bg-teal-500/15 border border-teal-500/30 text-teal-400 text-xs font-semibold" title="Simulated Receipt Extraction Mode">
                Extract Sample Receipt
              </button>
              <button id="toggleScannerBtn" onclick="toggleBillScanner()" class="px-3 py-1.5 rounded-xl ${isScannerRunning ? 'bg-red-600 hover:bg-red-500' : 'bg-blue-600 hover:bg-blue-500'} text-white text-xs font-semibold transition">
                ${isScannerRunning ? 'Stop Camera' : 'Start Camera'}
              </button>
            </div>
          </div>

          <div id="billScannerBox" class="${isScannerRunning ? '' : 'hidden'} rounded-xl overflow-hidden border border-slate-700 bg-black min-h-[200px]">
            <div id="qrReader" class="w-full"></div>
          </div>

          <!-- USB / Manual Barcode Input -->
          <form onsubmit="handleBarcodeSubmit(event)" class="flex gap-2">
            <input id="scanBarcodeInput" placeholder="Scan USB barcode or type code/name..." class="flex-1 px-3 py-2 rounded-xl bg-[#0B1220] border border-slate-700 text-xs sm:text-sm text-white focus:outline-none focus:border-blue-500" />
            <button type="submit" class="px-3.5 py-2 rounded-xl bg-teal-600 hover:bg-teal-500 text-white text-xs font-semibold shrink-0">Scan</button>
          </form>
        </div>

        <!-- Manual Add / New Barcode Product -->
        <form onsubmit="addManualBillProduct(event)" class="card p-4 space-y-3">
          <h3 class="text-sm font-semibold text-white">Add Product</h3>
          <div class="grid grid-cols-2 gap-2.5">
            <div class="col-span-2">
              <input id="billProdName" required placeholder="Product name" class="w-full px-3 py-2 rounded-xl bg-[#0B1220] border border-slate-700 text-sm text-white focus:outline-none focus:border-blue-500" />
            </div>
            <div>
              <label class="text-[11px] text-slate-400 block mb-1">Price (₹)</label>
              <input id="billProdPrice" type="number" min="1" step="0.01" required placeholder="120" class="w-full px-3 py-2 rounded-xl bg-[#0B1220] border border-slate-700 text-sm text-white focus:outline-none focus:border-blue-500" />
            </div>
            <div>
              <label class="text-[11px] text-slate-400 block mb-1">Qty</label>
              <input id="billProdQty" type="number" min="1" required value="1" class="w-full px-3 py-2 rounded-xl bg-[#0B1220] border border-slate-700 text-sm text-white focus:outline-none focus:border-blue-500" />
            </div>
            <div class="col-span-2 flex gap-2">
              <input id="billProdBarcode" placeholder="Barcode (optional)" class="flex-1 px-3 py-2 rounded-xl bg-[#0B1220] border border-slate-700 text-xs text-white focus:outline-none focus:border-blue-500" />
              <button type="submit" class="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs sm:text-sm font-semibold shrink-0">+ Add to Bill</button>
            </div>
          </div>
        </form>

        <!-- Quick Tap Catalog -->
        <div class="card p-4 space-y-2.5">
          <div class="flex items-center justify-between">
            <h3 class="text-xs font-semibold uppercase tracking-wider text-slate-400">Quick Tap Products</h3>
            <span class="text-[11px] text-slate-400">${state.productCatalog.length} saved</span>
          </div>
          <div class="flex flex-wrap gap-2 max-h-40 overflow-y-auto">
            ${state.productCatalog.map((prod, idx) => `
              <button type="button" onclick="addCatalogProduct(${idx})" class="px-2.5 py-1.5 rounded-xl bg-[#0B1220] hover:bg-slate-800 border border-slate-800 text-xs text-white flex items-center gap-1.5 transition">
                <span>${escapeHtml(prod.name)}</span>
                <strong class="text-teal-400">${formatINR(prod.price)}</strong>
              </button>
            `).join('')}
          </div>
        </div>
      </div>

      <!-- Right: Active Bill Table & Receipt Actions -->
      <div class="lg:col-span-7 space-y-4">
        <div class="card p-4 sm:p-5 space-y-4 print-bill-area">
          <div class="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-800">
            <div>
              <h3 class="text-base font-bold text-white">${escapeHtml(bs.merchantName || 'ArthSense Retail Studio')}</h3>
              <p class="text-[11px] text-slate-400">GSTIN: ${escapeHtml(bs.merchantGstin || '29AABCA1234F1Z5')} • ${new Date().toLocaleDateString('en-IN')}</p>
            </div>
            <div class="flex flex-wrap gap-2 no-print">
              <button onclick="printCurrentBill()" class="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-white">Print / PDF</button>
              <button onclick="saveBillToExpenses()" class="px-3 py-1.5 rounded-xl bg-teal-600 hover:bg-teal-500 text-xs font-semibold text-white">Save to Ledger</button>
              <button onclick="clearCurrentBill()" class="px-3 py-1.5 rounded-xl bg-red-500/15 hover:bg-red-500/25 border border-red-500/30 text-xs font-semibold text-red-400">Clear</button>
            </div>
          </div>

          <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5 no-print">
            <div>
              <label class="text-[10px] text-slate-400 block mb-0.5">Merchant Name</label>
              <input value="${escapeHtml(bs.merchantName || 'ArthSense Retail Studio')}" oninput="state.billSettings.merchantName=this.value; saveState();" class="w-full px-2.5 py-1.5 rounded-xl bg-[#0B1220] border border-slate-700 text-xs text-white" />
            </div>
            <div>
              <label class="text-[10px] text-slate-400 block mb-0.5">GSTIN / Merchant ID</label>
              <input value="${escapeHtml(bs.merchantGstin || '29AABCA1234F1Z5')}" oninput="state.billSettings.merchantGstin=this.value; saveState();" class="w-full px-2.5 py-1.5 rounded-xl bg-[#0B1220] border border-slate-700 text-xs text-white" />
            </div>
          </div>

          <div class="overflow-x-auto">
            <table class="w-full text-left text-xs sm:text-sm">
              <thead class="text-slate-400 border-b border-slate-800">
                <tr>
                  <th class="py-2">Product</th>
                  <th class="py-2">Price (₹)</th>
                  <th class="py-2 text-center">Qty</th>
                  <th class="py-2 text-right">Total</th>
                  <th class="py-2 text-right no-print"></th>
                </tr>
              </thead>
              <tbody id="billItemsBody" class="divide-y divide-slate-800/70"></tbody>
            </table>
          </div>

          <!-- Discount, Tax & Grand Total Breakdown -->
          <div class="pt-3 border-t border-slate-800 grid grid-cols-1 sm:grid-cols-2 gap-4 items-end">
            <div class="grid grid-cols-2 gap-2.5 no-print">
              <div>
                <label class="text-[11px] text-slate-400 block mb-1">Discount (%)</label>
                <input type="number" min="0" max="100" value="${bs.discountPct}" oninput="updateBillSetting('discountPct', Number(this.value))" class="w-full px-2.5 py-1.5 rounded-xl bg-[#0B1220] border border-slate-700 text-xs text-white" />
              </div>
              <div>
                <label class="text-[11px] text-slate-400 block mb-1">GST / Tax (%)</label>
                <input type="number" min="0" max="50" value="${bs.taxPct}" oninput="updateBillSetting('taxPct', Number(this.value))" class="w-full px-2.5 py-1.5 rounded-xl bg-[#0B1220] border border-slate-700 text-xs text-white" />
              </div>
            </div>
            <div id="billBreakdownBox" class="space-y-1 text-xs sm:text-sm text-right"></div>
          </div>
        </div>

        <!-- Saved Bills History -->
        ${state.savedBills.length ? `
          <div class="card p-4 space-y-2.5 no-print">
            <h3 class="text-xs font-semibold uppercase tracking-wider text-slate-400">Recent Bills (${state.savedBills.length})</h3>
            <div class="space-y-2 max-h-48 overflow-y-auto">
              ${state.savedBills.map(b => `
                <div class="flex items-center justify-between p-2.5 rounded-xl bg-[#0B1220] border border-slate-800 text-xs">
                  <div>
                    <strong class="text-white">${escapeHtml(b.date)}</strong>
                    <span class="text-slate-400 ml-2">${b.productCount} items (${b.totalQty} qty)</span>
                  </div>
                  <strong class="text-teal-400">${formatINR(b.grandTotal)}</strong>
                </div>
              `).join('')}
            </div>
          </div>
        ` : ''}
      </div>
    </div>
  `;

  renderBillTableRows();
  updateBillTotalsInPlace();
  lucide.createIcons();
}

function renderBillTableRows() {
  const tbody = document.getElementById('billItemsBody');
  if (!tbody) return;
  const items = state.currentBill || [];
  if (!items.length) {
    tbody.innerHTML = `<tr><td colspan="5" class="py-8 text-center text-slate-500 text-xs sm:text-sm">No products yet. Scan a barcode or add a product.</td></tr>`;
    return;
  }

  tbody.innerHTML = items.map(it => {
    const lineTotal = Math.round((Number(it.price) || 0) * (Number(it.qty) || 0));
    return `
      <tr>
        <td class="py-2.5 pr-2">
          <div class="font-medium text-white">${escapeHtml(it.name)}</div>
          ${it.barcode ? `<div class="text-[10px] text-slate-400">#${escapeHtml(it.barcode)}</div>` : ''}
        </td>
        <td class="py-2.5">
          <input type="number" min="0" step="0.01" value="${it.price}" oninput="updateBillItemPrice('${it.id}', Number(this.value))" class="w-20 px-2 py-1 rounded-lg bg-[#0B1220] border border-slate-700 text-xs text-white" />
        </td>
        <td class="py-2.5">
          <div class="flex items-center justify-center gap-1">
            <button type="button" onclick="stepBillItemQty('${it.id}', -1)" class="w-6 h-6 rounded-lg bg-slate-800 hover:bg-slate-700 text-white text-xs font-bold no-print">-</button>
            <input type="number" min="1" value="${it.qty}" oninput="setBillItemQty('${it.id}', Number(this.value))" class="w-12 text-center px-1 py-1 rounded-lg bg-[#0B1220] border border-slate-700 text-xs text-white" />
            <button type="button" onclick="stepBillItemQty('${it.id}', 1)" class="w-6 h-6 rounded-lg bg-slate-800 hover:bg-slate-700 text-white text-xs font-bold no-print">+</button>
          </div>
        </td>
        <td id="bill_line_${it.id}" class="py-2.5 text-right font-semibold text-white whitespace-nowrap">${formatINR(lineTotal)}</td>
        <td class="py-2.5 text-right no-print">
          <button type="button" onclick="removeBillItem('${it.id}')" class="text-slate-500 hover:text-red-400 p-1" title="Remove">
            <i data-lucide="trash-2" class="w-3.5 h-3.5"></i>
          </button>
        </td>
      </tr>
    `;
  }).join('');

  lucide.createIcons();
}

function updateBillTotalsInPlace() {
  const t = computeBillTotals();
  const setTxt = (id, val) => { const el = document.getElementById(id); if (el) el.textContent = val; };
  setTxt('billProductCount', String(t.productCount));
  setTxt('billTotalQty', String(t.totalQty));
  setTxt('billSubtotal', formatINR(t.subtotal));
  setTxt('billGrandTotal', formatINR(t.grandTotal));

  const box = document.getElementById('billBreakdownBox');
  if (box) {
    box.innerHTML = `
      <div class="text-slate-400">Subtotal (${t.totalQty} qty): <strong class="text-white">${formatINR(t.subtotal)}</strong></div>
      ${t.discPct > 0 ? `<div class="text-amber-400">Discount (${t.discPct}%): -${formatINR(t.discountAmt)}</div>` : ''}
      ${t.taxPct > 0 ? `<div class="text-blue-400">Tax (${t.taxPct}%): +${formatINR(t.taxAmt)}</div>` : ''}
      <div class="text-base font-bold text-teal-400 pt-1">Grand Total: ${formatINR(t.grandTotal)}</div>
    `;
  }
}

function addProductToBill(prod, qtyToAdd = 1) {
  const q = Math.max(1, Number(qtyToAdd) || 1);
  const cleanName = String(prod.name || '').trim();
  const cleanBarcode = String(prod.barcode || '').trim();
  const cleanPrice = Math.max(0, Number(prod.price) || 0);

  const existing = state.currentBill.find(
    it => (cleanBarcode && it.barcode === cleanBarcode) || (!cleanBarcode && it.name.toLowerCase() === cleanName.toLowerCase() && Number(it.price) === cleanPrice)
  );

  if (existing) {
    existing.qty += q;
  } else {
    state.currentBill.push({
      id: 'b' + Date.now() + Math.floor(Math.random() * 1000),
      barcode: cleanBarcode,
      name: cleanName,
      price: cleanPrice,
      qty: q
    });
  }

  saveState();
  renderBillTableRows();
  updateBillTotalsInPlace();
}

function addCatalogProduct(index) {
  const prod = state.productCatalog[index];
  if (!prod) return;
  playScanBeep();
  addProductToBill(prod, 1);
  showToast(`+1 ${prod.name}`, 'success');
}

function addManualBillProduct(e) {
  e.preventDefault();
  const name = document.getElementById('billProdName').value.trim();
  const price = Number(document.getElementById('billProdPrice').value) || 0;
  const qty = Math.max(1, Number(document.getElementById('billProdQty').value) || 1);
  const barcode = document.getElementById('billProdBarcode').value.trim();
  if (!name || price <= 0) return;

  // Save or update in catalog if barcode provided or not yet listed
  const existingCat = state.productCatalog.find(
    p => (barcode && p.barcode === barcode) || p.name.toLowerCase() === name.toLowerCase()
  );
  if (!existingCat) {
    state.productCatalog.unshift({ barcode, name, price });
  } else if (barcode && !existingCat.barcode) {
    existingCat.barcode = barcode;
    existingCat.price = price;
  }

  addProductToBill({ barcode, name, price }, qty);
  document.getElementById('billProdName').value = '';
  document.getElementById('billProdPrice').value = '';
  document.getElementById('billProdQty').value = '1';
  document.getElementById('billProdBarcode').value = '';
  saveState();
  renderBillMaker();
  showToast(`Added ${name}`, 'success');
}

function processScannedCode(rawCode) {
  const code = String(rawCode || '').trim();
  if (!code) return;

  const match = state.productCatalog.find(
    p => (p.barcode && p.barcode === code) || p.name.toLowerCase() === code.toLowerCase()
  );

  if (match) {
    playScanBeep();
    addProductToBill(match, 1);
    showToast(`Scanned: ${match.name} (+1)`, 'success');
  } else {
    playScanBeep();
    const bcInput = document.getElementById('billProdBarcode');
    const nameInput = document.getElementById('billProdName');
    if (bcInput) bcInput.value = code;
    if (nameInput) {
      nameInput.value = '';
      nameInput.focus();
    }
    showToast(`New code "${code}" — enter name & price once to save`, 'info');
  }
}

function handleBarcodeSubmit(e) {
  e.preventDefault();
  const inp = document.getElementById('scanBarcodeInput');
  const val = inp.value.trim();
  if (!val) return;
  inp.value = '';
  processScannedCode(val);
}

function stepBillItemQty(id, delta) {
  const item = state.currentBill.find(it => it.id === id);
  if (!item) return;
  const nextQty = item.qty + delta;
  if (nextQty <= 0) {
    removeBillItem(id);
    return;
  }
  item.qty = nextQty;
  saveState();
  renderBillTableRows();
  updateBillTotalsInPlace();
}

function setBillItemQty(id, val) {
  const item = state.currentBill.find(it => it.id === id);
  if (!item) return;
  item.qty = Math.max(1, Number(val) || 1);
  saveState();
  const lineEl = document.getElementById(`bill_line_${id}`);
  if (lineEl) lineEl.textContent = formatINR(Math.round(item.price * item.qty));
  updateBillTotalsInPlace();
}

function updateBillItemPrice(id, val) {
  const item = state.currentBill.find(it => it.id === id);
  if (!item) return;
  item.price = Math.max(0, Number(val) || 0);
  saveState();
  const lineEl = document.getElementById(`bill_line_${id}`);
  if (lineEl) lineEl.textContent = formatINR(Math.round(item.price * item.qty));
  updateBillTotalsInPlace();
}

function removeBillItem(id) {
  state.currentBill = state.currentBill.filter(it => it.id !== id);
  saveState();
  renderBillTableRows();
  updateBillTotalsInPlace();
}

function updateBillSetting(key, val) {
  state.billSettings[key] = Math.max(0, Number(val) || 0);
  saveState();
  updateBillTotalsInPlace();
}

function clearCurrentBill() {
  if (!state.currentBill.length) return;
  openConfirmModal('Clear Bill', 'Remove all products from the current bill?', () => {
    state.currentBill = [];
    saveState();
    renderBillMaker();
    showToast('Bill cleared', 'info');
  });
}

function printCurrentBill() {
  if (!state.currentBill.length) {
    showToast('Add products before printing', 'warning');
    return;
  }
  window.print();
}

function saveBillToExpenses() {
  const t = computeBillTotals();
  if (!t.productCount || t.grandTotal <= 0) {
    showToast('Add products before saving', 'warning');
    return;
  }
  const today = new Date().toISOString().slice(0, 10);
  const summaryNames = state.currentBill.slice(0, 2).map(i => i.name).join(', ') + (state.currentBill.length > 2 ? ` +${state.currentBill.length - 2} more` : '');

  state.transactions.unshift({
    id: 'bill' + Date.now(),
    date: today,
    description: `Bill: ${summaryNames}`,
    category: 'Shopping',
    type: 'expense',
    amount: t.grandTotal
  });
  state.profile.existingSavings = Math.max(0, state.profile.existingSavings - t.grandTotal);
  state.savedBills.unshift({
    id: 'sb' + Date.now(),
    date: new Date().toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' }),
    productCount: t.productCount,
    totalQty: t.totalQty,
    grandTotal: t.grandTotal
  });

  state.currentBill = [];
  saveState();
  updateAlertBadges();
  renderBillMaker();
  showToast(`Saved ${formatINR(t.grandTotal)} to Transaction History`, 'success');
}

// =========================================================================
// CAMERA BARCODE / QR SCANNER LIFECYCLE
// =========================================================================
async function toggleBillScanner() {
  if (isScannerRunning) {
    await stopBillScanner();
    renderBillMaker();
    return;
  }

  if (typeof Html5Qrcode === 'undefined') {
    showToast('Scanner library still loading or offline — use barcode box below', 'warning');
    return;
  }

  const box = document.getElementById('billScannerBox');
  const btn = document.getElementById('toggleScannerBtn');
  if (box) box.classList.remove('hidden');

  try {
    html5ScannerInstance = new Html5Qrcode('qrReader');
    isScannerRunning = true;
    if (btn) {
      btn.textContent = 'Stop Camera';
      btn.className = 'px-3 py-1.5 rounded-xl bg-red-600 hover:bg-red-500 text-white text-xs font-semibold transition';
    }

    await html5ScannerInstance.start(
      { facingMode: 'environment' },
      { fps: 10, qrbox: { width: 230, height: 130 } },
      decodedText => {
        const now = Date.now();
        if (decodedText === lastScannedCode && now - lastScannedAt < 1600) return;
        lastScannedCode = decodedText;
        lastScannedAt = now;
        processScannedCode(decodedText);
      },
      () => {}
    );
  } catch (err) {
    isScannerRunning = false;
    html5ScannerInstance = null;
    if (box) box.classList.add('hidden');
    if (btn) {
      btn.textContent = 'Start Camera';
      btn.className = 'px-3 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold transition';
    }
    showToast('Camera unavailable or permission denied — use barcode box or quick tap', 'warning');
  }
}

async function stopBillScanner() {
  if (html5ScannerInstance && isScannerRunning) {
    try {
      await html5ScannerInstance.stop();
      html5ScannerInstance.clear();
    } catch (e) {}
  }
  html5ScannerInstance = null;
  isScannerRunning = false;
}

function simulateReceiptExtraction() {
  const sampleItems = [
    { barcode: '8901491101234', name: 'Basmati Rice (1kg)', price: 145, qty: 1 },
    { barcode: '8901725123456', name: 'Filter Coffee (200g)', price: 240, qty: 1 },
    { barcode: '8901058851234', name: 'Maggi Noodles (Pack)', price: 70, qty: 2 }
  ];
  sampleItems.forEach(item => addProductToBill(item, item.qty));
  playScanBeep();
  showToast('Simulated Receipt Extraction: 3 items added to bill', 'info');
}

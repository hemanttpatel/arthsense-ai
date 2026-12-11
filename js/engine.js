// =========================================================================
// ArthSense AI — Deterministic Financial Intelligence Engine
// Note: Calculations and rule-based AI insights run deterministically on
// dashboard data for demonstration purposes (not licensed financial advice).
// =========================================================================

function formatINR(num) {
  const n = Math.round(Number(num) || 0);
  const sign = n < 0 ? '-' : '';
  return sign + '₹' + Math.abs(n).toLocaleString('en-IN');
}

function getUserInitials(name) {
  const parts = String(name || 'AS').trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'AS';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

function getDynamicMonthlySeries() {
  const baseHist = state.monthlyHistory.map(h => ({ ...h }));
  const p = state.profile;

  // Reflect live Dec 2026 user transactions beyond default baseline count
  const decTx = state.transactions.filter(t => String(t.date || '').startsWith('2026-12'));
  const defaultDecIds = new Set(['t1', 't2', 't3', 't4', 't5', 't6', 't7', 't8', 't9']);
  const extraIncome = decTx.filter(t => t.type === 'income' && !defaultDecIds.has(t.id)).reduce((s, t) => s + (Number(t.amount) || 0), 0);
  const extraExpenseByCat = {};
  let extraExpenseTotal = 0;

  decTx.filter(t => t.type === 'expense' && !defaultDecIds.has(t.id)).forEach(t => {
    const amt = Number(t.amount) || 0;
    extraExpenseTotal += amt;
    const key = String(t.category || 'other').toLowerCase();
    extraExpenseByCat[key] = (extraExpenseByCat[key] || 0) + amt;
  });

  const pausedNonEssential = state.recurring
    .filter(r => !r.active && !r.essential)
    .reduce((s, r) => s + r.amount, 0);

  const dec = baseHist[baseHist.length - 1];
  if (dec) {
    dec.income = Math.max(0, Number(p.monthlyIncome) + extraIncome);
    dec.expenses = Math.max(0, Number(p.fixedExpenses) + Number(p.variableExpenses) + extraExpenseTotal - pausedNonEssential);
    dec.actualSavings = dec.income - dec.expenses;
    dec.food += extraExpenseByCat.food || 0;
    dec.shopping += extraExpenseByCat.shopping || 0;
    dec.housing += extraExpenseByCat.housing || 0;
    dec.transport += extraExpenseByCat.transport || 0;
    dec.entertainment += extraExpenseByCat.entertainment || 0;
    dec.utilities += extraExpenseByCat.utilities || 0;
    dec.healthcare += extraExpenseByCat.healthcare || 0;
    dec.education += extraExpenseByCat.education || 0;
    dec.other += extraExpenseByCat.other || 0;
  }

  if (state.period === 'last_3_months') return baseHist.slice(-3);
  if (state.period === 'last_6_months') return baseHist.slice(-6);
  return baseHist;
}

function computeCoreMetrics() {
  const p = state.profile;
  const periodMult =
    state.period === 'last_3_months' ? 3 :
    state.period === 'last_6_months' ? 6 :
    state.period === 'fy_2026' ? 9 : 1;

  const series = getDynamicMonthlySeries();
  const latest = series[series.length - 1] || { income: p.monthlyIncome, expenses: p.fixedExpenses + p.variableExpenses };

  const monthlyIncome = Math.max(0, latest.income);
  const pausedNonEssential = state.recurring
    .filter(r => !r.active && !r.essential)
    .reduce((s, r) => s + r.amount, 0);

  const activeSubsList = state.recurring.filter(r => r.active && !r.essential);
  const activeSubs = activeSubsList.reduce((s, r) => s + r.amount, 0);
  const activeBillsList = state.recurring.filter(r => r.active);
  const upcomingBillsTotal = activeBillsList.reduce((s, r) => s + r.amount, 0);

  const monthlyExpenses = Math.max(0, latest.expenses);
  const monthlySurplus = monthlyIncome - monthlyExpenses;
  const savingsRate = monthlyIncome > 0 ? (monthlySurplus / monthlyIncome) * 100 : 0;

  const essentialMonthly = Math.max(
    1,
    Math.round((Number(p.fixedExpenses) || 0) + (Number(p.variableExpenses) || 0) * 0.42)
  );
  const totalSavings = Math.max(0, Number(p.existingSavings) || 0);
  const liquidCash = Math.max(0, Number(p.liquidCash ?? 145000) || 0);
  const totalBalance = totalSavings + liquidCash;
  const runwayMonths = monthlyExpenses > 0 ? totalSavings / monthlyExpenses : 0;
  const debtToIncome = monthlyIncome > 0 ? ((Number(p.monthlyDebtPayment) || 0) / monthlyIncome) * 100 : 0;

  // Health Score (0-100) + 5 Deterministic Breakdown Bars
  const savingsDiscipline = Math.max(15, Math.min(98, Math.round(42 + Math.max(0, savingsRate) * 1.38)));
  const debtBurdenScore = Math.max(20, Math.min(98, Math.round(100 - debtToIncome * 1.4)));
  const liquidityScore = Math.max(20, Math.min(98, Math.round((liquidCash / Math.max(1, monthlyExpenses)) * 45)));
  const emergencyStrength = Math.max(15, Math.min(98, Math.round((runwayMonths / 5) * 90)));
  const spendingControl = Math.max(20, Math.min(98, Math.round(92 - (activeSubs / Math.max(1, monthlyIncome)) * 110)));

  let score = Math.round(
    savingsDiscipline * 0.28 +
    debtBurdenScore * 0.20 +
    liquidityScore * 0.17 +
    emergencyStrength * 0.20 +
    spendingControl * 0.15
  );
  if (monthlySurplus < 0) score -= 18;
  if (p.riskSensitivity === 'conservative' && runwayMonths < 6) score -= 3;
  score = Math.max(15, Math.min(98, score));

  const scoreLabel = score >= 80 ? 'Strong Stability' : score >= 60 ? 'Steady' : 'Needs Care';
  const stabilityLabel =
    runwayMonths >= 4 && monthlySurplus > 15000 ? 'Strong Stability' :
    runwayMonths >= 2.5 && monthlySurplus >= 0 ? 'Moderate Stability' : 'Fragile';

  const healthExplanation = `Deterministic index weighted across ${savingsRate.toFixed(0)}% savings rate, ${debtToIncome.toFixed(1)}% EMI-to-income ratio, ${formatINR(liquidCash)} checking liquidity, and ${runwayMonths.toFixed(2)} months emergency runway.`;

  const goalsTargetSum = state.goals.reduce((s, g) => s + (Number(g.target) || 0), 0);
  const goalsSavedSum = state.goals.reduce((s, g) => s + (Number(g.saved) || 0), 0);
  const goalsOverallPct = goalsTargetSum > 0 ? Math.min(100, Math.round((goalsSavedSum / goalsTargetSum) * 100)) : 0;

  return {
    monthlyIncome,
    monthlyExpenses,
    monthlySurplus,
    savingsRate,
    liquidCash,
    totalBalance,
    totalSavings,
    essentialMonthly,
    runwayMonths,
    debtToIncome,
    activeSubs,
    activeSubsCount: activeSubsList.length,
    upcomingBillsTotal,
    upcomingBillsCount: activeBillsList.length,
    pausedNonEssential,
    periodMult,
    periodIncome: monthlyIncome * periodMult,
    periodExpenses: monthlyExpenses * periodMult,
    periodSurplus: monthlySurplus * periodMult,
    healthScore: score,
    scoreLabel,
    stabilityLabel,
    healthBreakdown: {
      savingsDiscipline,
      debtBurdenScore,
      liquidityScore,
      emergencyStrength,
      spendingControl,
      explanation: healthExplanation
    },
    goalsOverallPct
  };
}

function computeSmartBuyDecision(overrides = {}) {
  const m = computeCoreMetrics();
  const pa = state.purchaseAdvisor;

  const price = Math.max(1000, Number(overrides.price ?? pa.price) || 1000);
  const income = Math.max(1, Number(overrides.income ?? pa.customIncome ?? m.monthlyIncome) || m.monthlyIncome);
  const savings = Math.max(0, Number(overrides.savings ?? pa.customSavings ?? m.totalSavings));
  const expenses = Math.max(0, Number(overrides.expenses ?? pa.customExpenses ?? m.monthlyExpenses));
  const surplus = income - expenses;
  const essential = Math.max(1, Math.round(expenses * 0.65));

  const months = Math.max(3, Number(pa.emiMonths) || 6);
  const rate = Number(pa.emiRate) || 0;
  const emiMonthly = Math.round((price * (1 + (rate / 100) * (months / 12))) / months);
  const totalEmiCost = emiMonthly * months;

  const currentRunway = savings / essential;
  const runwayAfterCash = Math.max(0, (savings - price) / essential);
  const savingsDropPct = savings > 0 ? Math.round((price / savings) * 100) : 100;
  const priceToIncomeRatio = price / income;
  const waitMonths = Math.max(1, Math.ceil(price / Math.max(3000, surplus * 0.45)));
  const sip3YrIfSkipped = Math.round(price * Math.pow(1.12, 3));
  const surplusPct = surplus > 0 ? Math.round((emiMonthly / surplus) * 100) : 100;

  // Affordability Score (0-100)
  let affordabilityScore = 100;
  if (price > savings) affordabilityScore -= 45;
  else affordabilityScore -= Math.round(savingsDropPct * 0.45);
  if (runwayAfterCash < 3) affordabilityScore -= 25;
  else if (runwayAfterCash < 4.5) affordabilityScore -= 12;
  if (priceToIncomeRatio > 1.0) affordabilityScore -= 20;
  else if (priceToIncomeRatio > 0.5) affordabilityScore -= 10;
  if (surplus <= 0) affordabilityScore -= 25;
  affordabilityScore = Math.max(5, Math.min(98, affordabilityScore));

  let recommendation = 'Affordable';
  if (affordabilityScore < 45 || runwayAfterCash < 2.5 || surplus <= 0) recommendation = 'Not Recommended';
  else if (affordabilityScore < 72 || runwayAfterCash < 4.5 || savingsDropPct > 25) recommendation = 'Caution';

  const explanation = `Score ${affordabilityScore}/100: Purchase uses ${savingsDropPct}% of your ${formatINR(savings)} savings, moves your emergency runway from ${currentRunway.toFixed(1)} mo to ${runwayAfterCash.toFixed(1)} mo, and equals ${(priceToIncomeRatio * 100).toFixed(0)}% of monthly income.`;

  return {
    m, pa, price, income, savings, expenses, surplus, months,
    emiMonthly, totalEmiCost, currentRunway, runwayAfterCash,
    savingsDropPct, waitMonths, sip3YrIfSkipped, surplusPct,
    affordabilityScore, recommendation, explanation
  };
}

function computeDigitalTwinProjection() {
  const p = state.profile;
  const t = state.twin;
  const m = computeCoreMetrics();

  const horizon = Math.max(6, Math.min(60, Number(t.horizonMonths) || 12));
  const annualIncomeGrowth = (Number(t.incomeDeltaPct) || 0) / 100;
  const annualInflation = (Number(t.inflationPct ?? 6) || 0) / 100;
  const annualLifestyleCreep = (Number(t.lifestyleCreepPct ?? 3) || 0) / 100;
  const annualSipStepUp = (Number(t.sipStepUpPct ?? 10) || 0) / 100;

  const rentBill = state.recurring.find(r => r.category === 'Housing')?.amount || 28000;
  const rentDelta = rentBill * ((Number(t.rentDeltaPct) || 0) / 100);
  const startIncome = p.monthlyIncome + (Number(t.freelanceBoost) || 0);
  const startExpenses = m.monthlyExpenses + rentDelta + (Number(t.newSubscription) || 0);

  const labels = [];
  const projectedBalance = [];
  const conservativeArr = [];
  const aggressiveArr = [];
  const optimisticBand = [];
  const stressBand = [];

  let bal = m.totalBalance;
  let balCons = m.totalBalance;
  let balAgg = m.totalBalance;
  let shortageMonth = null;
  let cumulativeSurplus = 0;

  for (let i = 1; i <= horizon; i++) {
    const dt = new Date(2026, 11 + i, 1);
    labels.push(dt.toLocaleDateString('en-IN', { month: 'short', year: '2-digit' }));
    const yearIdx = Math.floor((i - 1) / 12);
    const mIncome = i <= t.incomeLossMonths ? 0 : startIncome * Math.pow(1 + annualIncomeGrowth, yearIdx);
    const mExpenses = startExpenses * Math.pow(1 + annualInflation + annualLifestyleCreep, yearIdx);
    const sipBoost = 15000 * (Math.pow(1 + annualSipStepUp, yearIdx) - 1);
    const mMedical = i === 1 ? (Number(t.unexpectedMedical) || 0) : 0;

    const net = mIncome - mExpenses - mMedical;
    cumulativeSurplus += net;
    bal = bal * (1 + 0.006) + net + sipBoost * 0.15;
    balCons = balCons * (1 + 0.004) + net * 0.85;
    balAgg = balAgg * (1 + 0.009) + net + 5000 * Math.pow(1 + annualSipStepUp, yearIdx) * 0.35;

    if (bal < 0 && !shortageMonth) shortageMonth = labels[labels.length - 1];

    projectedBalance.push(Math.round(bal));
    conservativeArr.push(Math.round(balCons));
    aggressiveArr.push(Math.round(balAgg));
    optimisticBand.push(Math.round(bal + i * 6500));
    stressBand.push(Math.round(bal - i * 7500));
  }

  const simSurplus = startIncome - startExpenses;
  const coverageMonths = Math.max(0, (p.existingSavings - (Number(t.unexpectedMedical) || 0)) / Math.max(1, startExpenses));

  const minRunwayThreshold = p.riskSensitivity === 'conservative' ? 5.5 : p.riskSensitivity === 'aggressive' ? 3 : 4.25;
  let riskLevel = 'Low';
  if (shortageMonth || coverageMonths < 2) riskLevel = 'Critical';
  else if (simSurplus < 10000 || coverageMonths < minRunwayThreshold - 1) riskLevel = 'High';
  else if (simSurplus < 25000 || coverageMonths < minRunwayThreshold) riskLevel = 'Moderate';

  const actions = [];
  if (t.incomeLossMonths > 0) {
    actions.push(`Trim discretionary spend by ₹18,500/mo to stretch savings across the ${t.incomeLossMonths}-month pause.`);
  }
  if (t.unexpectedMedical > 0) {
    actions.push(`Cover the ${formatINR(t.unexpectedMedical)} shock from liquid savings instead of breaking SIPs.`);
  }
  if (simSurplus < 15000) {
    actions.push(`Pause optional subscriptions (${formatINR(m.activeSubs)}/mo) to protect cashflow.`);
  }
  if (actions.length === 0) {
    actions.push(`Deterministic ${horizon}-mo estimate reaches ${formatINR(projectedBalance[projectedBalance.length - 1])} with ${t.sipStepUpPct ?? 10}% annual SIP step-up.`);
  }

  return {
    horizon, labels, projectedBalance, conservativeArr, aggressiveArr, optimisticBand, stressBand,
    endBalance: projectedBalance[projectedBalance.length - 1],
    endConservative: conservativeArr[conservativeArr.length - 1],
    endAggressive: aggressiveArr[aggressiveArr.length - 1],
    cumulativeSurplus: Math.round(cumulativeSurplus),
    simMonthlyIncome: startIncome, simMonthlyExpenses: startExpenses,
    simSurplus, coverageMonths, riskLevel, shortageMonth, actions
  };
}

function computeRisks() {
  const m = computeCoreMetrics();
  const billCluster5to12 = state.recurring
    .filter(r => r.active && r.day >= 5 && r.day <= 12)
    .reduce((s, r) => s + r.amount, 0);

  const series = getDynamicMonthlySeries();
  const novFood = state.monthlyHistory[4]?.food || 13900;
  const decFood = series[series.length - 1]?.food || 16400;
  const foodJumpPct = novFood > 0 ? Math.round(((decFood - novFood) / novFood) * 100) : 0;

  const totalGoalMonthly = state.goals.reduce((s, g) => s + g.monthly, 0);
  const goalGap = Math.max(0, totalGoalMonthly - m.monthlySurplus);

  const risks = [];

  if (m.monthlyExpenses > m.monthlyIncome) {
    risks.push({
      title: 'Expenses Exceeding Income',
      level: 'Critical',
      category: 'Cashflow Deficit',
      evidence: `Monthly spend (${formatINR(m.monthlyExpenses)}) exceeds income (${formatINR(m.monthlyIncome)}) by ${formatINR(m.monthlyExpenses - m.monthlyIncome)}.`,
      impact: 'Drains emergency savings every month.',
      action: 'Pause non-essential bills and reduce discretionary spending.',
      targetPage: 'spending'
    });
  }

  if (m.runwayMonths < 4) {
    risks.push({
      title: 'Low Emergency Savings',
      level: m.runwayMonths < 2 ? 'Critical' : 'High',
      category: 'Emergency Buffer',
      evidence: `Current runway is ${m.runwayMonths.toFixed(1)} months (recommended: 6 months).`,
      impact: 'Vulnerable to sudden medical or income shocks.',
      action: 'Direct monthly surplus to your Emergency Shield goal first.',
      targetPage: 'runway'
    });
  }

  risks.push({
    title: 'Early-Month Bill Rush (5th–12th)',
    level: billCluster5to12 > m.monthlyIncome * 0.42 ? 'High' : 'Medium',
    category: 'Payment Timing',
    evidence: `${formatINR(billCluster5to12)} leaves your account in 8 days (Rent + EMI + SIP + Bills).`,
    impact: 'Mid-month cash squeeze if salary or freelance invoice delays.',
    action: 'Move your ₹15,000 SIP date from the 10th to the 18th.',
    targetPage: 'spending'
  });

  risks.push({
    title: `Unusual Food Spike (${foodJumpPct >= 0 ? '+' : ''}${foodJumpPct}%)`,
    level: foodJumpPct >= 15 ? 'High' : 'Low',
    category: 'Unusual Spending',
    evidence: `Food spend rose from ${formatINR(novFood)} (Nov) to ${formatINR(decFood)} (Dec).`,
    impact: `Adds ${formatINR(Math.max(0, decFood - novFood) * 12)}/year if continued.`,
    action: 'Cap weekly food delivery at ₹3,200 to save ₹2,500/mo.',
    targetPage: 'spending'
  });

  risks.push({
    title: m.debtToIncome > 25 ? 'High Debt Burden' : 'Debt Load Watch',
    level: m.debtToIncome > 30 ? 'High' : m.debtToIncome > 15 ? 'Medium' : 'Low',
    category: 'Debt Obligation',
    evidence: `Monthly EMI takes ${m.debtToIncome.toFixed(1)}% of income (${formatINR(state.profile.outstandingDebt)} balance).`,
    impact: 'Limits monthly investing flexibility.',
    action: 'Prepay ₹4,000/mo extra to close personal loan early.',
    targetPage: 'goals'
  });

  risks.push({
    title: goalGap > 0 ? 'Goal Surplus Shortage' : 'Goals Within Surplus',
    level: goalGap > 0 ? 'Critical' : 'Low',
    category: 'Goal Collision',
    evidence: `${state.goals.length} goals need ${formatINR(totalGoalMonthly)}/mo vs ${formatINR(m.monthlySurplus)}/mo surplus.`,
    impact: goalGap > 0 ? `Shortfall of ${formatINR(goalGap)}/mo.` : 'Goals fit comfortably.',
    action: goalGap > 0 ? 'Click Auto-Rebalance in Savings & Goals.' : 'Keep current allocations.',
    targetPage: 'goals'
  });

  risks.push({
    title: 'Subscription Expenses',
    level: m.activeSubs > 15000 ? 'Medium' : 'Low',
    category: 'Recurring Bills',
    evidence: `Optional recurring items total ${formatINR(m.activeSubs)}/mo (${formatINR(m.activeSubs * 12)}/yr).`,
    impact: `Uses ${m.monthlyIncome > 0 ? ((m.activeSubs / m.monthlyIncome) * 100).toFixed(1) : '0.0'}% of income.`,
    action: 'Pause unused OTT/fitness bundles in Spending Intelligence.',
    targetPage: 'spending'
  });

  return risks;
}

function computeBehaviourDNA() {
  const m = computeCoreMetrics();
  const billCluster5to12 = state.recurring
    .filter(r => r.active && r.day >= 5 && r.day <= 12)
    .reduce((s, r) => s + r.amount, 0);

  const spendingDiscipline = Math.max(30, Math.min(96, Math.round(88 - (m.activeSubs / Math.max(1, m.monthlyIncome)) * 120)));
  const savingConsistency = Math.max(30, Math.min(96, Math.round(48 + m.savingsRate * 1.05)));
  const budgetControl = Math.max(30, Math.min(95, Math.round(100 - (billCluster5to12 / Math.max(1, m.monthlyIncome)) * 75)));
  const riskBehaviour = Math.max(25, Math.min(98, Math.round(m.runwayMonths * 14 + (m.debtToIncome < 15 ? 10 : -5))));

  let profileType = 'Balanced Planner';
  let reason = 'You maintain a healthy balance between fixed obligations, discretionary lifestyle spending, and consistent monthly savings.';

  if (m.savingsRate >= 35 && m.runwayMonths >= 5) {
    profileType = 'Smart Saver';
    reason = `Your ${m.savingsRate.toFixed(1)}% savings rate and ${m.runwayMonths.toFixed(1)}-month emergency buffer place you in the top disciplined tier.`;
  } else if (m.savingsRate < 15 || m.monthlySurplus < 0) {
    profileType = 'Impulsive Spender';
    reason = `Your current savings rate (${m.savingsRate.toFixed(1)}%) leaves minimal monthly buffer after variable expenses.`;
  } else if (state.goals.length >= 4 && savingConsistency >= 75) {
    profileType = 'Goal-Oriented';
    reason = `You actively allocate toward ${state.goals.length} concrete financial milestones with a ${savingConsistency}/100 saving consistency score.`;
  } else if (m.activeSubs > m.monthlyIncome * 0.12) {
    profileType = 'Lifestyle Driven';
    reason = `Non-essential subscriptions and lifestyle categories represent a significant share of your monthly outflow.`;
  }

  return {
    profileType,
    reason,
    spendingDiscipline,
    savingConsistency,
    budgetControl,
    riskBehaviour,
    axes: [savingConsistency, spendingDiscipline, budgetControl, riskBehaviour, Math.round((savingConsistency + budgetControl) / 2)],
    labels: ['Saving Consistency', 'Spending Discipline', 'Budget Control', 'Risk Buffer', 'Cashflow Balance']
  };
}

function generateGroundedReply(query) {
  const m = computeCoreMetrics();
  const twin = computeDigitalTwinProjection();
  const risks = computeRisks().filter(r => r.level === 'Critical' || r.level === 'High');
  const q = query.toLowerCase();
  const isHi = state.assistantLang === 'hi' || /[\u0900-\u097F]/.test(query);
  const priceMatch = query.replace(/,/g, '').match(/(\d{4,7})/);

  if (q.includes('going') || q.includes('most') || q.includes('spend') || q.includes('कहाँ') || q.includes('जा रहा')) {
    const dec = getDynamicMonthlySeries().slice(-1)[0];
    return isHi
      ? {
          text: `दिसंबर में आपका सबसे बड़ा खर्च हाउसिंग (${formatINR(dec.housing)}), फूड (${formatINR(dec.food)}) और लोन/अन्य (${formatINR(dec.other)}) में है। कुल मासिक खर्च ${formatINR(m.monthlyExpenses)} है।`,
          cards: [{ label: 'हाउसिंग', value: formatINR(dec.housing) }, { label: 'फूड', value: formatINR(dec.food) }]
        }
      : {
          text: `Your top Dec outflows are Housing (${formatINR(dec.housing)}), Food (${formatINR(dec.food)}), and EMI/SIPs (${formatINR(dec.other)}). Total monthly expenses: ${formatINR(m.monthlyExpenses)}.`,
          cards: [{ label: 'Housing', value: formatINR(dec.housing) }, { label: 'Food', value: formatINR(dec.food) }]
        };
  }

  if (q.includes('10,000') || q.includes('10000') || q.includes('save') || q.includes('बचा')) {
    return isHi
      ? {
          text: `आप अभी ${formatINR(m.monthlySurplus)}/माह बचाते हैं। ₹10,000 अतिरिक्त बचाने के लिए फूड डिलीवरी से ₹3,500, शॉपिंग से ₹4,000 और सब्सक्रिप्शन से ₹2,500 कम करें।`,
          cards: [{ label: 'वर्तमान बचत', value: formatINR(m.monthlySurplus) }, { label: 'लक्ष्य वृद्धि', value: '+₹10,000/माह' }]
        }
      : {
          text: `You currently save ${formatINR(m.monthlySurplus)}/mo. To save ₹10,000 extra monthly: cap Food delivery (-₹3,500), trim Shopping (-₹4,000), and pause optional OTT/gym bundles (-₹2,500).`,
          cards: [{ label: 'Current Surplus', value: formatINR(m.monthlySurplus) }, { label: 'Target Boost', value: '+₹10,000/mo' }]
        };
  }

  if (q.includes('laptop') || q.includes('afford') || q.includes('buy') || q.includes('60,000') || q.includes('लैपटॉप') || q.includes('खरीद')) {
    const itemPrice = priceMatch ? Number(priceMatch[1]) : (state.purchaseAdvisor.price || 60000);
    const adv = computeSmartBuyDecision({ price: itemPrice });
    return isHi
      ? {
          text: `${formatINR(itemPrice)} के लिए अफोर्डेबिलिटी स्कोर ${adv.affordabilityScore}/100 (${adv.recommendation}) है। कैश देने पर रनवे ${adv.runwayAfterCash.toFixed(1)} महीने बचेगा; ${adv.waitMonths} महीने बचाकर खरीदना सबसे सुरक्षित है।`,
          cards: [{ label: 'स्कोर', value: `${adv.affordabilityScore}/100` }, { label: 'सुरक्षित समय', value: `${adv.waitMonths} महीने` }]
        }
      : {
          text: `Affordability Score for ${formatINR(itemPrice)}: ${adv.affordabilityScore}/100 (${adv.recommendation}). Paying cash drops your runway to ${adv.runwayAfterCash.toFixed(1)} mo; saving over ${adv.waitMonths} months keeps your emergency shield intact.`,
          cards: [{ label: 'Affordability', value: `${adv.affordabilityScore}/100` }, { label: 'Safe Wait', value: `${adv.waitMonths} Mo` }]
        };
  }

  if (q.includes('risk') || q.includes('biggest') || q.includes('crisis') || q.includes('जोखिम')) {
    const topRisk = risks[0] || computeRisks()[0];
    return isHi
      ? {
          text: `सबसे बड़ा जोखिम "${topRisk.title}" (${topRisk.level}) है: ${topRisk.evidence} सुझाव: ${topRisk.action}`,
          cards: [{ label: 'गंभीरता', value: topRisk.level }, { label: 'सक्रिय जोखिम', value: `${risks.length}` }]
        }
      : {
          text: `Your biggest risk is "${topRisk.title}" (${topRisk.level}): ${topRisk.evidence} Recommended fix: ${topRisk.action}`,
          cards: [{ label: 'Top Risk', value: topRisk.level }, { label: 'High/Critical', value: String(risks.length) }]
        };
  }

  if (q.includes('support') || q.includes('how long') || q.includes('runway') || q.includes('कितने समय')) {
    const leanMo = (m.totalSavings / Math.max(1, m.monthlyExpenses * 0.8)).toFixed(2);
    return isHi
      ? {
          text: `आपकी ${formatINR(m.totalSavings)} इमरजेंसी बचत सामान्य खर्च पर ${m.runwayMonths.toFixed(2)} महीने और 20% खर्च घटाने (Lean Mode) पर ${leanMo} महीने चल सकती है।`,
          cards: [{ label: 'सामान्य रनवे', value: `${m.runwayMonths.toFixed(2)} माह` }, { label: 'Lean रनवे', value: `${leanMo} माह` }]
        }
      : {
          text: `Your ${formatINR(m.totalSavings)} liquid savings cover ${m.runwayMonths.toFixed(2)} months at normal spending (${formatINR(m.monthlyExpenses)}/mo), or ${leanMo} months in Lean (-20%) mode.`,
          cards: [{ label: 'Normal Runway', value: `${m.runwayMonths.toFixed(2)} Mo` }, { label: 'Lean (-20%)', value: `${leanMo} Mo` }]
        };
  }

  if (q.includes('plan') || q.includes('योजना')) {
    const emergencyGap = Math.max(0, 450000 - m.totalSavings);
    return isHi
      ? {
          text: `बचत योजना: (1) हर महीने ${formatINR(m.monthlySurplus)} में से ₹15,000 SIP में लगाएं, (2) 6-माह इमरजेंसी फंड के लिए ₹${emergencyGap.toLocaleString('en-IN')} जोड़ें, (3) 5–12 तारीख के बिल क्लस्टर को अलग करें।`,
          cards: [{ label: 'मासिक अधिशेष', value: formatINR(m.monthlySurplus) }, { label: 'इमरजेंसी लक्ष्य', value: '₹4,50,000' }]
        }
      : {
          text: `Actionable Plan: (1) Automate ₹15,000/mo SIP from your ${formatINR(m.monthlySurplus)} surplus, (2) Add ${formatINR(emergencyGap)} to reach a 6-month ₹4.5L emergency reserve, and (3) Shift SIP date from 10th to 18th.`,
          cards: [{ label: 'Monthly Surplus', value: formatINR(m.monthlySurplus) }, { label: 'Emergency Gap', value: formatINR(emergencyGap) }]
        };
  }

  if (q.includes('predict') || q.includes('12') || q.includes('six') || q.includes('6') || q.includes('future') || q.includes('भविष्य')) {
    const endBal = twin.projectedBalance[Math.min(11, twin.projectedBalance.length - 1)];
    return isHi
      ? {
          text: `अगले 12 महीनों में आपका अनुमानित नेट वर्थ ${formatINR(endBal)} तक पहुँच सकता है (मासिक अधिशेष ${formatINR(m.monthlySurplus)})।`,
          cards: [{ label: '12-माह अनुमान', value: formatINR(endBal) }, { label: 'रनवे', value: `${m.runwayMonths.toFixed(2)} माह` }]
        }
      : {
          text: `Deterministic 12-Month Estimate: Starting from ${formatINR(m.totalBalance)} with ${formatINR(m.monthlySurplus)}/mo surplus, projected net worth reaches ${formatINR(endBal)}.`,
          cards: [{ label: '12-Mo Estimate', value: formatINR(endBal) }, { label: 'Monthly Surplus', value: formatINR(m.monthlySurplus) }]
        };
  }

  if (q.includes('health') || q.includes('score') || q.includes('स्कोर')) {
    return isHi
      ? {
          text: `आपका मनी हेल्थ स्कोर ${m.healthScore}/100 (${m.scoreLabel}) है। यह ${m.savingsRate.toFixed(1)}% बचत दर, ${m.runwayMonths.toFixed(1)} महीने के रनवे और ${m.debtToIncome.toFixed(1)}% ईएमआई अनुपात से बना है।`,
          cards: [{ label: 'हेल्थ स्कोर', value: `${m.healthScore}/100` }, { label: 'स्थिरता', value: m.stabilityLabel }]
        }
      : {
          text: `Your Money Health Score is ${m.healthScore}/100 (${m.scoreLabel}). It reflects your ${m.savingsRate.toFixed(1)}% savings rate, ${m.runwayMonths.toFixed(1)}-month runway, and ${m.debtToIncome.toFixed(1)}% debt-to-income ratio.`,
          cards: [{ label: 'Health Score', value: `${m.healthScore}/100` }, { label: 'Stability', value: m.stabilityLabel }]
        };
  }

  return isHi
    ? {
        text: `आपका मासिक अधिशेष ${formatINR(m.monthlySurplus)} है और कुल बचत ${formatINR(m.totalSavings)} (${m.runwayMonths.toFixed(1)} महीने रनवे) है।`,
        cards: [{ label: 'अधिशेष', value: formatINR(m.monthlySurplus) }, { label: 'हेल्थ स्कोर', value: `${m.healthScore}/100` }]
      }
    : {
        text: `You save ${formatINR(m.monthlySurplus)}/mo (${m.savingsRate.toFixed(1)}%) with ${formatINR(m.totalSavings)} in liquid savings and a ${m.healthScore}/100 Money Health Score.`,
        cards: [{ label: 'Surplus', value: formatINR(m.monthlySurplus) }, { label: 'Health Score', value: `${m.healthScore}/100` }]
      };
}

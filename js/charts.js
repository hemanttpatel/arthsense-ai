// =========================================================================
// ArthSense AI — Chart.js Registry & Theme-Aware Shared Options
// =========================================================================

let charts = {};

function destroyCharts() {
  Object.values(charts).forEach(c => {
    try {
      c.destroy();
    } catch (e) {}
  });
  charts = {};
}

function isLightMode() {
  return document.documentElement.classList.contains('light');
}

function formatAxisINR(v) {
  const abs = Math.abs(v);
  const sign = v < 0 ? '-' : '';
  if (abs >= 100000) return sign + '₹' + (abs / 100000).toFixed(1) + 'L';
  return sign + '₹' + (abs / 1000).toFixed(0) + 'k';
}

function baseChartOptions(isCurrency = true) {
  const light = isLightMode();
  const legendColor = light ? '#334155' : '#CBD5E1';
  const tickColor = light ? '#64748B' : '#94A3B8';
  const gridColor = light ? 'rgba(15, 23, 42, 0.08)' : 'rgba(148, 163, 184, 0.08)';

  return {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: {
        labels: {
          color: legendColor,
          font: { family: 'Inter', size: 11 },
          boxWidth: 12
        }
      },
      tooltip: {
        backgroundColor: light ? '#FFFFFF' : '#0F172A',
        borderColor: light ? 'rgba(37, 99, 235, 0.35)' : 'rgba(59, 130, 246, 0.35)',
        borderWidth: 1,
        titleColor: light ? '#0F172A' : '#F8FAFC',
        bodyColor: light ? '#334155' : '#CBD5E1',
        padding: 10,
        callbacks: isCurrency
          ? {
              label: ctx => {
                const val = ctx.parsed?.y ?? ctx.parsed;
                const name = ctx.dataset?.label || ctx.label || '';
                return `${name}: ${formatINR(val)}`;
              }
            }
          : {}
      }
    },
    scales: {
      x: {
        grid: { color: gridColor },
        ticks: { color: tickColor, font: { size: 11 } }
      },
      y: {
        grid: { color: gridColor },
        ticks: {
          color: tickColor,
          font: { size: 11 },
          callback: v => (isCurrency ? formatAxisINR(v) : v)
        }
      }
    }
  };
}

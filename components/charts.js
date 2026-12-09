/**
 * Chart.js Wrapper Components
 * Provides consistent chart configurations and helpers
 */

// Chart.js is loaded via CDN as global `Chart`
const Chart = window.Chart;

// Default color palette
const CHART_COLORS = {
  primary: '#0EA5E9',
  success: '#22C55E',
  warning: '#F59E0B',
  danger: '#EF4444',
  purple: '#A855F7',
  pink: '#EC4899',
  cyan: '#06B6D4',
  indigo: '#6366F1',
  orange: '#F97316',
  teal: '#14B8A6'
};

const CHART_COLOR_ARRAY = Object.values(CHART_COLORS);

/**
 * Generate gradient for chart datasets
 * @param {CanvasRenderingContext2D} ctx - Canvas context
 * @param {string} color - Base color
 * @returns {CanvasGradient} Gradient
 */
function createGradient(ctx, color) {
  const gradient = ctx.createLinearGradient(0, 0, 0, 300);
  gradient.addColorStop(0, hexToRgba(color, 0.4));
  gradient.addColorStop(1, hexToRgba(color, 0.05));
  return gradient;
}

/**
 * Convert hex to rgba
 * @private
 */
function hexToRgba(hex, alpha) {
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

/**
 * Get text color based on theme
 */
function getTextColor() {
  return getComputedStyle(document.documentElement).getPropertyValue('--text-secondary').trim() || '#64748B';
}

/**
 * Get grid color based on theme
 */
function getGridColor() {
  return getComputedStyle(document.documentElement).getPropertyValue('--border').trim() || '#E2E8F0';
}

/**
 * Get surface color based on theme
 */
function getSurfaceColor() {
  return getComputedStyle(document.documentElement).getPropertyValue('--surface').trim() || '#FFFFFF';
}

function updateThemeDefaults() {
  const text = getTextColor();
  const surface = getSurfaceColor();
  const border = getGridColor();
  defaultOptions.plugins.legend.labels.color = text;
  defaultOptions.plugins.tooltip.backgroundColor = surface;
  defaultOptions.plugins.tooltip.titleColor =
    getComputedStyle(document.documentElement).getPropertyValue('--text').trim() || '#0F172A';
  defaultOptions.plugins.tooltip.bodyColor = text;
  defaultOptions.plugins.tooltip.borderColor = border;
  defaultOptions.scales.x.ticks.color = text;
  defaultOptions.scales.y.ticks.color = text;
  defaultOptions.scales.y.grid.color = border;
  if (Chart) Chart.defaults.color = text;
}

/**
 * Check if reduced motion is preferred
 */
function prefersReducedMotion() {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/**
 * Default chart options
 */
const defaultOptions = {
  responsive: true,
  maintainAspectRatio: false,
  animation: {
    duration: prefersReducedMotion() ? 0 : 700,
    easing: 'easeOutQuart'
  },
  interaction: {
    mode: 'index',
    intersect: false
  },
  plugins: {
    legend: {
      display: true,
      position: 'bottom',
      labels: {
        font: {
          family: 'Work Sans',
          size: 11
        },
        color: getTextColor(),
        padding: 16,
        usePointStyle: true,
        pointStyle: 'circle'
      }
    },
    tooltip: {
      backgroundColor: getSurfaceColor(),
      titleColor: getComputedStyle(document.documentElement).getPropertyValue('--text').trim() || '#0F172A',
      bodyColor: getTextColor(),
      borderColor: getGridColor(),
      borderWidth: 1,
      padding: 12,
      cornerRadius: 8,
      displayColors: true,
      titleFont: { family: 'Outfit', weight: '600', size: 13 },
      bodyFont: { family: 'Work Sans', size: 12 }
    }
  },
  scales: {
    x: {
      grid: {
        display: false,
        drawBorder: false
      },
      ticks: {
        font: { family: 'Work Sans', size: 11 },
        color: getTextColor(),
        maxTicksLimit: 12
      }
    },
    y: {
      grid: {
        color: getGridColor(),
        drawBorder: false
      },
      ticks: {
        font: { family: 'Work Sans', size: 11 },
        color: getTextColor(),
        callback: function(value) {
          if (value >= 1000000) return (value / 1000000).toFixed(1) + 'M';
          if (value >= 1000) return (value / 1000).toFixed(1) + 'K';
          return value;
        }
      }
    }
  }
};

/**
 * Charts module
 */
export const Charts = {
  /** Store chart instances by canvas element */
  _instances: new Map(),

  /** Default options */
  defaults: defaultOptions,

  /**
   * Initialize Chart.js defaults
   */
  init() {
    if (!Chart) {
      console.error('Chart.js not loaded');
      return;
    }

    updateThemeDefaults();
    // Set global defaults
    Chart.defaults.font.family = 'Work Sans';
    Chart.defaults.animation.duration = prefersReducedMotion() ? 0 : 700;

    // Register custom plugins if needed
    this._registerPlugins();
  },

  refreshTheme() {
    updateThemeDefaults();
  },

  /**
   * Register custom plugins
   * @private
   */
  _registerPlugins() {
    // Plugin for drawing goal markers on line charts
    Chart.register({
      id: 'goalLine',
      afterDraw: (chart) => {
        if (!chart.options.plugins?.goalLine) return;
        const { ctx, scales } = chart;
        const goalLine = chart.options.plugins.goalLine;
        if (!scales.y) return;

        const y = scales.y.getPixelForValue(goalLine.value);
        ctx.save();
        ctx.strokeStyle = goalLine.color || CHART_COLORS.warning;
        ctx.lineWidth = 2;
        ctx.setLineDash([5, 5]);
        ctx.beginPath();
        ctx.moveTo(scales.x.left, y);
        ctx.lineTo(scales.x.right, y);
        ctx.stroke();
        ctx.restore();
      }
    });
  },

  /**
   * Create or update a doughnut/pie chart
   * @param {HTMLCanvasElement} canvas - Canvas element
   * @param {object} data - Chart data { labels, datasets }
   * @param {object} options - Additional options
   * @returns {Chart} Chart instance
   */
  doughnut(canvas, data, options = {}) {
    this._destroy(canvas);

    const ctx = canvas.getContext('2d');

    // Add gradients to datasets
    const datasets = data.datasets.map((ds, i) => ({
      ...ds,
      backgroundColor: ds.backgroundColor || CHART_COLOR_ARRAY.slice(0, data.labels.length),
      borderColor: ds.borderColor || getSurfaceColor(),
      borderWidth: 2,
      hoverOffset: 4
    }));

    const chart = new Chart(ctx, {
      type: 'doughnut',
      data: { labels: data.labels, datasets },
      options: {
        ...this.defaults,
        cutout: '65%',
        plugins: {
          ...this.defaults.plugins,
          legend: {
            ...this.defaults.plugins.legend,
            position: 'right',
            labels: {
              ...this.defaults.plugins.legend.labels,
              generateLabels: (chart) => {
                const data = chart.data;
                if (data.labels.length && data.datasets.length) {
                  const meta = chart.getDatasetMeta(0);
                  return data.labels.map((label, i) => {
                    const value = data.datasets[0].data[i];
                    const total = data.datasets[0].data.reduce((a, b) => a + b, 0);
                    const percentage = total > 0 ? ((value / total) * 100).toFixed(1) : 0;
                    return {
                      text: `${label}: ${percentage}%`,
                      fillStyle: meta.data[i]?.options?.backgroundColor || CHART_COLOR_ARRAY[i % CHART_COLOR_ARRAY.length],
                      strokeStyle: getSurfaceColor(),
                      lineWidth: 2,
                      hidden: false,
                      index: i
                    };
                  });
                }
                return [];
              }
            }
          },
          tooltip: {
            ...this.defaults.plugins.tooltip,
            callbacks: {
              label: (context) => {
                const value = context.raw;
                const total = context.chart.data.datasets[0].data.reduce((a, b) => a + b, 0);
                const percentage = total > 0 ? ((value / total) * 100).toFixed(1) : 0;
                return `${context.label}: ${window.fmt?.currency?.(value) || value} (${percentage}%)`;
              }
            }
          }
        }
      }
    });

    this._instances.set(canvas, chart);
    return chart;
  },

  /**
   * Create or update a bar chart
   * @param {HTMLCanvasElement} canvas - Canvas element
   * @param {object} data - Chart data
   * @param {object} options - Additional options
   * @returns {Chart} Chart instance
   */
  bar(canvas, data, options = {}) {
    this._destroy(canvas);

    const ctx = canvas.getContext('2d');

    const datasets = data.datasets.map((ds, i) => ({
      ...ds,
      backgroundColor: ds.backgroundColor || createGradient(ctx, CHART_COLOR_ARRAY[i % CHART_COLOR_ARRAY.length]),
      borderColor: ds.borderColor || CHART_COLOR_ARRAY[i % CHART_COLOR_ARRAY.length],
      borderWidth: 0,
      borderRadius: 6,
      borderSkipped: false,
      maxBarThickness: 40
    }));

    const chart = new Chart(ctx, {
      type: 'bar',
      data: { labels: data.labels, datasets },
      options: {
        ...this.defaults,
        plugins: {
          ...this.defaults.plugins,
          legend: data.datasets.length > 1 ? this.defaults.plugins.legend : { display: false }
        },
        scales: {
          ...this.defaults.scales,
          y: {
            ...this.defaults.scales.y,
            beginAtZero: true,
            ...options.scales?.y
          }
        }
      }
    });

    this._instances.set(canvas, chart);
    return chart;
  },

  /**
   * Create or update a line chart
   * @param {HTMLCanvasElement} canvas - Canvas element
   * @param {object} data - Chart data
   * @param {object} options - Additional options
   * @returns {Chart} Chart instance
   */
  line(canvas, data, options = {}) {
    this._destroy(canvas);

    const ctx = canvas.getContext('2d');

    const datasets = data.datasets.map((ds, i) => ({
      ...ds,
      backgroundColor: ds.backgroundColor || createGradient(ctx, CHART_COLOR_ARRAY[i % CHART_COLOR_ARRAY.length]),
      borderColor: ds.borderColor || CHART_COLOR_ARRAY[i % CHART_COLOR_ARRAY.length],
      borderWidth: 2,
      fill: true,
      tension: 0.3,
      pointRadius: 0,
      pointHoverRadius: 6,
      pointBackgroundColor: CHART_COLOR_ARRAY[i % CHART_COLOR_ARRAY.length],
      pointBorderColor: getSurfaceColor(),
      pointBorderWidth: 2
    }));

    const chart = new Chart(ctx, {
      type: 'line',
      data: { labels: data.labels, datasets },
      options: {
        ...this.defaults,
        plugins: {
          ...this.defaults.plugins,
          legend: data.datasets.length > 1 ? this.defaults.plugins.legend : { display: false },
          ...options.plugins
        },
        scales: {
          ...this.defaults.scales,
          y: {
            ...this.defaults.scales.y,
            ...options.scales?.y
          }
        }
      }
    });

    this._instances.set(canvas, chart);
    return chart;
  },

  /**
   * Create a stacked bar chart for member comparison
   * @param {HTMLCanvasElement} canvas - Canvas element
   * @param {object} data - Chart data
   * @param {object} options - Additional options
   * @returns {Chart} Chart instance
   */
  stackedBar(canvas, data, options = {}) {
    this._destroy(canvas);

    const ctx = canvas.getContext('2d');

    const datasets = data.datasets.map((ds, i) => ({
      ...ds,
      backgroundColor: ds.backgroundColor || CHART_COLOR_ARRAY[i % CHART_COLOR_ARRAY.length],
      borderColor: ds.borderColor || CHART_COLOR_ARRAY[i % CHART_COLOR_ARRAY.length],
      borderWidth: 0,
      borderRadius: 6
    }));

    const chart = new Chart(ctx, {
      type: 'bar',
      data: { labels: data.labels, datasets },
      options: {
        ...this.defaults,
        plugins: {
          ...this.defaults.plugins,
          tooltip: {
            ...this.defaults.plugins.tooltip,
            mode: 'index',
            intersect: false
          }
        },
        scales: {
          ...this.defaults.scales,
          x: {
            ...this.defaults.scales.x,
            stacked: true
          },
          y: {
            ...this.defaults.scales.y,
            stacked: true,
            beginAtZero: true
          }
        }
      }
    });

    this._instances.set(canvas, chart);
    return chart;
  },

  /**
   * Create a horizontal bar chart for budgets
   * @param {HTMLCanvasElement} canvas - Canvas element
   * @param {object} data - Chart data
   * @param {object} options - Additional options
   * @returns {Chart} Chart instance
   */
  horizontalBar(canvas, data, options = {}) {
    this._destroy(canvas);

    const ctx = canvas.getContext('2d');

    const datasets = data.datasets.map((ds, i) => ({
      ...ds,
      backgroundColor: ds.backgroundColor || CHART_COLOR_ARRAY[i % CHART_COLOR_ARRAY.length],
      borderColor: ds.borderColor || CHART_COLOR_ARRAY[i % CHART_COLOR_ARRAY.length],
      borderWidth: 0,
      borderRadius: 6
    }));

    const chart = new Chart(ctx, {
      type: 'bar',
      data: { labels: data.labels, datasets },
      options: {
        ...this.defaults,
        indexAxis: 'y',
        plugins: {
          ...this.defaults.plugins,
          legend: { display: false }
        },
        scales: {
          ...this.defaults.scales,
          x: {
            ...this.defaults.scales.x,
            beginAtZero: true
          },
          y: {
            ...this.defaults.scales.y,
            grid: { display: false }
          }
        }
      }
    });

    this._instances.set(canvas, chart);
    return chart;
  },

  /**
   * Destroy chart instance for canvas
   * @param {HTMLCanvasElement} canvas - Canvas element
   */
  destroy(canvas) {
    this._destroy(canvas);
  },

  /**
   * Destroy chart instance
   * @private
   */
  _destroy(canvas) {
    const chart = this._instances.get(canvas);
    if (chart) {
      chart.destroy();
      this._instances.delete(canvas);
    }
  },

  /**
   * Destroy all charts
   */
  destroyAll() {
    this._instances.forEach((chart, canvas) => {
      chart.destroy();
    });
    this._instances = new Map();
  },

  /**
   * Resize all charts
   */
  resizeAll() {
    this._instances.forEach((chart, canvas) => {
      if (!canvas.isConnected) {
        this._instances.delete(canvas);
        return;
      }

      chart.resize();
    });
  },

  /**
   * Update chart data
   * @param {HTMLCanvasElement} canvas - Canvas element
   * @param {object} data - New data
   */
  updateData(canvas, data) {
    const chart = this._instances.get(canvas);
    if (chart) {
      chart.data = data;
      chart.update('active');
    }
  },

  /**
   * Get chart instance for canvas
   * @param {HTMLCanvasElement} canvas - Canvas element
   * @returns {Chart|null} Chart instance
   */
  getChart(canvas) {
    return this._instances.get(canvas) || null;
  },

  /**
   * Generate color for category
   * @param {string} categoryId - Category ID
   * @returns {string} Color
   */
  getCategoryColor(categoryId) {
    // Simple hash-based color assignment
    let hash = 0;
    for (let i = 0; i < categoryId.length; i++) {
      hash = categoryId.charCodeAt(i) + ((hash << 5) - hash);
    }
    return CHART_COLOR_ARRAY[Math.abs(hash) % CHART_COLOR_ARRAY.length];
  },

  /**
   * Format tooltip for currency
   * @param {string} currency - Currency code
   * @returns {Function} Tooltip callback
   */
  currencyTooltip(currency = 'USD') {
    return function(context) {
      const value = context.raw;
      return window.fmt?.currency?.(value, currency) || value;
    };
  }
};

// Make Charts available globally
window.Charts = Charts;
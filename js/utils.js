/* StockFlow – shared utilities */
(function (SF) {
  'use strict';

  const currency = new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD'
  });

  const dateFmt = new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric'
  });

  const dateTimeFmt = new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit'
  });

  function formatCurrency(cents) {
    const value = Number.isFinite(cents) ? cents : 0;
    return currency.format(value / 100);
  }

  function parseDate(iso) {
    const date = new Date(iso);
    return Number.isNaN(date.getTime()) ? null : date;
  }

  function formatDate(iso) {
    const date = parseDate(iso);
    return date ? dateFmt.format(date) : '—';
  }

  function formatDateTime(iso) {
    const date = parseDate(iso);
    return date ? dateTimeFmt.format(date) : '—';
  }

  function formatRelative(iso) {
    const date = parseDate(iso);
    if (!date) return '—';
    const seconds = Math.round((Date.now() - date.getTime()) / 1000);
    if (seconds < 60) return 'just now';
    const minutes = Math.round(seconds / 60);
    if (minutes < 60) return minutes + 'm ago';
    const hours = Math.round(minutes / 60);
    if (hours < 24) return hours + 'h ago';
    const days = Math.round(hours / 24);
    if (days < 30) return days + 'd ago';
    return formatDate(iso);
  }

  function escapeHtml(value) {
    return String(value == null ? '' : value).replace(/[&<>"']/g, function (ch) {
      switch (ch) {
        case '&': return '&amp;';
        case '<': return '&lt;';
        case '>': return '&gt;';
        case '"': return '&quot;';
        case "'": return '&#39;';
        default: return ch;
      }
    });
  }

  function uid(prefix) {
    const random =
      typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? crypto.randomUUID()
        : Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 10);
    return (prefix || 'id') + '-' + random;
  }

  function debounce(fn, wait) {
    let timer = null;
    return function () {
      const args = arguments;
      const ctx = this;
      clearTimeout(timer);
      timer = setTimeout(function () {
        fn.apply(ctx, args);
      }, wait);
    };
  }

  function toCents(value) {
    if (value === '' || value == null) return NaN;
    const number = typeof value === 'number' ? value : Number.parseFloat(String(value).replace(/[^0-9.\-]/g, ''));
    return Number.isFinite(number) ? Math.round(number * 100) : NaN;
  }

  function parseInteger(value) {
    if (value === '' || value == null) return NaN;
    const number = typeof value === 'number' ? value : Number.parseInt(String(value).trim(), 10);
    return Number.isInteger(number) ? number : NaN;
  }

  function titleCase(value) {
    return String(value || '')
      .replace(/[-_]+/g, ' ')
      .replace(/\b\w/g, function (ch) { return ch.toUpperCase(); });
  }

  function plural(count, singular, pluralWord) {
    return count + ' ' + (count === 1 ? singular : (pluralWord || singular + 's'));
  }

  SF.utils = {
    formatCurrency: formatCurrency,
    formatDate: formatDate,
    formatDateTime: formatDateTime,
    formatRelative: formatRelative,
    escapeHtml: escapeHtml,
    uid: uid,
    debounce: debounce,
    toCents: toCents,
    parseInteger: parseInteger,
    titleCase: titleCase,
    plural: plural
  };
})(window.SF = window.SF || {});

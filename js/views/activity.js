/* StockFlow – Activity log view */
(function (SF) {
  'use strict';

  const esc = SF.utils.escapeHtml;

  function listHtml() {
    const feed = SF.state.activityFeed();

    if (!feed.length) {
      return SF.ui.emptyState(
        'No activity yet',
        'Product edits, stock adjustments, orders, status changes and cancellations will all be recorded here.',
        ''
      );
    }

    const rows = feed.map(function (entry) {
      return (
        '<li class="activity-item">' +
          '<div class="activity-marker type-' + esc(entry.type) + '" aria-hidden="true"></div>' +
          '<div class="activity-main">' +
            '<div class="activity-desc">' + esc(entry.description) + '</div>' +
            '<div class="cell-sub">' + SF.utils.formatDateTime(entry.at) + ' · ' + SF.utils.formatRelative(entry.at) + '</div>' +
          '</div>' +
          '<div class="activity-type">' + SF.ui.activityBadge(entry.type) + '</div>' +
        '</li>'
      );
    }).join('');

    return '<ul class="activity-list">' + rows + '</ul>';
  }

  function render(container) {
    const count = SF.state.activity.length;

    container.innerHTML =
      '<div class="page-head">' +
        '<div><h1>Activity</h1><p class="page-sub">One audit trail for every product, stock and order event.</p></div>' +
      '</div>' +
      '<section class="panel">' +
        '<div class="panel-head panel-head-pad"><h2>Recent activity</h2><span class="panel-note">' + count + ' entr' + (count === 1 ? 'y' : 'ies') + ' · newest first</span></div>' +
        '<div class="activity-wrap">' + listHtml() + '</div>' +
      '</section>';
  }

  SF.views = SF.views || {};
  SF.views.activity = { render: render };
})(window.SF = window.SF || {});

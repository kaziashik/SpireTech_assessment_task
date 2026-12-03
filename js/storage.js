/* StockFlow – LocalStorage wrapper */
(function (SF) {
  'use strict';

  const KEYS = {
    products: 'sf_products',
    orders: 'sf_orders',
    adjustments: 'sf_adjustments',
    activity: 'sf_activity',
    orderSeq: 'sf_order_seq',
    schema: 'sf_schema_version',
    theme: 'sf_theme'
  };

  const SCHEMA_VERSION = 1;

  function read(key, fallback) {
    try {
      const raw = window.localStorage.getItem(key);
      if (raw == null) return fallback;
      return JSON.parse(raw);
    } catch (error) {
      return fallback;
    }
  }

  function write(key, value) {
    try {
      window.localStorage.setItem(key, JSON.stringify(value));
      return true;
    } catch (error) {
      return false;
    }
  }

  function remove(key) {
    try {
      window.localStorage.removeItem(key);
      return true;
    } catch (error) {
      return false;
    }
  }

  SF.storage = {
    KEYS: KEYS,
    SCHEMA_VERSION: SCHEMA_VERSION,
    read: read,
    write: write,
    remove: remove
  };
})(window.SF = window.SF || {});

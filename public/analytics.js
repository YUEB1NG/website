/* Umami integration; disabled until the reviewed deployment is configured.
 * No runtime dependency on the development environment or assistant.
 */
(() => {
  'use strict';
  const allowedPaths = new Set(['/', '/share', '/share/', '/404.html', '/500.html']);
  function excluded() {
    if (navigator.doNotTrack === '1' || window.doNotTrack === '1' || navigator.globalPrivacyControl === true) return true;
    try { return localStorage.getItem('umami.disabled') === '1'; } catch { return true; }
  }
  // Never transmit search/hash fragments, unknown paths, or full referral URLs.
  window.yueb1ngBeforeAnalytics = (type, payload) => {
    if (excluded() || type !== 'event' || payload.name || payload.id || payload.data) return false;
    const page = document.documentElement.dataset.analyticsPage;
    return {
      website: payload.website,
      hostname: location.hostname,
      screen: payload.screen,
      language: payload.language,
      title: 'YUEB1NG',
      url: page || (allowedPaths.has(location.pathname) ? location.pathname : '/404.html'),
      referrer: ''
    };
  };
  async function init() {
    if (excluded()) return;
    try {
      const response = await fetch('/analytics-config.json', {
        cache: 'no-store', credentials: 'omit', signal: AbortSignal.timeout(4000)
      });
      if (!response.ok) return;
      const config = await response.json();
      if (config.enabled !== true ||
          !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(config.websiteId) ||
          !Array.isArray(config.domains) || !config.domains.includes(location.hostname)) return;
      const url = new URL(config.scriptUrl, location.origin);
      if (url.protocol !== 'https:' || url.username || url.password || url.search || url.hash) return;
      if (document.getElementById('umami-tracker')) return;
      const script = document.createElement('script');
      script.id = 'umami-tracker'; script.src = url.href;
      script.async = true; script.defer = true; script.referrerPolicy = 'no-referrer';
      script.dataset.websiteId = config.websiteId;
      script.dataset.domains = config.domains.join(',');
      script.dataset.excludeSearch = 'true'; script.dataset.excludeHash = 'true';
      script.dataset.doNotTrack = 'true'; script.dataset.beforeSend = 'yueb1ngBeforeAnalytics';
      document.head.append(script);
    } catch { /* Analytics must never hold up the scene or recovery controls. */ }
  }
  void init();
})();

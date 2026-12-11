const chromium = require('@sparticuz/chromium');
(async () => {
  try { console.log('PATH', await chromium.executablePath()); }
  catch (e) { console.log('ERR', e.message); }
})();

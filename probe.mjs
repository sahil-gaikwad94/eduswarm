import chromium from '@sparticuz/chromium';
const p = await chromium.executablePath().catch((e) => 'ERR ' + e.message);
console.log('PATH', p);

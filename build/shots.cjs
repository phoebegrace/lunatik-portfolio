// Takes the poster picture for each site, and the portfolio's touch icon.
const { chromium } = require('playwright');
const serve = require('./serve.cjs'), path = require('path'), root = path.join(__dirname, '../docs');
(async () => { const s = await serve(root), b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'] });
  for (const id of (process.argv.length > 2 ? process.argv.slice(2) : ['hotel', 'antique', 'burgers', 'dental', 'atelier', 'serpentarium', 'plumbing'])) { const p = await b.newPage({ viewport: { width: 1440, height: 900 } }); await p.goto(s.url + 'sites/' + id + '/index.html'); await p.waitForTimeout(id === 'hotel' ? 6500 : 3500); await p.screenshot({ path: `${root}/shots/${id}.jpg`, type: 'jpeg', quality: 82 }); await p.close(); console.log('shot', id); }
  const p = await b.newPage({ viewport: { width: 180, height: 180 } }); await p.goto(s.url + 'favicon.svg'); await p.screenshot({ path: root + '/apple-touch-icon.png' }); await b.close(); s.close(); })();

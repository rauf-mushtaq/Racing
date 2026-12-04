// The way from the web version to the Unreal one: the UNREAL ENGINE item in the menu, and the page it opens (unreal.html), which offers the
// one-click file for a Windows PC (unreal/SunsetCity.bat, which sets up Epic's City Sample with Sunset City's plugin on top). Checks that the
// menu item looks like the others and opens the page, that the download is there and is that file, that the page says what it needs and that
// it has not been run yet, that the page asks nothing of any other site, and the way back.
import { check, open, finish } from './lib.mjs';

try {
  const { page: P, logs, external } = await open({ w: 1180, h: 820, touch: true, debug: false });      // (an iPad held sideways)

  console.log('the menu item');
  const link = P.locator('a.mbtn[href="unreal.html"]');
  check('the menu has an UNREAL ENGINE item', await link.count() === 1 && /UNREAL ENGINE/.test(await link.textContent()));
  const look = await P.evaluate(() => {
    const a = document.querySelector('a.mbtn[href="unreal.html"]'), b = document.querySelector('button.mbtn[data-m="controls"]'), ra = a.getBoundingClientRect(), rb = b.getBoundingClientRect(), ca = getComputedStyle(a), cb = getComputedStyle(b);
    return { w: [ra.width, rb.width], h: [ra.height, rb.height], left: [ra.left, rb.left], font: [ca.fontSize + ' ' + ca.fontWeight, cb.fontSize + ' ' + cb.fontWeight], color: [ca.color, cb.color], line: ca.textDecorationLine, below: ra.top >= rb.bottom - 1, onScreen: ra.bottom <= innerHeight + 1 };
  });
  check('it looks like the other items (same size, place, font and colour, no underline) and is on the screen below them',
    Math.abs(look.w[0] - look.w[1]) < 1.5 && Math.abs(look.h[0] - look.h[1]) < 1.5 && Math.abs(look.left[0] - look.left[1]) < 1.5 && look.font[0] === look.font[1] && look.color[0] === look.color[1] && look.line === 'none' && look.below && look.onScreen, JSON.stringify(look));
  await Promise.all([P.waitForURL(/unreal\.html$/, { timeout: 120000 }), link.click()]);
  check('it opens the Unreal page', /unreal\.html$/.test(P.url()) && /Unreal/.test(await P.title()), P.url());

  console.log('the page');
  check('the page asks nothing of any other site', external.length === 0, external.slice(0, 3).join(', '));
  check('it does not scroll sideways', await P.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1));
  const text = await P.evaluate(() => document.body.innerText);
  check('it says it is built on City Sample, what the PC needs, and that it has not been run yet',
    /City Sample/.test(text) && /RTX 40 or 50/.test(text) && /250 GB/.test(text) && /has not been built or run yet/.test(text), text.slice(0, 200));
  const dl = await P.evaluate(async () => {
    const a = document.getElementById('getwin'); if (!a) return null;
    const r = await fetch(a.href), t = await r.text();
    return { href: a.getAttribute('href'), download: a.getAttribute('download'), status: r.status, start: t.slice(0, 9), crlf: /\r\n/.test(t) && !/[^\r]\n/.test(t), fetchesTheScript: t.includes('raw.githubusercontent.com/rauf-mushtaq/sunset.city/%SC_REF%/unreal/tools/SunsetCity.ps1') };
  });
  check('a Download for Windows button for the one-click file, which is there (unreal/SunsetCity.bat), is that file (Windows line ends) and fetches the script',
    !!dl && dl.href === 'unreal/SunsetCity.bat' && dl.download === 'SunsetCity.bat' && dl.status === 200 && dl.start === '@echo off' && dl.crlf && dl.fetchesTheScript, JSON.stringify(dl));
  const files = await P.evaluate(async () => {
    const list = (await (await fetch('unreal/Plugins/SunsetCityGame/files.txt')).text()).split(/\r?\n/).map(s => s.trim()).filter(s => s && !s.startsWith('#'));
    const got = await Promise.all(list.map(async f => (await fetch('unreal/Plugins/SunsetCityGame/' + f)).status));
    const ps1 = await fetch('unreal/tools/SunsetCity.ps1');
    return { n: list.length, missing: list.filter((f, i) => got[i] !== 200), ps1: ps1.status, ascii: !/[^\x00-\x7f]/.test(await ps1.text()) };
  });
  check('the script the file fetches is there and plain ASCII, and every file of the plugin it downloads is there', files.ps1 === 200 && files.ascii && files.n >= 10 && files.missing.length === 0, JSON.stringify(files));

  console.log('and back');
  await Promise.all([P.waitForURL(u => /index\.html$/.test(u.pathname), { timeout: 120000 }), P.click('a[href="index.html"]')]);
  await P.waitForSelector('button[data-m="free"]', { state: 'visible', timeout: 240000 });
  check('"Back to the web version" returns to the game', true);
  check('no script errors', logs.length === 0, logs.slice(0, 3).join(' | '));
} catch (e) { console.error(e); const { check: c } = await import('./lib.mjs'); c('test ran to the end', false, String(e && e.message)); }
await finish();

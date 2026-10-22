const assert = require('node:assert/strict');
const { aggregate, sheet, safeImage } = require('../web/monthly-creatives.js');
const accounts = new Map([['act_1', {account_name: 'Empresa <A>'}], ['2', {account_name: 'Empresa B'}]]);
const ad = {ad_account_id: '1', ad_id: 'a', ad_name: 'Mesmo nome', impressions: '10', date_start: '2026-09-01', image_url: '/image.png'};
const rows = [ad, {...ad}, {...ad, date_start: '2026-09-02'}, {...ad, ad_id: 'b'},
  {...ad, ad_account_id: '2'}, {...ad, ad_id: 'zero', impressions: '0'},
  {...ad, date_start: '2026-10-01', ad_id: 'next'}, {...ad, ad_id: ''}];
const out = aggregate(rows, '2026-09', '', accounts);
assert.equal(out.count, 3, 'unique IDs per account, not name, image or daily rows');
assert.equal(out.groups.length, 2);
assert.equal(out.groups[0].ads[0].days, 2);
assert.equal(out.omitted, 1);
assert.equal(aggregate(rows, '2026-09', 'act_1', accounts).count, 2);
assert.equal(aggregate(rows, '2026-08', '', accounts).count, 0);
assert.equal(aggregate(rows, 'invalid').count, 0);
assert.equal(aggregate([{...ad, date_start: '2024-02-29'}], '2024-02').count, 1);
assert.equal(aggregate([{...ad, ad_id: 'paused', status: 'PAUSED'}], '2026-09').count, 1);
assert.ok(sheet(out, '2026-09').includes('Empresa &lt;A&gt;'));
assert.ok(!sheet(out, '2026-09').includes('Empresa <A>'));
assert.equal(safeImage('javascript:alert(1)', 'http://localhost/'), '');
assert.equal(safeImage('/image.png', 'http://localhost/web/'), 'http://localhost/image.png');
console.log('Monthly report: deduplication, month boundaries, scope, delivery, escaping and URL checks passed.');

const assert = require('node:assert/strict');
const { build, change } = require('../web/executive-report.js');

const base = {
  accountLabel: '<script>alert(1)</script>',
  periodLabel: 'September 2026',
  availableLabel: '30/09/2026',
  periodComplete: true,
  currentHasData: true,
  totals: { gastos: 110.2, resultados: 10, cpl: 11.02, impressions: 1000, clicks: 50, leads: 6, conversas: 4 },
  currentDelta: { spend: 0.1, results: 0.2, cpl: -0.17 },
  creativeCount: 1,
  narrative: { headline: 'Executive summary', intro: 'Facts', interpretation: 'Media results are leads and conversations.', highlights: ['Campaign highlight'], attention: ['Check the campaign'], actions: ['Review the next period'], campaignReviews: [] },
  narrativeSource: 'Gold data',
  daily: [{ date: '2026-09-01', spend: 110.2, results: 10, leads: 6, conversations: 4 }],
  accounts: [{ name: 'Example Account', spend: 110.2, results: 10 }],
  campaigns: [{ campaign_name: 'Campaign A', gastos: 110.2, resultados: 10, diagnosis: { label: 'With results' } }],
  ads: [{ ad_name: 'Ad A', campaign_name: 'Campaign A', gastos: 110.2, resultados: 10, image: 'https://example.invalid/private.jpg' }],
};

const html = build(base);
assert(html.includes('&lt;script&gt;'));
assert(!html.includes('<script>alert'));
assert(!html.includes('https://example.invalid'));
assert(!/<(?:script|link)[^>]+(?:src|href)=/.test(html));
assert(html.includes('<svg'));
assert.equal((html.match(/href="#(?:resumo|periodo|desempenho|contas|campanhas|funil|criativos|gestao)"/g) || []).length, 8);
assert.equal((html.match(/<section id="/g) || []).length, 8);
assert.equal((html.match(/data-view="(?:auto|desktop|mobile)"/g) || []).length, 3);
assert(html.includes("&#x1F4CA;"));
assert(html.includes('Relat&oacute;rio executivo Meta BI'));
assert(!/DDM Insights|Resumo Executivo Digital/.test(html));
assert(html.includes('--brand:#137f80'));
assert(html.includes('position:sticky'));
assert(html.includes('scroll-behavior:smooth'));
assert(html.includes('html.modo-mobile'));
assert(html.includes('meta-bi-report-view'));
assert(html.includes('Example Account'));
assert(html.includes('Campaign A'));
assert(html.includes('aria-label="Modo de visualiza&ccedil;&atilde;o"'));
assert(change(-0.17, true).includes('gain'));
assert(change(0.17, true).includes('risk'));
assert(change(0.17, false, true).includes('muted'));
assert(change(null).includes('Sem base comparativa'));
assert(change(0).includes('Sem varia&ccedil;&atilde;o'));

const empty = build({ ...base, currentHasData: false, daily: [], accounts: [], campaigns: [], ads: [], totals: {}, currentDelta: {} });
assert(!/NaN|Infinity/.test(empty));
assert(empty.includes('Sem dados di&aacute;rios'));
assert(empty.includes('Sem dados para exibir'));

const embedded = build({ ...base, ads: [{ image: 'data:image/png;base64,AAAA', ad_name: 'Safe image' }] });
assert(embedded.includes('src="data:image/png;base64,AAAA"'));
assert(!build({ ...base, ads: [{ image: 'data:image/svg+xml;base64,AAAA' }] }).includes('src="data:image/svg'));
new Function(html.split('<script>')[1].split('</script>')[0]);
console.log('Executive report: reference-style navigation, responsive modes, data sections, safe content, charts, print, and empty states passed.');

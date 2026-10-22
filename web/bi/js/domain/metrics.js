const safeDivide = (a, b) => b ? a / b : 0;

export function aggregate(rows, accountRows = []) {
  const spend = rows.reduce((sum, row) => sum + row.spend, 0);
  const impressions = rows.reduce((sum, row) => sum + row.impressions, 0);
  const reach = rows.reduce((sum, row) => sum + row.reach, 0);
  const clicks = rows.reduce((sum, row) => sum + row.clicks, 0);
  const leads = rows.reduce((sum, row) => sum + row.leads, 0);
  const conversations = rows.reduce((sum, row) => sum + row.conversations, 0);
  const results = leads + conversations;
  return { spend, impressions, reach, clicks, leads, conversations, results, cpl: safeDivide(spend, results), ctr: safeDivide(clicks, impressions), cpc: safeDivide(spend, clicks), frequency: safeDivide(impressions, reach), activeAccounts: new Set(accountRows.map((row) => row.ad_account_id)).size };
}

export function delta(current, previous) { return previous ? (current - previous) / previous : null; }

export function dailySeries(rows) {
  const byDate = new Map();
  rows.forEach((row) => {
    const item = byDate.get(row.date) || { date: row.date, spend: 0, impressions: 0, reach: 0, clicks: 0, results: 0, leads: 0, conversations: 0 };
    item.spend += row.spend; item.impressions += row.impressions; item.reach += row.reach; item.clicks += row.clicks; item.leads += row.leads; item.conversations += row.conversations; item.results += row.leads + row.conversations;
    byDate.set(row.date, item);
  });
  return [...byDate.values()].sort((a, b) => a.date.localeCompare(b.date)).map((row) => ({ ...row, cpl: safeDivide(row.spend, row.results), ctr: safeDivide(row.clicks, row.impressions), cpc: safeDivide(row.spend, row.clicks), frequency: safeDivide(row.impressions, row.reach) }));
}

export function campaignPerformance(rows) {
  const byCampaign = new Map();
  rows.forEach((row) => {
    const key = `${row.ad_account_id}|${row.campaign_id}|${row.campaign_name}`;
    const item = byCampaign.get(key) || { id: key, campaignId: row.campaign_id, accountId: row.ad_account_id, name: row.campaign_name || "Campanha sem nome", spend: 0, impressions: 0, reach: 0, clicks: 0, results: 0, leads: 0, conversations: 0 };
    item.spend += row.spend; item.impressions += row.impressions; item.reach += row.reach; item.clicks += row.clicks; item.leads += row.leads; item.conversations += row.conversations; item.results += row.leads + row.conversations;
    byCampaign.set(key, item);
  });
  return [...byCampaign.values()].map((row) => ({ ...row, cpl: safeDivide(row.spend, row.results), ctr: safeDivide(row.clicks, row.impressions), cpc: safeDivide(row.spend, row.clicks), frequency: safeDivide(row.impressions, row.reach) })).sort((a, b) => b.spend - a.spend);
}

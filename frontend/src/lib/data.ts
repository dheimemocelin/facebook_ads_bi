export type Raw = Record<string, string>;
export type AccountRules = {
  accounts: { name: string; ids?: string[]; aliases: string[] }[];
  hidden_ids?: string[];
  blocked_name_patterns?: string[];
  exclusive_ids_by_name?: Record<string, string[]>;
};
export type Metric = {
  id: string;
  name: string;
  account: string;
  date: string;
  campaignId: string;
  campaignName: string;
  adsetId: string;
  adsetName: string;
  adId: string;
  adName: string;
  image: string;
  age: string;
  spend: number;
  impressions: number;
  reach: number;
  clicks: number;
  leads: number;
  conversations: number;
  results: number;
};
export type Total = {
  spend: number;
  impressions: number;
  reach: number;
  clicks: number;
  leads: number;
  conversations: number;
  results: number;
  cpl: number;
  ctr: number;
  frequency: number;
};
export type Group = Total & {
  id: string;
  name: string;
  image?: string;
  campaignName?: string;
};
export type User = {
  username: string;
  role: "admin" | "manager" | "viewer";
  tabs?: string[];
  active?: boolean;
  builtin?: boolean;
};
export type Pipeline = {
  status?: string;
  last_success_at?: string;
  step?: string;
};
const base = "/data/gold/exports/";
const normalizeAccountName = (value: string) =>
  value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
export function canonicalAccountName(
  accountId: string,
  sourceNames: (string | undefined)[],
  accountRules: AccountRules,
) {
  const normalizedNames = sourceNames.filter(Boolean).map((name) => normalizeAccountName(name!));
  for (const rule of accountRules.accounts || []) {
    if (rule.ids?.includes(accountId)) return rule.name;
    const aliases = [rule.name, ...rule.aliases].map(normalizeAccountName);
    if (aliases.some((alias) => normalizedNames.some((name) => ` ${name} `.includes(` ${alias} `)))) {
      return rule.name;
    }
  }
  return sourceNames.find((name) => name?.trim())?.trim() || accountId;
}
export const number = (value: unknown) =>
  Number.isFinite(Number(value)) ? Number(value) : 0;
export const money = (v: number) =>
  v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
export const integer = (v: number) =>
  v.toLocaleString("pt-BR", { maximumFractionDigits: 0 });
export const percent = (v: number) =>
  (v * 100).toLocaleString("pt-BR", { maximumFractionDigits: 2 }) + "%";
export const day = (v: string) =>
  v
    ? new Date(v + "T12:00:00").toLocaleDateString("pt-BR", {
        day: "2-digit",
        month: "2-digit",
      })
    : "—";
export function parseCsv(text: string): Raw[] {
  let record: string[] = [];
  let value = "";
  let quoted = false;
  const rows: string[][] = [];
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') {
        value += '"';
        i++;
      } else if (c === '"') quoted = false;
      else value += c;
    } else if (c === '"') quoted = true;
    else if (c === ",") {
      record.push(value);
      value = "";
    } else if (c === "\n") {
      record.push(value.replace(/\r$/, ""));
      rows.push(record);
      record = [];
      value = "";
    } else value += c;
  }
  if (value || record.length) {
    record.push(value.replace(/\r$/, ""));
    rows.push(record);
  }
  const headers = (rows.shift() || []).map((h) =>
    h.replace(/^\uFEFF/, "").trim(),
  );
  return rows
    .filter((r) => r.some(Boolean))
    .map((r) => Object.fromEntries(headers.map((h, i) => [h, r[i] || ""])));
}
export async function api(path: string, body?: unknown) {
  const res = await fetch(path, {
    credentials: "same-origin",
    cache: "no-store",
    ...(body
      ? {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        }
      : {}),
  });
  if (res.status === 401) {
    location.replace(
      "/web/login.html?next=" +
        encodeURIComponent("/web/index.html" + location.hash),
    );
    throw new Error("Entre novamente para continuar.");
  }
  const data = await res.json().catch(() => ({ error: "O recurso está indisponível nesta instância do servidor." }));
  if (!res.ok)
    throw new Error(data.error || `Falha na solicitação (${res.status}).`);
  return data;
}
const cache = new Map<string, Promise<Raw[] | null>>();
export function csv(name: string, optional = false): Promise<Raw[] | null> {
  if (!cache.has(name)) {
    const pending = (async () => {
      const res = await fetch(base + name, {
        credentials: "same-origin",
        cache: "no-store",
      });
      if (res.status === 401) {
        location.replace("/web/login.html");
        throw new Error("Sessão expirada.");
      }
      if (!res.ok) {
        if (optional && res.status === 404) return null;
        throw new Error(
          `Não foi possível carregar ${name} (HTTP ${res.status}).`,
        );
      }
      return parseCsv(await res.text());
    })();
    cache.set(name, pending);
    pending.catch(() => cache.delete(name));
  }
  return cache.get(name)!;
}
function action(raw: string, type: string) {
  try {
    const list = JSON.parse(raw || "[]");
    return Array.isArray(list)
      ? list
          .filter((x) => x.action_type === type)
          .reduce((sum, x) => sum + number(x.value), 0)
      : 0;
  } catch {
    return 0;
  }
}
export function normalize(rows: Raw[]): Metric[] {
  return rows.map((r) => {
    const leads =
      r.leads !== undefined
        ? number(r.leads)
        : action(r.actions, "onsite_conversion.lead_grouped");
    const conversations =
      r.conversations !== undefined
        ? number(r.conversations)
        : action(r.actions, "onsite_conversion.total_messaging_connection") ||
          action(
            r.actions,
            "onsite_conversion.messaging_conversation_started_7d",
          );
    return {
      id: r.ad_id || r.campaign_id || "",
      name: r.ad_name || r.campaign_name || "Sem identificação",
      account: r.ad_account_id,
      date: r.date_start || r.date,
      campaignId: r.campaign_id,
      campaignName: r.campaign_name,
      adsetId: r.adset_id,
      adsetName: r.adset_name,
      adId: r.ad_id,
      adName: r.ad_name,
      image: r.image_url || r.image_url_meta || "",
      age: r.age || "Não classificado",
      spend: number(r.spend),
      impressions: number(r.impressions),
      reach: number(r.reach),
      clicks:
        r.clicks !== undefined
          ? number(r.clicks)
          : action(r.actions, "link_click"),
      leads,
      conversations,
      results: leads + conversations,
    };
  });
}
export function aggregate(rows: Metric[]): Total {
  const sum = {
    spend: 0,
    impressions: 0,
    reach: 0,
    clicks: 0,
    leads: 0,
    conversations: 0,
    results: 0,
  };
  for (const r of rows)
    for (const k of Object.keys(sum) as (keyof typeof sum)[]) sum[k] += r[k];
  return {
    ...sum,
    cpl: sum.results ? sum.spend / sum.results : 0,
    ctr: sum.impressions ? sum.clicks / sum.impressions : 0,
    frequency: sum.reach ? sum.impressions / sum.reach : 0,
  };
}
export function group(
  rows: Metric[],
  level: "campaign" | "adset" | "ad" | "age" | "account",
  names: Map<string, string> = new Map(),
): Group[] {
  const map = new Map<string, Group>();
  for (const r of rows) {
    const id =
      level === "account"
        ? r.account
        : level === "age"
          ? !r.age || r.age === "Unknown"
            ? "N\u00e3o classificado"
            : r.age
          : r.account + "|" + r[`${level}Id`];
    let item = map.get(id);
    if (!item) {
      const name =
        level === "account"
          ? names.get(id) || id
          : level === "age"
            ? id
            : r[`${level}Name`] || "Sem identifica\u00e7\u00e3o";
      item = {
        id,
        name,
        image: r.image,
        campaignName: r.campaignName,
        spend: 0,
        impressions: 0,
        reach: 0,
        clicks: 0,
        leads: 0,
        conversations: 0,
        results: 0,
        cpl: 0,
        ctr: 0,
        frequency: 0,
      };
      map.set(id, item);
    } else if (!item.image && r.image) {
      item.image = r.image;
    }
    item.spend += r.spend;
    item.impressions += r.impressions;
    item.reach += r.reach;
    item.clicks += r.clicks;
    item.leads += r.leads;
    item.conversations += r.conversations;
    item.results += r.results;
  }
  return [...map.values()]
    .map((item) => ({
      ...item,
      cpl: item.results ? item.spend / item.results : 0,
      ctr: item.impressions ? item.clicks / item.impressions : 0,
      frequency: item.reach ? item.impressions / item.reach : 0,
    }))
    .sort((a, b) => b.spend - a.spend);
}
export function daily(rows: Metric[]) {
  const map = new Map<string, Metric[]>();
  for (const r of rows) map.set(r.date, [...(map.get(r.date) || []), r]);
  return [...map]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, rows]) => ({ date, ...aggregate(rows) }));
}
export function offset(date: string, days: number) {
  const d = new Date(date + "T12:00:00Z");
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}
export function previous(start: string, end: string) {
  const length =
    Math.round((Date.parse(end) - Date.parse(start)) / 86400000) + 1;
  return { start: offset(start, -length), end: offset(start, -1) };
}
export function safeImage(raw: string) {
  if (!raw) return "";
  if (/^data:image\/(png|jpeg|webp|gif);base64,[a-z0-9+/=]+$/i.test(raw))
    return raw;
  try {
    const url = new URL(raw, location.origin + "/web/");
    if (["http:", "https:"].includes(url.protocol)) {
      if (
        url.origin === location.origin &&
        !/^\/data\/gold\/exports\/ad_images\/[\w.-]+$/.test(url.pathname)
      )
        return "";
      return url.href;
    }
  } catch {}
  return "";
}
export function download(
  name: string,
  content: string,
  type = "text/csv;charset=utf-8",
) {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
export function exportCsv(rows: Group[]) {
  const safe = (value: unknown) =>
    '"' +
    String(value ?? "")
      .replace(/^[=+@-]/, "'$&")
      .replaceAll('"', '""') +
    '"';
  download(
    "meta-bi-desempenho.csv",
    "\uFEFF" +
      [
        [
          "Nome",
          "Investimento",
          "Leads",
          "Conversas",
          "Resultados",
          "Custo por resultado",
        ],
        ...rows.map((r) => [
          r.name,
          r.spend,
          r.leads,
          r.conversations,
          r.results,
          r.results ? r.cpl : "",
        ]),
      ]
        .map((r) => r.map(safe).join(","))
        .join("\r\n"),
  );
}

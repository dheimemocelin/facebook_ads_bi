import { lazy, Suspense, useState } from "react";
import { Activity, ArrowUpRight, Info, Target, Wallet } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "./ui/popover";
import DataTable from "./data-table";
const MetricChart = lazy(() => import("./metric-chart"));

import {
  money,
  integer,
  percent,
  daily,
  type Metric,
  type Total,
  type Group,
} from "@/lib/data";
export const delta = (a: number, b: number) => (b ? (a - b) / b : null);
function Change({
  value,
  inverse = false,
  neutral = false,
}: {
  value: number | null;
  inverse?: boolean;
  neutral?: boolean;
}) {
  return (
    <span
      className={
        "metric-change " +
        (neutral || value === null
          ? ""
          : (inverse ? value <= 0 : value >= 0)
            ? "gain"
            : "risk")
      }
    >
      {value === null
        ? "Sem base comparativa"
        : (value > 0 ? "+" : "") + percent(value)}
      <small>{value === null ? "" : " vs. período anterior"}</small>
    </span>
  );
}
export function Metrics({
  total,
  prev,
  empty,
}: {
  total: Total;
  prev: Total;
  empty: boolean;
}) {
  const items = [
    {
      label: "💸 Investimento",
      value: money(total.spend),
      change: delta(total.spend, prev.spend),
      icon: Wallet,
      neutral: true,
    },
    {
      label: "🎯 Resultados",
      value: integer(total.results),
      change: delta(total.results, prev.results),
      icon: Target,
    },
    {
      label: "📊 Custo por resultado",
      value: total.results ? money(total.cpl) : "—",
      change: total.results && prev.results ? delta(total.cpl, prev.cpl) : null,
      icon: Activity,
      inverse: true,
    },
    {
      label: "⚡ Taxa de cliques",
      value: total.impressions ? percent(total.ctr) : "—",
      change:
        total.impressions && prev.impressions
          ? delta(total.ctr, prev.ctr)
          : null,
      icon: ArrowUpRight,
    },
  ];
  return (
    <div className="metric-strip">
      {items.map((item) => (
        <article key={item.label}>
          <div>
            <span className="metric-label">{item.label}{item.label === "Resultados" && <Popover><PopoverTrigger asChild><button type="button" className="metric-info" aria-label="Como os resultados são calculados"><Info size={12} aria-hidden="true" /></button></PopoverTrigger><PopoverContent className="text-xs leading-relaxed"><strong>Resultados = leads + conversas.</strong><p className="mt-2">Não representam vendas ou pessoas únicas. As comparações utilizam o período anterior de mesma duração.</p></PopoverContent></Popover>}</span>
            <item.icon size={15} />
          </div>
          <strong>{empty ? "—" : item.value}</strong>
          <Change
            value={empty ? null : item.change}
            inverse={item.inverse}
            neutral={item.neutral}
          />
        </article>
      ))}
    </div>
  );
}
export default function Overview({
  rows,
  total,
  prev,
  companies,
  notices,
  onAccount,
  onAlerts,
}: {
  rows: Metric[];
  total: Total;
  prev: Total;
  companies: Group[];
  notices: number;
  onAccount: (id: string) => void;
  onAlerts: () => void;
}) {
  const [view, setView] = useState("trend");
  return (
    <>
      <Metrics total={total} prev={prev} empty={!rows.length} />
      <div className="overview-grid">
        <div className="overview-main">
          <div className="analysis-tabs" aria-label="Análise principal">
            {[
              ["trend", "Tendência"],
              ["companies", "Empresas"],
              ["funnel", "Funil"],
            ].map(([id, name]) => (
              <button
                key={id}
                aria-pressed={view === id}
                onClick={() => setView(id)}
              >
                {name}
              </button>
            ))}
          </div>
          {view === "trend" ? (
            <Suspense
              fallback={
                <div className="empty-state" role="status">
                  Carregando gráfico…
                </div>
              }
            >
              <MetricChart data={daily(rows)} />
            </Suspense>
          ) : view === "companies" ? (
            <DataTable rows={companies} title="Desempenho das empresas" />
          ) : (
            <div className="funnel-view">
              <h2>Da exposição ao resultado</h2>
              {[
                ["Impressões", total.impressions, "Exibições dos anúncios"],
                [
                  "Cliques",
                  total.clicks,
                  total.impressions
                    ? percent(total.clicks / total.impressions) +
                      " das impressões"
                    : "Sem base de impressões",
                ],
                [
                  "Resultados",
                  total.results,
                  total.clicks
                    ? percent(total.results / total.clicks) +
                      " em relação aos cliques"
                    : "Sem base de cliques",
                ],
              ].map(([title, value, note], i) => (
                <div
                  className="funnel-stage"
                  key={String(title)}
                  style={{ width: `${100 - i * 12}%` }}
                >
                  <span>
                    {title}
                    <small>{note}</small>
                  </span>
                  <strong>{rows.length ? integer(Number(value)) : "—"}</strong>
                </div>
              ))}
              <p>Volumes agregados. Não comprovam uma jornada individual.</p>
            </div>
          )}
        </div>
        <aside className="overview-side">
          <section>
            <h2>🎯 Composição dos resultados</h2>
            <strong className="side-total">
              {rows.length ? integer(total.results) : "—"}
              <small>resultados no período</small>
            </strong>
            {[
              ["Leads de formulário", total.leads, "var(--chart-neutral)"],
              [
                "Conversas iniciadas",
                total.conversations,
                "var(--chart-positive)",
              ],
            ].map(([name, value, color]) => (
              <div className="result-breakdown" key={String(name)}>
                <div>
                  <span>
                    <i style={{ background: String(color) }} />
                    {name}
                  </span>
                  <strong>{rows.length ? integer(Number(value)) : "—"}</strong>
                </div>
                <div className="result-track">
                  <i
                    style={{
                      width: total.results
                        ? (Number(value) / total.results) * 100 + "%"
                        : "0%",
                      background: String(color),
                    }}
                  />
                </div>
              </div>
            ))}
          </section>
          <section className="top-accounts">
            <h2>🏆 Contas em destaque</h2>
            <p>Ordenadas por investimento</p>
            {companies.slice(0, 3).map((c, i) => (
              <button key={c.id} onClick={() => onAccount(c.id)}>
                <span className="account-rank">{i + 1}</span>
                <span>
                  <strong>{c.name}</strong>
                  <small>{money(c.spend)}</small>
                </span>
                <b>
                  {integer(c.results)}
                  <small>resultados</small>
                </b>
              </button>
            ))}
            {!companies.length && <p>Sem contas com dados no período.</p>}
          </section>
          <div className="operation-reading">
            <Activity size={16} />
            <p>
              {notices
                ? `${notices} sinais merecem sua atenção.`
                : "Nenhum alerta para o recorte atual."}
              <button onClick={onAlerts}>
                Ver diagnóstico
                <ArrowUpRight size={12} />
              </button>
            </p>
          </div>
        </aside>
      </div>
    </>
  );
}

import { useState } from "react";
import {
  AreaChart,
  Area,
  BarChart,
  Bar,
  CartesianGrid,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
} from "recharts";
import { Button } from "./ui/button";
import { money, integer, day, type Total } from "@/lib/data";
export default function MetricChart({
  data,
}: {
  data: (Total & { date: string })[];
}) {
  const [mode, setMode] = useState<"results" | "spend" | "cpl">("results");
  const currency = mode !== "results";
  const shared = { data, margin: { top: 12, right: 12, bottom: 0, left: 0 } };
  const axes = (
    <>
      <CartesianGrid
        vertical={false}
        stroke="var(--border)"
        strokeDasharray="3 5"
      />
      <XAxis
        dataKey="date"
        tickFormatter={day}
        axisLine={false}
        tickLine={false}
        tick={{ fill: "var(--muted-foreground)", fontSize: 11 }}
        minTickGap={32}
      />
      <YAxis
        width={65}
        axisLine={false}
        tickLine={false}
        tick={{ fill: "var(--muted-foreground)", fontSize: 10 }}
        tickFormatter={(v) =>
          currency
            ? new Intl.NumberFormat("pt-BR", {
                notation: "compact",
                style: "currency",
                currency: "BRL",
              }).format(v)
            : integer(v)
        }
      />
      <Tooltip
        cursor={
          mode === "results"
            ? { fill: "var(--muted)" }
            : { stroke: "var(--muted-foreground)" }
        }
        contentStyle={{
          background: "var(--popover)",
          border: "1px solid var(--border)",
          borderRadius: 8,
          fontSize: 12,
        }}
        labelFormatter={(v) => day(String(v))}
        formatter={(v: any, name: any) => [
          currency ? money(Number(v)) : integer(Number(v)),
          String(name),
        ]}
      />
    </>
  );
  return (
    <section className="chart-panel">
      <div className="panel-heading">
        <div>
          <h2>📈 Evolução da operação</h2>
          <p>
            {mode === "results"
              ? "Leads e conversas iniciadas por dia"
              : mode === "spend"
                ? "Distribuição diária do investimento"
                : "Investimento dividido pelos resultados de cada dia"}
          </p>
        </div>
        <div className="chart-modes" aria-label="Métrica do gráfico">
          {(["results", "spend", "cpl"] as const).map((m) => (
            <Button
              key={m}
              size="sm"
              variant={mode === m ? "secondary" : "ghost"}
              aria-pressed={mode === m}
              onClick={() => setMode(m)}
            >
              {
                {
                  results: "Resultados",
                  spend: "Investimento",
                  cpl: "Custo / resultado",
                }[m]
              }
            </Button>
          ))}
        </div>
      </div>
      <div className="chart-content">
        {data.length ? (
          <ResponsiveContainer width="100%" height="100%">
            {mode === "results" ? (
              <BarChart {...shared} barCategoryGap="30%">
                {axes}
                <Bar
                  isAnimationActive={false}
                  dataKey="leads"
                  name="Leads"
                  stackId="results"
                  fill="var(--chart-neutral)"
                  maxBarSize={32}
                />
                <Bar
                  isAnimationActive={false}
                  dataKey="conversations"
                  name="Conversas"
                  stackId="results"
                  fill="var(--chart-positive)"
                  radius={[3, 3, 0, 0]}
                  maxBarSize={32}
                />
              </BarChart>
            ) : (
              <AreaChart
                {...shared}
                data={data.map((r) => ({
                  ...r,
                  cpl: r.results ? r.cpl : null,
                }))}
              >
                {axes}
                <defs>
                  <linearGradient id="metric-fill" x1="0" y1="0" x2="0" y2="1">
                    <stop
                      offset="0%"
                      stopColor="var(--chart-neutral)"
                      stopOpacity={0.25}
                    />
                    <stop
                      offset="100%"
                      stopColor="var(--chart-neutral)"
                      stopOpacity={0}
                    />
                  </linearGradient>
                </defs>
                <Area
                  isAnimationActive={false}
                  type="monotone"
                  dataKey={mode}
                  name={mode === "spend" ? "Investimento" : "Custo / resultado"}
                  stroke="var(--chart-neutral)"
                  strokeWidth={2}
                  fill="url(#metric-fill)"
                  activeDot={{ r: 4 }}
                  connectNulls={false}
                />
              </AreaChart>
            )}
          </ResponsiveContainer>
        ) : (
          <div className="empty-state">
            <strong>Sem dados no período</strong>
            <p>Selecione outra conta ou outro intervalo.</p>
          </div>
        )}
      </div>
      <div className="chart-foot">
        {mode === "results" ? (
          <>
            <span>
              <i style={{ background: "var(--chart-neutral)" }} />
              Leads de formulário
            </span>
            <span>
              <i style={{ background: "var(--chart-positive)" }} />
              Conversas iniciadas
            </span>
          </>
        ) : (
          <span>Valores em reais (R$)</span>
        )}
        <span className="chart-note">
          Passe o cursor para consultar os valores
        </span>
      </div>
    </section>
  );
}

export function buildPeriodSummary(current, previous, campaigns) {
  const resultChange = previous.results ? (current.results - previous.results) / previous.results : null;
  const cplChange = previous.cpl ? (current.cpl - previous.cpl) / previous.cpl : null;
  const leader = campaigns[0]?.name || "Sem campanha com investimento";
  const risk = [...campaigns].sort((a, b) => (b.cpl || Infinity) - (a.cpl || Infinity))[0]?.name || "Nenhuma campanha identificada";
  if (resultChange === null) return { status: "Sem base comparativa", headline: "Período em leitura", explanation: "Ainda não há um período anterior comparável para interpretar a variação.", mainContributor: leader, mainRisk: risk };
  const resultText = `Resultados ${resultChange >= 0 ? "subiram" : "caíram"} ${Math.abs(resultChange * 100).toFixed(1).replace(".", ",")}%`;
  const cplText = cplChange === null ? "o custo por resultado não possui base" : cplChange <= 0 ? `o custo por resultado caiu ${Math.abs(cplChange * 100).toFixed(1).replace(".", ",")}%` : `o custo por resultado subiu ${Math.abs(cplChange * 100).toFixed(1).replace(".", ",")}%`;
  return { status: resultChange < -.2 ? "Performance em atenção" : resultChange > .1 ? "Performance em evolução" : "Performance estável", headline: resultText, explanation: `${resultText} em relação ao período anterior, enquanto ${cplText}. A leitura separa volume de eficiência para apoiar a próxima decisão.`, mainContributor: leader, mainRisk: risk };
}

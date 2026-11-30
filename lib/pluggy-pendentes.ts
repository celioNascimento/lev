// Regras puras de quais conexões do Pluggy ainda precisam da primeira leitura (sem rede, sem React).

// Conexões que ainda precisam da primeira leitura: as guardadas que nunca foram lidas e as das variáveis
// da Vercel que ainda não viraram conexão. O cron de pendentes cuida só destas.
export function itensPendentes(daVercel: string[], conexoes: { itemId: string; lida: boolean }[]): string[] {
  const guardadas = new Set(conexoes.map((c) => c.itemId))
  const novasDaVercel = daVercel.filter((id) => !guardadas.has(id))
  return [...new Set([...novasDaVercel, ...conexoes.filter((c) => !c.lida).map((c) => c.itemId)])]
}

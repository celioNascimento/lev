// Regras puras do botão "Conectar banco" (sem rede, sem React; serve ao servidor e à tela).

// O conector "MeuPluggy" aparece com id 200 nos exemplos da documentação do Pluggy.
// Restringimos o widget a ele: o Lev só lê dados pelo Meu Pluggy (uso pessoal, sem custo).
export const CONECTOR_MEU_PLUGGY = 200

// Confere pelo nome (o que o Pluggy devolve no item), para não depender só do número.
export function ehMeuPluggy(item: { connector?: { id?: number | null; name?: string | null } | null }): boolean {
  const c = item.connector
  if (!c) return false
  if (c.id === CONECTOR_MEU_PLUGGY) return true
  return /meu\s*pluggy/i.test(c.name ?? '')
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
export const itemIdValido = (v: unknown): v is string => typeof v === 'string' && UUID.test(v)

// Mensagem em português para o erro que o widget avisa quando não consegue abrir.
export function mensagemErroWidget(codigo: string | undefined): string {
  if (codigo === 'CONNECT_EMBED_ORIGIN_NOT_ALLOWED') {
    return 'O Pluggy não liberou este endereço do Lev. Cadastre o endereço no painel do Pluggy e tente de novo.'
  }
  if (codigo === 'CONNECT_CONFIG_UNAVAILABLE') return 'O Pluggy está indisponível agora. Tente de novo em instantes.'
  return 'Não foi possível concluir a conexão. Tente de novo.'
}

// Conexões que ainda precisam da primeira leitura: as guardadas que nunca foram lidas e as das variáveis
// da Vercel que ainda não viraram conexão. O cron de pendentes cuida só destas.
export function itensPendentes(daVercel: string[], conexoes: { itemId: string; lida: boolean }[]): string[] {
  const guardadas = new Set(conexoes.map((c) => c.itemId))
  const novasDaVercel = daVercel.filter((id) => !guardadas.has(id))
  return [...new Set([...novasDaVercel, ...conexoes.filter((c) => !c.lida).map((c) => c.itemId)])]
}

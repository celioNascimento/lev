import type { CredenciaisPluggy } from '@/lib/pluggy-config'
import type {
  ContaPluggy,
  FaturaPluggy,
  FiltroTransacoes,
  InvestimentoPluggy,
  ItemPluggy,
  TransacaoPluggy,
} from './tipos'

// Cliente da API do Pluggy. Só roda no servidor.
// Só lê, com uma exceção: `pedirAtualizacao` manda o Pluggy buscar dados novos no banco (PATCH no Item). A gravação no Supabase fica em outro service.

const URL_BASE = 'https://api.pluggy.ai'
const TEMPO_LIMITE_MS = 15_000
// A chave do Pluggy dura 2h; renovamos antes disso.
const VALIDADE_CHAVE_MS = 100 * 60 * 1000
const MAX_PAGINAS = 100
// Falhas de "porta de entrada" do Pluggy (502/503/504) costumam ser passageiras: tenta de novo.
// Ao todo 3 tentativas, com pausas de 1s e 3s. Erro de credencial (401/403), de rede e de
// tempo esgotado NÃO repetem, para uma falha real não demorar nem ficar escondida.
const STATUS_TENTAR_DE_NOVO = new Set([502, 503, 504])
const PAUSAS_ENTRE_TENTATIVAS_MS = [1000, 3000]

export class ErroPluggy extends Error {
  constructor(
    mensagem: string,
    readonly status: number,
    readonly codigo?: string,
  ) {
    super(mensagem)
    this.name = 'ErroPluggy'
  }
}

type Pagina<T> = { results: T[]; totalPages?: number; page?: number }
type PaginaCursor<T> = { results: T[]; next?: string | null }

export type OpcoesCliente = {
  // Só as credenciais são obrigatórias; o itemId só é preciso para ler uma conexão.
  config: CredenciaisPluggy & { itemId?: string }
  fetchFn?: typeof fetch
  agora?: () => number
  // Troca a pausa real por outra função (usado nos testes).
  esperar?: (ms: number) => Promise<void>
}

const esperarDeVerdade = (ms: number) => new Promise<void>((ok) => setTimeout(ok, ms))

export function criarClientePluggy({
  config,
  fetchFn = fetch,
  agora = Date.now,
  esperar = esperarDeVerdade,
}: OpcoesCliente) {
  let chave: { valor: string; expiraEm: number } | null = null

  async function chamar(caminho: string, init: RequestInit): Promise<unknown> {
    for (let tentativa = 0; ; tentativa++) {
      let resposta: Response
      try {
        resposta = await fetchFn(`${URL_BASE}${caminho}`, {
          ...init,
          signal: AbortSignal.timeout(TEMPO_LIMITE_MS),
          cache: 'no-store',
        })
      } catch (e) {
        // Não repassamos o erro original para não vazar cabeçalhos ou URLs; só o tipo da falha.
        const tempo = e instanceof Error && (e.name === 'TimeoutError' || e.name === 'AbortError')
        const causa = (e as { cause?: { code?: unknown } } | null)?.cause?.code
        console.error(`pluggy: ${init.method ?? 'GET'} ${caminho.split('?')[0]} falhou (${tempo ? 'tempo esgotado' : 'rede'}${typeof causa === 'string' ? `, ${causa}` : ''})`)
        throw new ErroPluggy(
          tempo ? 'O Pluggy demorou demais para responder (mais de 15 segundos).' : 'Não foi possível falar com o Pluggy (falha de rede).',
          0,
        )
      }

      if (resposta.ok) return init.method === 'DELETE' ? null : resposta.json()

      if (STATUS_TENTAR_DE_NOVO.has(resposta.status) && tentativa < PAUSAS_ENTRE_TENTATIVAS_MS.length) {
        await esperar(PAUSAS_ENTRE_TENTATIVAS_MS[tentativa])
        continue
      }

      let codigo: string | undefined
      try {
        const corpo = (await resposta.json()) as { code?: string; codeDescription?: string }
        codigo = corpo.codeDescription ?? corpo.code
      } catch {
        // corpo sem JSON: segue só com o status
      }
      throw new ErroPluggy(
        `O Pluggy respondeu com erro ${resposta.status}${codigo ? ` (${codigo})` : ''}.`,
        resposta.status,
        codigo,
      )
    }
  }

  async function autenticar(): Promise<string> {
    const corpo = (await chamar('/auth', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ clientId: config.clientId, clientSecret: config.clientSecret }),
    })) as { apiKey?: string }
    if (!corpo.apiKey) throw new ErroPluggy('O Pluggy não devolveu a chave de acesso.', 200)
    chave = { valor: corpo.apiKey, expiraEm: agora() + VALIDADE_CHAVE_MS }
    return chave.valor
  }

  async function obterChave(): Promise<string> {
    if (chave && agora() < chave.expiraEm) return chave.valor
    return autenticar()
  }

  async function pedir<T>(metodo: 'GET' | 'POST' | 'PATCH' | 'DELETE', caminho: string, corpo?: unknown): Promise<T> {
    const tentar = async () =>
      chamar(caminho, {
        method: metodo,
        headers: { 'X-API-KEY': await obterChave(), ...(corpo === undefined ? {} : { 'Content-Type': 'application/json' }) },
        ...(corpo === undefined ? {} : { body: JSON.stringify(corpo) }),
      }) as Promise<T>
    try {
      return await tentar()
    } catch (e) {
      // Chave recusada: renova uma vez e tenta de novo.
      if (e instanceof ErroPluggy && e.status === 401 && chave) {
        chave = null
        return tentar()
      }
      throw e
    }
  }

  const get = <T>(caminho: string) => pedir<T>('GET', caminho)

  async function todasAsPaginas<T>(caminhoBase: string): Promise<T[]> {
    const itens: T[] = []
    const sep = caminhoBase.includes('?') ? '&' : '?'
    for (let pagina = 1; pagina <= MAX_PAGINAS; pagina++) {
      const r = await get<Pagina<T>>(`${caminhoBase}${sep}pageSize=500&page=${pagina}`)
      itens.push(...r.results)
      if (pagina >= (r.totalPages ?? 1)) return itens
    }
    throw new ErroPluggy('Páginas demais ao ler o Pluggy; interrompi por segurança.', 0)
  }

  const q = encodeURIComponent
  const itemDaConexao = () => {
    if (!config.itemId) throw new ErroPluggy('Faltou o id da conexão para ler o Pluggy.', 0)
    return q(config.itemId)
  }

  return {
    buscarItem: async () => get<ItemPluggy>(`/items/${itemDaConexao()}`),

    // Pede ao Pluggy que leia o banco de novo (o Item passa a UPDATING). Sem isso, o Pluggy só devolve o que já tinha guardado.
    pedirAtualizacao: async () => pedir<ItemPluggy>('PATCH', `/items/${itemDaConexao()}`, {}),

    // Remove um Item (conexão) no Pluggy, a pedido do titular (exclusão de conta). Já removido (404) conta como feito.
    async removerItem(itemId: string): Promise<void> {
      try {
        await pedir<null>('DELETE', `/items/${q(itemId)}`)
      } catch (e) {
        if (e instanceof ErroPluggy && e.status === 404) return
        throw e
      }
    },

    listarContas: async () => todasAsPaginas<ContaPluggy>(`/accounts?itemId=${itemDaConexao()}`),

    listarInvestimentos: async () =>
      todasAsPaginas<InvestimentoPluggy>(`/investments?itemId=${itemDaConexao()}`),

    listarFaturas: (contaId: string) =>
      todasAsPaginas<FaturaPluggy>(`/bills?accountId=${q(contaId)}`),

    // /transactions está marcado como obsoleto pelo Pluggy; usamos /v2/transactions (cursor).
    async listarTransacoes(contaId: string, filtro: FiltroTransacoes = {}): Promise<TransacaoPluggy[]> {
      const params = new URLSearchParams({ accountId: contaId })
      if (filtro.dateFrom) params.set('dateFrom', filtro.dateFrom)
      if (filtro.dateTo) params.set('dateTo', filtro.dateTo)
      if (filtro.createdAtFrom) params.set('createdAtFrom', filtro.createdAtFrom)

      const itens: TransacaoPluggy[] = []
      let caminho = `/v2/transactions?${params.toString()}`
      for (let i = 0; i < MAX_PAGINAS; i++) {
        const r = await get<PaginaCursor<TransacaoPluggy>>(caminho)
        itens.push(...r.results)
        if (!r.next) return itens
        // O cursor vem pronto do Pluggy: é só anexar ao caminho, sem montar por conta própria.
        caminho = `/v2/transactions${r.next}`
      }
      throw new ErroPluggy('Páginas demais ao ler o Pluggy; interrompi por segurança.', 0)
    },
  }
}

export type ClientePluggy = ReturnType<typeof criarClientePluggy>

// A autorização do Meu Pluggy vale 1 ano. Devolve quantos dias faltam (negativo = vencida)
// ou null se o Pluggy não informou a data.
export function diasParaVencerAutorizacao(item: ItemPluggy, agora = Date.now()): number | null {
  if (!item.consentExpiresAt) return null
  const fim = Date.parse(item.consentExpiresAt)
  if (Number.isNaN(fim)) return null
  return Math.floor((fim - agora) / 86_400_000)
}

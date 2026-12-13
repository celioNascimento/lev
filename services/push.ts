import { itensDaPessoa, itensDeAviso, montarAviso, type Aviso, type ContaComCasa } from '@/lib/financas/contas-a-pagar-push'
import { temItensDaCasa, type ItensDaCasa } from '@/lib/quadro/avisos-casa'
import { montarResumoDaManha, type ItemDoAviso } from '@/lib/quadro/avisos-compromissos'
import type { PagamentoConta } from '@/lib/financas/contas-a-pagar'
import type { Resultado } from '@/lib/financas/validar'
import type { PapelQuadro } from '@/lib/quadro/compras'

// Aviso das contas a pagar no celular (Web Push). Sem banco e sem rede aqui: tudo entra por interfaces, para testar.

export type Assinatura = { id: string; userId: string; endpoint: string; p256dh: string; auth: string }
export type NovaAssinatura = { endpoint: string; p256dh: string; auth: string }

// Leituras para montar os avisos (cliente de serviço, no cron) e remoção das assinaturas que o celular já não aceita.
export interface AvisosRepo {
  contas(): Promise<ContaComCasa[]>
  pagamentos(): Promise<PagamentoConta[]>
  // `papel` ausente conta como "não é adulto": sem saber o papel, o aviso não leva valor.
  membros(): Promise<{ userId: string; casaId: string; papel?: PapelQuadro }[]>
  assinaturas(): Promise<Assinatura[]>
  removerAssinaturas(ids: string[]): Promise<void>
}

// 'expirada' = o celular desinstalou ou revogou a permissão (o serviço de push responde 404/410): a assinatura some.
export type ResultadoDoEnvio = 'ok' | 'expirada' | 'falhou'
export type Enviar = (assinatura: Assinatura, aviso: Aviso) => Promise<ResultadoDoEnvio>

export type RelatorioDeAvisos = { itens: number; pessoas: number; enviados: number; expiradas: number; falhas: number }

// O que o resumo das 8h leva além das contas (compromissos do dia de cada pessoa) e quem desligou o aviso de contas.
// Sem isto (o padrão), o aviso é só de contas, como sempre foi.
// `casa` = tarefas e lembretes do dia (e a contagem de atrasados) de cada pessoa que mantém ligadas "Casa e família" e o resumo.
// `valoresDesligados` = quem desligou "Mostrar valores". Sem `extras` (preferências não lidas), nenhum aviso leva valor.
// `cartao` = frases de cartão de cada pessoa para o resumo (limite alto, fatura que não confere, conferência pendente).
// `vencimentos` = frases de vencimento de veículo (30 e 7 dias antes) de cada pessoa para o resumo.
export type ExtrasDoAviso = { itens: ReadonlyMap<string, readonly ItemDoAviso[]>; contasDesligadas: ReadonlySet<string>; valoresDesligados: ReadonlySet<string>; casa?: ReadonlyMap<string, ItensDaCasa>; cartao?: ReadonlyMap<string, readonly string[]>; vencimentos?: ReadonlyMap<string, readonly string[]> }

// Roda uma vez por dia (8h). Cada pessoa com o aviso ligado recebe UM aviso com o que é dela (família + o seu espaço):
// contas e, se houver `extras`, os compromissos do dia no mesmo aviso. Uma assinatura que falha não impede as outras.
// Nunca grava nada além de remover assinaturas mortas.
export async function enviarAvisosDeContas(repo: AvisosRepo, enviar: Enviar, hoje: string, extras?: ExtrasDoAviso): Promise<RelatorioDeAvisos> {
  const [contas, pagamentos] = await Promise.all([repo.contas(), repo.pagamentos()])
  const itens = itensDeAviso(contas, pagamentos, hoje)
  const vazio: RelatorioDeAvisos = { itens: 0, pessoas: 0, enviados: 0, expiradas: 0, falhas: 0 }
  const haCasa = [...(extras?.casa?.values() ?? [])].some(temItensDaCasa)
  const haCartao = [...(extras?.cartao?.values() ?? [])].some((l) => l.length > 0)
  const haVencimentos = [...(extras?.vencimentos?.values() ?? [])].some((l) => l.length > 0)
  if (itens.length === 0 && (extras?.itens.size ?? 0) === 0 && !haCasa && !haCartao && !haVencimentos) return vazio

  const [membros, assinaturas] = await Promise.all([repo.membros(), repo.assinaturas()])
  // Contas a pagar são assunto de adulto (decisão de 13/12): filho e tablet nunca recebem o aviso de contas, nem só com os nomes.
  // Papel desconhecido (ausente) segue como sempre: recebe, mas sem valor.
  const casasDeContas = new Map<string, string[]>()
  for (const m of membros) {
    if (m.papel === 'filho' || m.papel === 'quadro') continue
    casasDeContas.set(m.userId, [...(casasDeContas.get(m.userId) ?? []), m.casaId])
  }
  // Valor só para quem é adulto em TODAS as casas em que está (filho e tablet nunca recebem valor).
  const naoAdultos = new Set(membros.filter((m) => m.papel !== 'adulto').map((m) => m.userId))
  const celularesDe = new Map<string, Assinatura[]>()
  for (const a of assinaturas) celularesDe.set(a.userId, [...(celularesDe.get(a.userId) ?? []), a])

  const relatorio = { ...vazio, itens: itens.length }
  const mortas: string[] = []
  for (const [userId, celulares] of celularesDe) {
    const doDia = extras?.itens.get(userId) ?? []
    const comValor = extras !== undefined && !naoAdultos.has(userId) && !extras.valoresDesligados.has(userId)
    const contasDela = extras?.contasDesligadas.has(userId) ? null : montarAviso(itensDaPessoa(itens, casasDeContas.get(userId) ?? []), comValor)
    const aviso = montarResumoDaManha(doDia, contasDela, extras?.casa?.get(userId) ?? null, extras?.cartao?.get(userId) ?? [], extras?.vencimentos?.get(userId) ?? [])
    if (!aviso) continue
    relatorio.pessoas += 1
    for (const celular of celulares) {
      let resultado: ResultadoDoEnvio
      try {
        resultado = await enviar(celular, aviso)
      } catch {
        resultado = 'falhou'
      }
      if (resultado === 'ok') relatorio.enviados += 1
      else if (resultado === 'expirada') { relatorio.expiradas += 1; mortas.push(celular.id) }
      else relatorio.falhas += 1
    }
  }
  if (mortas.length > 0) await repo.removerAssinaturas(mortas)
  return relatorio
}

// ---- Ligar e desligar o aviso (feito pela própria pessoa, no celular dela) ----

export interface AssinaturasRepo {
  guardar(userId: string, assinatura: NovaAssinatura): Promise<void>
  remover(userId: string, endpoint: string): Promise<void>
}

const LIMITE_ENDPOINT = 1000
const LIMITE_CHAVE = 200

// O endereço do push precisa ser https e as duas chaves precisam existir. Tudo o que vem do navegador é conferido aqui.
export function validarAssinatura(e: { endpoint?: unknown; p256dh?: unknown; auth?: unknown }): Resultado<NovaAssinatura> {
  const { endpoint, p256dh, auth } = e
  if (typeof endpoint !== 'string' || endpoint.length === 0 || endpoint.length > LIMITE_ENDPOINT) return { ok: false, erro: 'Não consegui ligar o aviso neste celular.' }
  let url: URL
  try {
    url = new URL(endpoint)
  } catch {
    return { ok: false, erro: 'Não consegui ligar o aviso neste celular.' }
  }
  if (url.protocol !== 'https:') return { ok: false, erro: 'Não consegui ligar o aviso neste celular.' }
  for (const chave of [p256dh, auth]) {
    if (typeof chave !== 'string' || chave.length === 0 || chave.length > LIMITE_CHAVE) return { ok: false, erro: 'Não consegui ligar o aviso neste celular.' }
  }
  return { ok: true, valor: { endpoint, p256dh: p256dh as string, auth: auth as string } }
}

export type RespostaPush = { ok: true } | { ok: false; erro: string }

export async function ligarAviso(repo: AssinaturasRepo, userId: string, e: { endpoint?: unknown; p256dh?: unknown; auth?: unknown }): Promise<RespostaPush> {
  const v = validarAssinatura(e)
  if (!v.ok) return v
  try {
    await repo.guardar(userId, v.valor)
    return { ok: true }
  } catch {
    return { ok: false, erro: 'Não consegui ligar o aviso agora. Tente de novo.' }
  }
}

export async function desligarAviso(repo: AssinaturasRepo, userId: string, endpoint: unknown): Promise<RespostaPush> {
  if (typeof endpoint !== 'string' || endpoint.length === 0 || endpoint.length > LIMITE_ENDPOINT) return { ok: false, erro: 'Não consegui desligar o aviso.' }
  try {
    await repo.remover(userId, endpoint)
    return { ok: true }
  } catch {
    return { ok: false, erro: 'Não consegui desligar o aviso agora. Tente de novo.' }
  }
}

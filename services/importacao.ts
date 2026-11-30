import { mesValido } from '@/lib/financas/periodo'
import { dataParaISO } from '@/lib/financas/manual'
import type { Existente } from '@/lib/financas/importar/duplicadas'
import { prepararArquivos, type Arquivo, type PreviaArquivo, type TipoConta } from '@/lib/financas/importar/preparar'

// Importação de extratos (CSV/OFX do Nubank) para a conta que já existe. Só regras; o banco entra pelo repositório.
// Fluxo: prévia (lê e compara, não grava nada) -> confirmar (lê de novo e grava um lote por arquivo) -> desfazer o lote.

export type LinhaGravar = {
  descricao: string
  valor: number
  tipo: 'DEBIT' | 'CREDIT'
  dataISO: string
  categoria: string | null
  idExterno: string | null
  // Só cartão: mês (AAAA-MM) em que a compra cai, pelo vencimento da fatura.
  faturaMes: string | null
  renda: boolean
}

export type LoteFeito = { id: string; arquivo: string; quantidade: number; criadaEm: string; contaNome: string }

export type ImportacaoRepo = {
  obterCasaId(): Promise<string | null>
  // Conta visível para a pessoa (RLS). Só aceita conta que veio do banco (nem manual, nem de outra casa).
  conta(contaId: string): Promise<{ tipo: TipoConta; nome: string; manual: boolean } | null>
  existentes(contaId: string): Promise<Existente[]>
  // Cria o lote e grava as linhas; devolve o id do lote e, na mesma ordem, o id de cada linha. Se algo falhar, não deixa lote pela metade.
  gravarLote(casaId: string, contaId: string, arquivo: string, linhas: LinhaGravar[]): Promise<{ loteId: string; ids: string[] }>
  marcarRendas(casaId: string, transacaoIds: string[]): Promise<void>
  lotes(): Promise<LoteFeito[]>
  loteVisivel(loteId: string): Promise<boolean>
  apagarLote(loteId: string): Promise<void>
}

const NAO_AUTORIZADO = { ok: false, erro: 'Não foi possível confirmar o seu acesso. Entre de novo.' } as const
const ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const idValido = (v: unknown): v is string => typeof v === 'string' && ID.test(v)

export const MAX_ARQUIVOS = 15
export const MAX_BYTES_ARQUIVO = 2_000_000

export type Resposta<T> = { ok: true; dados: T } | { ok: false; erro: string }

async function tentar<T>(f: () => Promise<Resposta<T>>): Promise<Resposta<T>> {
  try {
    return await f()
  } catch (e) {
    console.error('falha na importação de extratos:', e instanceof Error ? e.message : 'erro desconhecido')
    return { ok: false, erro: 'Não foi possível importar agora. Nada foi gravado pela metade; tente de novo em instantes.' }
  }
}

function conferirArquivos(arquivos: unknown): Resposta<Arquivo[]> {
  if (!Array.isArray(arquivos) || arquivos.length === 0) return { ok: false, erro: 'Escolha pelo menos um arquivo.' }
  if (arquivos.length > MAX_ARQUIVOS) return { ok: false, erro: `Escolha até ${MAX_ARQUIVOS} arquivos por vez.` }
  const lista: Arquivo[] = []
  for (const a of arquivos) {
    const nome = typeof a?.nome === 'string' ? a.nome.trim().slice(0, 120) : ''
    const texto = typeof a?.texto === 'string' ? a.texto : null
    if (!nome || texto === null) return { ok: false, erro: 'Não consegui ler um dos arquivos.' }
    if (texto.length > MAX_BYTES_ARQUIVO) return { ok: false, erro: `O arquivo "${nome}" é grande demais para um extrato.` }
    lista.push({ nome, texto })
  }
  return { ok: true, dados: lista }
}

// Conta de destino: tem de existir, ser da casa e ter vindo do banco (a importação não mexe em conta manual).
async function contaDeDestino(repo: ImportacaoRepo, contaId: unknown) {
  if (!idValido(contaId)) return null
  const conta = await repo.conta(contaId)
  return conta && !conta.manual ? { id: contaId, ...conta } : null
}

async function prever(repo: ImportacaoRepo, contaId: unknown, arquivos: unknown) {
  const lista = conferirArquivos(arquivos)
  if (!lista.ok) return lista
  const conta = await contaDeDestino(repo, contaId)
  if (!conta) return { ok: false as const, erro: 'Escolha uma conta do banco para receber os lançamentos.' }
  const existentes = await repo.existentes(conta.id)
  return { ok: true as const, dados: { conta, previas: prepararArquivos(lista.dados, conta.tipo, existentes) } }
}

export type Previa = { contaNome: string; contaTipo: TipoConta; arquivos: PreviaArquivo[] }

// Só olha: nada é gravado.
export function previaImportacao(repo: ImportacaoRepo, e: { contaId: unknown; arquivos: unknown }): Promise<Resposta<Previa>> {
  return tentar(async () => {
    if (!(await repo.obterCasaId())) return NAO_AUTORIZADO
    const r = await prever(repo, e.contaId, e.arquivos)
    if (!r.ok) return r
    return { ok: true, dados: { contaNome: r.dados.conta.nome, contaTipo: r.dados.conta.tipo, arquivos: r.dados.previas } }
  })
}

function paraGravar(p: PreviaArquivo, tipoConta: TipoConta, mesFatura: string | null): LinhaGravar[] {
  return p.novas.map((l) => {
    // Conta corrente: saída negativa. Cartão: compra positiva (DEBIT) e estorno negativo (CREDIT).
    const saiu = tipoConta === 'BANK' ? l.valor < 0 : l.valor > 0
    return {
      descricao: l.descricao,
      valor: l.valor,
      tipo: saiu ? 'DEBIT' : 'CREDIT',
      dataISO: dataParaISO(l.data),
      categoria: l.categoria,
      idExterno: l.idExterno,
      faturaMes: tipoConta === 'CREDIT' ? mesFatura : null,
      renda: l.renda,
    }
  })
}

export type Resultado = { arquivo: string; gravadas: number }

// Lê de novo (o servidor não guarda a prévia) e grava um lote por arquivo. `mesesFatura` = o mês que a pessoa
// confirmou (ou corrigiu) na prévia para cada arquivo de cartão, pelo nome do arquivo.
export function confirmarImportacao(
  repo: ImportacaoRepo,
  e: { contaId: unknown; arquivos: unknown; mesesFatura?: unknown },
): Promise<Resposta<Resultado[]>> {
  return tentar(async () => {
    const casaId = await repo.obterCasaId()
    if (!casaId) return NAO_AUTORIZADO
    const r = await prever(repo, e.contaId, e.arquivos)
    if (!r.ok) return r
    const { conta, previas } = r.dados
    const meses = e.mesesFatura && typeof e.mesesFatura === 'object' ? (e.mesesFatura as Record<string, unknown>) : {}

    const plano: { previa: PreviaArquivo; linhas: LinhaGravar[] }[] = []
    for (const p of previas) {
      if (p.erro) return { ok: false, erro: `"${p.nome}": ${p.erro}` }
      if (p.novas.length === 0) continue
      let mesFatura: string | null = null
      if (conta.tipo === 'CREDIT') {
        const escolhido = meses[p.nome] ?? p.mesFatura
        if (!mesValido(escolhido)) return { ok: false, erro: `Informe o mês da fatura do arquivo "${p.nome}".` }
        mesFatura = escolhido
      }
      plano.push({ previa: p, linhas: paraGravar(p, conta.tipo, mesFatura) })
    }
    if (plano.length === 0) return { ok: false, erro: 'Não há nada novo para importar: tudo o que está nos arquivos já existe.' }

    const feitos: Resultado[] = []
    for (const { previa, linhas } of plano) {
      const { ids } = await repo.gravarLote(casaId, conta.id, previa.nome, linhas)
      const rendas = ids.filter((_, i) => linhas[i]?.renda)
      if (rendas.length > 0) await repo.marcarRendas(casaId, rendas)
      feitos.push({ arquivo: previa.nome, gravadas: linhas.length })
    }
    return { ok: true, dados: feitos }
  })
}

export function listarImportacoes(repo: ImportacaoRepo): Promise<Resposta<LoteFeito[]>> {
  return tentar(async () => {
    if (!(await repo.obterCasaId())) return NAO_AUTORIZADO
    return { ok: true, dados: await repo.lotes() }
  })
}

// Apaga o lote inteiro (as movimentações e as marcas de renda dele vão junto). Nada do que veio do banco é tocado.
export function desfazerImportacao(repo: ImportacaoRepo, loteId: unknown): Promise<Resposta<null>> {
  return tentar(async () => {
    if (!idValido(loteId)) return { ok: false, erro: 'Importação não encontrada.' }
    if (!(await repo.obterCasaId())) return NAO_AUTORIZADO
    if (!(await repo.loteVisivel(loteId))) return { ok: false, erro: 'Importação não encontrada.' }
    await repo.apagarLote(loteId)
    return { ok: true, dados: null }
  })
}

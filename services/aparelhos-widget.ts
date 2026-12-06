import {
  ERRO_APARELHO_FALHA,
  ERRO_APARELHO_LIMITE,
  ERRO_APARELHO_NAO_ACHEI,
  ERRO_APARELHO_SEM_PERMISSAO,
  LIMITE_DE_APARELHOS,
  ehUuid,
  fraseDoAviso,
  podeRevogar,
  precisaGravarAcesso,
  revogadoExpirou,
  validarAparelho,
} from '@/lib/widget/aparelhos'

// Aparelhos do widget (PR 5): registrar no pareamento, conferir a cada leitura, listar e revogar.
// O id de quem pede vem sempre do login (token do widget ou sessão do site), nunca do pedido. Fala com o banco só pela interface
// AparelhosRepo (aparelhos-widget-repo.ts, com a chave de serviço).

export type PapelDoAparelho = 'adulto' | 'filho' | 'quadro' | null

export type LinhaDoAparelho = {
  id: string
  userId: string
  sessaoId: string
  nome: string
  modelo: string | null
  criadoEm: string
  ultimoAcessoEm: string
  revogadoEm: string | null
  revogadoPor: string | null
  avisoVistoEm: string | null
}

export interface AparelhosRepo {
  porSessao(sessaoId: string): Promise<LinhaDoAparelho | null>
  porId(id: string): Promise<LinhaDoAparelho | null>
  // Aparelhos de várias pessoas, só os não revogados, do mais antigo ao mais novo.
  ativosDe(userIds: string[]): Promise<LinhaDoAparelho[]>
  contarAtivos(userId: string): Promise<number>
  criar(dados: { userId: string; sessaoId: string; nome: string; modelo: string | null }): Promise<void>
  gravarAcesso(id: string, quando: string): Promise<void>
  marcarRevogado(id: string, por: string, quando: string): Promise<void>
  apagar(id: string): Promise<void>
  apagarRevogadosAntigos(userId: string, antesDe: string): Promise<void>
  // Revogados por OUTRA pessoa e cujo aviso ainda não foi visto.
  avisosPendentes(userId: string): Promise<LinhaDoAparelho[]>
  marcarAvisosVistos(ids: string[], quando: string): Promise<void>
  // Apaga a sessão do Supabase (derruba o token de acesso e os de renovação).
  encerrarSessao(userId: string, sessaoId: string): Promise<void>
  papel(userId: string): Promise<PapelDoAparelho>
  // Pessoas das famílias da pessoa (sem ela mesma), com nome.
  pessoasDaFamilia(userId: string): Promise<{ id: string; nome: string | null }[]>
  nomes(ids: string[]): Promise<Map<string, string>>
}

// ---- lado do widget (token do widget) ----

// O aparelho precisa estar registrado e não revogado. Sessão sem registro (ex.: criada antes da PR 5) também é recusada:
// o widget pede para conectar de novo.
export async function aparelhoEstaAtivo(repo: AparelhosRepo, sessaoId: string | null, agora: Date): Promise<boolean> {
  if (!sessaoId) return false
  const linha = await repo.porSessao(sessaoId)
  if (!linha || linha.revogadoEm) return false
  if (precisaGravarAcesso(linha.ultimoAcessoEm, agora)) {
    // O "último acesso" é só informação: se não gravar, a leitura do widget não deve falhar por isso.
    await repo.gravarAcesso(linha.id, agora.toISOString()).catch(() => {})
  }
  return true
}

export type ResultadoDoRegistro = { ok: true; avisos: string[] } | { ok: false; erro: string; motivo: 'nome' | 'limite' | 'sessao' }

export async function registrarAparelho(repo: AparelhosRepo, userId: string, sessaoId: string | null, entrada: { nome?: unknown; modelo?: unknown }, agora: Date): Promise<ResultadoDoRegistro> {
  if (!sessaoId) return { ok: false, motivo: 'sessao', erro: 'Não foi possível identificar esta conexão. Conecte de novo.' }
  const v = validarAparelho(entrada)
  if (!v.ok) return { ok: false, motivo: 'nome', erro: v.erro }

  const existente = await repo.porSessao(sessaoId)
  if (existente && (existente.userId !== userId || existente.revogadoEm)) return { ok: false, motivo: 'sessao', erro: 'Esta conexão foi encerrada. Conecte de novo.' }

  // Limpeza aproveitada: os revogados antigos desta pessoa saem do banco.
  await repo.apagarRevogadosAntigos(userId, new Date(agora.getTime() - 31 * 24 * 60 * 60 * 1000).toISOString())

  // Repetir o registro da mesma sessão (ex.: o app tentou de novo) não cria outro aparelho nem conta no limite.
  if (!existente) {
    if ((await repo.contarAtivos(userId)) >= LIMITE_DE_APARELHOS) return { ok: false, motivo: 'limite', erro: ERRO_APARELHO_LIMITE }
    await repo.criar({ userId, sessaoId, ...v.dados })
  }

  const pendentes = (await repo.avisosPendentes(userId)).filter((a) => !revogadoExpirou(a.revogadoEm ?? agora.toISOString(), agora))
  const nomes = await repo.nomes([...new Set(pendentes.map((a) => a.revogadoPor).filter((x): x is string => !!x))])
  const avisos = pendentes.map((a) => fraseDoAviso(a.revogadoPor ? (nomes.get(a.revogadoPor) ?? null) : null, a.nome))
  if (pendentes.length > 0) await repo.marcarAvisosVistos(pendentes.map((a) => a.id), agora.toISOString())
  return { ok: true, avisos }
}

// "Desconectar" no próprio aparelho: apaga o registro e encerra a sessão. Sem registro, não há o que fazer (e não é erro).
export async function desconectarEsteAparelho(repo: AparelhosRepo, userId: string, sessaoId: string | null): Promise<void> {
  if (!sessaoId) return
  const linha = await repo.porSessao(sessaoId)
  if (!linha || linha.userId !== userId) return
  await repo.apagar(linha.id)
  await repo.encerrarSessao(userId, sessaoId)
}

// ---- lado do site (sessão do navegador) ----

export type AparelhoNaLista = { id: string; nome: string; modelo: string | null; criadoEm: string; ultimoAcessoEm: string; donoId: string; donoNome: string | null; meu: boolean; podeDesconectar: boolean }

// Os meus aparelhos e, para adulto, os de quem é da família. Filho e tablet só veem os próprios.
export async function listarAparelhos(repo: AparelhosRepo, userId: string): Promise<AparelhoNaLista[]> {
  const papel = await repo.papel(userId)
  const familia = papel === 'adulto' ? await repo.pessoasDaFamilia(userId) : []
  const ids = [userId, ...familia.map((p) => p.id)]
  const donos = new Set(familia.map((p) => p.id))
  const nomesDaFamilia = new Map(familia.map((p) => [p.id, p.nome]))
  const linhas = await repo.ativosDe(ids)
  const eu = { userId, papel }
  return linhas
    .map((l) => ({
      id: l.id,
      nome: l.nome,
      modelo: l.modelo,
      criadoEm: l.criadoEm,
      ultimoAcessoEm: l.ultimoAcessoEm,
      donoId: l.userId,
      donoNome: l.userId === userId ? null : (nomesDaFamilia.get(l.userId) ?? null),
      meu: l.userId === userId,
      podeDesconectar: podeRevogar(eu, { userId: l.userId, papel: null }, donos),
    }))
    .sort((a, b) => Number(b.meu) - Number(a.meu) || a.criadoEm.localeCompare(b.criadoEm))
}

export type RespostaDeRevogar = { ok: true } | { ok: false; erro: string }

export async function revogarAparelho(repo: AparelhosRepo, userId: string, aparelhoId: unknown, agora: Date): Promise<RespostaDeRevogar> {
  if (!ehUuid(aparelhoId)) return { ok: false, erro: ERRO_APARELHO_NAO_ACHEI }
  const linha = await repo.porId(aparelhoId)
  if (!linha) return { ok: false, erro: ERRO_APARELHO_NAO_ACHEI }

  const papel = await repo.papel(userId)
  const donos = new Set(papel === 'adulto' ? (await repo.pessoasDaFamilia(userId)).map((p) => p.id) : [])
  if (!podeRevogar({ userId, papel }, { userId: linha.userId, papel: null }, donos)) return { ok: false, erro: ERRO_APARELHO_SEM_PERMISSAO }

  try {
    // Marca primeiro (a leitura do widget para na hora) e só então derruba a sessão do Supabase. Se a segunda parte falhar, o
    // aparelho continua marcado e tentar de novo repete só a segunda parte.
    if (!linha.revogadoEm) await repo.marcarRevogado(linha.id, userId, agora.toISOString())
    await repo.encerrarSessao(linha.userId, linha.sessaoId)
    // O dono desconectou o próprio aparelho: não há ninguém para avisar, então o registro não precisa ficar.
    if (linha.userId === userId) await repo.apagar(linha.id)
    return { ok: true }
  } catch (e) {
    console.error('Falha ao revogar o aparelho do widget:', e instanceof Error ? e.message : 'erro desconhecido')
    return { ok: false, erro: ERRO_APARELHO_FALHA }
  }
}

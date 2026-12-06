// Regras puras dos aparelhos do widget (PR 5): nome, limite, quem pode revogar e o aviso. Sem rede, sem banco.

export const LIMITE_DE_APARELHOS = 5
export const MAX_NOME = 40
export const MAX_MODELO = 60
// Aparelho revogado fica este tempo no banco só para avisar quem teve o widget cortado; depois o servidor apaga.
export const DIAS_DO_REVOGADO = 30
// O "último acesso" só é regravado se passou este tempo (o widget lê a cada ~15 min; não precisa gravar em toda leitura).
export const INTERVALO_ULTIMO_ACESSO_MS = 10 * 60 * 1000

export const ERRO_APARELHO_NOME = 'Dê um nome ao aparelho (até 40 letras).'
export const ERRO_APARELHO_LIMITE = `Você já tem ${LIMITE_DE_APARELHOS} aparelhos conectados. Desconecte um deles antes de conectar outro.`
export const ERRO_APARELHO_NAO_ACHEI = 'Não encontrei esse aparelho. Atualize a tela e tente de novo.'
export const ERRO_APARELHO_SEM_PERMISSAO = 'Você não pode desconectar esse aparelho.'
export const ERRO_APARELHO_SESSAO = 'Entre no Levia de novo para continuar.'
export const ERRO_APARELHO_FALHA = 'Não foi possível desconectar agora. Tente de novo em instantes.'

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
// Controle (inclui quebra de linha) e marcas invisíveis que desenham a lista de forma estranha ou escondem texto.
const INVISIVEIS = /[\u0000-\u001f\u007f-\u009f​-‏‪-‮⁦-⁩﻿]/g

export const ehUuid = (v: unknown): v is string => typeof v === 'string' && UUID.test(v)

function limpar(v: unknown): string {
  return typeof v === 'string' ? v.replace(INVISIVEIS, ' ').replace(/\s+/g, ' ').trim() : ''
}

export type DadosDoAparelho = { nome: string; modelo: string | null }

// O nome é obrigatório (até 40 letras). O modelo é opcional: se vier grande demais, é cortado em vez de recusar o pareamento.
export function validarAparelho(entrada: { nome?: unknown; modelo?: unknown }): { ok: true; dados: DadosDoAparelho } | { ok: false; erro: string } {
  const nome = limpar(entrada.nome)
  if (!nome || nome.length > MAX_NOME) return { ok: false, erro: ERRO_APARELHO_NOME }
  const modelo = limpar(entrada.modelo).slice(0, MAX_MODELO)
  return { ok: true, dados: { nome, modelo: modelo || null } }
}

// O id da sessão do Supabase vem no token (claim "session_id"). Não confere a assinatura: quem confere o token é o servidor do
// Supabase (getUser); aqui só se lê o id para achar o aparelho. Qualquer coisa fora do formato vira nulo.
export function sessaoIdDoToken(token: string): string | null {
  const miolo = token.split('.')[1]
  if (!miolo) return null
  try {
    const claims = JSON.parse(Buffer.from(miolo.replace(/-/g, '+').replace(/_/g, '/'), 'base64').toString('utf8')) as { session_id?: unknown }
    return ehUuid(claims.session_id) ? claims.session_id : null
  } catch {
    return null
  }
}

export type DonoDoAparelho = { userId: string; papel: 'adulto' | 'filho' | 'quadro' | null }

// Cada um desconecta os próprios aparelhos. Um adulto também desconecta os de quem é da mesma família (filho ou outro adulto);
// filho e tablet só os próprios. `donosDaFamilia` são os ids das pessoas das famílias do adulto que está pedindo.
export function podeRevogar(eu: { userId: string; papel: 'adulto' | 'filho' | 'quadro' | null }, dono: DonoDoAparelho, donosDaFamilia: ReadonlySet<string>): boolean {
  if (eu.userId === dono.userId) return true
  return eu.papel === 'adulto' && donosDaFamilia.has(dono.userId)
}

export function revogadoExpirou(revogadoEm: string, agora: Date): boolean {
  return agora.getTime() - new Date(revogadoEm).getTime() > DIAS_DO_REVOGADO * 24 * 60 * 60 * 1000
}

export const precisaGravarAcesso = (ultimoAcessoEm: string, agora: Date): boolean => agora.getTime() - new Date(ultimoAcessoEm).getTime() >= INTERVALO_ULTIMO_ACESSO_MS

export const fraseDoAviso = (porNome: string | null, aparelho: string): string => `O aparelho "${aparelho}" foi desconectado por ${porNome?.trim() || 'alguém da família'}.`

// "09/12 às 14:30", no horário de Brasília (o servidor roda em UTC).
export function dataEHora(iso: string): string {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  const f = new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false }).format(d)
  return f.replace(', ', ' às ')
}

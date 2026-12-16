import { CADASTRO_FECHADO } from '@/lib/familia/chave'
import { gerarSenhaDoTablet, gerarSenhaProvisoria, gerarSufixoDoLogin } from '@/lib/familia/codigo'
import { validarNomeDoConvidado } from '@/lib/familia/convite'
import { loginDoFilho, MAX_FILHOS } from '@/lib/familia/filho'
import type { MembroGestao } from '@/lib/familia/gestao'
import { validarNovaSenha } from '@/lib/auth/senha'
import { ERRO_RESPONSAVEL_SEM_MARCAR, marcouAceite } from '@/lib/legal/aceite'
import type { RespostaAcao } from './personalizacao'
import type { ContextoGestao } from './familia-gestao'

// Cadastro do filho por um adulto autorizado: o Levia cria o login interno e uma senha provisória (mostrada UMA vez).
// No primeiro acesso o filho escolhe a própria senha e cadastra o código de segurança no celular dele.
// Também redefine o acesso (senha nova + 2º fator zerado). Fala com o banco só pela interface FilhoRepo.

export type ResultadoLogin = { userId: string } | { erro: 'login_em_uso' | 'falha' }

export interface FilhoRepo {
  aberto(): boolean
  contexto(): Promise<ContextoGestao | null>
  membros(casaId: string): Promise<MembroGestao[]>
  // Cria o login com a senha provisória e o aviso "trocar a senha no primeiro acesso".
  criarLogin(email: string, senha: string): Promise<ResultadoLogin>
  apagarLogin(userId: string): Promise<void>
  concluir(casaId: string, ator: string, userId: string, nome: string): Promise<void>
  // Prova de que o responsável aceitou os Termos e a Política pelo filho (menor). Falhou = o cadastro é desfeito.
  registrarAceiteDoResponsavel(userId: string, responsavelId: string): Promise<void>
  // Senha nova provisória + aviso de trocar + tira todos os aparelhos do 2º fator (e encerra as sessões). Devolve o login (e-mail interno).
  redefinirAcesso(userId: string, senha: string): Promise<string>
  registrar(casaId: string, ator: string, alvoId: string, alvoNome: string, acao: 'redefiniu_acesso'): Promise<void>
  // ---- perfil dormente: o filho existe, com ficha, mas ainda sem acesso ----
  // Login BLOQUEADO, com a senha aleatória que ninguém conhece. Só "dar acesso" libera.
  criarLoginDormente(email: string, senha: string): Promise<ResultadoLogin>
  concluirDormente(casaId: string, ator: string, userId: string, nome: string): Promise<void>
  // Define a senha provisória, tira o bloqueio e põe o aviso de trocar a senha. Devolve o login (e-mail interno).
  liberarLogin(userId: string, senha: string): Promise<string>
  bloquearLogin(userId: string): Promise<void>
  concluirAcesso(casaId: string, ator: string, userId: string): Promise<void>
}

const NAO_AUTORIZADO: RespostaAcao = { ok: false, erro: 'Não foi possível confirmar o seu acesso. Entre de novo.' }
const SEM_PERMISSAO: RespostaAcao = { ok: false, erro: 'Só um adulto autorizado a gerir a família pode fazer isso.' }
const ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

type Autorizado = { ok: true; ctx: ContextoGestao }
async function autorizar(r: FilhoRepo): Promise<Autorizado | RespostaAcao> {
  if (!r.aberto()) return CADASTRO_FECHADO
  const ctx = await r.contexto()
  if (!ctx) return NAO_AUTORIZADO
  if (ctx.papel !== 'adulto' || !ctx.podeGerir) return SEM_PERMISSAO
  return { ok: true, ctx }
}
const recusado = (a: Autorizado | RespostaAcao): a is RespostaAcao => !('ctx' in a)

export type AcessoDoFilho = { ok: true; nome: string; login: string; senha: string } | { ok: false; erro: string }

export async function cadastrarFilho(r: FilhoRepo, usuarioId: string, e: { nome: unknown; aceiteResponsavel?: unknown }, gerarSenha: () => string = gerarSenhaProvisoria, gerarSufixo: () => string = gerarSufixoDoLogin): Promise<AcessoDoFilho> {
  const nome = validarNomeDoConvidado(e.nome)
  if (!nome.ok) return nome
  if (!marcouAceite(e.aceiteResponsavel)) return { ok: false, erro: ERRO_RESPONSAVEL_SEM_MARCAR }
  const a = await autorizar(r)
  if (recusado(a)) return a as AcessoDoFilho
  const membros = await r.membros(a.ctx.casaId)
  if (membros.filter((m) => m.papel === 'filho').length >= MAX_FILHOS) return { ok: false, erro: 'A família já tem filhos demais cadastrados.' }

  const senha = gerarSenha()
  const login = loginDoFilho(nome.valor, gerarSufixo())
  const criado = await r.criarLogin(login, senha)
  if ('erro' in criado) {
    return { ok: false, erro: criado.erro === 'login_em_uso' ? 'Esse login já existe. Tente de novo.' : 'Não foi possível criar o acesso agora. Tente de novo em instantes.' }
  }
  try {
    await r.concluir(a.ctx.casaId, usuarioId, criado.userId, nome.valor)
    await r.registrarAceiteDoResponsavel(criado.userId, usuarioId)
  } catch {
    // Não deixa um login sem família: apaga o que acabou de criar.
    await r.apagarLogin(criado.userId).catch(() => {})
    return { ok: false, erro: 'Não foi possível cadastrar agora. Tente de novo em instantes.' }
  }
  return { ok: true, nome: nome.valor, login, senha }
}

export type CadastroDormente = { ok: true; userId: string; nome: string } | { ok: false; erro: string }

// Cadastra o filho SEM acesso: nenhuma senha é mostrada nem guardada. A ficha dele já pode receber registros; o acesso vem depois, em darAcessoAoFilho.
export async function cadastrarFilhoDormente(r: FilhoRepo, usuarioId: string, e: { nome: unknown; aceiteResponsavel?: unknown }, gerarSenha: () => string = gerarSenhaDoTablet, gerarSufixo: () => string = gerarSufixoDoLogin): Promise<CadastroDormente> {
  const nome = validarNomeDoConvidado(e.nome)
  if (!nome.ok) return nome
  if (!marcouAceite(e.aceiteResponsavel)) return { ok: false, erro: ERRO_RESPONSAVEL_SEM_MARCAR }
  const a = await autorizar(r)
  if (recusado(a)) return a as CadastroDormente
  const membros = await r.membros(a.ctx.casaId)
  if (membros.filter((m) => m.papel === 'filho').length >= MAX_FILHOS) return { ok: false, erro: 'A família já tem filhos demais cadastrados.' }

  const criado = await r.criarLoginDormente(loginDoFilho(nome.valor, gerarSufixo()), gerarSenha())
  if ('erro' in criado) {
    return { ok: false, erro: criado.erro === 'login_em_uso' ? 'Esse login já existe. Tente de novo.' : 'Não foi possível cadastrar agora. Tente de novo em instantes.' }
  }
  try {
    await r.concluirDormente(a.ctx.casaId, usuarioId, criado.userId, nome.valor)
    await r.registrarAceiteDoResponsavel(criado.userId, usuarioId)
  } catch {
    await r.apagarLogin(criado.userId).catch(() => {})
    return { ok: false, erro: 'Não foi possível cadastrar agora. Tente de novo em instantes.' }
  }
  return { ok: true, userId: criado.userId, nome: nome.valor }
}

// "Dar acesso": o filho dormente passa a ter login e senha provisória (mostrados UMA vez), como o filho cadastrado de hoje.
export async function darAcessoAoFilho(r: FilhoRepo, usuarioId: string, alvoId: unknown, gerarSenha: () => string = gerarSenhaProvisoria): Promise<AcessoDoFilho> {
  const a = await autorizar(r)
  if (recusado(a)) return a as AcessoDoFilho
  if (typeof alvoId !== 'string' || !ID.test(alvoId)) return { ok: false, erro: 'Escolha um filho.' }
  const alvo = (await r.membros(a.ctx.casaId)).find((m) => m.userId === alvoId)
  if (!alvo || alvo.papel !== 'filho') return { ok: false, erro: 'Só dá para dar acesso a um filho da família.' }
  if (alvo.dormente !== true) return { ok: false, erro: 'Esse filho já tem acesso.' }
  const nome = alvo.nome ?? 'Filho'
  const senha = gerarSenha()
  let login: string
  try {
    login = await r.liberarLogin(alvo.userId, senha)
    await r.concluirAcesso(a.ctx.casaId, usuarioId, alvo.userId)
  } catch {
    // Não deixa o login liberado com o perfil ainda dormente.
    await r.bloquearLogin(alvo.userId).catch(() => {})
    return { ok: false, erro: 'Não foi possível dar o acesso agora. Tente de novo em instantes.' }
  }
  return { ok: true, nome, login, senha }
}

export async function redefinirAcessoDoFilho(r: FilhoRepo, usuarioId: string, alvoId: unknown, gerarSenha: () => string = gerarSenhaProvisoria): Promise<AcessoDoFilho> {
  const a = await autorizar(r)
  if (recusado(a)) return a as AcessoDoFilho
  if (typeof alvoId !== 'string' || !ID.test(alvoId)) return { ok: false, erro: 'Escolha um filho.' }
  const alvo = (await r.membros(a.ctx.casaId)).find((m) => m.userId === alvoId)
  if (!alvo || alvo.papel !== 'filho') return { ok: false, erro: 'Só dá para redefinir o acesso de um filho da família.' }
  if (alvo.dormente === true) return { ok: false, erro: 'Esse filho ainda não tem acesso. Use "Dar acesso".' }
  const senha = gerarSenha()
  const login = await r.redefinirAcesso(alvo.userId, senha)
  await r.registrar(a.ctx.casaId, usuarioId, alvo.userId, alvo.nome ?? 'Filho', 'redefiniu_acesso')
  return { ok: true, nome: alvo.nome ?? 'Filho', login, senha }
}

// ---- a própria pessoa escolhe a senha no primeiro acesso ----

export interface PrimeiraSenhaRepo {
  // A conta ainda tem o aviso de trocar a senha? (lido no servidor, nunca da tela)
  precisaTrocar(userId: string): Promise<boolean>
  // A senha digitada é igual à que a conta tem agora?
  igualAAtual(userId: string, senha: string): Promise<boolean>
  // Grava a senha nova e tira o aviso.
  definir(userId: string, senha: string): Promise<void>
}

export async function escolherPrimeiraSenha(r: PrimeiraSenhaRepo, usuarioId: string, e: { nova: unknown; confirmacao: unknown }): Promise<RespostaAcao> {
  const nova = typeof e.nova === 'string' ? e.nova : ''
  const confirmacao = typeof e.confirmacao === 'string' ? e.confirmacao : ''
  const invalido = validarNovaSenha(nova, confirmacao)
  if (invalido) return { ok: false, erro: invalido }
  if (!(await r.precisaTrocar(usuarioId))) return { ok: false, erro: 'A sua senha já foi escolhida.' }
  if (await r.igualAAtual(usuarioId, nova)) return { ok: false, erro: 'A nova senha precisa ser diferente da senha provisória.' }
  await r.definir(usuarioId, nova)
  return { ok: true }
}

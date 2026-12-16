import type { Membro, NovoCompromisso } from './agenda'

// Regras puras do "para quem" do compromisso (docs/passagem-muse-avisos-adultos.md, PR 1). Sem banco e sem rede.
// `paraQuem` é o id de login de UM adulto da casa; nulo = comportamento de hoje (compromissos antigos não mudam).
// Na dúvida a regra recusa (falha fechada): papel desconhecido conta como menor.

export const ERRO_PARA_QUEM = 'Escolha um adulto da casa para este compromisso.'
export const ERRO_PARA_QUEM_FIXO = 'Não dá para trocar para quem é o compromisso. Apague e crie de novo.'

export type ValidacaoParaQuem = { ok: true; valor: string | null } | { ok: false; erro: string }

// Vazio (ausente, nulo ou texto em branco) = sem "para quem". Preenchido precisa ser adulto membro da casa.
export function validarParaQuem(bruto: unknown, membros: readonly Membro[]): ValidacaoParaQuem {
  if (bruto === undefined || bruto === null) return { ok: true, valor: null }
  if (typeof bruto !== 'string') return { ok: false, erro: ERRO_PARA_QUEM }
  const id = bruto.trim()
  if (!id) return { ok: true, valor: null }
  const membro = membros.find((m) => m.userId === id)
  return membro && membro.papel === 'adulto' ? { ok: true, valor: id } : { ok: false, erro: ERRO_PARA_QUEM }
}

// O compromisso é para OUTRO adulto? Se quem criou é o próprio `paraQuem`, vale a regra de hoje.
export function ehParaOutro(paraQuem: string | null | undefined, criador: string | null | undefined): paraQuem is string {
  return typeof paraQuem === 'string' && paraQuem !== '' && paraQuem !== criador
}

// "Só adultos" entra sozinho e o compromisso deixa de ser "para todos". Sem "para quem" (ou para si mesmo) nada muda.
export function aplicarParaQuem<T extends Pick<NovoCompromisso, 'soAdultos' | 'paraTodos'>>(c: T, paraQuem: string | null | undefined, criador: string | null | undefined): T {
  return ehParaOutro(paraQuem, criador) ? { ...c, soAdultos: true, paraTodos: false } : c
}

// Quem fica convidado: só o `paraQuem` (o criador não é convidado). Nulo = escolher os convidados como hoje.
export function convidadosDoParaQuem(paraQuem: string | null | undefined, criador: string | null | undefined): string[] | null {
  return ehParaOutro(paraQuem, criador) ? [paraQuem] : null
}

// O criador responde (Vou / Talvez / Não vou) e recebe lembretes? Sim, exceto quando o compromisso é para outro adulto.
// Abre exceção na decisão de 08/12 "quem criou também responde". Ele continua vendo o compromisso (porque criou) e editando.
export const criadorEhConvidado = (paraQuem: string | null | undefined, criador: string | null | undefined): boolean => !ehParaOutro(paraQuem, criador)

// `paraQuem` não é editável: na edição só vale o mesmo valor (ou nada enviado). Para mudar, apaga e cria de novo.
export function validarParaQuemNaEdicao(atual: string | null, enviado: unknown): { ok: true } | { ok: false; erro: string } {
  if (enviado === undefined) return { ok: true }
  const normal = typeof enviado === 'string' ? enviado.trim() || null : enviado
  return normal === atual ? { ok: true } : { ok: false, erro: ERRO_PARA_QUEM_FIXO }
}

// Na tela inicial e no widget só entra o que é "meu": o compromisso para outro adulto aparece na agenda de quem criou
// (com o selo "Para: fulano"), mas não em "Próximos dias" nem em "Próximo compromisso" dele. Para quem é o `paraQuem`, aparece normalmente.
export const ehDoMeuInteresse = (paraQuem: string | null | undefined, eu: string): boolean => !paraQuem || paraQuem === eu

// A lista só com o que é meu (ver `ehDoMeuInteresse`).
export const soOsMeus = <T extends { paraQuem?: string | null }>(compromissos: readonly T[], eu: string): T[] => compromissos.filter((c) => ehDoMeuInteresse(c.paraQuem, eu))

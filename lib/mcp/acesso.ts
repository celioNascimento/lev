// Conector do Claude, PR 1: quem pode ser atendido pelo servidor MCP. Regra pura; quem busca os dados é o serviço (PR 3).
// Mesmas barreiras da chave do Muse (services/chaves-muse.ts): só adulto, com o 2º fator, termos aceitos, sem exclusão agendada,
// sem senha provisória, fora da conta do tablet e com uma casa Família. Qualquer dúvida responde só um código, sem dado.

export type PapelDaPessoa = 'adulto' | 'filho' | 'quadro' | null | undefined
export type NivelDoLogin = 'aal1' | 'aal2' | null | undefined

export type SituacaoDaPessoa = {
  papel: PapelDaPessoa
  // Nível do login que gerou o token. Sem o código (aal2) o RLS do Levia já recusa; aqui recusa antes.
  nivel: NivelDoLogin
  casaId: string | null | undefined
  ehTablet: boolean
  precisaTrocarSenha: boolean
  precisaAceitarTermos: boolean
  exclusaoAgendada: boolean
  // A conexão foi desligada pela pessoa em Configurações (PR 2) ou não existe mais.
  conexaoAtiva: boolean
}

export type MotivoDaRecusa = 'sem-conexao' | 'sem-segundo-fator' | 'nao-adulto' | 'sem-casa' | 'conta-pendente'
export type ResultadoDoAcesso = { ok: true; casaId: string } | { ok: false; motivo: MotivoDaRecusa }

// A ordem importa só para o código devolvido; qualquer falha recusa. Nenhum motivo revela dado da pessoa.
export function podeAtender(s: SituacaoDaPessoa): ResultadoDoAcesso {
  if (s.conexaoAtiva !== true) return { ok: false, motivo: 'sem-conexao' }
  if (s.nivel !== 'aal2') return { ok: false, motivo: 'sem-segundo-fator' }
  if (s.papel !== 'adulto' || s.ehTablet !== false) return { ok: false, motivo: 'nao-adulto' }
  if (s.precisaTrocarSenha !== false || s.precisaAceitarTermos !== false || s.exclusaoAgendada !== false) return { ok: false, motivo: 'conta-pendente' }
  if (typeof s.casaId !== 'string' || !s.casaId) return { ok: false, motivo: 'sem-casa' }
  return { ok: true, casaId: s.casaId }
}

// O que o Claude lê quando é recusado. Curto, sem dado, e diz o que a pessoa faz no Levia.
export const TEXTO_DA_RECUSA: Record<MotivoDaRecusa, string> = {
  'sem-conexao': 'Esta conexão com o Levia foi desligada. Conecte de novo pelo Claude.',
  'sem-segundo-fator': 'Entre no Levia com senha e código para conectar o Claude.',
  'nao-adulto': 'Só adultos da família podem conectar o Claude ao Levia.',
  'sem-casa': 'Não encontrei a casa da família. Abra o Levia e confira a Família.',
  'conta-pendente': 'Há algo pendente na sua conta do Levia. Abra o app para resolver.',
}

import type { EnvelopeDaCasa } from './cripto'

// Tipos e regras puras do cofre da FAMÍLIA (docs/passagem-cofre-de-senhas.md, PR 2). Nada aqui é segredo: só quem é da casa, quem já tem a
// chave da família e as chaves PÚBLICAS. Roda no servidor e no navegador.

export type TipoCasaCofre = 'familia' | 'pessoal'
export type CasaDoCofre = { id: string; tipo: TipoCasaCofre }

export type ChaveDaCasa = EnvelopeDaCasa

// Alguém que divide a casa da família. `chavePublica` é nula enquanto a pessoa não criou o cofre dela; `liberado` = já tem a chave da família.
export type MembroCofre = { userId: string; nome: string | null; chavePublica: string | null; liberado: boolean; souEu: boolean }

// Aviso de que alguém que tinha a chave saiu da casa (para trocar as senhas críticas).
export type AvisoSaida = { id: string; nome: string | null; saiuEm: string }

// O que o servidor entrega ao navegador sobre a Família (tudo cifrado ou público).
export type DadosFamilia = {
  casaId: string
  usuarioId: string
  // O envelope da chave da família desta pessoa. Nulo = ainda não foi liberada (ou ninguém ativou).
  chave: ChaveDaCasa | null
  membros: MembroCofre[]
  avisos: AvisoSaida[]
}

export type SituacaoFamilia = 'liberado' | 'aguardando' | 'inativa'

export const nomeDoMembro = (m: Pick<MembroCofre, 'nome'>) => m.nome?.trim() || 'Pessoa sem nome'

// Ninguém ativou a Família ainda: o cofre da Família é opcional e começa desligado.
export const familiaAtivada = (membros: MembroCofre[]) => membros.some((m) => m.liberado)

// Como a pessoa está em relação ao cofre da Família.
export function situacaoDaFamilia(f: Pick<DadosFamilia, 'chave' | 'membros'>): SituacaoFamilia {
  if (f.chave) return 'liberado'
  return familiaAtivada(f.membros) ? 'aguardando' : 'inativa'
}

// Quem já criou o cofre e espera a liberação (nunca a própria pessoa, nem quem já foi liberado).
export const aguardandoLiberacao = (membros: MembroCofre[]) => membros.filter((m) => !m.souEu && !m.liberado && m.chavePublica)

// Membros da casa que ainda não criaram o cofre (só informativo: não dá para liberar quem não tem cofre).
export const semCofre = (membros: MembroCofre[]) => membros.filter((m) => !m.souEu && !m.liberado && !m.chavePublica)

export function textoAvisoSaida(a: Pick<AvisoSaida, 'nome' | 'saiuEm'>): string {
  const quando = new Date(a.saiuEm).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', timeZone: 'America/Sao_Paulo' })
  const quem = a.nome?.trim() || 'Uma pessoa'
  return `${quem} saiu da Família em ${quando} e tinha acesso às senhas compartilhadas. Troque as senhas importantes.`
}

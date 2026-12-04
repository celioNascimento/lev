import { resolverFontesFora, validarFontesFora } from '@/lib/home/faixa'
import type { FonteAtencao } from '@/lib/home/atencao'
import type { PapelQuadro } from '@/lib/quadro/compras'
import type { RespostaAcao } from './personalizacao'

// As fontes que a pessoa DESLIGOU na faixa de urgência. Fica em `perfis_pessoa.preferencias.homeFaixaFora`: não precisa de tabela nova.
// A leitura é pelo login da pessoa; a gravação, pelo servidor.

export interface FaixaRepo {
  // O que está salvo (a lista crua). null = nada salvo; undefined = o recurso não existe no banco.
  ler(): Promise<unknown | null | undefined>
  // Grava a lista das fontes desligadas (vazia apaga a chave). Devolve false se a pessoa ainda não tem perfil (não escolheu o nome).
  gravar(fora: FonteAtencao[]): Promise<boolean>
}

// Nunca quebra a tela inicial: sem recurso, sem nada salvo ou com erro de leitura, todas as fontes ficam ligadas.
export async function lerFontesFora(repo: FaixaRepo, papel: PapelQuadro): Promise<FonteAtencao[]> {
  try {
    return resolverFontesFora(await repo.ler(), papel)
  } catch (err) {
    console.error('falha ao ler as fontes da faixa de urgência:', err instanceof Error ? err.message : 'erro desconhecido')
    return []
  }
}

const SEM_PERFIL = 'Escolha o seu nome em Configurações antes de organizar a tela.'
const FALHA = 'Não foi possível salvar agora. Tente de novo em instantes.'

export async function salvarFontesFora(repo: FaixaRepo, papel: PapelQuadro, entrada: unknown): Promise<RespostaAcao> {
  const valida = validarFontesFora(entrada, papel)
  if (!valida.ok) return valida
  try {
    return (await repo.gravar(valida.fora)) ? { ok: true } : { ok: false, erro: SEM_PERFIL }
  } catch (err) {
    console.error('falha ao salvar as fontes da faixa de urgência:', err instanceof Error ? err.message : 'erro desconhecido')
    return { ok: false, erro: FALHA }
  }
}

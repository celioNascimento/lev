import { disposicaoPadrao, resolverDisposicao, validarDisposicao, type EscolhaBloco } from '@/lib/home/blocos'
import type { PapelQuadro } from '@/lib/quadro/compras'
import type { RespostaAcao } from './personalizacao'

// A disposição da tela inicial de cada pessoa (quais blocos, em que ordem, ligados ou não).
// Fica em `perfis_pessoa.preferencias.homeBlocos`: não precisa de tabela nova. A leitura é pelo login da pessoa; a gravação, pelo servidor.

export interface DisposicaoRepo {
  // O que está salvo (a lista crua, para `resolverDisposicao` limpar). null = nada salvo; undefined = o recurso não existe no banco.
  ler(): Promise<unknown | null | undefined>
  // Grava a lista (ou apaga, com null). Devolve false se a pessoa ainda não tem perfil (não escolheu o nome).
  gravar(escolhas: EscolhaBloco[] | null): Promise<boolean>
}

// Nunca quebra a tela inicial: sem recurso, sem nada salvo ou com erro de leitura, vale o padrão do papel.
export async function lerDisposicao(repo: DisposicaoRepo, papel: PapelQuadro): Promise<EscolhaBloco[]> {
  try {
    return resolverDisposicao(await repo.ler(), papel)
  } catch (err) {
    console.error('falha ao ler a organização da tela inicial:', err instanceof Error ? err.message : 'erro desconhecido')
    return disposicaoPadrao(papel)
  }
}

const SEM_PERFIL = 'Escolha o seu nome em Configurações antes de organizar a tela.'
const FALHA = 'Não foi possível salvar agora. Tente de novo em instantes.'

export async function salvarDisposicao(repo: DisposicaoRepo, papel: PapelQuadro, entrada: unknown): Promise<RespostaAcao> {
  const valida = validarDisposicao(entrada, papel)
  if (!valida.ok) return valida
  return gravar(repo, valida.escolhas)
}

// Volta para a tela padrão: apaga o que a pessoa tinha salvo.
export async function restaurarDisposicao(repo: DisposicaoRepo): Promise<RespostaAcao> {
  return gravar(repo, null)
}

async function gravar(repo: DisposicaoRepo, escolhas: EscolhaBloco[] | null): Promise<RespostaAcao> {
  try {
    return (await repo.gravar(escolhas)) ? { ok: true } : { ok: false, erro: SEM_PERFIL }
  } catch (err) {
    console.error('falha ao salvar a organização da tela inicial:', err instanceof Error ? err.message : 'erro desconhecido')
    return { ok: false, erro: FALHA }
  }
}

import { validarNomePessoa } from '@/lib/perfil'
import type { RespostaAcao } from './personalizacao'

// O perfil da pessoa (hoje só o nome). A leitura é pelo login dela; a gravação, pelo servidor, depois de conferir o login.

export interface PerfilRepo {
  // O nome da pessoa: string = já tem; null = ainda não escolheu; undefined = o recurso ainda não existe no banco (migration não aplicada).
  nome(): Promise<string | null | undefined>
  salvarNome(nome: string): Promise<void>
}

export async function salvarMeuNome(repo: PerfilRepo, e: { nome: unknown }): Promise<RespostaAcao> {
  const valido = validarNomePessoa(e.nome)
  if (!valido.ok) return valido
  try {
    await repo.salvarNome(valido.nome)
    return { ok: true }
  } catch (err) {
    console.error('falha ao salvar o nome:', err instanceof Error ? err.message : 'erro desconhecido')
    return { ok: false, erro: 'Não foi possível salvar agora. Tente de novo em instantes.' }
  }
}

// Precisa pedir o nome? Só quando o banco já tem a tabela e a pessoa ainda não escolheu. Se a tabela não existe (migration não
// aplicada) ou a leitura falha, NÃO bloqueia o app: pedir um nome que não dá para salvar trancaria a pessoa fora.
export async function precisaDoNome(repo: PerfilRepo): Promise<boolean> {
  try {
    return (await repo.nome()) === null
  } catch (err) {
    console.error('falha ao ler o nome:', err instanceof Error ? err.message : 'erro desconhecido')
    return false
  }
}

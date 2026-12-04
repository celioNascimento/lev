import { redirect } from 'next/navigation'
import { PainelCofre } from '@/components/PainelCofre'
import { obterUsuarioAtual } from '@/lib/auth/sessao'
import { casaIdsDoEspaco } from '@/lib/espaco/espaco'
import { lerEspacoDoPedido } from '@/lib/espaco/servidor'
import { criarClienteAdmin } from '@/lib/supabase/admin'
import { criarClienteServidor } from '@/lib/supabase/server'
import type { DadosFamilia } from '@/lib/cofre/familia'
import { criarCofreRepo } from '@/services/cofre-repo'
import { FaixaEspaco } from '@/components/FaixaEspaco'

// O loader do cofre (servidor): confere o login e entrega ao navegador SÓ texto cifrado (o perfil com as chaves envelopadas e os blocos
// dos itens) e chaves públicas. Quem decifra é o aparelho, com a senha-mestra. Leitura pelo cliente do usuário (RLS: só o dele, com 2º fator).
// O seletor Tudo/Meu/Família filtra a LISTA (o cofre pessoal e o da família são lidos sempre; o que sobe é o que o espaço pede).
// Os itens da Família só sobem para quem já tem a chave da família (sem ela, não teriam como abrir).
export async function CofreDaPessoa() {
  const usuario = await obterUsuarioAtual()
  if (!usuario) redirect('/entrar')
  const repo = criarCofreRepo(await criarClienteServidor(), criarClienteAdmin(), usuario.id)
  const [casas, perfil, espaco] = await Promise.all([repo.casas(), repo.lerPerfil(), lerEspacoDoPedido()])
  const seletor = <FaixaEspaco />
  const pessoal = casas.find((c) => c.tipo === 'pessoal')?.id ?? null
  if (perfil === undefined) return <PainelCofre situacao="sem_tabela" casas={[]} perfil={null} linhas={[]} familia={null} seletor={seletor} />
  if (!pessoal) return <PainelCofre situacao="sem_casa" casas={casas} perfil={perfil} linhas={[]} familia={null} seletor={seletor} />

  let familia: DadosFamilia | null = null
  const casaFamilia = casas.find((c) => c.tipo === 'familia')?.id ?? null
  if (perfil && casaFamilia) {
    const [chave, membros] = await Promise.all([repo.lerChaveDaCasa(casaFamilia), repo.listarMembros(casaFamilia)])
    // `undefined` = a atualização do banco da Família ainda não foi aplicada: o cofre fica só com o "Meu".
    if (chave !== undefined && membros !== undefined) {
      const avisos = chave ? await repo.listarAvisos(casaFamilia) : []
      familia = { casaId: casaFamilia, usuarioId: usuario.id, chave, membros, avisos }
    }
  }

  const doEspaco = casaIdsDoEspaco(casas, espaco) ?? casas.map((c) => c.id)
  const ids = doEspaco.filter((id) => id !== casaFamilia || Boolean(familia?.chave))
  const linhas = perfil ? await repo.listarItens(ids) : []
  return <PainelCofre situacao="ok" casas={casas} perfil={perfil} linhas={linhas} familia={familia} seletor={seletor} />
}

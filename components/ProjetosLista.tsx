import { redirect } from 'next/navigation'
import { PainelProjetos } from '@/components/PainelProjetos'
import { obterUsuarioAtual } from '@/lib/auth/sessao'
import { totalPrevistoPorProjeto } from '@/lib/projetos/orcamento'
import { criarClienteDoEspaco } from '@/lib/supabase/leitura'
import { listarItensProjeto, listarPrevistos, listarProjetos } from '@/services/projetos-repo'

// Lê a sessão e os dados no servidor e entrega a lista de projetos pronta.
export async function ProjetosLista({ abrirNovo = false }: { abrirNovo?: boolean }) {
  const usuario = await obterUsuarioAtual()
  if (!usuario) redirect('/entrar')

  const db = await criarClienteDoEspaco()
  const [projetos, itens, previstos] = await Promise.all([listarProjetos(db), listarItensProjeto(db), listarPrevistos(db)])
  const totais = totalPrevistoPorProjeto(itens, previstos)
  return (
    <PainelProjetos
      abrirNovo={abrirNovo}
      projetos={projetos.map((projeto) => ({
        projeto,
        previsto: totais.get(projeto.id) ?? 0,
        itens: itens.filter((i) => i.projetoId === projeto.id).length,
      }))}
    />
  )
}

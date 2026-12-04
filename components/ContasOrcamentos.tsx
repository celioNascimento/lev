import { redirect } from 'next/navigation'
import { PainelOrcamentos } from '@/components/PainelOrcamentos'
import { obterUsuarioAtual } from '@/lib/auth/sessao'
import { montarOrcamentos } from '@/lib/financas/orcamentos'
import { deslocarMes, inicioBusca, mesDeHoje } from '@/lib/financas/periodo'
import { mediaPorGrupo, mediaPorSub } from '@/lib/financas/saude'
import { criarClienteDoEspaco } from '@/lib/supabase/leitura'
import { listarTransacoes } from '@/services/financas-repo'
import { listarOrcamentosExcluidos, listarOrcamentosSub } from '@/services/orcamentos-repo'
import { carregarCategorias, listarOrcamentos } from '@/services/personalizacao-repo'

// Loader da tela de Orçamentos: médias dos meses completos anteriores (sem as compras "fora da média"), tetos já salvos e a lista de categorias.
export async function ContasOrcamentos() {
  const usuario = await obterUsuarioAtual()
  if (!usuario) redirect('/entrar')

  const mes = mesDeHoje()
  const db = await criarClienteDoEspaco()
  const [transacoes, categorias, orcamentos, orcamentosSub, excluidos] = await Promise.all([
    listarTransacoes(db, inicioBusca(deslocarMes(mes, -3))),
    carregarCategorias(db),
    listarOrcamentos(db),
    listarOrcamentosSub(db),
    listarOrcamentosExcluidos(db),
  ])

  const { regras } = categorias
  const linhas = montarOrcamentos({
    grupos: [...categorias.grupos, 'Outros'],
    medias: mediaPorGrupo(transacoes, mes, regras),
    mediasSub: mediaPorSub(transacoes, mes, regras),
    orcamentos,
    orcamentosSub,
    excluidos,
  })
  return <PainelOrcamentos linhas={linhas} />
}

import { notFound, redirect } from 'next/navigation'
import { PainelProjeto } from '@/components/PainelProjeto'
import { obterUsuarioAtual } from '@/lib/auth/sessao'
import { deslocarMes, inicioBusca, mesDeHoje } from '@/lib/financas/periodo'
import { comprasSemProjeto, gastosDoProjeto, previstoXGasto } from '@/lib/projetos/gastos'
import { montarOrcamento } from '@/lib/projetos/orcamento'
import { criarClienteDoEspaco } from '@/lib/supabase/leitura'
import { criarClienteServidor } from '@/lib/supabase/server'
import { espacoDoProjeto } from '@/services/mover-projeto-repo'
import { listarTransacoes } from '@/services/financas-repo'
import { carregarCategorias, listarConfigCartao } from '@/services/personalizacao-repo'
import { listarItensProjeto, listarLinksItens, listarNotasMes, listarPrevistos, listarProjetos } from '@/services/projetos-repo'

const ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

// A tela de UM projeto. Id que não existe (ou que não é da casa) vira 404.
export async function ProjetoDetalhe({ id }: { id: string }) {
  const usuario = await obterUsuarioAtual()
  if (!usuario) redirect('/entrar')
  if (!ID.test(id)) notFound()

  const db = await criarClienteDoEspaco()
  const projetos = await listarProjetos(db)
  const projeto = projetos.find((p) => p.id === id)
  if (!projeto) notFound()
  const itens = await listarItensProjeto(db, id)
  const itemIds = itens.map((i) => i.id)
  const hoje = mesDeHoje()
  // Compras marcadas podem ser de meses atrás: lê dois anos. As "recentes" para adicionar são só as dos últimos três meses.
  const [previstos, links, notas, transacoes, categorias, casa, espaco] = await Promise.all([
    listarPrevistos(db, itemIds),
    listarLinksItens(db, itemIds),
    listarNotasMes(db, id),
    listarTransacoes(db, inicioBusca(deslocarMes(hoje, -24)), undefined, { inteiras: true }),
    carregarCategorias(db),
    listarConfigCartao(db),
    // Onde o projeto está e se há para onde mover: lê com o login da pessoa, não com o filtro do espaço da tela.
    criarClienteServidor().then((u) => espacoDoProjeto(u, id)),
  ])
  const orcamento = montarOrcamento(itens, previstos, links)
  const caixa = casa ?? undefined
  const gastos = gastosDoProjeto(transacoes, id, categorias.regras, caixa)
  const recentes = transacoes.filter((t) => t.data >= `${deslocarMes(hoje, -3)}-01`)
  return (
    <PainelProjeto
      projeto={projeto}
      orcamento={orcamento}
      notas={notas}
      mesAtual={hoje}
      espaco={espaco ?? undefined}
      gastos={{
        opcao: { id, nome: projeto.nome, itens: itens.map((i) => ({ id: i.id, nome: i.nome })) },
        dados: gastos,
        comparativo: previstoXGasto(orcamento, gastos),
        avulsas: comprasSemProjeto(recentes, categorias.regras),
      }}
    />
  )
}

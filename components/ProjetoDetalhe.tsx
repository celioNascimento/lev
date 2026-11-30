import { notFound, redirect } from 'next/navigation'
import { PainelProjeto } from '@/components/PainelProjeto'
import { obterUsuarioAtual } from '@/lib/auth/sessao'
import { mesDeHoje } from '@/lib/financas/periodo'
import { montarOrcamento } from '@/lib/projetos/orcamento'
import { criarClienteServidor } from '@/lib/supabase/server'
import { listarItensProjeto, listarLinksItens, listarNotasMes, listarPrevistos, listarProjetos } from '@/services/projetos-repo'

const ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

// A tela de UM projeto. Id que não existe (ou que não é da casa) vira 404.
export async function ProjetoDetalhe({ id }: { id: string }) {
  const usuario = await obterUsuarioAtual()
  if (!usuario) redirect('/entrar')
  if (!ID.test(id)) notFound()

  const db = await criarClienteServidor()
  const projetos = await listarProjetos(db)
  const projeto = projetos.find((p) => p.id === id)
  if (!projeto) notFound()
  const itens = await listarItensProjeto(db, id)
  const itemIds = itens.map((i) => i.id)
  const [previstos, links, notas] = await Promise.all([listarPrevistos(db, itemIds), listarLinksItens(db, itemIds), listarNotasMes(db, id)])
  return <PainelProjeto projeto={projeto} orcamento={montarOrcamento(itens, previstos, links)} notas={notas} mesAtual={mesDeHoje()} />
}

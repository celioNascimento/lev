import { notFound, redirect } from 'next/navigation'
import { PainelTag } from '@/components/PainelTag'
import { obterUsuarioAtual } from '@/lib/auth/sessao'
import { deslocarMes, inicioBusca, mesDeHoje } from '@/lib/financas/periodo'
import { resumoDaTag, sugestoesDoPeriodo } from '@/lib/financas/tags'
import { criarClienteDoEspaco } from '@/lib/supabase/leitura'
import { listarTags, listarTransacoes } from '@/services/financas-repo'
import { carregarCategorias } from '@/services/personalizacao-repo'

const ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

// A tela de UMA tag. Id que não existe (ou que não é da casa) vira 404.
export async function ContasTag({ id }: { id: string }) {
  const usuario = await obterUsuarioAtual()
  if (!usuario) redirect('/entrar')
  if (!ID.test(id)) notFound()

  const db = await criarClienteDoEspaco()
  const [tags, transacoes, { regras }] = await Promise.all([listarTags(db), listarTransacoes(db, inicioBusca(deslocarMes(mesDeHoje(), -12)), undefined, { inteiras: true }), carregarCategorias(db)])
  const tag = tags.find((t) => t.id === id)
  if (!tag) notFound()
  return <PainelTag tag={tag} resumo={resumoDaTag(transacoes, id, regras)} sugestoes={sugestoesDoPeriodo(transacoes, tag, regras)} />
}

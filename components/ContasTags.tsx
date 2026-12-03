import { redirect } from 'next/navigation'
import { PainelTags } from '@/components/PainelTags'
import { obterUsuarioAtual } from '@/lib/auth/sessao'
import { deslocarMes, inicioBusca, mesDeHoje } from '@/lib/financas/periodo'
import { resumoDaTag } from '@/lib/financas/tags'
import { criarClienteDoEspaco } from '@/lib/supabase/leitura'
import { listarTags, listarTransacoes } from '@/services/financas-repo'
import { carregarCategorias } from '@/services/personalizacao-repo'

// Janela das compras lidas para somar as tags: um ano, para uma viagem antiga ainda aparecer.
export async function ContasTags() {
  const usuario = await obterUsuarioAtual()
  if (!usuario) redirect('/entrar')

  const db = await criarClienteDoEspaco()
  const [tags, transacoes, { regras }] = await Promise.all([listarTags(db), listarTransacoes(db, inicioBusca(deslocarMes(mesDeHoje(), -12)), undefined, { inteiras: true }), carregarCategorias(db)])
  const itens = tags.map((tag) => {
    const r = resumoDaTag(transacoes, tag.id, regras)
    return { tag, total: r.total, quantidade: r.quantidade }
  })
  return <PainelTags itens={itens} />
}

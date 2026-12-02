import { redirect } from 'next/navigation'
import { PainelCategorias } from '@/components/PainelCategorias'
import { obterUsuarioAtual } from '@/lib/auth/sessao'
import { CATEGORIAS_RENDA_SUGERIDAS, GRUPOS, GRUPO_OUTROS, categoriasDeRendaProprias } from '@/lib/financas/categorias'
import { contarComprasPorCategoria, contarEntradasPorCategoria } from '@/lib/financas/categorias-uso'
import { deslocarMes, inicioBusca, mesDeHoje } from '@/lib/financas/periodo'
import { criarClienteDoEspaco } from '@/lib/supabase/leitura'
import { listarTransacoes } from '@/services/financas-repo'
import { carregarCategorias, listarCategoriasRendaUsuario } from '@/services/personalizacao-repo'

export async function ContasCategorias() {
  const usuario = await obterUsuarioAtual()
  if (!usuario) redirect('/entrar')

  const db = await criarClienteDoEspaco()
  const [transacoes, { regras, grupos }, nomesRenda] = await Promise.all([listarTransacoes(db, inicioBusca(deslocarMes(mesDeHoje(), -3))), carregarCategorias(db), listarCategoriasRendaUsuario(db)])
  const contagem = contarComprasPorCategoria(transacoes, regras)
  const proprias = grupos.filter((g) => !GRUPOS.includes(g)).map((nome) => ({ nome, compras: contagem.get(nome) ?? 0 }))
  const entradas = contarEntradasPorCategoria(transacoes, regras)
  const renda = categoriasDeRendaProprias(regras, nomesRenda).map((nome) => ({ nome, entradas: entradas.get(nome) ?? 0 }))
  return <PainelCategorias proprias={proprias} doLev={GRUPOS.filter((g) => g !== GRUPO_OUTROS)} renda={renda} rendaDoLev={CATEGORIAS_RENDA_SUGERIDAS} />
}

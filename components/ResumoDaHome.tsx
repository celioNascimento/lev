import { cache } from 'react'
import { FichasDoResumo, ProjetosAtivos, type FichaId } from '@/components/ResumoHome'
import { criarClienteDoEspaco } from '@/lib/supabase/leitura'
import { lerResumoDasContas, lerResumoDasContasAPagar, lerResumoDosProjetos } from '@/services/home-resumo'

// A leitura dos números está em `services/home-resumo.ts` (a mesma que o widget usa).
// O mesmo pedido lê cada pedaço uma vez só, mesmo que dois blocos precisem dele (ex.: "Falta nos projetos" e "Projetos ativos").
const lerContas = cache(lerResumoDasContas)
const lerContasAPagar = cache(lerResumoDasContasAPagar)
const lerProjetos = cache(lerResumoDosProjetos)

// Os quadradinhos do resumo, na ordem que a pessoa escolheu. Só lê do banco o que as fichas pedidas usam. Lê no servidor a cada visita.
export async function FichasDaHome({ ordem }: { ordem: FichaId[] }) {
  const db = await criarClienteDoEspaco()
  const quer = (...ids: FichaId[]) => ids.some((id) => ordem.includes(id))
  const [contas, projetos, contasAPagar] = await Promise.all([
    quer('saldo', 'fatura', 'investimentos') ? lerContas(db) : null,
    quer('falta-projetos') ? lerProjetos(db) : null,
    quer('falta-pagar') ? lerContasAPagar(db) : null,
  ])
  return <FichasDoResumo ordem={ordem} saldoContas={contas?.saldoContas ?? null} fatura={contas?.fatura ?? null} investimentos={contas?.investimentos ?? null} projetos={projetos} contasAPagar={contasAPagar} />
}

export async function ProjetosAtivosDaHome() {
  return <ProjetosAtivos projetos={await lerProjetos(await criarClienteDoEspaco())} />
}

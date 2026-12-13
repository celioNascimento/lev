import { AvisoNoCelular } from '@/components/AvisoNoCelular'
import { CabecalhoModulo } from '@/components/CabecalhoModulo'
import { EspacoNaBarra } from '@/components/EspacoNaBarra'
import { ListaContasAPagar } from '@/components/ListaContasAPagar'
import type { AcoesContasAPagar } from '@/hooks/useContasAPagar'
import type { Candidata, Correspondencia } from '@/lib/financas/contas-a-pagar-extrato'
import type { LinhaPagar, OcorrenciaConta, ResumoContas } from '@/lib/financas/contas-a-pagar'
import { formatarReais } from '@/lib/financas/formatar'
import type { PreferenciasDeAviso } from '@/lib/quadro/avisos-compromissos'
import type { ChaveDeAviso } from '@/services/avisos-preferencias'

type Props = {
  mes: { atual: string; hoje: string; limite: string }
  doMes: LinhaPagar[]
  atrasadas: OcorrenciaConta[]
  resumo: ResumoContas
  grupos: string[]
  manuais: { id: string; nome: string }[]
  hoje: string
  correspondencias?: Correspondencia[]
  candidatas?: Record<string, Candidata[]>
  acoes?: AcoesContasAPagar
  // As chaves de aviso da pessoa (por pessoa); sem isto o cartão só liga/desliga o aviso neste celular.
  avisos?: { preferencias: PreferenciasDeAviso; chaves: ChaveDeAviso[] }
}

// A aba Contas a pagar: quanto falta pagar, quanto já foi, e a lista do mês para ir marcando.
export function PainelContasAPagar({ mes, doMes, atrasadas, resumo, grupos, manuais, hoje, correspondencias, candidatas, acoes, avisos }: Props) {
  const detalhe = resumo.faltam === 0 ? 'Tudo pago' : `${resumo.faltam} ${resumo.faltam === 1 ? 'conta' : 'contas'}${resumo.atrasadas > 0 ? `, ${resumo.atrasadas} atrasada${resumo.atrasadas === 1 ? '' : 's'}` : ''}`
  return (
    <>
      <CabecalhoModulo
        rotulo="Falta pagar"
        titulo="Contas a pagar"
        mesAbaixo
        valor={formatarReais(resumo.falta)}
        detalhes={[
          { rotulo: 'Faltam', valor: detalhe, tom: resumo.atrasadas > 0 ? 'ruim' : undefined },
          { rotulo: 'Já pago', valor: formatarReais(resumo.pago), tom: resumo.pagas > 0 ? 'bom' : undefined },
        ]}
        mes={{ atual: mes.atual, hoje: mes.hoje, rota: '/contas/pagar', limite: mes.limite }}
        espaco={<EspacoNaBarra />}
      />
      <main className="mx-auto mt-4 flex w-full max-w-2xl flex-col gap-5 px-4">
        <ListaContasAPagar doMes={doMes} atrasadas={atrasadas} grupos={grupos} manuais={manuais} hoje={hoje} correspondencias={correspondencias} candidatas={candidatas} acoes={acoes} />
        <AvisoNoCelular preferencias={avisos?.preferencias} chaves={avisos?.chaves} />
        <p className="px-1 text-sm text-zinc-600">O valor com ~ é o estimado; ao pagar, você informa o real. A fatura do cartão marca sozinha quando o Levia vê o pagamento.</p>
      </main>
    </>
  )
}

import { AbasDasAnalises, type LeituraNaTela } from '@/components/AbasDasAnalises'
import { CabecalhoModulo } from '@/components/CabecalhoModulo'
import { EspacoNaBarra } from '@/components/EspacoNaBarra'
import { fraseDoTopo, rotuloDaVariacao, type Analise } from '@/lib/analises/analise'
import { formatarReais } from '@/lib/financas/formatar'
import { rotuloMes } from '@/lib/financas/periodo'

// A tela de análises: o resumo no topo (três números e a frase principal) e, embaixo, as abas. Só mostra o que o Levia calculou
// (lib/analises/analise.ts); nada aqui grava dado nem chama IA.
export function PainelAnalises({ analise, leitura = null }: { analise: Analise; leitura?: LeituraNaTela | null }) {
  const { resumo } = analise
  const nomeAnterior = rotuloMes(analise.mesAnterior).split(' de ')[0]
  const frase = fraseDoTopo(analise)
  return (
    <>
      <CabecalhoModulo
        rotulo="Análises"
        modulo="analises"
        voltar={{ href: '/', rotulo: 'Início' }}
        espaco={<EspacoNaBarra />}
        colunas={[
          { rotulo: 'Sobra do mês', valor: resumo.sobraDoMes === null ? '—' : formatarReais(resumo.sobraDoMes), tom: resumo.sobraDoMes === null ? undefined : resumo.sobraDoMes < 0 ? 'ruim' : 'bom' },
          { rotulo: 'Pedem atenção', valor: String(resumo.pontos), tom: resumo.urgentes > 0 ? 'ruim' : undefined },
          {
            rotulo: `Gasto vs ${nomeAnterior}`,
            valor: resumo.variacaoPercentual === null ? '—' : rotuloDaVariacao(resumo),
            tom: resumo.variacaoPercentual === null || resumo.variacaoPercentual === 0 ? undefined : resumo.variacaoPercentual > 0 ? 'ruim' : 'bom',
          },
        ]}
      >
        {frase ? <p className="mt-3 text-base text-zinc-800">{frase}</p> : null}
        <p className="mt-1 text-sm text-zinc-600">Comparado com {nomeAnterior} até o dia {analise.ateODia}.</p>
      </CabecalhoModulo>

      <main className="mx-auto mt-4 flex w-full max-w-2xl flex-col gap-3 px-4 pb-8">
        <AbasDasAnalises analise={analise} leitura={leitura} />
      </main>
    </>
  )
}

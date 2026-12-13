import { CabecalhoModulo } from '@/components/CabecalhoModulo'
import { ListaDeCards } from '@/components/ListaDeCards'
import { WidgetNasConfiguracoes } from '@/components/WidgetNasConfiguracoes'
import { secoesConfig } from '@/lib/configuracoes'

// A página inicial das Configurações: só a lista. Cada assunto tem a sua tela.
export function PainelConfiguracoes({ gerirFamilia = false }: { gerirFamilia?: boolean }) {
  return (
    <>
      <CabecalhoModulo rotulo="Configurações" voltar={{ href: '/contas', rotulo: 'Mês' }} />
      <main className="mx-auto mt-4 flex w-full max-w-2xl flex-col gap-4 px-5">
        <ListaDeCards secoes={secoesConfig({ gerirFamilia })} />
        <WidgetNasConfiguracoes />
      </main>
    </>
  )
}

import { Suspense } from 'react'
import { redirect } from 'next/navigation'
import { FaixaDaHome, ProximosDiasDaHome } from '@/components/AtencaoDaHome'
import { EsqueletoResumoHome } from '@/components/EsqueletoContas'
import { ListaDeCards } from '@/components/ListaDeCards'
import { CofreDaHome, ComprasDaHome, ProximoCompromissoDaHome, VeiculosDaHome } from '@/components/ModulosDaHome'
import { FichasDaHome, ProjetosAtivosDaHome } from '@/components/ResumoDaHome'
import type { FichaId } from '@/components/ResumoHome'
import { obterUsuarioAtual } from '@/lib/auth/sessao'
import { pecasDaHome, type BlocoId } from '@/lib/home/blocos'
import { ROTA_PERSONALIZAR_INICIO } from '@/lib/menu-lev'
import { criarClienteAdmin } from '@/lib/supabase/admin'
import { criarClienteDoEspaco } from '@/lib/supabase/leitura'
import { criarClienteServidor } from '@/lib/supabase/server'
import { lerDisposicao } from '@/services/home-disposicao'
import { criarDisposicaoRepo } from '@/services/home-disposicao-repo'
import { papelDaPessoa } from '@/services/papel-repo'

// Tudo o que só quem está logado pode ver. Lê a sessão no servidor a cada visita.
// Em cima fica sempre a faixa de urgência (atrasado, hoje, pedindo resposta; some quando não há). Abaixo, uma lista de blocos que cada pessoa
// liga, desliga e move (docs/passagem-home-atencao.md). As ferramentas ficam só no ☰ do topo, junto com o Sair, o tema e o aviso do segundo aparelho.
export async function AreaProtegida() {
  const usuario = await obterUsuarioAtual()
  if (!usuario) redirect('/entrar')
  const papel = (await papelDaPessoa(await criarClienteDoEspaco(), usuario.id)) ?? 'adulto'
  const escolhas = await lerDisposicao(criarDisposicaoRepo(await criarClienteServidor(), criarClienteAdmin(), usuario.id), papel)

  return (
    <>
      <Suspense fallback={null}>
        <FaixaDaHome />
      </Suspense>
      {pecasDaHome(escolhas).map((peca) => (
        // Cada bloco lê o banco por conta própria: um não espera o outro.
        <Suspense key={peca.tipo === 'fichas' ? `fichas:${peca.ids.join(',')}` : peca.id} fallback={<EsqueletoResumoHome />}>
          {peca.tipo === 'fichas' ? <FichasDaHome ordem={peca.ids as FichaId[]} /> : <BlocoDeCartao id={peca.id} />}
        </Suspense>
      ))}
      <ListaDeCards secoes={[{ titulo: null, itens: [{ rotulo: 'Personalizar a tela inicial', descricao: 'Escolha o que aparece aqui e em que ordem.', href: ROTA_PERSONALIZAR_INICIO, icone: 'personalizar' }] }]} />
    </>
  )
}

// Os blocos de largura inteira, cada um lendo o que precisa.
function BlocoDeCartao({ id }: { id: BlocoId }) {
  switch (id) {
    case 'proximos-dias':
      return <ProximosDiasDaHome />
    case 'projetos-ativos':
      return <ProjetosAtivosDaHome />
    case 'lista-de-compras':
      return <ComprasDaHome />
    case 'veiculos':
      return <VeiculosDaHome />
    case 'cofre':
      return <CofreDaHome />
    case 'proximo-compromisso':
      return <ProximoCompromissoDaHome />
    default:
      return null
  }
}

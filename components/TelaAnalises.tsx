import { redirect } from 'next/navigation'
import { CabecalhoModulo } from '@/components/CabecalhoModulo'
import { PainelAnalises } from '@/components/PainelAnalises'
import { obterUsuarioAtual } from '@/lib/auth/sessao'
import { diaDeHoje } from '@/lib/financas/periodo'
import { quandoFoiEnviada } from '@/lib/muse/leitura'
import { criarClienteAdmin } from '@/lib/supabase/admin'
import { criarClienteServidor } from '@/lib/supabase/server'
import { lerAnaliseDaCasa } from '@/services/analises-leitor'
import { lerLeituraDoMuse } from '@/services/muse-leitura'
import { criarLeituraRepo } from '@/services/muse-leitura-repo'
import { contextoGestaoDaPessoa } from '@/services/familia-gestao-repo'

// A análise é da casa Família e só para adulto (igual ao Muse): filho e tablet não veem. A leitura vai pela chave de serviço, presa à casa da sessão.
export async function TelaAnalises() {
  const usuario = await obterUsuarioAtual()
  if (!usuario) redirect('/entrar')
  const ctx = await contextoGestaoDaPessoa(await criarClienteServidor(), usuario.id)
  if (!ctx || ctx.papel !== 'adulto') {
    return (
      <>
        <CabecalhoModulo rotulo="Análises" modulo="analises" voltar={{ href: '/', rotulo: 'Início' }} />
        <main className="mx-auto mt-4 w-full max-w-2xl px-4">
          <p className="rounded-2xl bg-lev-card p-4 text-base text-zinc-600 shadow-sm ring-1 ring-zinc-200">As análises são só para os adultos da família.</p>
        </main>
      </>
    )
  }
  const admin = criarClienteAdmin()
  const agora = new Date()
  const [analise, leitura] = await Promise.all([
    lerAnaliseDaCasa(admin, { casaId: ctx.casaId, userId: usuario.id, hoje: diaDeHoje() }),
    // A leitura do Muse é só do dono da chave: lida pelo id da sessão, nunca de um pedido.
    lerLeituraDoMuse(criarLeituraRepo(admin), usuario.id, agora),
  ])
  return <PainelAnalises analise={analise} leitura={leitura ? { achados: leitura.achados, quando: quandoFoiEnviada(leitura.enviadaEm, agora) } : null} />
}

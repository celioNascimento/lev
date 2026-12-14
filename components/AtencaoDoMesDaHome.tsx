import { unstable_rethrow } from 'next/navigation'
import { CartaoDaAtencaoDoMes } from '@/components/CartaoDaAtencaoDoMes'
import { obterUsuarioAtual } from '@/lib/auth/sessao'
import { diaDeHoje } from '@/lib/financas/periodo'
import { cardDaAtencaoDoMes, type CardDaAtencao } from '@/lib/home/atencao-bloco'
import { quandoFoiEnviada } from '@/lib/muse/leitura'
import { criarClienteAdmin } from '@/lib/supabase/admin'
import { criarClienteServidor } from '@/lib/supabase/server'
import { lerAnaliseDaCasa } from '@/services/analises-leitor'
import { contextoGestaoDaPessoa } from '@/services/familia-gestao-repo'
import { lerLeituraDoMuse } from '@/services/muse-leitura'
import { criarLeituraRepo } from '@/services/muse-leitura-repo'

// O bloco "Atenção do mês": a mesma análise da tela Análises (só adulto, casa Família) e a Leitura do Muse do próprio dono, lida pela sessão.
// Falha sozinho: um bloco opcional não pode derrubar a tela inicial.
export async function AtencaoDoMesDaHome() {
  const card = await lerCard()
  return card ? <CartaoDaAtencaoDoMes card={card} /> : null
}

async function lerCard(): Promise<CardDaAtencao | null> {
  try {
    const usuario = await obterUsuarioAtual()
    if (!usuario) return null
    const ctx = await contextoGestaoDaPessoa(await criarClienteServidor(), usuario.id)
    if (!ctx || ctx.papel !== 'adulto') return null
    const admin = criarClienteAdmin()
    const agora = new Date()
    const [analise, leitura] = await Promise.all([
      lerAnaliseDaCasa(admin, { casaId: ctx.casaId, userId: usuario.id, hoje: diaDeHoje() }),
      lerLeituraDoMuse(criarLeituraRepo(admin), usuario.id, agora),
    ])
    return cardDaAtencaoDoMes(analise, leitura ? { achados: leitura.achados, quando: quandoFoiEnviada(leitura.enviadaEm, agora) } : null)
  } catch (e) {
    unstable_rethrow(e)
    console.error('falha ao ler a atenção do mês para a tela inicial:', e instanceof Error ? e.message : 'erro desconhecido')
    return null
  }
}

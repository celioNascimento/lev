import { cache } from 'react'
import { FaixaDeUrgencia } from '@/components/FaixaDeUrgencia'
import { ListaDeProximosDias } from '@/components/ListaDeProximosDias'
import { obterUsuarioAtual } from '@/lib/auth/sessao'
import { lerEspacoDoPedido } from '@/lib/espaco/servidor'
import { diaDeHoje } from '@/lib/financas/periodo'
import { separarComFaixa } from '@/lib/home/faixa'
import { criarClienteAdmin } from '@/lib/supabase/admin'
import { criarClienteDoEspaco } from '@/lib/supabase/leitura'
import { criarClienteServidor } from '@/lib/supabase/server'
import { lerItensDaHome, type ItensDaHome } from '@/services/home-itens'

// Junta as fontes UMA vez por pedido (a faixa de urgência e o bloco "Próximos dias" usam os mesmos itens).
// A leitura em si está em `services/home-itens.ts` (a mesma que o widget usa); aqui só se escolhem os clientes pelo login dos cookies.
const lerItens = cache(async (): Promise<ItensDaHome | null> => {
  const usuario = await obterUsuarioAtual()
  if (!usuario) return null
  return lerItensDaHome({
    clientes: { db: await criarClienteDoEspaco(), dbSemFiltro: await criarClienteServidor(), admin: criarClienteAdmin() },
    usuarioId: usuario.id,
    espaco: await lerEspacoDoPedido(),
    hoje: diaDeHoje(),
    incluirMuse: true,
  })
})

// A faixa de notificação do topo: atrasado, de hoje ou pedindo resposta. Fica sempre na tela (não é um bloco) e some quando não há nada.
export async function FaixaDaHome() {
  const lido = await lerItens()
  if (!lido) return null
  return <FaixaDeUrgencia urgentes={separarComFaixa(lido.itens, lido.hoje, lido.fora).urgentes} hoje={lido.hoje} />
}

// O bloco "Próximos dias": o resto dos próximos 7 dias, que a pessoa liga, desliga e move.
export async function ProximosDiasDaHome() {
  const lido = await lerItens()
  if (!lido) return null
  return <ListaDeProximosDias itens={separarComFaixa(lido.itens, lido.hoje, lido.fora).proximos} hoje={lido.hoje} />
}

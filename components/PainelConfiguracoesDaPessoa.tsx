import { PainelConfiguracoes } from '@/components/PainelConfiguracoes'
import { obterUsuarioAtual } from '@/lib/auth/sessao'
import { cadastroAberto } from '@/lib/familia/chave'
import { podeGerirAFamilia } from '@/lib/familia/pode-gerir'
import { criarClienteAdmin } from '@/lib/supabase/admin'
import { criarClienteServidor } from '@/lib/supabase/server'
import { contextoGestaoDaPessoa } from '@/services/familia-gestao-repo'
import { contarPedidosPendentes } from '@/services/muse-decisoes'
import { criarDecisoesRepo } from '@/services/muse-decisoes-repo'

// A lista das Configurações com a linha "Gerir a família" só para quem pode gerir (chave desligada: não lê nada e não mostra a linha)
// e o número de pedidos do Muse esperando na linha do Muse (falha de leitura = sem número).
export async function PainelConfiguracoesDaPessoa() {
  const usuario = await obterUsuarioAtual()
  const [gerirFamilia, pedidosDoMuse] = usuario
    ? await Promise.all([
        cadastroAberto() ? contextoGestaoDaPessoa(await criarClienteServidor(), usuario.id).then(podeGerirAFamilia) : Promise.resolve(false),
        contarPedidosPendentes(criarDecisoesRepo(criarClienteAdmin()), usuario.id, new Date()),
      ])
    : [false, 0]
  return <PainelConfiguracoes gerirFamilia={gerirFamilia} pedidosDoMuse={pedidosDoMuse} />
}

import { PainelConfiguracoes } from '@/components/PainelConfiguracoes'
import { obterUsuarioAtual } from '@/lib/auth/sessao'
import { cadastroAberto } from '@/lib/familia/chave'
import { podeGerirAFamilia } from '@/lib/familia/pode-gerir'
import { criarClienteServidor } from '@/lib/supabase/server'
import { contextoGestaoDaPessoa } from '@/services/familia-gestao-repo'

// A lista das Configurações com a linha "Gerir a família" só para quem pode gerir. Chave desligada: não lê nada e não mostra a linha.
export async function PainelConfiguracoesDaPessoa() {
  let gerirFamilia = false
  if (cadastroAberto()) {
    const usuario = await obterUsuarioAtual()
    if (usuario) gerirFamilia = podeGerirAFamilia(await contextoGestaoDaPessoa(await criarClienteServidor(), usuario.id))
  }
  return <PainelConfiguracoes gerirFamilia={gerirFamilia} />
}

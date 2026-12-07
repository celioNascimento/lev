import { Suspense } from 'react'
import { LinhaAtualizarSaldos } from '@/components/LinhaAtualizarSaldos'
import { podeAtualizarSaldos } from '@/lib/atualizar-saldos'
import { conexaoBancariaLigada } from '@/lib/recursos'
import { criarClienteServidor } from '@/lib/supabase/server'
import { contextoDoQuadro } from '@/services/quadro-repo'

// Decide se o ⋮ ganha a linha "Atualizar saldos": só adulto, e só com a conexão bancária ligada.
// Componente de servidor (lê a sessão no pedido), por isso vai atrás de um Suspense, como o chip do espaço.
async function LinhaParaAdulto() {
  if (!conexaoBancariaLigada()) return null
  // O cliente é criado fora do try: ler o cookie é o que marca a tela como "de tempo de pedido" e não pode ser engolido.
  const db = await criarClienteServidor()
  const contexto = await contextoDoQuadro(db).catch(() => null)
  if (!podeAtualizarSaldos(contexto?.papel ?? null, true)) return null
  return <LinhaAtualizarSaldos />
}

// Pronto para ir no encaixe `atualizar` dos cabeçalhos de Contas.
export function AtualizarSaldosNaBarra() {
  return (
    <Suspense fallback={null}>
      <LinhaParaAdulto />
    </Suspense>
  )
}

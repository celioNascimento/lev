import { SeletorEspaco } from '@/components/SeletorEspaco'
import { temVariosEspacos } from '@/lib/espaco/espaco'
import { lerEspacoDoPedido } from '@/lib/espaco/servidor'
import { criarClienteServidor } from '@/lib/supabase/server'
import { listarCasas } from '@/services/casas-repo'

// A faixa do seletor de espaço. Só aparece para quem tem a família E o espaço pessoal; hoje (uma casa só) não aparece.
// Sem login ou sem segundo fator, o banco não devolve casa nenhuma e a faixa também some.
export async function FaixaEspaco() {
  // O cliente é criado fora do try: ler o cookie é o que marca a tela como "de tempo de pedido" e não pode ser engolido.
  const db = await criarClienteServidor()
  const casas = await listarCasas(db).catch(() => [])
  if (!temVariosEspacos(casas)) return null
  return (
    <div className="mx-auto w-full max-w-2xl px-5 pt-3">
      <SeletorEspaco inicial={await lerEspacoDoPedido()} />
    </div>
  )
}

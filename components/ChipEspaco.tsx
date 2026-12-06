import { SeletorEspaco } from '@/components/SeletorEspaco'
import { temVariosEspacos } from '@/lib/espaco/espaco'
import { lerEspacoDoPedido } from '@/lib/espaco/servidor'
import { criarClienteServidor } from '@/lib/supabase/server'
import { listarCasas } from '@/services/casas-repo'

// O chip do espaço (Tudo/Meu/Família), que fica na barra de cima das telas. Só aparece para quem tem a família E o espaço pessoal;
// com uma casa só não aparece. Sem login ou sem segundo fator, o banco não devolve casa nenhuma e o chip também some.
// Componente de servidor: quem usa deve pô-lo atrás de um Suspense (lê a sessão e o cookie no pedido).
export async function ChipEspaco() {
  // O cliente é criado fora do try: ler o cookie é o que marca a tela como "de tempo de pedido" e não pode ser engolido.
  const db = await criarClienteServidor()
  const casas = await listarCasas(db).catch(() => [])
  if (!temVariosEspacos(casas)) return null
  return <SeletorEspaco inicial={await lerEspacoDoPedido()} />
}

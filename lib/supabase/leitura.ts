import { cache } from 'react'
import { casaIdsDoEspaco } from '@/lib/espaco/espaco'
import { lerEspacoDoPedido } from '@/lib/espaco/servidor'
import { listarCasas } from '@/services/casas-repo'
import { comFiltroDeEspaco } from './filtro-espaco'
import { criarClienteServidor } from './server'

// O cliente que as telas e as ações usam para LER: com o login da pessoa (RLS) e já filtrado pelo espaço escolhido
// (Meu só o pessoal, Família só a família, Tudo os dois). Com uma casa só, é igual ao cliente comum.
// Num mesmo pedido, as casas são consultadas uma vez só.
export const criarClienteDoEspaco = cache(async () => {
  const db = await criarClienteServidor()
  const casas = await listarCasas(db)
  return comFiltroDeEspaco(db, casaIdsDoEspaco(casas, await lerEspacoDoPedido()))
})

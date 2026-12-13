import { criarClienteAdmin } from '@/lib/supabase/admin'
import { criarClienteDoEspaco } from '@/lib/supabase/leitura'
import { criarClienteServidor } from '@/lib/supabase/server'
import type { PreferenciasDeAviso } from '@/lib/quadro/avisos-compromissos'
import type { PapelQuadro } from '@/lib/quadro/compras'
import { lerPreferenciasDeAviso } from '@/services/avisos-preferencias'
import { criarAvisosPreferenciasRepo } from '@/services/avisos-preferencias-repo'
import { papelDaPessoa } from '@/services/papel-repo'

// O que o cartão "Avisos no celular" precisa saber da pessoa: o papel (decide quais chaves aparecem) e o que ela já escolheu.
export async function carregarAvisosDaPessoa(usuarioId: string): Promise<{ papel: PapelQuadro; preferencias: PreferenciasDeAviso }> {
  const [papel, preferencias] = await Promise.all([
    papelDaPessoa(await criarClienteDoEspaco(), usuarioId),
    criarClienteServidor().then((db) => lerPreferenciasDeAviso(criarAvisosPreferenciasRepo(db, criarClienteAdmin()), usuarioId)),
  ])
  return { papel: papel ?? 'adulto', preferencias }
}

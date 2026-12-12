import { redirect } from 'next/navigation'
import { PainelConferencia } from '@/components/PainelConferencia'
import { obterUsuarioAtual } from '@/lib/auth/sessao'
import { criarClienteDoEspaco } from '@/lib/supabase/leitura'
import { alertasDeConferencia } from '@/services/conferencia'
import { criarConciliacaoRepo } from '@/services/conciliacao-repo'
import { paresSuspeitosDaConferencia } from '@/services/conciliacao-pares'
import { criarClienteAdmin } from '@/lib/supabase/admin'

// Loader da tela de Conferência: lançamentos dos últimos meses que merecem uma olhada.
export async function ContasConferencia() {
  const usuario = await obterUsuarioAtual()
  if (!usuario) redirect('/entrar')

  const db = await criarClienteDoEspaco()
  const [alertas, pares] = await Promise.all([alertasDeConferencia(db), paresSuspeitosDaConferencia(db, criarConciliacaoRepo(db, criarClienteAdmin()))])
  return <PainelConferencia alertas={alertas} pares={pares} />
}

import { redirect } from 'next/navigation'
import { PainelEspacosDasContas } from '@/components/PainelEspacosDasContas'
import { obterUsuarioAtual } from '@/lib/auth/sessao'
import { temVariosEspacos } from '@/lib/espaco/espaco'
import { criarClienteServidor } from '@/lib/supabase/server'
import { listarCasas } from '@/services/casas-repo'
import { listarContasDeTodosOsEspacos } from '@/services/mover-espaco-repo'
import { listarInvestimentosDeTodosOsEspacos } from '@/services/mover-investimento-repo'
import { nomeCurto, rotuloTipo } from '@/lib/financas/investimentos'

// Lê as contas de TODOS os espaços da pessoa (não só o ativo): é daqui que se escolhe o que mover.
export async function ContasEspacosDasContas() {
  const usuario = await obterUsuarioAtual()
  if (!usuario) redirect('/entrar')

  const db = await criarClienteServidor()
  const [casas, contas, invs] = await Promise.all([listarCasas(db), listarContasDeTodosOsEspacos(db), listarInvestimentosDeTodosOsEspacos(db)])
  const tipoDaCasa = new Map(casas.map((c) => [c.id, c.tipo]))
  const lista = contas
    .filter((c) => tipoDaCasa.has(c.casaId))
    .map((c) => ({
      id: c.id,
      nome: c.nome,
      rotulo: `${c.tipo === 'CREDIT' ? 'Cartão de crédito' : 'Conta'}${c.finalNumero ? ` final ${c.finalNumero}` : ''}`,
      espaco: tipoDaCasa.get(c.casaId) === 'pessoal' ? ('meu' as const) : ('familia' as const),
    }))
  const investimentos = invs
    .filter((i) => tipoDaCasa.has(i.casaId))
    .map((i) => ({ id: i.id, nome: nomeCurto(i.nome), rotulo: rotuloTipo({ tipo: i.tipo, subtipo: i.subtipo }), espaco: tipoDaCasa.get(i.casaId) === 'pessoal' ? ('meu' as const) : ('familia' as const) }))
  return <PainelEspacosDasContas contas={lista} investimentos={investimentos} temEspacos={temVariosEspacos(casas)} />
}

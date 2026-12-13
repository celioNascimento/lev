'use client'

import { montarAviso, type Aviso } from '@/lib/financas/contas-a-pagar-push'
import { avisoDeEstouro } from '@/lib/financas/avisos-orcamento'
import { usePreferenciasDeAviso, type SalvarPreferenciaDeAviso } from '@/hooks/usePreferenciasDeAviso'
import type { PreferenciasDeAviso } from '@/lib/quadro/avisos-compromissos'
import { type ChaveDeAviso } from '@/services/avisos-preferencias'

const TEXTOS: Record<ChaveDeAviso, { titulo: string; descricao: string }> = {
  contas: { titulo: 'Contas a pagar', descricao: 'Às 8h, as contas que vencem amanhã, vencem hoje ou estão atrasadas. Também avisa os vencimentos de veículo (IPVA, licenciamento, seguro) que ainda não viraram conta: 30 e 7 dias antes no resumo, e véspera, dia e atraso em aviso próprio. Avisa ainda a sua CNH (a partir de 90 dias antes) e a manutenção do veículo (óleo, pneus, revisão) quando está perto ou atrasada, e lembra de atualizar o km depois de 30 dias sem registro. Avisa também quando o Muse propõe um compromisso ou uma conta e espera a sua confirmação (só você, dono da chave do Muse). Só adultos recebem.' },
  compromissos: { titulo: 'Compromissos', descricao: 'Um aviso 1 hora antes e outro na véspera, às 20h (só para compromissos até as 10h). Quem começa entre 8h e 9h fica só no resumo da manhã.' },
  resumo: { titulo: 'Resumo da manhã', descricao: 'Os compromissos do dia dentro do aviso único das 8h, junto com as contas, e o balanço da semana aos domingos à noite.' },
  casa: { titulo: 'Casa e família', descricao: 'Na hora: convite novo, tarefa ou lembrete para você e pedidos de permissão dos filhos. O prazo de tarefas e lembretes também entra no resumo das 8h.' },
  cartao: { titulo: 'Cartão e orçamento', descricao: 'Fatura que vence (véspera e dia) ou fechou sem o total do app, limite do cartão alto e fatura que não confere. Orçamento estourado avisa na hora; perto do teto (80%) entra no resumo das 8h.' },
  valores: { titulo: 'Mostrar valores', descricao: 'Mostra quanto é cada conta ou orçamento no aviso. Desligado, o aviso traz só o nome. O valor pode aparecer na tela bloqueada.' },
}

// Os grupos da tela, na ordem. Só aparece o grupo que tem alguma chave que o papel da pessoa pode ter (filho não vê Contas nem Valores).
const GRUPOS: { titulo: string; chaves: ChaveDeAviso[] }[] = [
  { titulo: 'Contas e agenda', chaves: ['contas', 'compromissos', 'resumo'] },
  { titulo: 'Casa e família', chaves: ['casa'] },
  { titulo: 'Cartão e orçamento', chaves: ['cartao'] },
  { titulo: 'Valores nos avisos', chaves: ['valores'] },
]

// Exemplos inventados, montados pelas MESMAS funções que montam o aviso de verdade, para o texto nunca divergir.
function exemplosDeAviso(comValor: boolean): Aviso[] {
  const contas = montarAviso([{ contaId: 'exemplo', casaId: 'exemplo', nome: 'Luz', valor: 120, quando: 'hoje' }], comValor)
  const orcamento = avisoDeEstouro([{ tipo: 'estourou', chave: 'exemplo', grupo: 'Mercado', sub: null, teto: 800, gasto: 820, percentual: 102 }], comValor)
  return [contas, orcamento].filter((a): a is Aviso => a !== null)
}

function ExemploDoAviso({ comValor }: { comValor: boolean }) {
  return (
    <div className="mt-2 rounded-xl bg-zinc-50 px-3 py-2 ring-1 ring-zinc-200" aria-label="Exemplo de aviso">
      <p className="text-sm font-medium text-zinc-700">Exemplo {comValor ? 'com valores' : 'sem valores'}</p>
      <ul className="mt-1 flex flex-col gap-1">
        {exemplosDeAviso(comValor).map((a) => (
          <li key={a.tag}>
            <p className="text-sm font-semibold text-zinc-900">{a.titulo}</p>
            <p className="text-sm text-zinc-700">{a.corpo}</p>
          </li>
        ))}
      </ul>
    </div>
  )
}

// As chaves valem para a PESSOA (todos os celulares dela). Só aparecem as que o papel dela pode ter (filho não vê "Contas").
export function ChavesDeAviso({ inicial, chaves, salvar }: { inicial: PreferenciasDeAviso; chaves: ChaveDeAviso[]; salvar?: SalvarPreferenciaDeAviso }) {
  const p = usePreferenciasDeAviso(inicial, salvar)
  if (chaves.length === 0) return null
  const grupos = GRUPOS.map((g) => ({ ...g, chaves: g.chaves.filter((c) => chaves.includes(c)) })).filter((g) => g.chaves.length > 0)
  return (
    <div className="mt-3">
      <p className="text-sm text-zinc-600">O que você quer receber. Vale para todos os seus celulares com o aviso ligado.</p>
      {grupos.map((g) => (
        <section key={g.titulo} aria-label={g.titulo} className="mt-3">
          <h3 className="text-sm font-semibold uppercase tracking-wide text-zinc-500">{g.titulo}</h3>
          <ul className="mt-1 divide-y divide-zinc-100">
            {g.chaves.map((c) => {
              const ligada = p.preferencias[c]
              return (
                <li key={c} className="py-2">
                  <div className="flex items-center justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <p className={`text-base font-medium ${ligada ? 'text-zinc-900' : 'text-zinc-500'}`}>{TEXTOS[c].titulo}</p>
                      <p className="text-sm text-zinc-600">{TEXTOS[c].descricao}</p>
                    </div>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={ligada}
                      aria-label={`Aviso: ${TEXTOS[c].titulo}`}
                      disabled={p.pendente}
                      onClick={() => void p.alternar(c)}
                      className={`relative h-8 w-14 shrink-0 rounded-full transition-colors disabled:opacity-60 ${ligada ? 'bg-lev-destaque' : 'bg-zinc-300'}`}
                    >
                      <span aria-hidden className={`absolute top-1 size-6 rounded-full bg-lev-card shadow transition-all ${ligada ? 'left-7' : 'left-1'}`} />
                    </button>
                  </div>
                  {c === 'valores' && <ExemploDoAviso comValor={ligada} />}
                </li>
              )
            })}
          </ul>
        </section>
      ))}
      {p.erro && <p role="alert" className="mt-2 rounded-xl bg-red-50 px-3 py-2 text-base text-red-800">{p.erro}</p>}
    </div>
  )
}

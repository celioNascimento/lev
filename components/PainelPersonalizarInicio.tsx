'use client'

import { ArrowDown, ArrowUp } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { restaurarDisposicaoDaHomeAcao, salvarDisposicaoDaHomeAcao } from '@/app/personalizar/acoes'
import { useDisposicaoDaHome, type AcoesDaDisposicao } from '@/hooks/useDisposicaoDaHome'
import { defDoBloco, type BlocoId, type EscolhaBloco } from '@/lib/home/blocos'

const ACOES: AcoesDaDisposicao = { salvar: salvarDisposicaoDaHomeAcao, restaurar: restaurarDisposicaoDaHomeAcao }

// A lista de blocos da tela inicial, como no "Configurar resumo" do app de referência: cada linha tem o nome, o "Ver prévia",
// as setas para subir e descer e a chave de ligar/desligar. Cada toque já salva (só para esta pessoa).
// `previas`: o bloco de verdade de cada id, desenhado no servidor (sem ele, a prévia cai no exemplo escrito do catálogo).
export function PainelPersonalizarInicio({ inicial, padrao, previas, acoes = ACOES }: { inicial: EscolhaBloco[]; padrao: EscolhaBloco[]; previas?: Partial<Record<BlocoId, ReactNode>>; acoes?: AcoesDaDisposicao }) {
  const d = useDisposicaoDaHome(inicial, padrao, acoes)
  const [previa, setPrevia] = useState<string | null>(null)
  const nenhumLigado = d.escolhas.every((e) => !e.ligado)

  return (
    <div className="flex flex-col gap-3">
      <p className="px-1 text-base text-zinc-700">Escolha o que aparece na sua tela inicial e em que ordem. Só você vê esta organização. A faixa de urgência no topo (atrasado, hoje e o que pede resposta) aparece sempre, só quando há algo.</p>

      {d.erro && (
        <p role="alert" className="rounded-xl bg-red-50 px-3 py-2 text-sm font-medium text-red-700">
          {d.erro}
        </p>
      )}

      <ul className="divide-y divide-zinc-100 rounded-2xl bg-lev-card p-2 shadow-sm ring-1 ring-zinc-200">
        {d.escolhas.map((e, i) => {
          const def = defDoBloco(e.id)
          if (!def) return null
          const aberta = previa === e.id
          return (
            <li key={e.id} className="flex flex-col gap-2 px-3 py-4">
              {/* Em cima: o nome (na largura toda) e a chave. Embaixo: a descrição, e então "Ver prévia" e as setas. */}
              <div className="flex items-center justify-between gap-3">
                <p className={`min-w-0 flex-1 text-base font-medium ${e.ligado ? 'text-zinc-900' : 'text-zinc-500'}`}>{def.titulo}</p>
                <button
                  type="button"
                  role="switch"
                  aria-checked={e.ligado}
                  aria-label={`Mostrar ${def.titulo}`}
                  disabled={d.pendente}
                  onClick={() => void d.alternar(e.id)}
                  className={`relative h-8 w-14 shrink-0 rounded-full transition-colors disabled:opacity-60 ${e.ligado ? 'bg-lev-destaque' : 'bg-zinc-300'}`}
                >
                  <span aria-hidden className={`absolute top-1 size-6 rounded-full bg-lev-card shadow transition-all ${e.ligado ? 'left-7' : 'left-1'}`} />
                </button>
              </div>
              <p className="text-sm text-zinc-600">{def.descricao}</p>
              <div className="flex items-center justify-between gap-3">
                <button type="button" aria-expanded={aberta} onClick={() => setPrevia(aberta ? null : e.id)} className="min-h-11 text-sm font-medium text-lev-destaque">
                  {aberta ? 'Esconder prévia' : 'Ver prévia'}
                </button>
                <div className="flex shrink-0 items-center gap-1">
                  <button type="button" aria-label={`Subir ${def.titulo}`} disabled={d.pendente || i === 0} onClick={() => void d.mover(e.id, -1)} className="flex size-11 items-center justify-center rounded-full text-zinc-700 hover:bg-zinc-100 disabled:opacity-30">
                    <ArrowUp aria-hidden size={20} />
                  </button>
                  <button type="button" aria-label={`Descer ${def.titulo}`} disabled={d.pendente || i === d.escolhas.length - 1} onClick={() => void d.mover(e.id, 1)} className="flex size-11 items-center justify-center rounded-full text-zinc-700 hover:bg-zinc-100 disabled:opacity-30">
                    <ArrowDown aria-hidden size={20} />
                  </button>
                </div>
              </div>
              {aberta && (previas?.[e.id] ? (
                <div aria-label={`Prévia de ${def.titulo}`} role="group">
                  {/* Prévia real: se o bloco não desenha nada hoje (ainda sem dados), diz isso em vez de ficar em branco. */}
                  <div inert className="peer empty:hidden">{previas[e.id]}</div>
                  <p className="hidden rounded-xl bg-zinc-50 px-3 py-2 text-sm text-zinc-700 peer-empty:block">Hoje este bloco não apareceria: ainda não há nada para mostrar nele.</p>
                </div>
              ) : (
                <p className="rounded-xl bg-zinc-50 px-3 py-2 text-sm text-zinc-700">Exemplo: {def.exemplo}</p>
              ))}
            </li>
          )
        })}
      </ul>

      {nenhumLigado && <p className="px-1 text-sm text-amber-800">Com tudo desligado, a tela inicial fica vazia. O menu ☰ continua levando a cada ferramenta.</p>}

      <button type="button" disabled={d.pendente || d.ehPadrao} onClick={() => void d.restaurar()} className="min-h-12 rounded-2xl px-4 text-base font-medium text-lev-destaque hover:bg-zinc-50 disabled:opacity-40">
        Voltar ao padrão
      </button>
    </div>
  )
}

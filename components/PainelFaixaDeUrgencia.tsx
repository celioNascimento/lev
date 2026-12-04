'use client'

import { salvarFaixaDaHomeAcao } from '@/app/personalizar/acoes'
import { useFaixaDaHome } from '@/hooks/useFaixaDaHome'
import type { FonteAtencao } from '@/lib/home/atencao'
import { FONTES_DA_FAIXA } from '@/lib/home/faixa'

type Resposta = { ok: true } | { ok: false; erro: string }

// "O que entra na faixa de urgência": uma chave por fonte (contas, agenda, tarefas...). Fonte desligada não aparece na faixa;
// os itens dela, mesmo urgentes, passam a aparecer no bloco "Próximos dias". Só mostra as fontes que o papel da pessoa pode ter.
export function PainelFaixaDeUrgencia({ fontes, fora, salvar = salvarFaixaDaHomeAcao }: { fontes: FonteAtencao[]; fora: FonteAtencao[]; salvar?: (fora: FonteAtencao[]) => Promise<Resposta> }) {
  const f = useFaixaDaHome(fora, salvar)
  const lista = FONTES_DA_FAIXA.filter((x) => fontes.includes(x.id))

  return (
    <section aria-label="Faixa de urgência" className="flex flex-col gap-3">
      <div className="px-1">
        <h2 className="text-base font-semibold text-zinc-900">O que entra na faixa de urgência</h2>
        <p className="text-sm text-zinc-600">Escolha de onde vêm os avisos do topo. O que você desligar aqui deixa de subir para a faixa e passa a aparecer em &quot;Próximos dias&quot;.</p>
      </div>

      {f.erro && (
        <p role="alert" className="rounded-xl bg-red-50 px-3 py-2 text-sm font-medium text-red-700">
          {f.erro}
        </p>
      )}

      <ul className="divide-y divide-zinc-100 rounded-2xl bg-lev-card p-2 shadow-sm ring-1 ring-zinc-200">
        {lista.map((x) => {
          const ligada = !f.fora.includes(x.id)
          return (
            <li key={x.id} className="flex items-center justify-between gap-3 px-3 py-3">
              <div className="min-w-0 flex-1">
                <p className={`text-base font-medium ${ligada ? 'text-zinc-900' : 'text-zinc-500'}`}>{x.titulo}</p>
                <p className="text-sm text-zinc-600">{x.descricao}</p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={ligada}
                aria-label={`Na faixa: ${x.titulo}`}
                disabled={f.pendente}
                onClick={() => void f.alternar(x.id)}
                className={`relative h-8 w-14 shrink-0 rounded-full transition-colors disabled:opacity-60 ${ligada ? 'bg-lev-destaque' : 'bg-zinc-300'}`}
              >
                <span aria-hidden className={`absolute top-1 size-6 rounded-full bg-lev-card shadow transition-all ${ligada ? 'left-7' : 'left-1'}`} />
              </button>
            </li>
          )
        })}
      </ul>
    </section>
  )
}

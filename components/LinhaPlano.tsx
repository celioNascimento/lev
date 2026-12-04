'use client'

import { apagarPlanoAcao, atualizarPlanoAcao } from '@/app/veiculos/acoes'
import { botao, campo } from '@/components/camposForm'
import { useAlternar } from '@/hooks/useAlternar'
import { useApagarRegistro } from '@/hooks/useApagarRegistro'
import { useFormPlano, type AcoesPlano } from '@/hooks/useFormPlano'
import { dataBR, formatarKm } from '@/lib/veiculos/formatar'
import { ROTULO_ESTADO } from '@/lib/veiculos/manutencao'
import type { PlanoVisto } from '@/lib/veiculos/manutencao-tela'

type Resposta = { ok: true } | { ok: false; erro: string }
const ACOES_REAIS: AcoesPlano = { atualizar: atualizarPlanoAcao }
const textoBotao = 'min-h-11 rounded-full px-3 text-base font-semibold text-lev-destaque'
const COR = { atrasada: 'bg-red-50 text-red-900', perto: 'bg-amber-50 text-amber-900', sem_registro: 'bg-zinc-100 text-zinc-700', em_dia: 'bg-green-50 text-green-900' } as const

function intervalo(p: PlanoVisto) {
  return [p.aCadaKm !== null ? `a cada ${formatarKm(p.aCadaKm)}` : null, p.aCadaMeses !== null ? `a cada ${p.aCadaMeses} ${p.aCadaMeses === 1 ? 'mês' : 'meses'}` : null].filter(Boolean).join(' ou ')
}

function Edicao({ veiculoId, plano, acoes, fechar }: { veiculoId: string; plano: PlanoVisto; acoes: AcoesPlano; fechar: () => void }) {
  const f = useFormPlano({ veiculoId, plano, acoes, aoSalvar: fechar })
  return (
    <form onSubmit={(e) => { e.preventDefault(); void f.enviar() }} className="flex flex-col gap-3">
      <label className="block text-base text-zinc-800">
        Nome
        <input value={f.nome} onChange={(e) => f.setNome(e.target.value)} maxLength={60} className={campo} />
      </label>
      <div className="grid grid-cols-2 gap-3">
        <label className="block text-base text-zinc-800">
          A cada (km)
          <input value={f.km} onChange={(e) => f.setKm(e.target.value)} inputMode="numeric" className={campo} />
        </label>
        <label className="block text-base text-zinc-800">
          A cada (meses)
          <input value={f.meses} onChange={(e) => f.setMeses(e.target.value)} inputMode="numeric" className={campo} />
        </label>
      </div>
      {f.erro && <p role="alert" className="rounded-xl bg-red-50 px-3 py-2 text-base text-red-800">{f.erro}</p>}
      <button type="submit" disabled={f.enviando} className={botao}>{f.enviando ? 'Salvando…' : 'Salvar item'}</button>
      <button type="button" onClick={fechar} className={`${textoBotao} self-start`}>Cancelar</button>
    </form>
  )
}

// Um item de manutenção: nome, "está na hora?" (Em dia, Perto, Atrasada, Sem registro), último serviço, Editar e Apagar.
export function LinhaPlano({ veiculoId, plano, acoes = ACOES_REAIS, apagar = apagarPlanoAcao }: { veiculoId: string; plano: PlanoVisto; acoes?: AcoesPlano; apagar?: (e: { veiculoId: string; id: string }) => Promise<Resposta> }) {
  const edicao = useAlternar()
  const ap = useApagarRegistro(() => apagar({ veiculoId, id: plano.id }))
  if (edicao.aberto) return <li className="py-3"><Edicao veiculoId={veiculoId} plano={plano} acoes={acoes} fechar={edicao.fechar} /></li>
  return (
    <li className="py-3">
      <div className="flex items-start justify-between gap-3">
        <span className="min-w-0 text-base text-zinc-900">
          {plano.nome}
          <span className="block text-sm text-zinc-600">{intervalo(plano)}</span>
          {plano.ultimaData && plano.ultimoKm !== null && <span className="block text-sm text-zinc-600">Último: {dataBR(plano.ultimaData)} · {formatarKm(plano.ultimoKm)}</span>}
        </span>
        <span className={`shrink-0 rounded-full px-3 py-1 text-sm ${COR[plano.estado]}`}>{ROTULO_ESTADO[plano.estado]}</span>
      </div>
      {plano.estado !== 'sem_registro' && <p className="mt-1 text-base text-zinc-800">{plano.texto}</p>}
      {ap.confirmando ? (
        <div className="mt-2 rounded-xl bg-red-50 p-3">
          <p className="text-base text-red-900">Apagar o item “{plano.nome}”? O histórico dos serviços já feitos fica.</p>
          <div className="mt-1 flex flex-wrap items-center gap-1">
            <button type="button" disabled={ap.enviando} onClick={ap.apagar} className="min-h-11 rounded-full bg-lev-vermelho px-4 text-base font-semibold text-white disabled:opacity-60">{ap.enviando ? 'Apagando…' : 'Sim, apagar'}</button>
            <button type="button" disabled={ap.enviando} onClick={ap.cancelar} className="min-h-11 rounded-full px-3 text-base text-zinc-700">Não, manter</button>
          </div>
        </div>
      ) : (
        <div className="mt-1 flex flex-wrap gap-1">
          <button type="button" onClick={edicao.abrir} className={textoBotao}>Editar</button>
          <button type="button" onClick={ap.pedir} className="min-h-11 rounded-full px-3 text-base text-lev-vermelho">Apagar</button>
        </div>
      )}
      {ap.erro && <p role="alert" className="mt-2 rounded-xl bg-red-50 px-3 py-2 text-base text-red-800">{ap.erro}</p>}
    </li>
  )
}

'use client'

import { ACOES_FILA, useResponderTitular, type AcoesFila } from '@/hooks/useResponderTitular'
import {
  AVISO_PRAZO_DIAS,
  LIMITE_TEXTO,
  ROTULO_DO_ESTADO,
  dataCurta,
  diasParaOPrazo,
  estaEmAberto,
  rotuloDoTipo,
  situacaoDoPrazo,
  type EstadoDeResposta,
} from '@/lib/privacidade/solicitacoes'
import type { SolicitacaoNaFila } from '@/services/solicitacoes-titular'

type Props = { pedidos: SolicitacaoNaFila[]; agora?: Date; limiteAtingido?: boolean; acoes?: AcoesFila } // `agora` e `acoes`: gancho para teste

const classeAviso = 'rounded-xl bg-red-50 px-3 py-2 text-base text-red-800'

function Prazo({ prazoEm, agora }: { prazoEm: string; agora: Date }) {
  const s = situacaoDoPrazo(prazoEm, agora)
  const dias = diasParaOPrazo(prazoEm, agora)
  if (s === 'vencido') return <span className="rounded-lg bg-red-100 px-2 py-0.5 text-sm font-medium text-red-800">Prazo vencido em {dataCurta(prazoEm)}</span>
  if (s === 'vence_em_breve') {
    return <span className="rounded-lg bg-amber-100 px-2 py-0.5 text-sm font-medium text-amber-900">Vence em {dias} {dias === 1 ? 'dia' : 'dias'} ({dataCurta(prazoEm)})</span>
  }
  return <span className="text-sm text-zinc-600">Prazo até {dataCurta(prazoEm)}</span>
}

function RespostaDoPedido({ id, acoes }: { id: string; acoes: AcoesFila }) {
  const r = useResponderTitular(acoes, id)
  return (
    <div className="mt-2 flex flex-col gap-3">
      <label className="flex flex-col gap-1 text-base text-zinc-900">
        <span>Situação</span>
        <select value={r.estado} onChange={(e) => r.setEstado(e.target.value as EstadoDeResposta | '')} className="min-h-12 rounded-xl border border-zinc-300 bg-lev-fundo px-3 text-base">
          <option value="">Escolha…</option>
          <option value="em_andamento">{ROTULO_DO_ESTADO.em_andamento}</option>
          <option value="atendida">{ROTULO_DO_ESTADO.atendida} (resposta final)</option>
          <option value="negada">{ROTULO_DO_ESTADO.negada} (resposta final)</option>
        </select>
      </label>
      <label className="flex flex-col gap-1 text-base text-zinc-900">
        <span>Resposta para a pessoa</span>
        <textarea value={r.resposta} onChange={(e) => r.setResposta(e.target.value)} maxLength={LIMITE_TEXTO} rows={4} className="rounded-xl border border-zinc-300 px-3 py-2 text-base" />
      </label>
      <button type="button" disabled={r.ocupado} onClick={() => void r.responder()} className="min-h-12 rounded-xl bg-lev-destaque px-5 text-base font-medium text-white disabled:opacity-60">
        {r.ocupado ? 'Gravando…' : 'Gravar resposta'}
      </button>
      {r.erro && <p role="alert" className={classeAviso}>{r.erro}</p>}
    </div>
  )
}

// Fila do encarregado: o que está em aberto primeiro (prazo mais curto no topo), depois os respondidos. Só lembra do prazo; não age sozinha.
export function FilaTitular({ pedidos, agora = new Date(), limiteAtingido = false, acoes = ACOES_FILA }: Props) {
  const emAberto = pedidos.filter((p) => estaEmAberto(p.estado)).length
  return (
    <div className="flex flex-col gap-4">
      <p className="text-base text-zinc-700">
        {emAberto === 0 ? 'Nenhum pedido em aberto.' : `${emAberto} ${emAberto === 1 ? 'pedido em aberto' : 'pedidos em aberto'}.`} O Levia ainda não avisa por e-mail: confira esta
        fila (o destaque começa {AVISO_PRAZO_DIAS} dias antes do prazo).
      </p>
      {limiteAtingido && <p className={classeAviso}>Só os pedidos mais recentes aparecem aqui. Os mais antigos continuam no banco.</p>}
      <ul className="flex flex-col gap-3">
        {pedidos.map((p) => (
          <li key={p.id} className="flex flex-col gap-1 rounded-2xl bg-lev-card p-4">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <span className="text-base font-medium text-zinc-900">{rotuloDoTipo(p.tipo)}</span>
              <span className="text-sm text-zinc-700">{ROTULO_DO_ESTADO[p.estado]}</span>
            </div>
            <p className="text-sm text-zinc-700">
              {p.solicitanteNome ?? 'Pessoa sem nome'}
              {p.solicitanteEmail ? ` (${p.solicitanteEmail})` : ' (conta já excluída)'}
              {p.emNomeDe ? `, em nome de ${p.emNomeDe}` : ''}
            </p>
            <p className="text-base text-zinc-900">{p.descricao}</p>
            <p className="text-sm text-zinc-600">Aberto em {dataCurta(p.criadaEm)}</p>
            {estaEmAberto(p.estado) ? (
              <>
                <div><Prazo prazoEm={p.prazoEm} agora={agora} /></div>
                {p.resposta && <p className="text-sm text-zinc-600">Última nota: {p.resposta}</p>}
                <RespostaDoPedido id={p.id} acoes={acoes} />
              </>
            ) : (
              <p className="mt-1 rounded-xl bg-lev-fundo px-3 py-2 text-base text-zinc-900">
                <span className="font-medium">Respondido em {dataCurta(p.respondidaEm ?? p.prazoEm)}: </span>
                {p.resposta}
              </p>
            )}
          </li>
        ))}
      </ul>
    </div>
  )
}

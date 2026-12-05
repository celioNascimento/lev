'use client'

import Link from 'next/link'
import { ACOES_TITULAR, useSolicitarTitular, type AcoesTitular } from '@/hooks/useSolicitarTitular'
import { CONTROLADOR, fraseDoCanal } from '@/lib/legal/controlador'
import {
  LIMITE_TEXTO,
  ORIENTACOES_SEM_PEDIDO,
  ROTULO_DO_ESTADO,
  TEXTO_SOLICITACOES,
  TIPOS_DE_SOLICITACAO,
  dataCurta,
  estaEmAberto,
  rotuloDoTipo,
  type TipoDeSolicitacao,
} from '@/lib/privacidade/solicitacoes'
import type { FilhoDaFamilia, Solicitacao } from '@/services/solicitacoes-titular'

type Props = { filhos: FilhoDaFamilia[]; pedidos: Solicitacao[]; ehEncarregado?: boolean; acoes?: AcoesTitular } // `acoes`: gancho para teste

const classeLink = 'font-medium text-lev-destaque underline'
const classeAviso = 'rounded-xl bg-red-50 px-3 py-2 text-base text-red-800'

// Pedidos sobre os dados (LGPD, art. 18): o que resolve na hora tem link; o resto vira pedido com prazo. Mostra os pedidos já feitos e as respostas.
export function Titular({ filhos, pedidos, ehEncarregado = false, acoes = ACOES_TITULAR }: Props) {
  const f = useSolicitarTitular(acoes)
  const ajuda = TIPOS_DE_SOLICITACAO.find((t) => t.tipo === f.tipo)?.ajuda

  return (
    <div className="flex flex-col gap-8">
      <p className="text-base text-zinc-700">
        {TEXTO_SOLICITACOES.prazo} {fraseDoCanal(CONTROLADOR)}
      </p>

      <section aria-label="Resolva na hora" className="flex flex-col gap-3">
        <h2 className="text-base font-semibold text-zinc-900">O que você resolve na hora</h2>
        <ul className="flex flex-col gap-2">
          <li className="text-base text-zinc-700">
            <span className="font-medium text-zinc-900">Baixar uma cópia dos meus dados.</span>{' '}
            <Link href="/meus-dados" className={classeLink}>Ir para Meus dados</Link>
          </li>
          {ORIENTACOES_SEM_PEDIDO.map((o) => (
            <li key={o.href} className="text-base text-zinc-700">
              <span className="font-medium text-zinc-900">{o.rotulo}.</span> {o.texto}{' '}
              <Link href={o.href} className={classeLink}>{o.link}</Link>
            </li>
          ))}
        </ul>
      </section>

      <section aria-label="Abrir um pedido" className="flex flex-col gap-4">
        <h2 className="text-base font-semibold text-zinc-900">Abrir um pedido</h2>
        <label className="flex flex-col gap-1 text-base text-zinc-900">
          <span>O que você precisa</span>
          <select value={f.tipo} onChange={(e) => f.setTipo(e.target.value as TipoDeSolicitacao | '')} className="min-h-12 rounded-xl border border-zinc-300 bg-lev-fundo px-3 text-base">
            <option value="">Escolha…</option>
            {TIPOS_DE_SOLICITACAO.map((t) => (
              <option key={t.tipo} value={t.tipo}>{t.rotulo}</option>
            ))}
          </select>
        </label>
        {ajuda && <p className="text-sm text-zinc-600">{ajuda}</p>}
        {filhos.length > 0 && (
          <label className="flex flex-col gap-1 text-base text-zinc-900">
            <span>De quem são os dados</span>
            <select value={f.emNomeDe} onChange={(e) => f.setEmNomeDe(e.target.value)} className="min-h-12 rounded-xl border border-zinc-300 bg-lev-fundo px-3 text-base">
              <option value="">Meus dados</option>
              {filhos.map((c) => (
                <option key={c.id} value={c.id}>Dados de {c.nome ?? 'um filho'}</option>
              ))}
            </select>
          </label>
        )}
        <label className="flex flex-col gap-1 text-base text-zinc-900">
          <span>Conte o que você precisa</span>
          <textarea value={f.descricao} onChange={(e) => f.setDescricao(e.target.value)} maxLength={LIMITE_TEXTO} rows={5} className="rounded-xl border border-zinc-300 px-3 py-2 text-base" />
        </label>
        <button type="button" disabled={f.ocupado} onClick={() => void f.abrir()} className="min-h-12 rounded-xl bg-lev-destaque px-5 text-base font-medium text-white disabled:opacity-60">
          {f.ocupado ? 'Enviando…' : 'Enviar pedido'}
        </button>
        {f.erro && <p role="alert" className={classeAviso}>{f.erro}</p>}
        {f.enviado && <p role="status" className="rounded-xl bg-green-50 px-3 py-2 text-base text-green-800">Pedido recebido. {TEXTO_SOLICITACOES.prazo}</p>}
      </section>

      <section aria-label="Meus pedidos" className="flex flex-col gap-3">
        <h2 className="text-base font-semibold text-zinc-900">Meus pedidos</h2>
        {pedidos.length === 0 ? (
          <p className="text-sm text-zinc-600">Você ainda não abriu nenhum pedido.</p>
        ) : (
          <ul className="flex flex-col gap-3">
            {pedidos.map((p) => (
              <li key={p.id} className="flex flex-col gap-1 rounded-2xl bg-lev-card p-4">
                <div className="flex items-baseline justify-between gap-3">
                  <span className="text-base font-medium text-zinc-900">{rotuloDoTipo(p.tipo)}</span>
                  <span className="text-sm text-zinc-700">{ROTULO_DO_ESTADO[p.estado]}</span>
                </div>
                {p.emNomeDe && <p className="text-sm text-zinc-600">Em nome de {p.emNomeDe}</p>}
                <p className="text-sm text-zinc-700">{p.descricao}</p>
                <p className="text-sm text-zinc-600">
                  Aberto em {dataCurta(p.criadaEm)}.{' '}
                  {estaEmAberto(p.estado) ? `Resposta até ${dataCurta(p.prazoEm)}.` : `Respondido em ${dataCurta(p.respondidaEm ?? p.prazoEm)}.`}
                </p>
                {p.resposta && (
                  <p className="mt-1 rounded-xl bg-lev-fundo px-3 py-2 text-base text-zinc-900">
                    <span className="font-medium">Resposta: </span>
                    {p.resposta}
                  </p>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>

      {ehEncarregado && (
        <p className="text-base text-zinc-700">
          Você é o encarregado: <Link href="/titular/fila" className={classeLink}>ver a fila de pedidos</Link>.
        </p>
      )}
    </div>
  )
}

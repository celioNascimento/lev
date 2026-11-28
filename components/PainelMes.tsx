import Link from 'next/link'
import { formatarReais } from '@/lib/financas/formatar'
import { deslocarMes, rotuloMes } from '@/lib/financas/periodo'
import type { Painel } from '@/lib/financas/painel'
import type { Cartao } from '@/services/financas-repo'

type Props = { painel: Painel; cartoes: Cartao[]; mes: string; mesAtual: string }

function diferenca(total: number, anterior: number): string | null {
  const d = Math.round((total - anterior) * 100) / 100
  if (Math.abs(d) < 1) return null
  return d > 0 ? `${formatarReais(d)} a mais que no mês passado` : `${formatarReais(-d)} a menos que no mês passado`
}

// Só apresenta: recebe tudo pronto e não busca nada.
export function PainelMes({ painel, cartoes, mes, mesAtual }: Props) {
  const { resumo, linhas, revisar, mesAnteriorTemDados } = painel
  const maior = Math.max(1, ...linhas.map((l) => l.total))
  const temTransferencia = resumo.veioDeOutraConta > 0 || resumo.foiParaOutraConta > 0

  return (
    <div className="flex flex-col gap-6">
      <nav aria-label="Escolher o mês" className="flex items-center justify-between">
        <Link href={`/contas?mes=${deslocarMes(mes, -1)}`} className="rounded-full px-4 py-2 text-base text-zinc-700 hover:bg-zinc-100">
          ← Anterior
        </Link>
        <h2 className="text-lg font-semibold capitalize text-zinc-900">{rotuloMes(mes)}</h2>
        {mes < mesAtual ? (
          <Link href={`/contas?mes=${deslocarMes(mes, 1)}`} className="rounded-full px-4 py-2 text-base text-zinc-700 hover:bg-zinc-100">
            Próximo →
          </Link>
        ) : (
          <span aria-hidden className="w-24" />
        )}
      </nav>

      <section aria-label="Resumo do mês" className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm">
        <p className="text-base text-zinc-600">{resumo.sobrou >= 0 ? 'Sobrou no mês' : 'Faltou no mês'}</p>
        <p className={`text-3xl font-semibold ${resumo.sobrou >= 0 ? 'text-zinc-900' : 'text-red-700'}`}>
          {formatarReais(Math.abs(resumo.sobrou))}
        </p>
        <dl className="mt-4 grid grid-cols-2 gap-3 text-base">
          <div>
            <dt className="text-zinc-600">Entrou</dt>
            <dd className="font-semibold text-zinc-900">{formatarReais(resumo.entrou)}</dd>
          </div>
          <div>
            <dt className="text-zinc-600">Gastou</dt>
            <dd className="font-semibold text-zinc-900">{formatarReais(resumo.gastou)}</dd>
          </div>
        </dl>
        {temTransferencia && (
          <p className="mt-4 rounded-xl bg-zinc-50 px-3 py-2 text-sm text-zinc-600">
            Entre contas suas: veio {formatarReais(resumo.veioDeOutraConta)} e foi {formatarReais(resumo.foiParaOutraConta)}.
            Isso já está somado na sobra. Sem essas transferências, seria {formatarReais(resumo.sobrouSemTransferencias)}.
          </p>
        )}
      </section>

      {cartoes.map((c) => {
        const usado = c.limite !== null && c.limiteDisponivel !== null ? c.limite - c.limiteDisponivel : null
        const alemDaFatura = usado !== null ? usado - c.faturaAtual : null
        return (
          <section key={c.nome} aria-label={`Cartão ${c.nome}`} className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm">
            <p className="text-base text-zinc-600">Fatura atual do cartão</p>
            <p className="text-2xl font-semibold text-zinc-900">{formatarReais(c.faturaAtual)}</p>
            {usado !== null && c.limite !== null && (
              <p className="mt-2 text-base text-zinc-600">
                Limite usado: {formatarReais(usado)} de {formatarReais(c.limite)}.
                {alemDaFatura !== null && alemDaFatura >= 50 && (
                  <> Cerca de {formatarReais(alemDaFatura)} além da fatura, provavelmente parcelas futuras.</>
                )}
              </p>
            )}
          </section>
        )
      })}

      <section aria-label="Gastos por categoria" className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm">
        <h3 className="text-lg font-semibold text-zinc-900">Onde o dinheiro foi</h3>
        {linhas.length === 0 ? (
          <p className="mt-2 text-base text-zinc-600">Nenhum gasto registrado neste mês.</p>
        ) : (
          <ul className="mt-3 flex flex-col gap-4">
            {linhas.map((l) => {
              const dif = mesAnteriorTemDados ? diferenca(l.total, l.anterior) : null
              return (
                <li key={l.grupo}>
                  <div className="flex items-baseline justify-between gap-3">
                    <span className="text-base text-zinc-900">{l.grupo}</span>
                    <span className="text-base font-semibold text-zinc-900">{formatarReais(l.total)}</span>
                  </div>
                  <div className="mt-1 h-2 rounded-full bg-zinc-100">
                    <div className="h-2 rounded-full bg-lev-azul" style={{ width: `${Math.max(3, (l.total / maior) * 100)}%` }} />
                  </div>
                  {dif && <p className="mt-1 text-sm text-zinc-600">{dif}</p>}
                </li>
              )
            })}
          </ul>
        )}
      </section>

      {revisar.length > 0 && (
        <section aria-label="Para revisar" className="rounded-2xl bg-amber-50 p-5">
          <h3 className="text-lg font-semibold text-amber-900">Para revisar</h3>
          <p className="mt-1 text-base text-amber-900">O Lev não soube em que categoria colocar estes gastos.</p>
          <ul className="mt-3 flex flex-col gap-2">
            {revisar.map((r) => (
              <li key={r.id} className="flex justify-between gap-3 text-base text-amber-900">
                <span className="truncate">{r.descricao}</span>
                <span className="font-semibold">{formatarReais(r.valor)}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  )
}

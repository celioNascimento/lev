'use client'

import { ACOES_DOS_APARELHOS, useDesconectarAparelho, type AcoesDosAparelhos } from '@/hooks/useDesconectarAparelho'
import { LIMITE_DE_APARELHOS, dataEHora } from '@/lib/widget/aparelhos'
import type { AparelhoNaLista } from '@/services/aparelhos-widget'

type Props = { aparelhos: AparelhoNaLista[]; acoes?: AcoesDosAparelhos } // `acoes`: gancho para teste

const classeBotao = 'min-h-12 rounded-xl px-5 text-base font-medium disabled:opacity-60'

// Os aparelhos em que o widget do Levia está conectado. Cada um tem a própria conexão (separada da do app): desconectar aqui
// derruba só essa conexão, e o widget daquele aparelho passa a pedir para conectar de novo.
export function AparelhosDoWidget({ aparelhos, acoes = ACOES_DOS_APARELHOS }: Props) {
  const f = useDesconectarAparelho(acoes)
  const meus = aparelhos.filter((a) => a.meu)
  const outros = aparelhos.filter((a) => !a.meu)

  const cartao = (a: AparelhoNaLista) => (
    <li key={a.id} className="flex flex-col gap-2 rounded-2xl bg-lev-card p-4">
      <div className="flex flex-col gap-0.5">
        <span className="break-words text-base font-medium text-zinc-900">{a.nome}</span>
        {a.donoNome && <span className="text-sm text-zinc-700">De {a.donoNome}</span>}
        {a.modelo && <span className="text-sm text-zinc-600">{a.modelo}</span>}
        <span className="text-sm text-zinc-600">
          Conectado em {dataEHora(a.criadoEm)} · último acesso {dataEHora(a.ultimoAcessoEm)}
        </span>
      </div>
      {a.podeDesconectar &&
        (f.confirmando === a.id ? (
          <div className="flex flex-col gap-2">
            <p className="text-base text-zinc-900">
              Desconectar “{a.nome}”? O widget desse aparelho para de funcionar até alguém conectar de novo.
              {!a.meu && ' A pessoa será avisada quando for conectar outra vez.'}
            </p>
            <div className="flex flex-wrap gap-2">
              <button type="button" disabled={f.ocupado} onClick={() => void f.confirmar()} className={`${classeBotao} bg-red-700 text-white`}>
                {f.ocupado ? 'Desconectando…' : 'Sim, desconectar'}
              </button>
              <button type="button" disabled={f.ocupado} onClick={f.cancelar} className={`${classeBotao} border border-zinc-300 text-zinc-900`}>
                Cancelar
              </button>
            </div>
          </div>
        ) : (
          <button type="button" onClick={() => f.pedir(a.id)} className={`${classeBotao} self-start border border-zinc-300 text-zinc-900`} aria-label={`Desconectar ${a.nome}`}>
            Desconectar
          </button>
        ))}
    </li>
  )

  return (
    <div className="flex flex-col gap-6">
      <p className="text-base text-zinc-700">
        O widget da tela inicial do Android tem uma conexão própria em cada aparelho. Cada pessoa pode ter até {LIMITE_DE_APARELHOS}. Para conectar, abra o app do Levia no Android e use o ícone do widget.
      </p>
      {f.erro && (
        <p role="alert" className="rounded-xl bg-red-50 px-3 py-2 text-base text-red-800">
          {f.erro}
        </p>
      )}
      <section aria-label="Meus aparelhos" className="flex flex-col gap-3">
        <h2 className="text-base font-semibold text-zinc-900">Meus aparelhos</h2>
        {meus.length === 0 ? <p className="text-sm text-zinc-600">Nenhum aparelho conectado.</p> : <ul className="flex flex-col gap-3">{meus.map(cartao)}</ul>}
      </section>
      {outros.length > 0 && (
        <section aria-label="Aparelhos da família" className="flex flex-col gap-3">
          <h2 className="text-base font-semibold text-zinc-900">Aparelhos da família</h2>
          <ul className="flex flex-col gap-3">{outros.map(cartao)}</ul>
        </section>
      )}
    </div>
  )
}

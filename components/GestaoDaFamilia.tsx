'use client'

import { ACOES_GESTAO, useGestaoFamilia, type AcoesGestao } from '@/hooks/useGestaoFamilia'
import { fraseDoRegistro, nomeDaPessoa, podeMudarParaAdulto, podeMudarPermissao, podeRemover, ROTULO_DO_PAPEL, type EntradaDoRegistro, type MembroGestao } from '@/lib/familia/gestao'

type Props = { membros: MembroGestao[]; registro: EntradaDoRegistro[]; eu: string; acoes?: AcoesGestao }

const botao = 'min-h-11 rounded-xl px-4 text-base ring-1 ring-zinc-300 bg-lev-card text-zinc-900 disabled:opacity-60'
const botaoPerigo = 'min-h-11 rounded-xl px-4 text-base ring-1 ring-lev-vermelho bg-lev-card text-lev-vermelho disabled:opacity-60'

const quando = (iso: string) => {
  const d = new Date(iso)
  return Number.isNaN(d.getTime()) ? '' : d.toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })
}

// Quem faz parte da família, com o que cada um pode, e o registro do que mudou. Tudo aqui é só para adulto autorizado.
export function GestaoDaFamilia({ membros, registro, eu, acoes = ACOES_GESTAO }: Props) {
  const a = useGestaoFamilia(acoes)
  const nomeDe = (id: string | null) => (id ? nomeDaPessoa(membros.find((m) => m.userId === id)) : null)
  const grupos: { titulo: string; itens: MembroGestao[] }[] = [
    { titulo: 'Adultos', itens: membros.filter((m) => m.papel === 'adulto') },
    { titulo: 'Filhos', itens: membros.filter((m) => m.papel === 'filho') },
    // Os tablets ficam em TabletsDaFamilia (parear e desligar): desligar também apaga o login deles.
  ]

  function confirmarERodar(texto: string, f: () => Promise<boolean>) {
    if (window.confirm(texto)) void f()
  }

  return (
    <div className="flex flex-col gap-4">
      {a.erro && (
        <p role="alert" className="text-sm text-lev-vermelho">
          {a.erro}
        </p>
      )}

      {grupos.map(
        (g) =>
          g.itens.length > 0 && (
            <section key={g.titulo} aria-label={g.titulo} className="flex flex-col gap-2">
              <h2 className="px-1 text-sm font-medium text-zinc-600">{g.titulo}</h2>
              {g.itens.map((m) => (
                <div key={m.userId} className="flex flex-col gap-3 rounded-2xl bg-lev-card p-4 ring-1 ring-zinc-200">
                  <div className="flex flex-col">
                    <span className="text-base text-lev-destaque">{nomeDaPessoa(m)}{m.userId === eu ? ' (você)' : ''}</span>
                    <span className="text-sm text-zinc-600">
                      {ROTULO_DO_PAPEL[m.papel]}
                      {m.dormente === true ? ' · sem acesso ainda' : ''}
                      {m.podeGerir ? ' · pode gerir a família' : ''}
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {podeMudarPermissao(eu, m) &&
                      (m.podeGerir ? (
                        <button type="button" disabled={a.ocupado} className={botao} onClick={() => confirmarERodar(`Tirar de ${nomeDaPessoa(m)} a permissão de gerir a família?`, () => a.tirarPermissao(m.userId))}>
                          Tirar permissão de gerir
                        </button>
                      ) : (
                        <button type="button" disabled={a.ocupado} className={botao} onClick={() => confirmarERodar(`Dar a ${nomeDaPessoa(m)} a permissão de gerir a família?`, () => a.darPermissao(m.userId))}>
                          Dar permissão de gerir
                        </button>
                      ))}
                    {podeMudarParaAdulto(m) && (
                      <button type="button" disabled={a.ocupado} className={botao} onClick={() => confirmarERodar(`Passar ${nomeDaPessoa(m)} a adulto? Ela ganha a área pessoal e deixa de ser filho no Quadro.`, () => a.passarParaAdulto(m.userId))}>
                        Passar a adulto
                      </button>
                    )}
                    {podeRemover(eu, m, membros) && (
                      <button type="button" disabled={a.ocupado} className={botaoPerigo} onClick={() => confirmarERodar(`Tirar ${nomeDaPessoa(m)} da família? Ela perde o acesso; o que ela criou continua na família.`, () => a.remover(m.userId))}>
                        Tirar da família
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </section>
          ),
      )}

      <section aria-label="Registro" className="flex flex-col gap-2">
        <h2 className="px-1 text-sm font-medium text-zinc-600">Quem fez o quê</h2>
        {registro.length === 0 ? (
          <p className="rounded-2xl bg-lev-card p-4 text-base text-zinc-600 ring-1 ring-zinc-200">Nada mudou por enquanto.</p>
        ) : (
          <ul className="flex flex-col gap-2">
            {registro.map((e) => (
              <li key={e.id} className="rounded-2xl bg-lev-card p-3 text-sm text-zinc-900 ring-1 ring-zinc-200">
                <span>{fraseDoRegistro(e, nomeDe(e.atorId))}</span>
                <span className="block text-zinc-600">{quando(e.criadoEm)}</span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}

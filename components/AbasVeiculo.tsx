'use client'

import { ClipboardList, Gauge, Plus, Wallet, Wrench } from 'lucide-react'
import Link from 'next/link'
import { useState, type ReactNode } from 'react'
import { ABAS_VEICULO, acoesDaAba, ROTULO_ABA, type AbaVeiculo } from '@/lib/veiculos/abas'

const ICONE: Record<AbaVeiculo, ReactNode> = {
  resumo: <ClipboardList aria-hidden size={24} strokeWidth={1.8} />,
  manutencao: <Wrench aria-hidden size={24} strokeWidth={1.8} />,
  custos: <Wallet aria-hidden size={24} strokeWidth={1.8} />,
  uso: <Gauge aria-hidden size={24} strokeWidth={1.8} />,
}

// Tela de um veículo em abas, com a barra fixa embaixo (como em Contas). Todas as abas já vêm prontas do servidor: trocar é instantâneo
// (sem nova leitura) e os formulários abertos numa aba não se perdem ao sair dela. A aba fica no endereço (?aba=) para atualizar sem perder o lugar.
// `marcas`: abas que ganham o ponto (algo pede atenção). O botão + abre o formulário da aba (Uso tem dois).
export function AbasVeiculo({ veiculoId, eletrico, inicial, marcas = [], paineis }: { veiculoId: string; eletrico: boolean; inicial: AbaVeiculo; marcas?: readonly AbaVeiculo[]; paineis: Record<AbaVeiculo, ReactNode> }) {
  const [ativa, setAtiva] = useState<AbaVeiculo>(inicial)
  const [menu, setMenu] = useState(false)
  const acoes = acoesDaAba(ativa, veiculoId, eletrico)

  function trocar(aba: AbaVeiculo) {
    setAtiva(aba)
    setMenu(false)
    window.history.replaceState(null, '', `/veiculos/${veiculoId}?aba=${aba}`)
    window.scrollTo({ top: 0 })
  }

  return (
    <>
      {ABAS_VEICULO.map((aba) => (
        <div key={aba} id={`painel-${aba}`} role="tabpanel" aria-label={ROTULO_ABA[aba]} hidden={aba !== ativa} className="flex flex-col gap-4">
          {paineis[aba]}
        </div>
      ))}

      {acoes.length > 0 && (
        <div className="fixed bottom-[calc(5.5rem+env(safe-area-inset-bottom))] right-5 z-10 flex flex-col items-end gap-2">
          {menu && acoes.length > 1 && (
            <ul className="flex flex-col gap-2">
              {acoes.map((a) => (
                <li key={a.href}>
                  <Link href={a.href} className="flex min-h-11 items-center rounded-full bg-lev-card px-4 text-base font-semibold text-lev-destaque shadow-lg ring-1 ring-zinc-200">
                    {a.rotulo}
                  </Link>
                </li>
              ))}
            </ul>
          )}
          {acoes.length === 1 ? (
            <Link href={acoes[0].href} aria-label={acoes[0].rotulo} title={acoes[0].rotulo} className="flex size-14 items-center justify-center rounded-full bg-lev-azul text-white shadow-lg">
              <Plus aria-hidden size={26} />
            </Link>
          ) : (
            <button
              type="button"
              onClick={() => setMenu((m) => !m)}
              aria-expanded={menu}
              aria-label={menu ? 'Fechar opções' : 'Opções para registrar'}
              className="flex size-14 items-center justify-center rounded-full bg-lev-azul text-white shadow-lg"
            >
              <Plus aria-hidden size={26} className={menu ? 'rotate-45' : undefined} />
            </button>
          )}
        </div>
      )}

      <nav aria-label="Seções do veículo" className="fixed inset-x-0 bottom-0 z-10 border-t border-zinc-200 bg-lev-card/95 pb-[env(safe-area-inset-bottom)] backdrop-blur">
        <ul role="tablist" className="mx-auto flex max-w-2xl">
          {ABAS_VEICULO.map((aba) => {
            const atual = aba === ativa
            return (
              <li key={aba} className="flex-1">
                <button
                  type="button"
                  role="tab"
                  aria-selected={atual}
                  aria-controls={`painel-${aba}`}
                  onClick={() => trocar(aba)}
                  className={`flex w-full flex-col items-center gap-0.5 px-1 py-2.5 text-xs sm:px-2 sm:text-sm ${atual ? 'font-semibold text-lev-destaque' : 'text-zinc-600'}`}
                >
                  <span className="relative">
                    {ICONE[aba]}
                    {marcas.includes(aba) && <span role="img" aria-label="Pede atenção" className="absolute -right-1 top-0 size-2.5 rounded-full bg-lev-ouro ring-2 ring-lev-card" />}
                  </span>
                  <span>{ROTULO_ABA[aba]}</span>
                  <span aria-hidden className={`mt-0.5 h-0.5 w-6 rounded-full ${atual ? 'bg-lev-ouro' : 'bg-transparent'}`} />
                </button>
              </li>
            )
          })}
        </ul>
      </nav>
    </>
  )
}

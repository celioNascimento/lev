'use client'

import dynamic from 'next/dynamic'
import type { ComponentType } from 'react'
import type { PluggyConnectProps } from 'react-pluggy-connect'
import { guardarConexaoAcao, pedirTokenConexaoAcao } from '@/app/contas/acoes'
import { botao } from '@/components/camposForm'
import { useConectarBanco, type AcoesConectarBanco } from '@/hooks/useConectarBanco'
import { CONECTOR_MEU_PLUGGY } from '@/lib/pluggy-connect'

// O widget mexe no navegador (janela, iframe): só carrega no cliente, e só quando a pessoa pede.
const WidgetPluggy = dynamic(() => import('react-pluggy-connect').then((m) => m.PluggyConnect), { ssr: false })

type Props = {
  // Ganchos para teste.
  acoes?: AcoesConectarBanco
  Widget?: ComponentType<PluggyConnectProps>
}

const acoesPadrao: AcoesConectarBanco = { pedirToken: pedirTokenConexaoAcao, guardar: guardarConexaoAcao }

// Conectar outro banco pelo Meu Pluggy, sem sair do Lev.
export function ConectarBanco({ acoes = acoesPadrao, Widget = WidgetPluggy }: Props) {
  const { fase, token, erro, ocupado, abrir, concluir, fechar, falhou } = useConectarBanco(acoes)

  return (
    <div>
      <button type="button" onClick={() => void abrir()} disabled={ocupado} className={botao}>
        {fase === 'pedindo' ? 'Abrindo…' : fase === 'guardando' ? 'Guardando…' : 'Conectar banco'}
      </button>
      {erro && <p role="alert" className="mt-2 rounded-xl bg-red-50 px-3 py-2 text-base text-red-800">{erro}</p>}
      {fase === 'pronto' && (
        <p role="status" className="mt-2 text-base text-lev-verde">
          Banco conectado. O Lev já está carregando os dados e tenta de novo sozinho até terminar. Você pode fechar a tela.
        </p>
      )}
      {token && (
        <Widget
          connectToken={token}
          connectorIds={[CONECTOR_MEU_PLUGGY]}
          includeSandbox={false}
          language="pt"
          onSuccess={({ item }) => void concluir(item.id)}
          onClose={fechar}
          onError={(e) => falhou(e.code)}
        />
      )}
    </div>
  )
}

'use client'

import { useState } from 'react'
import { useCopiar } from '@/hooks/useCopiar'
import { limparChave } from '@/lib/cofre/recuperacao'
import { ajudaTexto, botaoPrimario, botaoSecundario, campo, erroTexto, rotulo } from './cofre-estilos'

type Props = {
  chave: string
  // O que acontece quando a pessoa confirma que guardou a chave (grava o cofre, fecha a folha...).
  aoConfirmar: () => Promise<{ ok: true } | { ok: false; erro: string }>
  rotuloConfirmar: string
  ocupado?: boolean
}

// Mostra a chave de recuperação UMA vez e só libera o botão depois que a pessoa digita o fim dela (prova de que anotou).
export function ChaveRecuperacao({ chave, aoConfirmar, rotuloConfirmar, ocupado = false }: Props) {
  const [digitado, setDigitado] = useState('')
  const [erro, setErro] = useState<string | null>(null)
  const { copiar, copiado } = useCopiar()
  const fim = limparChave(chave).slice(-8)
  const confere = limparChave(digitado) === fim
  const grupos = chave.split('-')

  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={async (ev) => {
        ev.preventDefault()
        if (!confere) return
        const r = await aoConfirmar()
        if (!r.ok) setErro(r.erro)
      }}
    >
      <p className="text-base text-zinc-900">
        Esta é a <strong className="font-semibold">chave de recuperação</strong>. Ela é a única forma de abrir o cofre se você esquecer a senha-mestra, e <strong className="font-semibold">não será mostrada de novo</strong>.
      </p>
      <p className={ajudaTexto}>Escreva à mão ou imprima e guarde fora do celular (gaveta, documentos). Não tire print nem salve em notas do aparelho.</p>
      <div aria-label="Chave de recuperação" className="grid grid-cols-4 gap-x-2 gap-y-2 rounded-2xl bg-zinc-100 p-4 text-center font-mono text-base font-medium tabular-nums text-zinc-900">
        {grupos.map((g, i) => (
          <span key={i}>{g}</span>
        ))}
      </div>
      <button type="button" onClick={() => void copiar(chave, 'chave')} className={botaoSecundario}>
        {copiado === 'chave' ? 'Copiada (limpa em 30 s)' : 'Copiar chave'}
      </button>
      <div className="flex flex-col gap-2">
        <label htmlFor="conferir-chave" className={rotulo}>
          Para confirmar, digite os dois últimos grupos da chave
        </label>
        <input id="conferir-chave" value={digitado} onChange={(e) => setDigitado(e.target.value)} autoComplete="off" autoCapitalize="characters" spellCheck={false} placeholder="XXXX-XXXX" className={`${campo} font-mono`} />
      </div>
      {erro ? (
        <p role="alert" className={erroTexto}>
          {erro}
        </p>
      ) : null}
      <button type="submit" disabled={!confere || ocupado} className={botaoPrimario}>
        {ocupado ? 'Salvando…' : rotuloConfirmar}
      </button>
    </form>
  )
}

'use client'

import { useState } from 'react'
import { gerarSenha, OPCOES_PADRAO, TAMANHO_MAX, TAMANHO_MIN, type OpcoesSenha } from '@/lib/cofre/gerador'
import { MedidorForca } from './MedidorForca'
import { botaoPrimario, botaoSecundario } from './cofre-estilos'

const CLASSES: { chave: 'minusculas' | 'maiusculas' | 'numeros' | 'simbolos'; rotulo: string }[] = [
  { chave: 'minusculas', rotulo: 'a-z' },
  { chave: 'maiusculas', rotulo: 'A-Z' },
  { chave: 'numeros', rotulo: '0-9' },
  { chave: 'simbolos', rotulo: '!@#' },
]

// Gera uma senha forte no aparelho. A senha só vira do item quando a pessoa toca em "Usar esta senha".
export function GeradorSenha({ aoUsar }: { aoUsar: (senha: string) => void }) {
  const [opcoes, setOpcoes] = useState<OpcoesSenha>(OPCOES_PADRAO)
  const [senha, setSenha] = useState(() => gerarSenha(OPCOES_PADRAO))

  function mudar(novas: OpcoesSenha) {
    setOpcoes(novas)
    setSenha(gerarSenha(novas))
  }
  const nenhuma = !opcoes.minusculas && !opcoes.maiusculas && !opcoes.numeros && !opcoes.simbolos

  return (
    <div className="flex flex-col gap-3 rounded-2xl bg-zinc-100 p-4">
      <p aria-label="Senha gerada" className="break-all font-mono text-lg font-medium text-zinc-900">
        {senha || 'Escolha ao menos um tipo de caractere'}
      </p>
      <MedidorForca senha={senha} />
      <label className="flex items-center gap-3 text-base text-zinc-900">
        <span className="w-24 shrink-0">Tamanho: {opcoes.tamanho}</span>
        <input type="range" min={TAMANHO_MIN} max={TAMANHO_MAX} value={opcoes.tamanho} onChange={(e) => mudar({ ...opcoes, tamanho: Number(e.target.value) })} aria-label="Tamanho da senha" className="min-h-11 flex-1" />
      </label>
      <div className="flex flex-wrap gap-2">
        {CLASSES.map((c) => (
          <label key={c.chave} className="flex min-h-11 items-center gap-2 rounded-full border border-zinc-300 bg-lev-card px-4 text-base text-zinc-900">
            <input type="checkbox" checked={opcoes[c.chave]} onChange={(e) => mudar({ ...opcoes, [c.chave]: e.target.checked })} />
            {c.rotulo}
          </label>
        ))}
        <label className="flex min-h-11 items-center gap-2 rounded-full border border-zinc-300 bg-lev-card px-4 text-base text-zinc-900">
          <input type="checkbox" checked={opcoes.semAmbiguos} onChange={(e) => mudar({ ...opcoes, semAmbiguos: e.target.checked })} />
          Sem parecidos (0/O, 1/l)
        </label>
      </div>
      <div className="flex gap-2">
        <button type="button" onClick={() => setSenha(gerarSenha(opcoes))} disabled={nenhuma} className={`${botaoSecundario} flex-1`}>
          Gerar outra
        </button>
        <button type="button" onClick={() => aoUsar(senha)} disabled={!senha} className={`${botaoPrimario} flex-1`}>
          Usar esta senha
        </button>
      </div>
    </div>
  )
}

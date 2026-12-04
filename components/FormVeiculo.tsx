'use client'

import { useRef, useState } from 'react'
import { atualizarVeiculoAcao, criarVeiculoAcao } from '@/app/veiculos/acoes'
import { botao, campo, Mensagem } from '@/components/camposForm'
import { useEnvioSaude } from '@/hooks/useEnvioSaude'
import { COMBUSTIVEIS, ROTULO_COMBUSTIVEL, ROTULO_TIPO_VEICULO, TIPOS_VEICULO, type Combustivel, type TipoVeiculo, type Veiculo } from '@/lib/veiculos/tipos'

export type DadosFormVeiculo = {
  tipo: TipoVeiculo
  apelido: string
  marca: string
  modelo: string
  ano: string
  placa: string
  combustivel: Combustivel | ''
  valorCompra: string
  dataCompra: string
}
type Resposta = { ok: true; id?: string } | { ok: false; erro: string }
export type AcoesVeiculo = {
  criar: (d: DadosFormVeiculo) => Promise<Resposta>
  atualizar: (d: DadosFormVeiculo & { id: string }) => Promise<Resposta>
}
const ACOES_REAIS: AcoesVeiculo = { criar: criarVeiculoAcao, atualizar: atualizarVeiculoAcao }

// Reais para o campo: 45000.5 -> "45000,50".
const emReais = (n: number | null) => (n === null ? '' : n.toFixed(2).replace('.', ','))

// Cadastro de um veículo. Sem `veiculo`, cria (e avisa `aoCriar` com o id, para a tela abrir direto nele);
// com `veiculo`, edita. Só tipo e apelido são obrigatórios.
export function FormVeiculo({ veiculo, acoes = ACOES_REAIS, aoCriar }: { veiculo?: Veiculo; acoes?: AcoesVeiculo; aoCriar?: (id: string) => void }) {
  const [tipo, setTipo] = useState<TipoVeiculo>(veiculo?.tipo ?? 'carro')
  const [apelido, setApelido] = useState(veiculo?.apelido ?? '')
  const [marca, setMarca] = useState(veiculo?.marca ?? '')
  const [modelo, setModelo] = useState(veiculo?.modelo ?? '')
  const [ano, setAno] = useState(veiculo?.ano ? String(veiculo.ano) : '')
  const [placa, setPlaca] = useState(veiculo?.placa ?? '')
  const [combustivel, setCombustivel] = useState<Combustivel | ''>(veiculo?.combustivel ?? '')
  const [valorCompra, setValorCompra] = useState(emReais(veiculo?.valorCompra ?? null))
  const [dataCompra, setDataCompra] = useState(veiculo?.dataCompra ?? '')
  const idCriado = useRef<string | null>(null)

  const { enviando, erro, salvou, enviar } = useEnvioSaude(async (d: DadosFormVeiculo) => {
    if (veiculo) return acoes.atualizar({ ...d, id: veiculo.id })
    const r = await acoes.criar(d)
    if (r.ok && r.id) idCriado.current = r.id
    return r
  })

  function limpar() {
    setApelido(''); setMarca(''); setModelo(''); setAno(''); setPlaca(''); setCombustivel(''); setValorCompra(''); setDataCompra('')
  }

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        void enviar({ tipo, apelido, marca, modelo, ano, placa, combustivel, valorCompra, dataCompra }).then((ok) => {
          if (ok && !veiculo) { limpar(); if (idCriado.current) aoCriar?.(idCriado.current) }
        })
      }}
      className="flex flex-col gap-3"
    >
      <label className="block text-base text-zinc-800">
        O que é
        <select value={tipo} onChange={(e) => setTipo(e.target.value as TipoVeiculo)} className={campo}>
          {TIPOS_VEICULO.map((t) => <option key={t} value={t}>{ROTULO_TIPO_VEICULO[t]}</option>)}
        </select>
      </label>
      <label className="block text-base text-zinc-800">
        Apelido
        <input value={apelido} onChange={(e) => setApelido(e.target.value)} maxLength={40} placeholder="Ex.: Carro da família" className={campo} />
      </label>
      <div className="grid grid-cols-2 gap-3">
        <label className="block text-base text-zinc-800">
          Marca (opcional)
          <input value={marca} onChange={(e) => setMarca(e.target.value)} maxLength={40} className={campo} />
        </label>
        <label className="block text-base text-zinc-800">
          Modelo (opcional)
          <input value={modelo} onChange={(e) => setModelo(e.target.value)} maxLength={60} className={campo} />
        </label>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <label className="block text-base text-zinc-800">
          Ano (opcional)
          <input value={ano} onChange={(e) => setAno(e.target.value)} inputMode="numeric" maxLength={4} placeholder="2021" className={campo} />
        </label>
        <label className="block text-base text-zinc-800">
          Placa (opcional)
          <input value={placa} onChange={(e) => setPlaca(e.target.value)} maxLength={8} autoCapitalize="characters" placeholder="ABC-1D23" className={campo} />
        </label>
      </div>
      <label className="block text-base text-zinc-800">
        Combustível (opcional)
        <select value={combustivel} onChange={(e) => setCombustivel(e.target.value as Combustivel | '')} className={campo}>
          <option value="">Não informar</option>
          {COMBUSTIVEIS.map((c) => <option key={c} value={c}>{ROTULO_COMBUSTIVEL[c]}</option>)}
        </select>
      </label>
      <div className="grid grid-cols-2 gap-3">
        <label className="block text-base text-zinc-800">
          Valor da compra (opcional)
          <input value={valorCompra} onChange={(e) => setValorCompra(e.target.value)} inputMode="decimal" placeholder="45.000,00" className={campo} />
        </label>
        <label className="block text-base text-zinc-800">
          Data da compra (opcional)
          <input type="date" value={dataCompra} onChange={(e) => setDataCompra(e.target.value)} className={campo} />
        </label>
      </div>
      <Mensagem erro={erro} salvou={salvou && Boolean(veiculo)} />
      <button type="submit" disabled={enviando} className={botao}>
        {enviando ? (veiculo ? 'Salvando…' : 'Criando…') : veiculo ? 'Salvar' : 'Criar veículo'}
      </button>
    </form>
  )
}

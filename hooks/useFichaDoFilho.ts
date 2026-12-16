'use client'

import { useRef, useState } from 'react'
import { lerFichaAcao, salvarFichaAcao } from '@/app/familia/acoes'
import { comLimite, mensagemDeFalha } from '@/lib/com-limite'
import { CAMPOS_VAZIOS, camposParaEntrada, fichaParaCampos, type CamposFicha } from '@/lib/familia/ficha-form'
import type { CompromissoDaFicha } from '@/services/familia-ficha'

export type AcoesFicha = { ler: typeof lerFichaAcao; salvar: typeof salvarFichaAcao }
export const ACOES_FICHA: AcoesFicha = { ler: lerFichaAcao, salvar: salvarFichaAcao }

type Estado = 'fechada' | 'carregando' | 'pronta' | 'erro'

// A ficha de um filho: abre sob demanda (só então o servidor lê e decifra), edita e salva. Só adulto edita; o filho só lê.
export function useFichaDoFilho(filhoId: string, acoes: AcoesFicha) {
  const [estado, setEstado] = useState<Estado>('fechada')
  const [campos, setCampos] = useState<CamposFicha>({ ...CAMPOS_VAZIOS })
  const [podeEditar, setPodeEditar] = useState(false)
  // Os próximos compromissos do filho (só o adulto recebe; vazio para quem não é).
  const [compromissos, setCompromissos] = useState<CompromissoDaFicha[]>([])
  const [erro, setErro] = useState<string | null>(null)
  const [salvo, setSalvo] = useState(false)
  const [ocupado, setOcupado] = useState(false)
  const emCurso = useRef(false)

  async function carregar() {
    if (emCurso.current || estado === 'pronta') return
    emCurso.current = true
    setEstado('carregando'); setErro(null)
    try {
      const r = await comLimite(acoes.ler(filhoId))
      if (!r.ok) {
        setErro(r.erro); setEstado('erro')
        return
      }
      setCampos(fichaParaCampos(r.ficha)); setPodeEditar(r.ficha.podeEditar); setCompromissos(r.ficha.compromissos ?? []); setEstado('pronta')
    } catch (e) {
      setErro(mensagemDeFalha(e)); setEstado('erro')
    } finally {
      emCurso.current = false
    }
  }

  function mudar<K extends keyof CamposFicha>(campo: K, valor: CamposFicha[K]) {
    setSalvo(false)
    setCampos((c) => ({ ...c, [campo]: valor }))
  }

  async function salvar() {
    if (ocupado || !podeEditar) return
    setOcupado(true); setErro(null); setSalvo(false)
    try {
      const r = await comLimite(acoes.salvar({ filhoId, ficha: camposParaEntrada(campos) }))
      if (!r.ok) setErro(r.erro)
      else setSalvo(true)
    } catch (e) {
      setErro(mensagemDeFalha(e))
    } finally {
      setOcupado(false)
    }
  }

  return { estado, campos, podeEditar, compromissos, erro, salvo, ocupado, carregar, mudar, salvar }
}

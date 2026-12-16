'use client'

import Link from 'next/link'
import { ACOES_EXCLUSAO, useExcluirConta, type AcoesExclusao } from '@/hooks/useExcluirConta'
import { DIAS_DE_CARENCIA, PALAVRA_DE_CONFIRMACAO, TEXTO_EXCLUSAO, diasRestantes } from '@/lib/privacidade/exclusao'
import type { SituacaoDaExclusao } from '@/services/exclusao-conta'

type Props = { situacao: Exclude<SituacaoDaExclusao, { tipo: 'nao_pode' }>; agora?: Date; acoes?: AcoesExclusao } // `agora` e `acoes`: gancho para teste

const classeLink = 'font-medium text-lev-destaque underline'
const classeAviso = 'rounded-xl bg-red-50 px-3 py-2 text-base text-red-800'

function ConsequenciaDaFamilia({ situacao }: { situacao: Extract<SituacaoDaExclusao, { tipo: 'pode_pedir' }> }) {
  const d = situacao.destino
  if (d.tipo === 'familia_segue') return <li>A Família continua com os outros adultos.</li>
  if (d.tipo === 'passa_ao_filho') {
    const nome = situacao.herdeiroNome ?? 'o filho cadastrado há mais tempo'
    return (
      <li>
        Você é o último adulto: a Família passa para {nome}, que vira adulto e gestor. Como é menor de idade, ele precisa aceitar os textos de novo, e a leitura dos
        bancos da Família fica parada até uma nova autorização.
      </li>
    )
  }
  if (d.tipo === 'familia_apagada') {
    if (d.filhosSemAcesso > 0) return <li>Não há outro adulto nem filho com acesso: a Família, a ficha dos filhos que ainda não têm acesso e tudo o que tem nela serão apagados.</li>
    return <li>Você é a única pessoa da Família: ela e tudo o que tem nela serão apagados.</li>
  }
  return null
}

// Pedir a exclusão da conta (LGPD): o que acontece, a escolha sobre os bancos da Família e a confirmação. Depois do pedido, a tela
// mostra a carência e o botão de desistir.
export function ExcluirConta({ situacao, agora = new Date(), acoes = ACOES_EXCLUSAO }: Props) {
  const c = useExcluirConta(acoes)

  if (situacao.tipo === 'pedido') {
    const dias = diasRestantes(situacao.pedido.executarEm, agora)
    return (
      <section aria-label="Exclusão pedida" className="flex flex-col gap-4">
        <p className="text-base text-zinc-900">
          Sua conta está suspensa e será excluída em {dias} {dias === 1 ? 'dia' : 'dias'}. Até lá, nada foi apagado.
        </p>
        <p className="text-base text-zinc-700">
          Antes disso, você pode <Link href="/meus-dados" className={classeLink}>baixar uma cópia dos seus dados</Link>.
        </p>
        <button type="button" disabled={c.ocupado} onClick={() => void c.cancelar()} className="min-h-12 rounded-xl bg-lev-destaque px-5 text-base font-medium text-white disabled:opacity-60">
          {c.ocupado ? 'Cancelando…' : 'Cancelar a exclusão e voltar a usar'}
        </button>
        {c.erro && <p role="alert" className={classeAviso}>{c.erro}</p>}
      </section>
    )
  }

  return (
    <section aria-label="Excluir minha conta" className="flex flex-col gap-5">
      <p className="text-base text-zinc-700">{TEXTO_EXCLUSAO.carencia}</p>
      <ul className="flex list-disc flex-col gap-2 pl-5 text-base text-zinc-700">
        <li>{TEXTO_EXCLUSAO.apagado}</li>
        <li>{TEXTO_EXCLUSAO.pluggy}</li>
        <ConsequenciaDaFamilia situacao={situacao} />
        <li>{TEXTO_EXCLUSAO.cofre}</li>
        <li>{TEXTO_EXCLUSAO.anonimizado}</li>
        <li>{TEXTO_EXCLUSAO.guardado}</li>
      </ul>
      <p className="text-base text-zinc-700">
        Quer uma cópia antes? <Link href="/meus-dados" className={classeLink}>Baixe seus dados</Link>.
      </p>

      {situacao.bancosAutorizados > 0 && (
        <fieldset className="flex flex-col gap-2">
          <legend className="text-base font-semibold text-zinc-900">Bancos da Família que você autorizou</legend>
          <label className="flex items-start gap-3 text-base text-zinc-900">
            <input type="radio" name="bancos" checked={!c.desconectarBancos} onChange={() => c.setDesconectarBancos(false)} className="mt-1 h-5 w-5 shrink-0" />
            <span>Manter na Família (a leitura continua para os outros adultos)</span>
          </label>
          <label className="flex items-start gap-3 text-base text-zinc-900">
            <input type="radio" name="bancos" checked={c.desconectarBancos} onChange={() => c.setDesconectarBancos(true)} className="mt-1 h-5 w-5 shrink-0" />
            <span>Desconectar (a leitura para e a sua autorização é retirada; o que já foi lido fica na Família)</span>
          </label>
        </fieldset>
      )}

      <label className="flex items-start gap-3 text-base text-zinc-900">
        <input type="checkbox" checked={c.entendi} onChange={(e) => c.setEntendi(e.target.checked)} className="mt-0.5 h-5 w-5 shrink-0 rounded border-zinc-300" />
        <span>Entendi o que acontece e que, depois de {DIAS_DE_CARENCIA} dias, não dá para desfazer.</span>
      </label>
      <label className="flex flex-col gap-1 text-base text-zinc-900">
        <span>Para confirmar, digite {PALAVRA_DE_CONFIRMACAO}</span>
        <input value={c.confirmacao} onChange={(e) => c.setConfirmacao(e.target.value)} autoComplete="off" className="min-h-12 rounded-xl border border-zinc-300 px-3 text-base" />
      </label>
      <button type="button" disabled={c.ocupado} onClick={() => void c.pedir()} className="min-h-12 rounded-xl bg-red-800 px-5 text-base font-medium text-white disabled:opacity-60">
        {c.ocupado ? 'Pedindo…' : 'Pedir a exclusão da minha conta'}
      </button>
      {c.erro && <p role="alert" className={classeAviso}>{c.erro}</p>}
    </section>
  )
}

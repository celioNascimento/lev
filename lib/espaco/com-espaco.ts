import type { Espaco } from './espaco'
import { gravarEspacoNoNavegador, lerEspacoDoNavegador } from './navegador'

// A conferência do espaço, no navegador, antes de chamar uma ação do servidor.
//  - criando(): em "Tudo" pergunta "Em qual espaço?" e segue com a escolha, só desta vez.
//  - editando(): em "Tudo" não deixa alterar nem apagar (o item pode ser da família ou do espaço pessoal).
// O servidor nunca grava em "Tudo", então isto só poupa a ida e dá a mensagem certa.

export type EscolhaDeEspaco = Exclude<Espaco, 'tudo'>
type Perguntador = () => Promise<EscolhaDeEspaco | null>
type Falha = { ok: false; erro: string }

export const MSG_ESCOLHER = 'Escolha onde salvar: Meu ou Família.'
export const MSG_EDITAR = 'Em "Tudo" dá para ver e criar. Para alterar ou apagar, escolha Meu ou Família no seletor.'

let perguntador: Perguntador | null = null

// A folha "Em qual espaço?" se registra aqui ao aparecer na tela. Devolve como se desregistrar.
export function registrarPerguntador(fn: Perguntador): () => void {
  perguntador = fn
  return () => {
    if (perguntador === fn) perguntador = null
  }
}

export function editando<A extends unknown[], R extends { ok: boolean }>(acao: (...a: A) => Promise<R>): (...a: A) => Promise<R | Falha> {
  return async (...a) => (lerEspacoDoNavegador() === 'tudo' ? { ok: false, erro: MSG_EDITAR } : acao(...a))
}

// Como `criando`, mas entrega a escolha à própria função (sem mexer no cookie). Serve quando a casa de destino entra na conta antes de
// chamar o servidor (ex.: o cofre cifra o item com a chave da casa escolhida). Fora de "Tudo", a escolha é o espaço atual.
export function criandoEm<A extends unknown[], R extends { ok: boolean }>(acao: (escolha: EscolhaDeEspaco, ...a: A) => Promise<R>): (...a: A) => Promise<R | Falha> {
  return async (...a) => {
    const atual = lerEspacoDoNavegador()
    if (atual !== 'tudo') return acao(atual, ...a)
    const escolha = perguntador ? await perguntador() : null
    if (!escolha) return { ok: false, erro: MSG_ESCOLHER }
    return acao(escolha, ...a)
  }
}

export function criando<A extends unknown[], R extends { ok: boolean }>(acao: (...a: A) => Promise<R>): (...a: A) => Promise<R | Falha> {
  return async (...a) => {
    if (lerEspacoDoNavegador() !== 'tudo') return acao(...a)
    const escolha = perguntador ? await perguntador() : null
    if (!escolha) return { ok: false, erro: MSG_ESCOLHER }
    // O servidor lê o cookie no pedido: vale a escolha só durante esta ação, depois volta para "Tudo".
    gravarEspacoNoNavegador(escolha)
    try {
      return await acao(...a)
    } finally {
      gravarEspacoNoNavegador('tudo')
    }
  }
}

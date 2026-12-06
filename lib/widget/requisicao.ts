// Leitura do pedido do widget: regras puras (sem rede, sem Next).
// O widget do Android não usa cookies: manda o token da sessão própria dele em "Authorization: Bearer <token>".

import { espacoValido, type Espaco } from '@/lib/espaco/espaco'

// Tira o token de "Bearer <token>". Qualquer outra forma (vazio, outro esquema, sem token) vira nulo.
export function extrairBearer(cabecalho: string | null): string | null {
  const m = /^Bearer\s+(\S+)$/i.exec(cabecalho?.trim() ?? '')
  return m ? m[1] : null
}

// O nível de segurança (aal1/aal2) que o token declara. Só serve para dar um erro claro:
// quem barra de verdade é o banco (RLS), que exige aal2 por conta própria.
export function nivelDoToken(token: string): 'aal1' | 'aal2' | null {
  const miolo = token.split('.')[1]
  if (!miolo) return null
  try {
    const claims = JSON.parse(Buffer.from(miolo.replace(/-/g, '+').replace(/_/g, '/'), 'base64').toString('utf8')) as { aal?: unknown }
    return claims.aal === 'aal2' ? 'aal2' : claims.aal === 'aal1' ? 'aal1' : null
  } catch {
    return null
  }
}

export type OpcoesDoWidget = {
  espaco: Espaco
  esconderValores: boolean
  // Os blocos que a pessoa quer, na ordem (?blocos=saldo,fatura,veiculos). Nulo = o padrão do catálogo. Quem confere o que vale é `escolherBlocos`.
  blocos: string[] | null
}

// ?espaco=tudo|meu|familia (padrão: família), ?valores=0 para esconder os valores (padrão: mostrar) e ?blocos=saldo,fatura,veiculos para escolher os blocos e a ordem.
// Valor estranho cai no padrão, nunca em erro: o widget não deve quebrar por causa de um parâmetro.
// (Quando a tela "Widget" das Configurações existir, estas opções passam a vir da conta da pessoa.)
export function lerOpcoes(busca: URLSearchParams): OpcoesDoWidget {
  const blocos = busca.get('blocos')
  return {
    espaco: espacoValido(busca.get('espaco')),
    esconderValores: busca.get('valores') === '0',
    blocos: blocos === null ? null : blocos.split(',').map((b) => b.trim()).filter(Boolean).slice(0, 20),
  }
}

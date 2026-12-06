// Página pública "Como excluir a sua conta e os seus dados" (/como-excluir-conta). Abre sem login.
// Existe porque a Google Play exige, para apps com cadastro, um endereço web onde a pessoa peça a exclusão da conta e dos dados
// sem precisar abrir o aplicativo. Só diz o que o Levia faz (ver lib/privacidade/exclusao.ts e docs/lgpd-inventario.md).

import { DIAS_DE_CARENCIA, PALAVRA_DE_CONFIRMACAO } from '@/lib/privacidade/exclusao'
import type { Controlador } from './controlador'
import type { TextoLegal } from './tipos'

// Caminho da página pública (usado pelas regras de rota, pelos textos legais e pela declaração de dados da loja).
export const CAMINHO_EXCLUSAO_PUBLICA = '/como-excluir-conta'

// Pedido por e-mail, para quem não consegue entrar no aplicativo. Sem e-mail definido, não promete um endereço que não existe.
function pedidoPorEmail(c: Controlador): string[] {
  if (!c.emailPrivacidade) return ['O e-mail do canal de privacidade será publicado aqui antes do lançamento público do Levia.']
  return [
    `Envie um e-mail para ${c.emailPrivacidade} com o assunto "Excluir minha conta", escrevendo do endereço de e-mail que você usa no Levia.`,
    `Podemos pedir uma confirmação para ter certeza de que o pedido é seu. Respondemos em até ${c.prazoRespostaDias} dias e, confirmado o pedido, a conta segue o mesmo prazo de ${DIAS_DE_CARENCIA} dias descrito abaixo.`,
  ]
}

// `conexaoBancaria`: ver montarPolitica. Desligada, o texto não fala de bancos conectados.
export function montarExclusaoPublica(controlador: Controlador, conexaoBancaria = true): TextoLegal {
  return {
    titulo: 'Como excluir a sua conta e os seus dados',
    secoes: [
      {
        id: 'pelo-aplicativo',
        titulo: '1. Pelo aplicativo',
        paragrafos: [
          'Entre no Levia, abra Configurações, depois Privacidade, e escolha Excluir minha conta. O Levia mostra o que acontece e pede que você digite a palavra ' + PALAVRA_DE_CONFIRMACAO + ' para confirmar.',
          'Quem pede a exclusão é um adulto da família. Contas de filhos e do tablet da casa não têm essa tela: o adulto responsável faz o pedido por e-mail, como na seção seguinte.',
        ],
      },
      {
        id: 'sem-acesso',
        titulo: '2. Se você não consegue entrar',
        paragrafos: ['Perdeu a senha, trocou de aparelho ou desinstalou o aplicativo? Você ainda pode pedir a exclusão.', ...pedidoPorEmail(controlador)],
      },
      {
        id: 'depois-do-pedido',
        titulo: '3. O que acontece depois do pedido',
        paragrafos: [
          `A sua conta fica suspensa por ${DIAS_DE_CARENCIA} dias. Nesse prazo você pode desistir, e nada é apagado. Para desistir, entre no Levia e cancele o pedido na mesma tela, ou avise pelo e-mail do canal de privacidade.`,
          'Passado o prazo, a exclusão é definitiva e não tem volta.',
        ],
      },
      {
        id: 'o-que-e-apagado',
        titulo: '4. O que é apagado',
        paragrafos: ['Ao fim do prazo, apagamos:'],
        itens: [
          'a sua conta de acesso (e-mail, senha e aparelhos da verificação em duas etapas);',
          'tudo o que é só seu, no espaço "Meu": contas, lançamentos, importações, projetos, veículos, observações e categorias;',
          'os itens do cofre de senhas que você criou e os avisos no celular ligados à sua conta;',
          ...(conexaoBancaria ? ['a leitura dos bancos que você conectou, quando você escolher desconectá-los na tela de exclusão;'] : []),
          'o seu nome nos registros da família: o que você lançou na Família continua com a casa, mas sem o seu nome.',
        ],
      },
      {
        id: 'o-que-pode-ficar',
        titulo: '5. O que pode ficar por mais tempo',
        paragrafos: [
          'Guardamos um registro mínimo, sem identificar você, de que o pedido de exclusão e os aceites dos textos existiram, pelo tempo necessário para comprovar que cumprimos o seu pedido e a lei.',
          'Cópias de segurança do provedor podem guardar dados já apagados por um período limitado, até serem substituídas.',
        ],
      },
      {
        id: 'outros-pedidos',
        titulo: '6. Outros pedidos sobre os seus dados',
        paragrafos: [
          'Para ver, corrigir ou levar os seus dados, use Configurações, Privacidade, no aplicativo, ou escreva para o canal de privacidade. Os seus direitos e os prazos estão na Política de Privacidade.',
        ],
      },
    ],
  }
}

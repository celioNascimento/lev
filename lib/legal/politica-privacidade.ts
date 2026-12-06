// Política de Privacidade do Levia (rascunho para revisão de advogado).
// O texto só afirma o que o Levia faz. Itens que dependem de conferência do Célio estão em docs/lgpd-inventario.md.

import { fraseDoCanal, nomeDoControlador, type Controlador } from './controlador'
import { CAMINHO_EXCLUSAO_PUBLICA } from './exclusao-publica'
import type { TextoLegal } from './tipos'

// `conexaoBancaria` é o valor de conexaoBancariaLigada() (lib/recursos.ts): com a conexão com bancos desligada (versão pública de teste),
// o texto não fala de Open Finance nem de Pluggy, porque o Levia não faz isso nessa versão.
export function montarPolitica(controlador: Controlador, conexaoBancaria = true): TextoLegal {
  return {
    titulo: 'Política de Privacidade',
    secoes: [
      {
        id: 'quem-somos',
        titulo: '1. Quem somos e para que serve este texto',
        paragrafos: [
          'O Levia é um aplicativo para a família cuidar da casa: contas e cartões, projetos, veículos, senhas e o Quadro da Família.',
          'Esta política explica, em linguagem simples, quais dados pessoais o Levia trata, por quê, com quem compartilha, por quanto tempo guarda e como você exerce os seus direitos, conforme a Lei Geral de Proteção de Dados (Lei 13.709/2018, a LGPD).',
          `O controlador dos dados pessoais, quem decide como eles são tratados, é ${nomeDoControlador(controlador)}.`,
        ],
      },
      {
        id: 'dados',
        titulo: '2. Quais dados tratamos',
        paragrafos: ['Tratamos apenas o que o Levia precisa para funcionar:'],
        itens: [
          'Conta: e-mail, senha (guardada de forma que ninguém consegue ler), aparelhos da verificação em duas etapas e datas de acesso.',
          'Perfil: o seu nome e o seu papel na casa (adulto, filho ou tablet).',
          conexaoBancaria
            ? 'Dados financeiros: contas, saldos, cartões, investimentos e lançamentos que você conecta pelo Open Finance, importa ou digita, mais as observações, categorias e tags que você cria.'
            : 'Dados financeiros: contas, saldos, cartões, investimentos e lançamentos que você importa de extratos ou digita, mais as observações, categorias e tags que você cria.',
          'Projetos e veículos: planos, gastos, apelido, marca, modelo, ano, placa, quilometragem e vencimentos, inclusive o da CNH.',
          'Quadro da Família: compromissos, convites, pedidos de permissão, tarefas, lembretes e lista de compras.',
          'Cofre de senhas: apenas texto cifrado no seu aparelho. Não conseguimos ler o conteúdo.',
          'Avisos no celular: o endereço técnico do seu aparelho, se você ligar os avisos.',
          'Dados técnicos de acesso e segurança, mantidos pela hospedagem para o serviço funcionar e se proteger.',
          'Dados de outras pessoas que aparecem no que você registra, como o nome de quem recebeu um Pix ou de um convidado de compromisso. Eles servem só para mostrar a informação a você e à sua casa.',
        ],
      },
      {
        id: 'finalidades',
        titulo: '3. Para que usamos e em que base legal',
        paragrafos: ['Cada uso tem uma base legal, isto é, uma razão que a LGPD aceita:'],
        itens: [
          'Criar e proteger a sua conta, e mostrar e organizar as informações da casa: execução do contrato (art. 7º, V).',
          ...(conexaoBancaria ? ['Ler as suas contas e cartões pelo Open Finance: o seu consentimento (art. 7º, I), que você pode retirar quando quiser.'] : []),
          'Dados de crianças e adolescentes: consentimento específico de um dos pais ou do responsável legal (art. 14, §1º).',
          'Avisos no celular: o seu consentimento, quando você liga o aviso.',
          'Segurança, prevenção a fraude e registro das ações da família: legítimo interesse e segurança (art. 7º, IX).',
          'Cumprir obrigações legais e responder a autoridades: obrigação legal (art. 7º, II).',
        ],
      },
      {
        id: 'sem-venda',
        titulo: '4. O que não fazemos',
        paragrafos: [
          'Não vendemos os seus dados e não os usamos para publicidade.',
        ],
      },
      conexaoBancaria
        ? {
            id: 'open-finance',
            titulo: '5. Open Finance e o Pluggy',
            paragrafos: [
              'Os dados do seu banco só chegam ao Levia se você conectar, por sua iniciativa. A conexão é feita pelo Pluggy, a empresa que faz a ponte entre o seu banco e o Levia.',
              'O Levia apenas lê saldos e lançamentos para mostrar a você. Ele não movimenta o seu dinheiro.',
              'A autorização vale por até 1 ano. Você pode retirar o consentimento a qualquer momento pelo canal de privacidade e, no Open Finance, também pelo seu banco. Ao retirar, o Levia deixa de ler os seus dados.',
            ],
          }
        : {
            id: 'importacao',
            titulo: '5. Importação de extratos',
            paragrafos: [
              'Nesta versão de teste, o Levia não se conecta ao seu banco. Os lançamentos chegam só pelos arquivos de extrato que você escolhe importar, hoje os do Nubank e da XP, ou pelo que você digita.',
              'O Levia lê apenas o arquivo que você envia, para mostrar a você. Ele não movimenta o seu dinheiro. Se a conexão com bancos for ativada no futuro, vamos pedir o seu consentimento específico e atualizar este texto.',
            ],
          },
      {
        id: 'criancas',
        titulo: '6. Crianças e adolescentes',
        paragrafos: [
          'Os filhos têm uma conta criada por um adulto responsável da família, que dá o consentimento em nome deles. Registramos quem deu o consentimento, quando e qual versão deste texto.',
          'O filho vê apenas o Quadro da Família. Ele não vê o dinheiro da casa nem o cofre de senhas. Essas regras são aplicadas no banco de dados, não só na tela.',
          'Tratamos os dados de crianças e adolescentes no melhor interesse deles. Não os usamos para publicidade nem para perfis comerciais. O responsável pode pedir acesso, correção ou exclusão dos dados do filho a qualquer momento.',
        ],
      },
      {
        id: 'cofre',
        titulo: '7. Cofre de senhas',
        paragrafos: [
          'As senhas e notas do cofre são cifradas no seu aparelho, com a sua senha-mestra, antes de chegarem ao servidor. Guardamos só o texto cifrado e não temos como ler o conteúdo.',
          'Por isso, se você perder a senha-mestra e a chave de recuperação, ninguém consegue recuperar o cofre, nem nós.',
          'Compartilhar um item do cofre com a Família é sempre uma escolha sua, item a item.',
        ],
      },
      {
        id: 'quem-ve',
        titulo: '8. Quem vê o quê dentro da família',
        paragrafos: [
          'O espaço "Meu" é visto só por você. O espaço "Família" é visto pelos adultos da casa. Filhos e o tablet da casa veem apenas o Quadro. Você pode esconder um lançamento de alguém da casa, por exemplo para guardar uma surpresa.',
        ],
      },
      {
        id: 'compartilhamento',
        titulo: '9. Com quem compartilhamos',
        paragrafos: [
          'Usamos empresas que tratam dados em nosso nome, seguindo as nossas instruções:',
        ],
        itens: [
          'Supabase: banco de dados e login. Os servidores do Levia ficam em São Paulo.',
          'Vercel: hospedagem do aplicativo. As funções do servidor rodam em São Paulo.',
          ...(conexaoBancaria ? ['Pluggy: conexão com o seu banco pelo Open Finance, a seu pedido.'] : []),
          'Google: serviço de avisos no celular, apenas se você ligar os avisos.',
        ],
      },
      {
        id: 'internacional',
        titulo: '10. Transferência para fora do Brasil',
        paragrafos: [
          'Os avisos no celular passam pelo serviço de mensagens do Google, que pode tratar dados fora do Brasil (LGPD, art. 33). Procuramos enviar nesses avisos apenas o mínimo necessário.',
        ],
      },
      {
        id: 'prazo',
        titulo: '11. Por quanto tempo guardamos',
        paragrafos: [
          'Guardamos os seus dados enquanto a sua conta existir.',
          'Quando você pede para excluir a conta, damos 30 dias para você desistir, e a conta fica suspensa nesse período. Depois disso, apagamos os dados do seu espaço "Meu" e anonimizamos o que você lançou na Família, que continua com a sua casa.',
          'Cópias de segurança do provedor podem guardar dados apagados por um período limitado. Registros que a lei exige podem ser mantidos pelo prazo legal.',
        ],
      },
      {
        id: 'direitos',
        titulo: '12. Os seus direitos',
        paragrafos: ['A LGPD (art. 18) garante a você, entre outros, o direito de:'],
        itens: [
          'confirmar que tratamos os seus dados e acessá-los;',
          'corrigir dados incompletos, errados ou desatualizados;',
          'pedir anonimização, bloqueio ou eliminação de dados desnecessários ou tratados fora da lei;',
          'levar os seus dados para outro serviço (portabilidade);',
          'saber com quem compartilhamos os dados;',
          'retirar o consentimento e saber o que acontece se você não consentir;',
          'se opor a um tratamento feito sem o seu consentimento, quando ele não estiver de acordo com a lei.',
        ],
      },
      {
        id: 'como-pedir',
        titulo: '13. Como fazer um pedido',
        paragrafos: [
          fraseDoCanal(controlador),
          `Para excluir a sua conta e os seus dados, siga as instruções em ${CAMINHO_EXCLUSAO_PUBLICA}, que abre sem login. Se você não consegue entrar no aplicativo, também pode pedir a exclusão pelo canal de privacidade.`,
          'Se não ficar satisfeito, você pode reclamar à Autoridade Nacional de Proteção de Dados (ANPD).',
        ],
      },
      {
        id: 'seguranca',
        titulo: '14. Segurança',
        paragrafos: ['Protegemos os dados com:'],
        itens: [
          'verificação em duas etapas obrigatória para os adultos;',
          'regras no banco de dados que fazem cada pessoa ver só o que pode ver;',
          'conexões criptografadas (HTTPS);',
          'cofre cifrado no aparelho;',
          'chaves e segredos guardados só no servidor.',
        ],
      },
      {
        id: 'incidentes',
        titulo: '15. Se algo der errado',
        paragrafos: [
          'Nenhum sistema é totalmente livre de risco. Se houver um incidente de segurança que possa causar risco ou dano relevante, comunicaremos você e a ANPD, como a lei exige.',
        ],
      },
      {
        id: 'cookies',
        titulo: '16. Cookies e armazenamento no aparelho',
        paragrafos: [
          'Usamos só o necessário: o cookie da sessão de login e a escolha de tema (claro ou escuro) no seu aparelho. Não usamos cookies de publicidade nem de análise.',
        ],
      },
      {
        id: 'mudancas',
        titulo: '17. Mudanças nesta política',
        paragrafos: [
          'Quando este texto mudar de forma relevante, atualizamos a versão e a data no alto desta página e pedimos que você aceite de novo.',
        ],
      },
    ],
  }
}

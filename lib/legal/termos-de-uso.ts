// Termos de Uso do Levia (rascunho para revisão de advogado).

import { fraseDoCanal, nomeDoControlador, type Controlador } from './controlador'
import { CAMINHO_EXCLUSAO_PUBLICA } from './exclusao-publica'
import type { TextoLegal } from './tipos'

// `conexaoBancaria`: ver montarPolitica. Desligada, o texto descreve só a importação de extratos.
export function montarTermos(controlador: Controlador, conexaoBancaria = true): TextoLegal {
  return {
    titulo: 'Termos de Uso',
    secoes: [
      {
        id: 'aceitacao',
        titulo: '1. Aceitação',
        paragrafos: [
          'Ao criar uma conta ou usar o Levia, você concorda com estes termos e com a Política de Privacidade. Se não concordar, não use o Levia.',
          `O Levia é oferecido por ${nomeDoControlador(controlador)}.`,
        ],
      },
      {
        id: 'o-que-e',
        titulo: '2. O que é o Levia',
        paragrafos: [
          'O Levia é uma ferramenta para a família organizar as finanças e a vida da casa: contas, cartões, projetos, veículos, senhas e o Quadro da Família.',
          conexaoBancaria
            ? 'O Levia não é banco, corretora nem consultoria financeira. Os números são informativos, dependem dos dados lidos do seu banco ou digitados por você, e não substituem o extrato oficial nem o conselho de um profissional.'
            : 'O Levia não é banco, corretora nem consultoria financeira. Os números são informativos, dependem dos extratos que você importa ou dos dados digitados por você, e não substituem o extrato oficial nem o conselho de um profissional.',
        ],
      },
      {
        id: 'quem-pode',
        titulo: '3. Quem pode usar',
        paragrafos: [
          'Pessoas com 18 anos ou mais criam a própria conta. Crianças e adolescentes usam uma conta criada e acompanhada por um adulto responsável da família, que aceita estes termos e a Política de Privacidade em nome deles.',
        ],
      },
      {
        id: 'conta',
        titulo: '4. Sua conta e sua segurança',
        paragrafos: ['Você se compromete a:'],
        itens: [
          'informar dados verdadeiros e mantê-los atualizados;',
          'usar uma senha forte e a verificação em duas etapas, e não compartilhar o acesso;',
          'avisar o canal de privacidade se desconfiar de acesso indevido;',
          'guardar com cuidado a chave de recuperação do cofre de senhas.',
        ],
      },
      {
        id: 'familia',
        titulo: '5. Famílias e compartilhamento',
        paragrafos: [
          'Cada pessoa tem o espaço "Meu" e participa de um espaço "Família". Os adultos da Família veem as informações financeiras da Família. Filhos e o tablet da casa veem só o Quadro.',
          'Quem convida alguém para a Família responde pelo convite. Quando uma pessoa sai da Família, o que é da Família continua com a casa.',
        ],
      },
      conexaoBancaria
        ? {
            id: 'open-finance',
            titulo: '6. Conexão com bancos (Open Finance)',
            paragrafos: [
              'A conexão com o seu banco é feita por iniciativa sua, por meio do Pluggy e do Open Finance. Bancos e o Pluggy são terceiros: podem atrasar, falhar ou mudar as regras, e o Levia não controla isso. O Levia apenas lê os dados e não movimenta o seu dinheiro.',
            ],
          }
        : {
            id: 'importacao',
            titulo: '6. Importação de extratos',
            paragrafos: [
              'Nesta versão de teste, o Levia não se conecta a bancos. Você importa arquivos de extrato, hoje os do Nubank e da XP, ou lança à mão. O Levia apenas lê o arquivo que você envia e não movimenta o seu dinheiro.',
              'Os bancos podem mudar o formato dos arquivos sem avisar, e isso pode impedir a importação até o Levia ser ajustado. Confira sempre os valores importados com o extrato oficial.',
            ],
          },
      {
        id: 'uso-adequado',
        titulo: '7. Uso adequado',
        paragrafos: ['O Levia é para uso pessoal e familiar. Não é permitido:'],
        itens: [
          'usar o Levia para fins ilegais ou para prejudicar outras pessoas;',
          'tentar acessar dados de outra casa ou contornar as regras de acesso;',
          'testar falhas de segurança sem autorização por escrito;',
          'copiar, revender ou oferecer o Levia a terceiros como serviço.',
        ],
      },
      {
        id: 'seus-dados',
        titulo: '8. Os seus dados',
        paragrafos: [
          'Os dados que você registra continuam sendo seus. Você nos autoriza apenas a usá-los para operar o Levia para você e para a sua família, como explica a Política de Privacidade.',
        ],
      },
      {
        id: 'disponibilidade',
        titulo: '9. Disponibilidade e mudanças no Levia',
        paragrafos: [
          'O Levia está em versão de teste (MVP): pode ter erros, e as funções podem mudar ou ser retiradas. Fazemos o possível para ele funcionar bem, mas ele pode ficar indisponível por manutenção ou por falha de terceiros. Avisaremos quando uma mudança for relevante.',
        ],
      },
      {
        id: 'responsabilidade',
        titulo: '10. Responsabilidade',
        paragrafos: [
          'Dentro do que a lei permite, não respondemos por decisões financeiras tomadas com base nas informações do Levia, por falhas de bancos e de outros terceiros, nem pela perda da senha-mestra e da chave de recuperação do cofre. Nada nestes termos reduz os direitos que a lei garante a você, inclusive os do consumidor.',
        ],
      },
      {
        id: 'encerramento',
        titulo: '11. Encerramento',
        paragrafos: [
          `Você pode excluir a sua conta quando quiser, no aplicativo ou pelo canal de privacidade, mesmo sem conseguir entrar. As instruções estão em ${CAMINHO_EXCLUSAO_PUBLICA}. A exclusão tem um prazo de 30 dias para você desistir, como explica a Política de Privacidade.`,
          'Podemos suspender ou encerrar uma conta em caso de uso contrário a estes termos, avisando você sempre que possível.',
        ],
      },
      {
        id: 'lei',
        titulo: '12. Lei aplicável e foro',
        paragrafos: [
          'Estes termos seguem a lei brasileira. Quando a lei permitir, o foro é o do domicílio do consumidor.',
        ],
      },
      {
        id: 'mudancas',
        titulo: '13. Mudanças nestes termos e contato',
        paragrafos: [
          'Quando estes termos mudarem de forma relevante, atualizamos a versão e a data no alto desta página e pedimos que você aceite de novo.',
          fraseDoCanal(controlador),
        ],
      },
    ],
  }
}

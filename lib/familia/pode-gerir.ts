// Quem vê a porta para gerir a família: adulto com a permissão de gerir. Só a regra, sem leitura de banco.
export function podeGerirAFamilia(ctx: { papel: string; podeGerir: boolean } | null): boolean {
  return ctx !== null && ctx.papel === 'adulto' && ctx.podeGerir
}

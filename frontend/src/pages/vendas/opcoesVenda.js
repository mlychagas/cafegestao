export const STATUS_VENDA = {
  AguardandoPagamento: { rotulo: 'Aguardando pagamento', cor: 'gold' },
  Pago: { rotulo: 'Pago', cor: 'green' },
  Cancelada: { rotulo: 'Cancelada', cor: 'red' },
};

export const OPCOES_STATUS_EDITAVEIS = ['AguardandoPagamento', 'Pago'].map((valor) => ({
  value: valor,
  label: STATUS_VENDA[valor].rotulo,
}));

export function identificacaoVenda(venda) {
  return venda.notaFiscal ? `NF ${venda.notaFiscal}` : `nº ${venda.id}`;
}

export function tituloVenda(venda) {
  return `Venda ${identificacaoVenda(venda)}`;
}

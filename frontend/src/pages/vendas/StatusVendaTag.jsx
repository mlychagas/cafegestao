import { Tag } from 'antd';
import { STATUS_VENDA } from './opcoesVenda.js';

export function StatusVendaTag({ status }) {
  const opcao = STATUS_VENDA[status];
  return <Tag color={opcao?.cor}>{opcao?.rotulo ?? status}</Tag>;
}

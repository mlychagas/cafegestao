import { App, Breadcrumb, Button, Card, Descriptions, Flex, Result, Spin, Table, Tag, Typography } from 'antd';
import { StopOutlined } from '@ant-design/icons';
import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { cancelarVenda, obterVenda } from '../../api/vendasApi.js';
import { tratarErroApi } from '../../utils/tratarErroApi.js';
import { formatarData, formatarMoeda, formatarQuantidade } from '../../utils/formatadores.js';
import { tipoDocumento } from '../../utils/documentos.js';
import { BotaoEditar, BotaoVoltar } from '../../components/Botoes.jsx';
import { StatusVendaTag } from './StatusVendaTag.jsx';
import { identificacaoVenda, tituloVenda } from './opcoesVenda.js';

const COLUNAS_DESCRICAO = { xs: 1, sm: 2, lg: 3 };

function ConsequenciasCancelamento({ venda }) {
  const lotesInativos = venda.itens.filter((item) => !item.loteAtivo);

  return (
    <Flex vertical gap={8}>
      <Typography.Text>
        <strong>Esta ação não pode ser desfeita.</strong> A venda não poderá mais ser editada.
      </Typography.Text>

      <div>
        <Typography.Text>As quantidades voltarão para o saldo dos lotes:</Typography.Text>
        <ul style={{ margin: '4px 0 0', paddingInlineStart: 20 }}>
          {venda.itens.map((item) => (
            <li key={item.loteCafeId}>
              {item.nomeLote}: +{formatarQuantidade(item.quantidade, 'kg')}
            </li>
          ))}
        </ul>
      </div>

      {venda.status === 'Pago' && (
        <Typography.Text type="warning">
          Esta venda já está paga. Lembre-se de combinar a devolução de {formatarMoeda(venda.valorTotal)} com o cliente.
        </Typography.Text>
      )}

      {lotesInativos.length > 0 && (
        <Typography.Text type="secondary">
          {lotesInativos.length === 1
            ? `O lote ${lotesInativos[0].nomeLote} está inativo: receberá o saldo, mas continuará inativo.`
            : `Os lotes ${lotesInativos.map((item) => item.nomeLote).join(', ')} estão inativos: receberão o saldo, mas continuarão inativos.`}
        </Typography.Text>
      )}

      <Typography.Text type="secondary">A venda continuará no histórico com o status Cancelada.</Typography.Text>
    </Flex>
  );
}

export function VendaDetalhe() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { message, modal } = App.useApp();

  const [venda, setVenda] = useState(null);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState(null);
  const [versao, setVersao] = useState(0);

  useEffect(() => {
    let ignorar = false;

    obterVenda(id)
      .then((dados) => {
        if (!ignorar) {
          setVenda(dados);
          setErro(null);
        }
      })
      .catch((e) => {
        if (!ignorar) setErro({ status: e.response?.status, mensagem: tratarErroApi(e) });
      })
      .finally(() => {
        if (!ignorar) setCarregando(false);
      });

    return () => {
      ignorar = true;
    };
  }, [id, versao]);

  function recarregar() {
    setCarregando(true);
    setVersao((v) => v + 1);
  }

  function confirmarCancelamento() {
    modal.confirm({
      title: `Cancelar a venda ${identificacaoVenda(venda)}?`,
      content: <ConsequenciasCancelamento venda={venda} />,
      okText: 'Cancelar venda',
      okButtonProps: { danger: true },
      cancelText: 'Voltar',
      width: 520,
      onOk: async () => {
        try {
          await cancelarVenda(venda.id);
          message.success('Venda cancelada. As quantidades voltaram para o saldo dos lotes.');
          recarregar();
        } catch (e) {
          message.error(tratarErroApi(e));
        }
      },
    });
  }

  if (carregando && !venda) {
    return (
      <Flex justify="center" style={{ padding: 48 }}>
        <Spin size="large" />
      </Flex>
    );
  }

  if (erro && !venda) {
    return (
      <Result
        status={erro.status === 404 ? '404' : 'error'}
        title={erro.status === 404 ? 'Venda não encontrada' : 'Não foi possível carregar a venda'}
        subTitle={erro.mensagem}
        extra={
          <Flex justify="center" gap={8}>
            <Button onClick={() => navigate('/vendas')}>Voltar para a lista</Button>
            {erro.status !== 404 && (
              <Button type="primary" onClick={recarregar}>
                Tentar novamente
              </Button>
            )}
          </Flex>
        }
      />
    );
  }

  const cancelada = venda.status === 'Cancelada';

  const itensDados = [
    { key: 'notaFiscal', label: 'Nota fiscal', children: venda.notaFiscal ?? 'Não informada' },
    { key: 'data', label: 'Data da venda', children: formatarData(venda.dataVenda) },
    { key: 'status', label: 'Status', children: <StatusVendaTag status={venda.status} /> },
    {
      key: 'cliente',
      label: 'Cliente',
      children: (
        <Flex gap={8} align="center">
          <Link to={`/clientes/${venda.clienteId}`}>{venda.nomeCliente}</Link>
          {!venda.clienteAtivo && <Tag>Inativo</Tag>}
        </Flex>
      ),
    },
    { key: 'documento', label: tipoDocumento(venda.cpfCnpjCliente), children: venda.cpfCnpjCliente },
    { key: 'quantidade', label: 'Quantidade total', children: formatarQuantidade(venda.quantidadeTotalKg, 'kg') },
    { key: 'cadastro', label: 'Cadastrada em', children: formatarData(venda.dataCriacao) },
    { key: 'atualizacao', label: 'Última atualização', children: formatarData(venda.dataAtualizacao) },
  ];

  const colunasItens = [
    {
      title: 'Lote',
      dataIndex: 'nomeLote',
      key: 'nomeLote',
      render: (nome, item) => (
        <Flex gap={8} align="center">
          <Link to={`/lotes/${item.loteCafeId}`}>{nome}</Link>
          {!item.loteAtivo && <Tag>Inativo</Tag>}
        </Flex>
      ),
    },
    {
      title: 'Safra',
      dataIndex: 'anoAgricolaSafra',
      key: 'anoAgricolaSafra',
    },
    {
      title: 'Quantidade',
      dataIndex: 'quantidade',
      key: 'quantidade',
      align: 'right',
      render: (quantidade) => formatarQuantidade(quantidade, 'kg'),
    },
    {
      title: 'Valor por kg',
      dataIndex: 'valorUnitario',
      key: 'valorUnitario',
      align: 'right',
      render: formatarMoeda,
    },
    {
      title: 'Subtotal',
      dataIndex: 'subtotal',
      key: 'subtotal',
      align: 'right',
      render: formatarMoeda,
    },
  ];

  return (
    <Spin spinning={carregando}>
      <BotaoVoltar onClick={() => navigate('/vendas')}>Voltar para Vendas</BotaoVoltar>

      <Breadcrumb
        items={[
          { title: 'Comercial' },
          { title: <Link to="/vendas">Vendas</Link> },
          { title: tituloVenda(venda) },
        ]}
        style={{ margin: '6px 0' }}
      />

      <Flex justify="space-between" align="center" wrap gap={12} style={{ marginBottom: 22 }}>
        <div>
          <Flex align="center" gap={10} wrap>
            <Typography.Title level={3} style={{ margin: 0 }}>
              {tituloVenda(venda)}
            </Typography.Title>
            <StatusVendaTag status={venda.status} />
          </Flex>
          <Typography.Text type="secondary">
            {venda.nomeCliente} · {formatarData(venda.dataVenda)}
          </Typography.Text>
        </div>

        <Flex gap={8} wrap>
          <BotaoEditar
            naTabela={false}
            desabilitado={cancelada}
            onClick={() => navigate(`/vendas/${venda.id}/editar`)}
          />
          {!cancelada && (
            <Button danger icon={<StopOutlined />} onClick={confirmarCancelamento}>
              Cancelar venda
            </Button>
          )}
        </Flex>
      </Flex>

      <Flex vertical gap={16}>
        <Card title="Dados da venda">
          <Descriptions column={COLUNAS_DESCRICAO} items={itensDados} />
        </Card>

        <Card title="Itens da venda">
          <Table
            rowKey="loteCafeId"
            columns={colunasItens}
            dataSource={venda.itens}
            pagination={false}
            scroll={{ x: 'max-content' }}
            summary={() => (
              <Table.Summary.Row>
                <Table.Summary.Cell index={0} colSpan={2}>
                  <strong>Total</strong>
                </Table.Summary.Cell>
                <Table.Summary.Cell index={2} align="right">
                  <strong>{formatarQuantidade(venda.quantidadeTotalKg, 'kg')}</strong>
                </Table.Summary.Cell>
                <Table.Summary.Cell index={3} />
                <Table.Summary.Cell index={4} align="right">
                  <strong>{formatarMoeda(venda.valorTotal)}</strong>
                </Table.Summary.Cell>
              </Table.Summary.Row>
            )}
          />
        </Card>
      </Flex>
    </Spin>
  );
}

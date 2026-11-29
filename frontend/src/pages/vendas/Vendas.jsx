import { Alert, Breadcrumb, Button, DatePicker, Flex, Input, Select, Space, Table, Tag, Typography } from 'antd';
import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { listarVendas } from '../../api/vendasApi.js';
import { tratarErroApi } from '../../utils/tratarErroApi.js';
import { formatarData, formatarMoeda, formatarQuantidade } from '../../utils/formatadores.js';
import { BotaoEditar, BotaoNovo, BotaoVer } from '../../components/Botoes.jsx';
import { StatusVendaTag } from './StatusVendaTag.jsx';
import { STATUS_VENDA, tituloVenda } from './opcoesVenda.js';

const TODOS = 'todos';

const OPCOES_STATUS = [
  { value: TODOS, label: 'Todos' },
  ...Object.entries(STATUS_VENDA).map(([valor, opcao]) => ({ value: valor, label: opcao.rotulo })),
];

export function Vendas() {
  const navigate = useNavigate();
  const [parametros, setParametros] = useSearchParams();
  const clienteFiltrado = Number(parametros.get('clienteId')) || undefined;

  const [vendas, setVendas] = useState([]);
  const [carregando, setCarregando] = useState(true);
  const [erroLista, setErroLista] = useState(null);
  const [versao, setVersao] = useState(0);

  const [filtroPesquisa, setFiltroPesquisa] = useState('');
  const [filtroStatus, setFiltroStatus] = useState(TODOS);
  const [periodo, setPeriodo] = useState(null);

  useEffect(() => {
    let ignorar = false;

    listarVendas({
      pesquisa: filtroPesquisa,
      clienteId: clienteFiltrado,
      status: filtroStatus === TODOS ? undefined : filtroStatus,
      dataInicio: periodo?.[0]?.format('YYYY-MM-DD'),
      dataFim: periodo?.[1]?.format('YYYY-MM-DD'),
    })
      .then((dados) => {
        if (!ignorar) {
          setVendas(dados);
          setErroLista(null);
        }
      })
      .catch((erro) => {
        if (!ignorar) setErroLista(tratarErroApi(erro));
      })
      .finally(() => {
        if (!ignorar) setCarregando(false);
      });

    return () => {
      ignorar = true;
    };
  }, [filtroPesquisa, clienteFiltrado, filtroStatus, periodo, versao]);

  function recarregar() {
    setCarregando(true);
    setVersao((v) => v + 1);
  }

  function aoPesquisar(valor) {
    const pesquisa = valor.trim();
    if (pesquisa === filtroPesquisa) return;
    setCarregando(true);
    setFiltroPesquisa(pesquisa);
  }

  function aoMudarStatus(valor) {
    setCarregando(true);
    setFiltroStatus(valor);
  }

  function aoMudarPeriodo(valor) {
    setCarregando(true);
    setPeriodo(valor);
  }

  function limparFiltroCliente() {
    setCarregando(true);
    setParametros({});
  }

  const colunas = [
    {
      title: 'Data',
      dataIndex: 'dataVenda',
      key: 'dataVenda',
      render: formatarData,
    },
    {
      title: 'Venda',
      key: 'identificacao',
      render: (_, registro) => <Link to={`/vendas/${registro.id}`}>{tituloVenda(registro)}</Link>,
    },
    {
      title: 'Cliente',
      dataIndex: 'nomeCliente',
      key: 'nomeCliente',
    },
    {
      title: 'Itens',
      dataIndex: 'quantidadeItens',
      key: 'quantidadeItens',
    },
    {
      title: 'Quantidade',
      dataIndex: 'quantidadeTotalKg',
      key: 'quantidadeTotalKg',
      align: 'right',
      render: (quantidade) => formatarQuantidade(quantidade, 'kg'),
    },
    {
      title: 'Valor total',
      dataIndex: 'valorTotal',
      key: 'valorTotal',
      align: 'right',
      render: formatarMoeda,
    },
    {
      title: 'Status',
      dataIndex: 'status',
      key: 'status',
      render: (status) => <StatusVendaTag status={status} />,
    },
    {
      key: 'acoes',
      align: 'right',
      render: (_, registro) => (
        <Space size={0}>
          <BotaoVer onClick={() => navigate(`/vendas/${registro.id}`)} />
          <BotaoEditar
            desabilitado={registro.status === 'Cancelada'}
            onClick={() => navigate(`/vendas/${registro.id}/editar`)}
          />
        </Space>
      ),
    },
  ];

  return (
    <div>
      <Breadcrumb items={[{ title: 'Comercial' }, { title: 'Vendas' }]} style={{ marginBottom: 6 }} />

      <Flex justify="space-between" align="center" wrap gap={12} style={{ marginBottom: 22 }}>
        <div>
          <Typography.Title level={3} style={{ margin: 0 }}>
            Vendas
          </Typography.Title>
          <Typography.Text type="secondary">Café vendido aos clientes, a partir dos lotes armazenados</Typography.Text>
        </div>
        <BotaoNovo onClick={() => navigate('/vendas/nova')}>Nova venda</BotaoNovo>
      </Flex>

      <Flex wrap gap={12} align="center" style={{ marginBottom: 16 }}>
        <Input.Search
          placeholder="Pesquisar por nota fiscal ou cliente"
          allowClear
          onSearch={aoPesquisar}
          style={{ width: 300, maxWidth: '100%' }}
        />
        <Flex align="center" gap={8}>
          <Typography.Text>Status:</Typography.Text>
          <Select value={filtroStatus} onChange={aoMudarStatus} options={OPCOES_STATUS} style={{ width: 200 }} />
        </Flex>
        <Flex align="center" gap={8}>
          <Typography.Text>Período:</Typography.Text>
          <DatePicker.RangePicker
            value={periodo}
            onChange={aoMudarPeriodo}
            format="DD/MM/YYYY"
            placeholder={['Data inicial', 'Data final']}
          />
        </Flex>
        {clienteFiltrado && (
          <Tag closable onClose={limparFiltroCliente} style={{ marginInlineEnd: 0, padding: '4px 10px' }}>
            Cliente: {vendas[0]?.nomeCliente ?? 'selecionado'}
          </Tag>
        )}
      </Flex>

      {erroLista && (
        <Alert
          type="error"
          showIcon
          title={erroLista}
          style={{ marginBottom: 16 }}
          action={
            <Button size="small" onClick={recarregar}>
              Tentar novamente
            </Button>
          }
        />
      )}

      <Table
        rowKey="id"
        columns={colunas}
        dataSource={vendas}
        loading={carregando}
        pagination={{ pageSize: 10, hideOnSinglePage: true }}
        scroll={{ x: 'max-content' }}
        locale={{ emptyText: 'Nenhuma venda encontrada.' }}
      />
    </div>
  );
}

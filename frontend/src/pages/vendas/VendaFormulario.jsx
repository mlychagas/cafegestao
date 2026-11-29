import {
  Alert,
  App,
  Breadcrumb,
  Button,
  Card,
  Col,
  DatePicker,
  Flex,
  Form,
  Input,
  InputNumber,
  Result,
  Row,
  Select,
  Spin,
  Typography,
} from 'antd';
import { DeleteOutlined, PlusOutlined, SaveOutlined } from '@ant-design/icons';
import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import dayjs from 'dayjs';
import { atualizarVenda, cadastrarVenda, obterVenda } from '../../api/vendasApi.js';
import { listarClientes } from '../../api/clientesApi.js';
import { listarLotesCafe } from '../../api/lotesCafeApi.js';
import { tratarErroApi } from '../../utils/tratarErroApi.js';
import { aplicarErrosNoFormulario } from '../../utils/errosFormulario.js';
import { formatarData, formatarMoeda, formatarQuantidade } from '../../utils/formatadores.js';
import { calcularSubtotal, calcularTotal } from '../compras/calculosCompra.js';
import { OPCOES_STATUS_EDITAVEIS, tituloVenda } from './opcoesVenda.js';

export function VendaFormulario() {
  const { id } = useParams();
  const navigate = useNavigate();
  const editando = Boolean(id);

  const [dados, setDados] = useState(null);
  const [erroCarga, setErroCarga] = useState(null);
  const [tentativa, setTentativa] = useState(0);

  useEffect(() => {
    let ignorar = false;

    Promise.all([
      listarClientes({ ativo: true }),
      listarLotesCafe({ ativo: true }),
      editando ? obterVenda(id) : Promise.resolve(null),
    ])
      .then(([clientes, lotes, venda]) => {
        if (!ignorar) {
          setDados({ clientes, lotes, venda, idCarregado: id ?? null });
          setErroCarga(null);
        }
      })
      .catch((e) => {
        if (!ignorar) setErroCarga({ status: e.response?.status, mensagem: tratarErroApi(e) });
      });

    return () => {
      ignorar = true;
    };
  }, [id, editando, tentativa]);

  function tentarNovamente() {
    setErroCarga(null);
    setTentativa((t) => t + 1);
  }

  const titulo = editando ? 'Editar venda' : 'Nova venda';

  if (erroCarga) {
    return (
      <Result
        status={erroCarga.status === 404 ? '404' : 'error'}
        title={erroCarga.status === 404 ? 'Venda não encontrada' : 'Não foi possível carregar o formulário'}
        subTitle={erroCarga.mensagem}
        extra={
          <Flex justify="center" gap={8}>
            <Button onClick={() => navigate('/vendas')}>Voltar para a lista</Button>
            {erroCarga.status !== 404 && (
              <Button type="primary" onClick={tentarNovamente}>
                Tentar novamente
              </Button>
            )}
          </Flex>
        }
      />
    );
  }

  const carregado = dados && dados.idCarregado === (id ?? null);

  if (carregado && dados.venda?.status === 'Cancelada') {
    return (
      <Result
        status="warning"
        title="Esta venda está cancelada"
        subTitle="Vendas canceladas não podem ser editadas. As quantidades já voltaram para os lotes."
        extra={
          <Button type="primary" onClick={() => navigate(`/vendas/${dados.venda.id}`)}>
            Ver a venda
          </Button>
        }
      />
    );
  }

  return (
    <div>
      <Breadcrumb
        items={[
          { title: 'Comercial' },
          { title: <Link to="/vendas">Vendas</Link> },
          { title: carregado && dados.venda ? tituloVenda(dados.venda) : titulo },
        ]}
        style={{ marginBottom: 6 }}
      />

      <div style={{ marginBottom: 22 }}>
        <Typography.Title level={3} style={{ margin: 0 }}>
          {titulo}
        </Typography.Title>
        <Typography.Text type="secondary">
          As quantidades são em quilogramas e saem do saldo dos lotes ao salvar. O valor total é calculado pelos itens.
        </Typography.Text>
      </div>

      {carregado ? (
        <FormularioVenda key={id ?? 'nova'} dados={dados} />
      ) : (
        <Flex justify="center" style={{ padding: 48 }}>
          <Spin size="large" />
        </Flex>
      )}
    </div>
  );
}

function montarOpcoesCliente(clientes, venda) {
  const opcoes = clientes.map((c) => ({ value: c.id, label: `${c.nome} (${c.cpfCnpj})` }));

  if (venda && !clientes.some((c) => c.id === venda.clienteId)) {
    opcoes.push({ value: venda.clienteId, label: `${venda.nomeCliente} (inativo)` });
  }

  return opcoes;
}

function montarLotesDisponiveis(lotes, venda) {
  const vendidoNestaVenda = new Map((venda?.itens ?? []).map((item) => [item.loteCafeId, item.quantidade]));

  const mapa = new Map(
    lotes.map((l) => [
      l.id,
      {
        nome: l.nome,
        safra: l.anoAgricolaSafra,
        dataArmazenamento: l.dataArmazenamento,
        disponivelKg: l.saldoKg + (vendidoNestaVenda.get(l.id) ?? 0),
        ativo: true,
      },
    ]),
  );

  venda?.itens.forEach((item) => {
    if (!mapa.has(item.loteCafeId)) {
      mapa.set(item.loteCafeId, {
        nome: item.nomeLote,
        safra: item.anoAgricolaSafra,
        dataArmazenamento: null,
        disponivelKg: item.saldoKgLote + item.quantidade,
        ativo: false,
      });
    }
  });

  return mapa;
}

function montarValoresIniciais(venda) {
  if (!venda) {
    return { dataVenda: dayjs(), status: 'AguardandoPagamento', itens: [{}] };
  }

  return {
    clienteId: venda.clienteId,
    notaFiscal: venda.notaFiscal,
    dataVenda: dayjs(venda.dataVenda),
    status: venda.status,
    itens: venda.itens.map((item) => ({
      loteCafeId: item.loteCafeId,
      quantidade: item.quantidade,
      valorUnitario: item.valorUnitario,
    })),
  };
}

function FormularioVenda({ dados }) {
  const { clientes, lotes, venda } = dados;
  const editando = Boolean(venda);

  const [form] = Form.useForm();
  const [salvando, setSalvando] = useState(false);
  const [mensagemErro, setMensagemErro] = useState(null);
  const { message, modal } = App.useApp();
  const navigate = useNavigate();

  const itens = Form.useWatch('itens', form);
  const total = calcularTotal(itens);
  const totalKg = (itens ?? []).reduce((soma, item) => soma + (item?.quantidade ?? 0), 0);

  const opcoesCliente = montarOpcoesCliente(clientes, venda);
  const lotesDisponiveis = montarLotesDisponiveis(lotes, venda);
  const opcoesLote = [...lotesDisponiveis.entries()].map(([loteId, lote]) => ({
    value: loteId,
    disabled: lote.disponivelKg <= 0,
    label:
      `${lote.nome} · Safra ${lote.safra} – ` +
      (lote.disponivelKg > 0 ? `${formatarQuantidade(lote.disponivelKg, 'kg')} disponíveis` : 'sem saldo') +
      (lote.ativo ? '' : ' (inativo)'),
  }));

  function disponivelDoItem(indice) {
    const loteId = itens?.[indice]?.loteCafeId;
    return lotesDisponiveis.get(loteId)?.disponivelKg;
  }

  function validadorLoteRepetido(indice) {
    return {
      validator(_, valor) {
        const repetido = (form.getFieldValue('itens') ?? []).some(
          (item, i) => i !== indice && valor && item?.loteCafeId === valor,
        );
        return repetido ? Promise.reject(new Error('Este lote já está em outro item.')) : Promise.resolve();
      },
    };
  }

  function validadorSaldo(indice) {
    return {
      validator(_, valor) {
        const loteId = form.getFieldValue(['itens', indice, 'loteCafeId']);
        const lote = lotesDisponiveis.get(loteId);
        if (!lote || !valor || valor <= lote.disponivelKg) return Promise.resolve();
        return Promise.reject(
          new Error(`O lote tem apenas ${formatarQuantidade(lote.disponivelKg, 'kg')} disponíveis.`),
        );
      },
    };
  }

  function validadorDataVenda() {
    return {
      validator(_, valor) {
        if (!valor) return Promise.resolve();
        const conflito = (form.getFieldValue('itens') ?? [])
          .map((item) => lotesDisponiveis.get(item?.loteCafeId))
          .find((lote) => lote?.dataArmazenamento && valor.isBefore(dayjs(lote.dataArmazenamento), 'day'));
        return conflito
          ? Promise.reject(
              new Error(
                `A data não pode ser anterior ao armazenamento do lote "${conflito.nome}" (${formatarData(conflito.dataArmazenamento)}).`,
              ),
            )
          : Promise.resolve();
      },
    };
  }

  function aoMudarValores(alterados) {
    setMensagemErro(null);

    const mudouLote = alterados.itens?.some((item) => item && 'loteCafeId' in item);
    if (!mudouLote) return;

    const caminhos = (form.getFieldValue('itens') ?? []).flatMap((_, indice) => [
      ['itens', indice, 'loteCafeId'],
      ['itens', indice, 'quantidade'],
    ]);
    const comValor = caminhos.filter(
      (caminho) => form.getFieldError(caminho).length > 0 || form.getFieldValue(caminho) !== undefined,
    );

    form.validateFields([...comValor, 'dataVenda']).catch(() => {});
  }

  async function salvar(valores) {
    setMensagemErro(null);
    setSalvando(true);

    const corpo = {
      clienteId: valores.clienteId,
      notaFiscal: valores.notaFiscal?.trim() || null,
      dataVenda: valores.dataVenda.format('YYYY-MM-DD'),
      status: valores.status,
      itens: valores.itens.map((item) => ({
        loteCafeId: item.loteCafeId,
        quantidade: item.quantidade,
        valorUnitario: item.valorUnitario,
      })),
    };

    try {
      if (editando) {
        await atualizarVenda(venda.id, corpo);
        message.success('Venda atualizada com sucesso. O saldo dos lotes foi ajustado.');
        navigate(`/vendas/${venda.id}`);
      } else {
        const criada = await cadastrarVenda(corpo);
        message.success('Venda registrada com sucesso. As quantidades saíram do saldo dos lotes.');
        navigate(`/vendas/${criada.id}`);
      }
    } catch (erro) {
      if (!aplicarErrosNoFormulario(form, erro)) {
        setMensagemErro(tratarErroApi(erro));
      }
    } finally {
      setSalvando(false);
    }
  }

  function aoEnviar(valores) {
    if (!editando) {
      salvar(valores);
      return;
    }

    modal.confirm({
      title: 'Salvar as alterações da venda?',
      content: 'Os itens serão substituídos pelos novos, e o saldo dos lotes será recalculado.',
      okText: 'Salvar',
      cancelText: 'Cancelar',
      onOk: () => salvar(valores),
    });
  }

  return (
    <Form
      form={form}
      layout="vertical"
      initialValues={montarValoresIniciais(venda)}
      onFinish={aoEnviar}
      onValuesChange={aoMudarValores}
    >
      <Flex vertical gap={16}>
        <Card title="Dados da venda">
          <Row gutter={16}>
            <Col xs={24} md={9}>
              <Form.Item name="clienteId" label="Cliente" rules={[{ required: true, message: 'Selecione o cliente.' }]}>
                <Select
                  options={opcoesCliente}
                  placeholder="Selecione o cliente"
                  showSearch
                  optionFilterProp="label"
                  notFoundContent="Nenhum cliente ativo encontrado"
                />
              </Form.Item>
            </Col>

            <Col xs={24} sm={8} md={5}>
              <Form.Item
                name="notaFiscal"
                label="Nota fiscal (opcional)"
                rules={[{ max: 55, message: 'A nota fiscal deve ter no máximo 55 caracteres.' }]}
              >
                <Input placeholder="Ex.: 000123" />
              </Form.Item>
            </Col>

            <Col xs={24} sm={8} md={5}>
              <Form.Item
                name="dataVenda"
                label="Data da venda"
                rules={[{ required: true, message: 'Informe a data da venda.' }, validadorDataVenda()]}
              >
                <DatePicker
                  format="DD/MM/YYYY"
                  disabledDate={(dia) => dia && dia > dayjs().endOf('day')}
                  style={{ width: '100%' }}
                />
              </Form.Item>
            </Col>

            <Col xs={24} sm={8} md={5}>
              <Form.Item
                name="status"
                label="Status do pagamento"
                rules={[{ required: true, message: 'Selecione o status do pagamento.' }]}
              >
                <Select options={OPCOES_STATUS_EDITAVEIS} placeholder="Selecione" />
              </Form.Item>
            </Col>
          </Row>
        </Card>

        <Card title="Itens da venda">
          <Form.List
            name="itens"
            rules={[
              {
                validator: async (_, lista) => {
                  if (!lista || lista.length === 0) {
                    throw new Error('Adicione pelo menos um item.');
                  }
                },
              },
            ]}
          >
            {(campos, { add, remove }, { errors }) => (
              <>
                {campos.map(({ key, name }) => (
                  <Row key={key} gutter={12} align="top">
                    <Col xs={24} md={9}>
                      <Form.Item
                        name={[name, 'loteCafeId']}
                        label="Lote de café"
                        rules={[{ required: true, message: 'Selecione o lote.' }, validadorLoteRepetido(name)]}
                      >
                        <Select
                          options={opcoesLote}
                          placeholder="Selecione o lote"
                          showSearch
                          optionFilterProp="label"
                          notFoundContent="Nenhum lote ativo encontrado"
                        />
                      </Form.Item>
                    </Col>

                    <Col xs={12} md={5}>
                      <Form.Item
                        name={[name, 'quantidade']}
                        label="Quantidade"
                        extra={
                          disponivelDoItem(name) !== undefined
                            ? `Disponível: ${formatarQuantidade(disponivelDoItem(name), 'kg')}`
                            : undefined
                        }
                        rules={[
                          { required: true, message: 'Informe a quantidade.' },
                          { type: 'number', min: 0.001, message: 'A quantidade deve ser maior que zero.' },
                          validadorSaldo(name),
                        ]}
                      >
                        <InputNumber
                          min={0}
                          step={1}
                          decimalSeparator=","
                          suffix="kg"
                          placeholder="0"
                          style={{ width: '100%' }}
                        />
                      </Form.Item>
                    </Col>

                    <Col xs={12} md={5}>
                      <Form.Item
                        name={[name, 'valorUnitario']}
                        label="Valor por kg"
                        rules={[
                          { required: true, message: 'Informe o valor por kg.' },
                          { type: 'number', min: 0.01, message: 'O valor deve ser maior que zero.' },
                        ]}
                      >
                        <InputNumber
                          min={0}
                          step={1}
                          precision={2}
                          decimalSeparator=","
                          prefix="R$"
                          placeholder="0,00"
                          style={{ width: '100%' }}
                        />
                      </Form.Item>
                    </Col>

                    <Col xs={18} md={4}>
                      <Form.Item label="Subtotal">
                        <Typography.Text strong>
                          {formatarMoeda(calcularSubtotal(itens?.[name]?.quantidade, itens?.[name]?.valorUnitario))}
                        </Typography.Text>
                      </Form.Item>
                    </Col>

                    <Col xs={6} md={1}>
                      <Form.Item label=" ">
                        <Button
                          type="text"
                          danger
                          icon={<DeleteOutlined />}
                          aria-label="Remover item"
                          disabled={campos.length === 1}
                          onClick={() => remove(name)}
                        />
                      </Form.Item>
                    </Col>
                  </Row>
                ))}

                <Button type="dashed" block icon={<PlusOutlined />} onClick={() => add()}>
                  Adicionar item
                </Button>
                <Form.ErrorList errors={errors} />

                <Flex justify="flex-end" align="baseline" gap={24} wrap style={{ marginTop: 16 }}>
                  <Typography.Text type="secondary">Quantidade total: {formatarQuantidade(totalKg, 'kg')}</Typography.Text>
                  <Typography.Title level={4} style={{ margin: 0 }}>
                    Valor total: {formatarMoeda(total)}
                  </Typography.Title>
                </Flex>
              </>
            )}
          </Form.List>
        </Card>

        {mensagemErro && <Alert type="error" showIcon title={mensagemErro} />}

        <Flex justify="flex-end" gap={8}>
          <Button onClick={() => navigate(editando ? `/vendas/${venda.id}` : '/vendas')}>Cancelar</Button>
          <Button type="primary" htmlType="submit" icon={<SaveOutlined />} loading={salvando}>
            Salvar
          </Button>
        </Flex>
      </Flex>
    </Form>
  );
}

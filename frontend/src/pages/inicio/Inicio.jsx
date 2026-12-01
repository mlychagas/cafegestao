import { Alert, Badge, Calendar, Card, Col, ConfigProvider, Empty, Flex, Row, Select, Spin, Statistic, Tag, Typography } from 'antd';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import dayjs from 'dayjs';
import { listarPropriedades } from '../../api/propriedadesApi.js';
import { listarSafras } from '../../api/safrasApi.js';
import { listarTalhoes } from '../../api/talhoesApi.js';
import { listarAtividadesManejo } from '../../api/atividadesManejoApi.js';
import { tratarErroApi } from '../../utils/tratarErroApi.js';
import { formatarArea, formatarData } from '../../utils/formatadores.js';
import { StatusSafraTag } from '../safras/StatusSafraTag.jsx';
import { StatusAtividadeTag } from '../manejo/StatusAtividadeTag.jsx';
import { montarPendencias } from './resumoAtividades.js';

export function Inicio() {
  const [propriedades, setPropriedades] = useState(null);
  const [propriedadeId, setPropriedadeId] = useState(null);
  const [erro, setErro] = useState(null);

  useEffect(() => {
    let ignorar = false;

    listarPropriedades({ ativo: true })
      .then((dados) => {
        if (!ignorar) {
          setPropriedades(dados);
          setPropriedadeId(dados[0]?.id ?? null);
        }
      })
      .catch((e) => {
        if (!ignorar) setErro(tratarErroApi(e));
      });

    return () => {
      ignorar = true;
    };
  }, []);

  return (
    <div>
      <Flex justify="space-between" align="center" wrap gap={12} style={{ marginBottom: 22 }}>
        <div>
          <Typography.Title level={3} style={{ margin: 0 }}>
            Resumo operacional
          </Typography.Title>
          <Typography.Text type="secondary">Visão consolidada da propriedade selecionada</Typography.Text>
        </div>

        {propriedades?.length > 0 && (
          <Flex align="center" gap={8}>
            <Typography.Text>Propriedade:</Typography.Text>
            <Select
              value={propriedadeId}
              onChange={setPropriedadeId}
              options={propriedades.map((p) => ({ value: p.id, label: p.nome }))}
              style={{ width: 240 }}
            />
          </Flex>
        )}
      </Flex>

      {erro && <Alert type="error" showIcon title={erro} />}

      {!erro && propriedades === null && (
        <Flex justify="center" style={{ padding: 48 }}>
          <Spin size="large" />
        </Flex>
      )}

      {propriedades?.length === 0 && (
        <Empty description="Nenhuma propriedade ativa cadastrada.">
          <Link to="/propriedades">Cadastrar propriedade</Link>
        </Empty>
      )}

      {propriedadeId && <ResumoPropriedade key={propriedadeId} propriedadeId={propriedadeId} />}
    </div>
  );
}

function ResumoPropriedade({ propriedadeId }) {
  const [dados, setDados] = useState(null);
  const [erro, setErro] = useState(null);

  useEffect(() => {
    let ignorar = false;

    async function carregar() {
      const [safras, talhoes] = await Promise.all([
        listarSafras({ propriedadeId }),
        listarTalhoes({ propriedadeId, ativo: true }),
      ]);

      const safra = safras.find((s) => s.status === 'EmAndamento') ?? safras[0] ?? null;
      const atividades = safra ? await listarAtividadesManejo({ safraId: safra.id }) : [];

      return {
        safra,
        areaAtivaHa: talhoes.reduce((soma, t) => soma + t.areaHa, 0),
        quantidadeTalhoes: talhoes.length,
        pendencias: montarPendencias(atividades, dayjs()),
      };
    }

    carregar()
      .then((resultado) => {
        if (!ignorar) setDados(resultado);
      })
      .catch((e) => {
        if (!ignorar) setErro(tratarErroApi(e));
      });

    return () => {
      ignorar = true;
    };
  }, [propriedadeId]);

  if (erro) return <Alert type="error" showIcon title={erro} />;

  if (!dados) {
    return (
      <Flex justify="center" style={{ padding: 48 }}>
        <Spin size="large" />
      </Flex>
    );
  }

  const { safra, areaAtivaHa, quantidadeTalhoes, pendencias } = dados;

  return (
    <Flex vertical gap={16}>
      <Row gutter={[16, 16]}>
        <Col xs={24} md={12}>
          <Card title="Safra atual" style={{ height: '100%' }}>
            {safra ? (
              <Flex align="center" gap={12} wrap>
                <Link to={`/safras/${safra.id}`}>
                  <Typography.Title level={3} style={{ margin: 0 }}>
                    {safra.anoAgricola}
                  </Typography.Title>
                </Link>
                <StatusSafraTag status={safra.status} />
              </Flex>
            ) : (
              <Typography.Text type="secondary">
                Nenhuma safra cadastrada para esta propriedade. <Link to="/safras">Cadastrar safra</Link>
              </Typography.Text>
            )}
          </Card>
        </Col>

        <Col xs={24} md={12}>
          <Card title="Talhões ativos" style={{ height: '100%' }}>
            <Statistic value={formatarArea(areaAtivaHa)} styles={{ content: { fontSize: 28 } }} />
            <Typography.Text type="secondary">
              Área total de {quantidadeTalhoes} talhão(ões) ativo(s)
            </Typography.Text>
          </Card>
        </Col>
      </Row>

      {safra && <AtividadesDoMes pendencias={pendencias} />}
    </Flex>
  );
}

function AtividadesDoMes({ pendencias }) {
  const porDia = pendencias.reduce((mapa, atividade) => {
    const dia = atividade.dataPlanejada;
    mapa.set(dia, [...(mapa.get(dia) ?? []), atividade]);
    return mapa;
  }, new Map());

  function renderizarDia(data, info) {
    if (info.type !== 'date') return info.originNode;
    const doDia = porDia.get(data.format('YYYY-MM-DD'));
    if (!doDia) return null;

    return (
      <Flex vertical gap={2}>
        {doDia.map((atividade) => (
          <Link key={atividade.id} to={`/atividades-manejo/${atividade.id}`} title={atividade.descricao}>
            <Badge
              status={atividade.atrasada ? 'error' : 'processing'}
              text={atividade.descricao}
              style={{ fontSize: 12, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', maxWidth: '100%' }}
            />
          </Link>
        ))}
      </Flex>
    );
  }

  const atrasadas = pendencias.filter((a) => a.atrasada).length;

  return (
    <Card
      title="Atividades de manejo"
      extra={
        atrasadas > 0 ? (
          <Tag color="red">{atrasadas} em atraso</Tag>
        ) : (
          <Typography.Text type="secondary">Nenhuma em atraso</Typography.Text>
        )
      }
    >
      <Row gutter={[24, 16]}>
        <Col xs={24} xl={16}>
          <ConfigProvider theme={{ components: { Calendar: { itemActiveBg: '#EEF4EA' } } }}>
            <Calendar cellRender={renderizarDia} />
          </ConfigProvider>
          <Flex gap={16} justify="center" style={{ marginTop: 8 }}>
            <Badge status="error" text="Em atraso" />
            <Badge status="processing" text="Agendada / em andamento" />
          </Flex>
        </Col>

        <Col xs={24} xl={8}>
          {pendencias.length === 0 ? (
            <Empty description="Nenhuma atividade agendada ou em andamento nesta safra." />
          ) : (
            <Flex vertical gap={8}>
              {pendencias.map((atividade) => (
                <ItemAtividade key={atividade.id} atividade={atividade} />
              ))}
            </Flex>
          )}
        </Col>
      </Row>
    </Card>
  );
}

function ItemAtividade({ atividade }) {
  return (
    <Link to={`/atividades-manejo/${atividade.id}`}>
      <Card
        size="small"
        hoverable
        style={atividade.atrasada ? { borderColor: '#ff4d4f', background: '#fff2f0' } : undefined}
      >
        <Flex justify="space-between" align="center" gap={12} wrap>
          <div>
            <Typography.Text strong>{atividade.descricao}</Typography.Text>
            <br />
            <Typography.Text type="secondary">
              {atividade.nomeTipoManejo} · {formatarData(atividade.dataPlanejada)}
            </Typography.Text>
          </div>
          {atividade.atrasada ? (
            <Tag color="red">
              Em atraso há {atividade.diasAtraso} dia{atividade.diasAtraso > 1 ? 's' : ''}
            </Tag>
          ) : (
            <StatusAtividadeTag status={atividade.status} />
          )}
        </Flex>
      </Card>
    </Link>
  );
}

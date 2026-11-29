import http from './http.js';

const URL_BASE = '/vendas';

export async function listarVendas({ pesquisa, clienteId, status, dataInicio, dataFim } = {}) {
  const resposta = await http.get(URL_BASE, {
    params: {
      pesquisa: pesquisa || undefined,
      clienteId,
      status,
      dataInicio,
      dataFim,
    },
  });
  return resposta.data;
}

export async function obterVenda(id) {
  const resposta = await http.get(`${URL_BASE}/${id}`);
  return resposta.data;
}

export async function cadastrarVenda(dados) {
  const resposta = await http.post(URL_BASE, dados);
  return resposta.data;
}

export async function atualizarVenda(id, dados) {
  await http.put(`${URL_BASE}/${id}`, dados);
}

export async function cancelarVenda(id) {
  await http.patch(`${URL_BASE}/${id}/cancelar`);
}

const STATUS_PENDENTES = ['Agendada', 'EmAndamento'];

export function montarPendencias(atividades, hoje) {
  const inicioDeHoje = hoje.startOf('day');

  return atividades
    .filter((a) => STATUS_PENDENTES.includes(a.status))
    .map((a) => {
      const diasAtraso = inicioDeHoje.diff(a.dataPlanejada, 'day');
      const atrasada = a.status === 'Agendada' && diasAtraso > 0;
      return { ...a, atrasada, diasAtraso: atrasada ? diasAtraso : 0 };
    })
    .sort((a, b) => {
      if (a.atrasada !== b.atrasada) return a.atrasada ? -1 : 1;
      return a.dataPlanejada.localeCompare(b.dataPlanejada);
    });
}

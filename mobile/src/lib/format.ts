// Datas no mesmo formato do site (lib/fluids/view.ts: pt-BR, horário de Brasília).
const dateFmt = new Intl.DateTimeFormat("pt-BR", {
  dateStyle: "short",
  timeZone: "America/Sao_Paulo",
});

export function formatDate(iso: string) {
  return dateFmt.format(new Date(iso));
}

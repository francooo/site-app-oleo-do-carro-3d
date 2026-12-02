# Paridade web ↔ app mobile

Web (`app/(app)/**`) e app Expo (`mobile/src/app/**`) são o **mesmo produto em espelho**:
mesmas telas, fluxos, textos e regras. Toda regra fica no servidor (`lib/domain/*`,
`lib/vehicles/*`, `lib/fluids/*`); o app só desenha o que a API `/api/v1` devolve.

`lib/deploy/parity.test.ts` lê a tabela abaixo: página nova na web sem par no app
quebra o CI. Ao criar uma tela, crie as duas e acrescente a linha aqui.

<!-- paridade:inicio -->

| Web (`app/(app)/…/page.tsx`)                   | App (`mobile/src/app/…`)                  | API                                           |
| ---------------------------------------------- | ----------------------------------------- | --------------------------------------------- |
| `inicio`                                       | `(tabs)/index.tsx`                        | `GET /home`                                   |
| `garagem`                                      | `(tabs)/garagem.tsx`                      | `GET /vehicles`, `POST /vehicles/[id]/select` |
| `configuracoes`                                | `(tabs)/configuracoes.tsx`                | `GET /me`, `POST /auth/logout`                |
| `veiculos/novo`                                | `veiculo/novo/index.tsx`                  | `POST /plate-lookup`                          |
| `veiculos/novo/placa/[lookupId]`               | `veiculo/novo/index.tsx`                  | `POST /plate-lookup`, `POST /vehicles`        |
| `veiculos/novo/manual`                         | `veiculo/novo/manual.tsx`                 | `GET /vehicle-form`, `POST /vehicles/manual`  |
| `veiculos/[vehicleId]`                         | `veiculo/[id]/index.tsx`                  | `GET /vehicles/[id]`                          |
| `veiculos/[vehicleId]/confirmar`               | `veiculo/[id]/confirmar.tsx`              | `POST /vehicles/[id]/confirm`                 |
| `veiculos/[vehicleId]/editar`                  | `veiculo/[id]/editar.tsx`                 | `PATCH /vehicles/[id]`                        |
| `veiculos/[vehicleId]/mapa`                    | `veiculo/[id]/mapa.tsx`                   | `GET /vehicles/[id]` (`map`, `scene`)         |
| `veiculos/[vehicleId]/status`                  | `veiculo/[id]/status.tsx`                 | `GET /vehicles/[id]`                          |
| `veiculos/[vehicleId]/fluidos/[tipo]`          | `veiculo/[id]/fluido/[code]/index.tsx`    | `GET /vehicles/[id]`                          |
| `veiculos/[vehicleId]/fluidos/[tipo]/tutorial` | `veiculo/[id]/fluido/[code]/tutorial.tsx` | `POST /vehicles/[id]/checks`                  |

<!-- paridade:fim -->

## Diferenças de plataforma (não são funcionalidades)

- **Login:** o app tem tela própria igual à da web; Google e Cadastrar abrem o navegador
  (`/mobile/entrar?via=…`) e voltam por `fluidofacil://auth`.
- **Tutorial:** na web cada passo é uma URL (`?passo=N`); no app é a mesma sequência numa tela.
- **Mapa 3D:** web usa three.js no navegador; o app usa three.js com `expo-gl`
  (`@react-three/fiber/native`) e a mesma cena (`lib/domain/engine-scene.ts`, via API).
  Sem GL no aparelho, cai para foto/planta — mesma regra da web sem WebGL.
- **Offline:** a web tem cache do service worker (`app/sw.ts`); no app, ainda não.

## Fora do espelho (nenhuma das duas versões tem)

Excluir carro, histórico de verificações, lembretes/push e a área "Aprender"
(o Início mostra os cards "Em breve" nas duas).

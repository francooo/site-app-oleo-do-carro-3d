# Fluido Fácil — app mobile (Expo)

App Android/iOS do Fluido Fácil. Usa a **mesma conta e os mesmos dados** da
versão web: tudo vem da API do site (`/api/v1`) em
`https://fluidofacil.vercel.app`. Nenhum segredo fica no app.

## O que o app faz

- **Entrar:** abre o login do site no navegador (Google ou e-mail e senha) e
  volta para o app com a sessão (`/mobile/entrar` → `fluidofacil://auth`).
- **Garagem:** os carros da conta, com o status de cada um.
- **Adicionar carro pela placa:** consulta, "É este carro?", versão,
  quilometragem e ar-condicionado.
- **Mapa de fluidos:** planta do cofre gerada da curadoria (ou foto, no Uno)
  com os pontos de cada fluido.
- **Ficha do fluido:** o que usar, quanto cabe, quando trocar, tutorial passo
  a passo e "Registrar verificação".

Carros publicados na curadoria (`/curadoria` do site) aparecem no app na
hora, sem nova versão do app.

## Rodar no celular (build de desenvolvimento)

O login volta para o app pelo esquema `fluidofacil://`, que só existe num
build próprio — use o **development build** (o Expo Go não serve para o login).

```bash
cd mobile
npm install
npx eas login                  # sua conta do expo.dev
npx eas init                   # cria o projeto no EAS (uma vez)
npx eas build --profile development --platform android
```

Instale o APK gerado no celular e depois, no computador:

```bash
npx expo start --dev-client
```

Para apontar para outro servidor (ex.: o site rodando localmente na rede),
defina `EXPO_PUBLIC_API_URL` antes do `expo start`.

## Builds de teste e de loja

```bash
npx eas build --profile preview --platform android     # APK para testar
npx eas build --profile production --platform android  # loja
```

## Verificações

```bash
npx tsc --noEmit
npx eslint src app.config.ts
npx expo-doctor
```

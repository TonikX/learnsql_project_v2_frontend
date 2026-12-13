# new_frontend

## Работа с новым Django backend

Vue 3 / Vite. Для этой версии нужны Node.js 22.12+ и npm 10+.

```sh
npm ci
npm test
npm run build
npm run dev
```

Настройки перечислены в `.env.example`. Публичные настройки приложения (URL API, клиентские ID OAuth-провайдеров, DSN ошибок) загружаются в браузере из `/runtime-config.json` до создания Vue, API-клиента и SDK; локальный неприватный пример — `public/runtime-config.json`. По умолчанию HTTP API и WebSocket используют origin открытой страницы: не нужно встраивать IP сервера в JavaScript. В разработке Vite проксирует запросы к `BACKEND_PROXY_TARGET` (по умолчанию `http://127.0.0.1:8000`); Docker Compose задаёт `http://backend:8000`. Если API размещён на другом origin, задать `backendApiUrl` в `/runtime-config.json` и разрешить origin фронтенда в Django CORS. Файл публичный: client secrets и токены туда не допускаются; nginx отдаёт его с `Cache-Control: no-store` и без SPA-fallback.

`Dockerfile-prod` собирает приложение с проверкой TypeScript и отдаёт статические файлы через nginx. Внешний nginx направляет `/api/`, `/chat/`, `/ws/` в backend, а `/auth/callback/` — во Vue. Прямое открытие страниц курсов и OAuth callback поддерживается SPA fallback.

HTTP-запросы и переподключение чата используют общее обновление JWT. Сохраняются оба токена при ротации; выход или смена аккаунта отменяют применение старого ответа. Вкладки координируются через Web Locks, а на HTTP-стенде — через IndexedDB. Для браузерной сессии нужны доступные localStorage и, при отсутствии Web Locks, IndexedDB.

This template should help get you started developing with Vue 3 in Vite.

## Recommended IDE Setup

[VS Code](https://code.visualstudio.com/) + [Vue (Official)](https://marketplace.visualstudio.com/items?itemName=Vue.volar) (and disable Vetur).

## Recommended Browser Setup

- Chromium-based browsers (Chrome, Edge, Brave, etc.):
  - [Vue.js devtools](https://chromewebstore.google.com/detail/vuejs-devtools/nhdogjmejiglipccpnnnanhbledajbpd)
  - [Turn on Custom Object Formatter in Chrome DevTools](http://bit.ly/object-formatters)
- Firefox:
  - [Vue.js devtools](https://addons.mozilla.org/en-US/firefox/addon/vue-js-devtools/)
  - [Turn on Custom Object Formatter in Firefox DevTools](https://fxdx.dev/firefox-devtools-custom-object-formatters/)

## Type Support for `.vue` Imports in TS

TypeScript cannot handle type information for `.vue` imports by default, so we replace the `tsc` CLI with `vue-tsc` for type checking. In editors, we need [Volar](https://marketplace.visualstudio.com/items?itemName=Vue.volar) to make the TypeScript language service aware of `.vue` types.

## Customize configuration

See [Vite Configuration Reference](https://vite.dev/config/).

## Project Setup

```sh
npm install
```

### Compile and Hot-Reload for Development

```sh
npm run dev
```

### Type-Check, Compile and Minify for Production

```sh
npm run build
```
# Ошибки приложения (опционально)

`VITE_SENTRY_DSN`, `VITE_SENTRY_ENVIRONMENT` и `VITE_SENTRY_RELEASE` убраны из сборки:
DSN, environment и release читаются из runtime-конфигурации (`sentryDsn`,
`sentryEnvironment`, `sentryRelease`), поэтому один собранный образ обслуживает
разные окружения без пересборки. Пустой DSN выключает интеграцию. Для тестового
окружения environment задаётся `test`, release — SHA проверенного frontend-коммита
с префиксом `learnsql-frontend@`; значение выводится из manifest релиза, не
вводится вручную.

Токен загрузки source maps нельзя передавать через `VITE_*` или Docker ARG.
Сбор и приватная доставка source maps подключаются отдельным этапом CI;
до этого JS-ошибки не считаются полностью готовыми для эксплуатации.
Не включены replay/tracing; события исключают query, hash, Axios config,
пользовательские данные и произвольные сообщения исключений. Для API фиксируются
только неожиданные 5xx, без тела ответа. Ошибки входа и ожидаемые 4xx не отправляются.

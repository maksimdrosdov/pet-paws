# Pet Paws · Мобильное приложение

[ТЗ и план разработки](../../docs/README.md) · [Журнал проверок](../../docs/05-progress.md)

Из каталога `apps/mobile` установи зависимости командой `npm ci`.
Для локальной сборки используй `npx expo run:ios` или `npx expo run:android`.
После установки сборки на устройство запускай Metro через `npm start`.
Для проверки системных виджетов потребуется нативная сборка с расширением.

## Проверки

```sh
npm run lint
npm run typecheck
npm run format:check
npm test
npx expo install --check
npx expo-doctor
```

Экраны используют NativeWind через `className`. В `src/app` находятся только маршруты Expo Router.
Идентификаторы для локальной разработки нужно согласовать перед регистрацией в магазинах.
# pet-paws

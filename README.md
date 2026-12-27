# Pet Paws

Мобильное приложение для iOS и Android с котёнком в стиле Soft 3D. Сцена на домашнем экране меняется по местному времени. Владелец выбирает окрас и часы сна. Первая версия рассчитана на автономную работу.

![Кадры Pet Paws в двух размерах и четырёх вариантах освещения](docs/assets/m2/overview.jpg)

## Разработка

Исходники приложения, конфигурация Expo и lockfile находятся в [apps/mobile](apps/mobile). Команды выполняются из каталога приложения.

```sh
cd apps/mobile
npm ci
npx expo run:ios
```

Для Android используй `npx expo run:android`. Системные виджеты требуют нативной сборки. Изменения нативной части хранятся в [native](apps/mobile/native) и [plugins](apps/mobile/plugins). Expo генерирует папки iOS и Android локально.

## Документация

- [Техническое задание и план MVP](docs/README.md)
- [Запуск и проверка приложения](apps/mobile/README.md)
- [Графика и пересборка кадров](docs/07-artwork.md)
- [Журнал реализации и открытые проверки](docs/05-progress.md)

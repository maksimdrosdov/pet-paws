const fs = require('node:fs');
const path = require('node:path');
const { withAndroidManifest, withDangerousMod, withXcodeProject } = require('expo/config-plugins');
const { buildDailyPlan, demoProfile } = require('../src/domain/schedule.ts');

const root = path.join(__dirname, '..');
const source = (name) => fs.readFileSync(path.join(root, 'native/widget', name), 'utf8');
const frame = (name) => path.join(root, 'assets', `pet_${name}.png`);
const plan = JSON.stringify(
  buildDailyPlan(demoProfile)
    .filter(
      ({ scene }, index, entries) => index === 0 || scene.light !== entries[index - 1].scene.light,
    )
    .map(({ minute, scene }) => ({ minute, light: scene.light })),
);

module.exports = function withPetPawsWidget(config) {
  const accelerated = process.env.PET_PAWS_WIDGET_ACCELERATED === '1';
  config = withXcodeProject(config, (config) => {
    // expo-widgets creates the extension, entitlements, and bundle entry point.
    // Keep its registered source filename and supply our native timeline.
    const target = path.join(config.modRequest.platformProjectRoot, 'ExpoWidgetsTarget');
    const file = path.join(target, 'PetPawsMedium.swift');
    if (!fs.existsSync(file)) throw new Error('Missing generated PetPawsMedium widget target');
    fs.writeFileSync(
      path.join(target, 'index.swift'),
      [
        'import SwiftUI',
        'import WidgetKit',
        '',
        '@main',
        'struct PetPawsWidgets: WidgetBundle {',
        '  var body: some Widget { PetPawsMedium() }',
        '}',
      ].join('\n'),
    );
    for (const settings of Object.values(config.modResults.pbxXCBuildConfigurationSection())) {
      if (
        settings.name === 'Debug' &&
        settings.buildSettings?.INFOPLIST_FILE === 'ExpoWidgetsTarget/Info.plist'
      ) {
        settings.buildSettings.SWIFT_ACTIVE_COMPILATION_CONDITIONS = '"$(inherited) DEBUG"';
      }
    }
    fs.writeFileSync(
      file,
      [
        source('DailyTimeline.swift'),
        source('PetPawsMedium.swift'),
        `private let embeddedPlan = #"${plan}"#`,
        `private let acceleratedBuild = ${accelerated}`,
        ...['day', 'night'].map(
          (light) =>
            `private let ${light}Frame = "${fs.readFileSync(frame(light)).toString('base64')}"`,
        ),
      ].join('\n'),
    );
    return config;
  });

  config = withAndroidManifest(config, (config) => {
    const manifest = config.modResults.manifest;
    const app = manifest.application[0];
    const receiver = 'local.petpaws.mobile.PetPawsProvider';
    app.receiver = (app.receiver ?? []).filter((item) => item.$['android:name'] !== receiver);
    app.receiver.push({
      $: { 'android:name': receiver, 'android:exported': 'false', 'android:label': 'Pet Paws' },
      'intent-filter': [
        {
          action: [
            'android.appwidget.action.APPWIDGET_UPDATE',
            'android.intent.action.BOOT_COMPLETED',
            'android.intent.action.TIME_SET',
            'android.intent.action.TIMEZONE_CHANGED',
            'android.intent.action.MY_PACKAGE_REPLACED',
          ].map((name) => ({ $: { 'android:name': name } })),
        },
      ],
      'meta-data': [
        {
          $: {
            'android:name': 'android.appwidget.provider',
            'android:resource': '@xml/pet_paws_widget',
          },
        },
      ],
    });
    const permission = 'android.permission.RECEIVE_BOOT_COMPLETED';
    manifest['uses-permission'] ??= [];
    if (!manifest['uses-permission'].some((item) => item.$['android:name'] === permission)) {
      manifest['uses-permission'].push({ $: { 'android:name': permission } });
    }
    return config;
  });

  return withDangerousMod(config, [
    'android',
    (config) => {
      const main = path.join(config.modRequest.platformProjectRoot, 'app/src/main');
      function write(name, data) {
        const target = path.join(main, name);
        fs.mkdirSync(path.dirname(target), { recursive: true });
        fs.writeFileSync(target, data);
      }
      const pkg = 'java/local/petpaws/mobile';
      write(`${pkg}/PetPawsProvider.kt`, source('PetPawsProvider.kt'));
      write(
        `${pkg}/PetPawsWidgetBuild.kt`,
        `package local.petpaws.mobile\n\nobject PetPawsWidgetBuild { const val accelerated = ${accelerated} }\n`,
      );
      write('assets/pet-paws-light-plan.json', plan);
      for (const light of ['day', 'night']) {
        write(`res/drawable-nodpi/pet_${light}.png`, fs.readFileSync(frame(light)));
      }
      write('res/layout/pet_paws_widget.xml', source('widget-layout.xml'));
      write('res/xml/pet_paws_widget.xml', source('widget-info.xml'));
      return config;
    },
  ]);
};

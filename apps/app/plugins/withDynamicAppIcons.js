const { Buffer } = require("node:buffer");
const fs = require("node:fs/promises");
const path = require("node:path");
const {
  withAndroidManifest,
  withDangerousMod,
  withInfoPlist,
} = require("@expo/config-plugins");

const DEFAULT_ALIAS = {
  id: "bahi-mark",
  aliasName: ".MainActivityBahiMark",
  iconResource: "@mipmap/ic_launcher",
  roundIconResource: "@mipmap/ic_launcher_round",
};

const ALTERNATE_ICONS = [
  {
    id: "tally-cross",
    resourceKey: "tally_cross",
    aliasName: ".MainActivityTallyCross",
  },
  {
    id: "rupee-seal",
    resourceKey: "rupee_seal",
    aliasName: ".MainActivityRupeeSeal",
  },
  {
    id: "flow-balance",
    resourceKey: "flow_balance",
    aliasName: ".MainActivityFlowBalance",
  },
  {
    id: "khatabook-grid",
    resourceKey: "khatabook_grid",
    aliasName: ".MainActivityKhatabookGrid",
  },
];

const ANDROID_DENSITIES = [
  { folder: "mipmap-mdpi", legacy: 48, adaptive: 108 },
  { folder: "mipmap-hdpi", legacy: 72, adaptive: 162 },
  { folder: "mipmap-xhdpi", legacy: 96, adaptive: 216 },
  { folder: "mipmap-xxhdpi", legacy: 144, adaptive: 324 },
  { folder: "mipmap-xxxhdpi", legacy: 192, adaptive: 432 },
];

function createAdaptiveIconXml(resourceKey) {
  return `<?xml version="1.0" encoding="utf-8"?>
<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">
    <background android:drawable="@mipmap/ic_launcher_${resourceKey}_background"/>
    <foreground android:drawable="@mipmap/ic_launcher_${resourceKey}_foreground"/>
</adaptive-icon>
`;
}

function isMainLauncherFilter(filter) {
  const actions = filter?.action ?? [];
  const categories = filter?.category ?? [];
  const hasMain = actions.some(
    (a) => a?.$?.["android:name"] === "android.intent.action.MAIN",
  );
  const hasLauncher = categories.some(
    (c) => c?.$?.["android:name"] === "android.intent.category.LAUNCHER",
  );
  return hasMain && hasLauncher;
}

function createActivityAlias({ aliasName, enabled, iconResource, roundIconResource }) {
  return {
    $: {
      "android:name": aliasName,
      "android:enabled": enabled ? "true" : "false",
      "android:exported": "true",
      "android:icon": iconResource,
      "android:roundIcon": roundIconResource,
      "android:label": "@string/app_name",
      "android:targetActivity": ".MainActivity",
    },
    "intent-filter": [
      {
        action: [{ $: { "android:name": "android.intent.action.MAIN" } }],
        category: [{ $: { "android:name": "android.intent.category.LAUNCHER" } }],
      },
    ],
  };
}

function withAndroidDynamicIconResources(config) {
  return withDangerousMod(config, [
    "android",
    async (modConfig) => {
      const sharp = require("sharp");
      const projectRoot = modConfig.modRequest.projectRoot;
      const assetsDir = path.join(projectRoot, "assets", "app-icons");
      const resDir = path.join(
        modConfig.modRequest.platformProjectRoot,
        "app",
        "src",
        "main",
        "res",
      );
      const anyDpiDir = path.join(resDir, "mipmap-anydpi-v26");
      await fs.mkdir(anyDpiDir, { recursive: true });

      for (const variant of ALTERNATE_ICONS) {
        const iconSrc = path.join(assetsDir, `${variant.id}-icon.png`);
        const fgSrc = path.join(assetsDir, `${variant.id}-foreground.png`);
        const bgSrc = path.join(assetsDir, `${variant.id}-background.png`);

        for (const density of ANDROID_DENSITIES) {
          const densityDir = path.join(resDir, density.folder);
          await fs.mkdir(densityDir, { recursive: true });

          const circleMask = Buffer.from(
            `<svg width="${density.legacy}" height="${density.legacy}"><circle cx="${density.legacy / 2}" cy="${density.legacy / 2}" r="${density.legacy / 2}" fill="#fff"/></svg>`,
          );

          await Promise.all([
            sharp(iconSrc)
              .resize(density.legacy, density.legacy)
              .png()
              .toFile(
                path.join(densityDir, `ic_launcher_${variant.resourceKey}.png`),
              ),
            sharp(iconSrc)
              .resize(density.legacy, density.legacy)
              .composite([{ input: circleMask, blend: "dest-in" }])
              .png()
              .toFile(
                path.join(
                  densityDir,
                  `ic_launcher_${variant.resourceKey}_round.png`,
                ),
              ),
            sharp(fgSrc)
              .resize(density.adaptive, density.adaptive)
              .png()
              .toFile(
                path.join(
                  densityDir,
                  `ic_launcher_${variant.resourceKey}_foreground.png`,
                ),
              ),
            sharp(bgSrc)
              .resize(density.adaptive, density.adaptive)
              .png()
              .toFile(
                path.join(
                  densityDir,
                  `ic_launcher_${variant.resourceKey}_background.png`,
                ),
              ),
          ]);
        }

        const xml = createAdaptiveIconXml(variant.resourceKey);
        await Promise.all([
          fs.writeFile(
            path.join(anyDpiDir, `ic_launcher_${variant.resourceKey}.xml`),
            xml,
            "utf8",
          ),
          fs.writeFile(
            path.join(anyDpiDir, `ic_launcher_${variant.resourceKey}_round.xml`),
            xml,
            "utf8",
          ),
        ]);
      }

      return modConfig;
    },
  ]);
}

function withAndroidDynamicIconManifest(config) {
  return withAndroidManifest(config, (modConfig) => {
    const manifest = modConfig.modResults;
    const application = manifest.manifest?.application?.[0];
    if (!application) return modConfig;

    const activities = application.activity ?? [];
    const mainActivity = activities.find(
      (activity) =>
        activity?.$?.["android:name"] === ".MainActivity" ||
        activity?.$?.["android:name"]?.endsWith(".MainActivity"),
    );

    if (mainActivity) {
      mainActivity.$["android:exported"] = "true";
      if (Array.isArray(mainActivity["intent-filter"])) {
        mainActivity["intent-filter"] = mainActivity["intent-filter"].filter(
          (filter) => !isMainLauncherFilter(filter),
        );
      }
    }

    const managedNames = new Set([
      DEFAULT_ALIAS.aliasName,
      ...ALTERNATE_ICONS.map((v) => v.aliasName),
    ]);

    const existingAliases = (application["activity-alias"] ?? []).filter(
      (alias) => !managedNames.has(alias?.$?.["android:name"]),
    );

    const newAliases = [
      createActivityAlias({
        aliasName: DEFAULT_ALIAS.aliasName,
        enabled: true,
        iconResource: DEFAULT_ALIAS.iconResource,
        roundIconResource: DEFAULT_ALIAS.roundIconResource,
      }),
      ...ALTERNATE_ICONS.map((variant) =>
        createActivityAlias({
          aliasName: variant.aliasName,
          enabled: false,
          iconResource: `@mipmap/ic_launcher_${variant.resourceKey}`,
          roundIconResource: `@mipmap/ic_launcher_${variant.resourceKey}_round`,
        }),
      ),
    ];

    application["activity-alias"] = [...existingAliases, ...newAliases];
    return modConfig;
  });
}

function withIosDynamicIcons(config) {
  return withInfoPlist(config, (modConfig) => {
    const alternateIcons = {};
    for (const variant of ALTERNATE_ICONS) {
      alternateIcons[variant.id] = {
        CFBundleIconFiles: [`AppIcon-${variant.id}`],
        UIPrerenderedIcon: false,
      };
    }

    modConfig.modResults.CFBundleIcons = {
      ...(modConfig.modResults.CFBundleIcons ?? {}),
      CFBundleAlternateIcons: {
        ...(modConfig.modResults.CFBundleIcons?.CFBundleAlternateIcons ?? {}),
        ...alternateIcons,
      },
    };

    return modConfig;
  });
}

function withDynamicAppIcons(config) {
  config = withAndroidDynamicIconResources(config);
  config = withAndroidDynamicIconManifest(config);
  config = withIosDynamicIcons(config);
  return config;
}

module.exports = withDynamicAppIcons;

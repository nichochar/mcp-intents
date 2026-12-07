import { Config } from "@remotion/cli/config";

Config.setVideoImageFormat("jpeg");
Config.setJpegQuality(88);
Config.setOverwriteOutput(true);

Config.overrideWebpackConfig((currentConfiguration) => {
  return {
    ...currentConfiguration,
    resolve: {
      ...currentConfiguration.resolve,
      extensionAlias: {
        ...(currentConfiguration.resolve?.extensionAlias ?? {}),
        ".js": [".ts", ".tsx", ".js"],
      },
    },
  };
});

const { copyFile, mkdir } = require("node:fs/promises");
const path = require("node:path");

module.exports = {
  packagerConfig: {
    asar: true,
    executableName: "Ghori"
  },
  makers: [{
    name: "@electron-forge/maker-squirrel",
    platforms: ["win32"],
    config: {
      name: "ghori",
      exe: "Ghori.exe",
      setupExe: "Ghori Setup.exe",
      noMsi: true
    }
  }],
  hooks: {
    generateAssets: async () => {
      const renderer = path.join(__dirname, "renderer");
      await mkdir(renderer, { recursive: true });
      await Promise.all(["index.html", "styles.css", "app.js"].map((file) =>
        copyFile(path.join(__dirname, "..", file), path.join(renderer, file))
      ));
    }
  }
};

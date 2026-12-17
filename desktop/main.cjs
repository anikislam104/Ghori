const { app, BrowserWindow, Menu, net, protocol } = require("electron");
const path = require("node:path");
const { pathToFileURL } = require("node:url");

const scheme = "ghori";
const host = "app";
const page = "ghori://app/index.html";
const renderer = path.join(__dirname, "renderer");
const routes = new Map([
  ["/", "index.html"],
  ["/index.html", "index.html"],
  ["/styles.css", "styles.css"],
  ["/app.js", "app.js"]
]);

function isAppUrl(url) {
  return url.protocol === scheme + ":" && url.host === host;
}

function start() {
  if (!app.requestSingleInstanceLock()) {
    app.quit();
    return;
  }

  // A stable local origin keeps browser storage independent of the install path.
  protocol.registerSchemesAsPrivileged([{
    scheme,
    privileges: { standard: true, secure: true }
  }]);

  let window = null;
  app.on("second-instance", () => {
    if (!window) return;
    if (window.isMinimized()) window.restore();
    window.focus();
  });
  app.on("window-all-closed", () => app.quit());

  app.whenReady().then(async () => {
    protocol.handle(scheme, (request) => {
      const url = new URL(request.url);
      const file = routes.get(url.pathname);
      if (request.method !== "GET" || !isAppUrl(url) || !file) {
        return new Response(null, { status: 404 });
      }
      return net.fetch(pathToFileURL(path.join(renderer, file)).href);
    });

    Menu.setApplicationMenu(null);
    window = new BrowserWindow({
      title: "Ghori",
      width: 1000,
      height: 740,
      minWidth: 360,
      minHeight: 520,
      show: false,
      backgroundColor: "#f7faff",
      webPreferences: { contextIsolation: true, sandbox: true, nodeIntegration: false }
    });
    window.once("ready-to-show", () => window.show());
    window.webContents.setWindowOpenHandler(() => ({ action: "deny" }));
    window.webContents.on("will-navigate", (event) => {
      if (!isAppUrl(new URL(event.url))) event.preventDefault();
    });
    window.on("closed", () => { window = null; });
    await window.loadURL(page);
  }).catch((error) => {
    console.error("Ghori could not start:", error);
    app.exit(1);
  });
}

if (!require("electron-squirrel-startup")) start();

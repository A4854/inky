import electron from "electron";
import path from "path";
import fs from "fs";
import inkjsPackage from "inkjs/package.json" with { type: "json" };
import i18n from "./i18n/i18n.js";
import { fileURLToPath } from 'url';
const BrowserWindow = electron.BrowserWindow;
const electronWindowOptions = {
    width: 340,
    height: 270,
    resizable: false,
    show: false,
    autoHideMenuBar: true,
    webPreferences: {
        preload: fileURLToPath(new URL('../renderer/preload.js', import.meta.url)),
        nodeIntegration: true,
        contextIsolation: false
    }
};
const versionFilePath = "ink/version.txt";
const inklecateRootPathRelease = new URL('../../app.asar.unpacked/main-process', import.meta.url).pathname;
const inklecateRootPathDev = new URL('.', import.meta.url).pathname;
var fullVersionFilePath = path.join(inklecateRootPathRelease, versionFilePath);
try {
    fs.accessSync(versionFilePath);
}
catch (e) {
    fullVersionFilePath = path.join(inklecateRootPathDev, versionFilePath);
}
var inkVersion = fs.readFileSync(fullVersionFilePath, "utf8");
var aboutWindow = null;
function AboutWindow(theme) {
    electronWindowOptions.title = i18n._("About Inky");
    var w = new BrowserWindow(electronWindowOptions);
    w.loadURL(new URL('../renderer/about/about.html', import.meta.url).href);
    w.webContents.on("did-finish-load", () => {
        w.webContents.send("set-about-data", {
            "inkyVersion": electron.app.getVersion(),
            "inkVersion": inkVersion,
            "inkjsVersion": inkjsPackage.version
        });
        w.webContents.send("change-theme", theme);
        w.setMenu(null);
        w.show();
    });
    this.browserWindow = w;
    w.on("close", () => {
        aboutWindow = null;
    });
}
AboutWindow.showAboutWindow = function (theme) {
    if (aboutWindow == null) {
        aboutWindow = new AboutWindow(theme);
        return aboutWindow;
    }
};
AboutWindow.changeTheme = function (theme) {
    if (aboutWindow != null) {
        aboutWindow.browserWindow.webContents.send("change-theme", theme);
    }
};
export { AboutWindow };

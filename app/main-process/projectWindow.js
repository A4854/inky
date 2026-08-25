import { app, ipcMain, dialog, BrowserWindow, Menu } from 'electron';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { Inklecate } from './inklecate.js';
import i18n from './i18n/i18n.js';

// 窗口默认配置
const electronWindowOptions = {
    width: 13020,
    height: 730,
    minWidth: 350,
    minHeight: 250,
    webPreferences: {
        preload: fileURLToPath(new URL('../renderer/preload.js', import.meta.url)),
        nodeIntegration: true,
        contextIsolation: false
    },
};

if (process.platform === 'darwin') {
    electronWindowOptions.titleBarStyle = 'hidden';
    electronWindowOptions.titleBarOverlay = true;
}

const windows = [];
const recentFilesPath = path.join(app.getPath('userData'), 'recent-files.json');
const viewSettingsPath = path.join(app.getPath('userData'), 'view-settings.json');

// 事件回调（由 main.js 设置）
let events = {
    onRecentFilesChanged: () => {},
    onProjectSettingsChanged: () => {},
    onViewSettingsChanged: () => {}
};

// 辅助函数：从菜单中获取当前主题
function getThemeFromMenu() {
    const menu = Menu.getApplicationMenu();
    if (!menu) return 'light';

    const viewMenu = menu.items.find(item => item.label?.toLowerCase() === '&view');
    if (!viewMenu || !viewMenu.submenu) return 'light';

    const themeMenu = viewMenu.submenu.items.find(item => item.label?.toLowerCase() === 'theme');
    if (!themeMenu || !themeMenu.submenu) return 'light';

    const checkedItem = themeMenu.submenu.items.find(item => item.checked);
    return checkedItem ? checkedItem.label.toLowerCase() : 'light';
}

// 添加最近打开的文件
function addRecentFile(filePath) {
    const resolvedFilePath = path.resolve(filePath);
    const recentFiles = ProjectWindow.getRecentFiles();
    const newRecentFiles = recentFiles.includes(resolvedFilePath)
        ? recentFiles
        : [resolvedFilePath, ...recentFiles].slice(0, 5);
    fs.writeFileSync(recentFilesPath, JSON.stringify(newRecentFiles), 'utf8');
    if (events.onRecentFilesChanged) {
        events.onRecentFilesChanged(newRecentFiles);
    }
}

class ProjectWindow {
    constructor(filePath) {
        const opts = { ...electronWindowOptions };
        opts.title = i18n._('Inky');

        this.browserWindow = new BrowserWindow(opts);
        this.browserWindow.loadURL(new URL('../renderer/index.html', import.meta.url).href);
        this.browserWindow.setSheetOffset(49);

        this.safeToClose = false;
        this.mainInkAbsPath = filePath;
        this.settings = {};

        // 如果存在已有项目文件
        if (filePath) {
            this.browserWindow.webContents.on('dom-ready', () => {
                this.browserWindow.setRepresentedFilename(filePath);
                this.browserWindow.webContents.send('set-project-main-ink-filepath', filePath);
                this.refreshProjectSettings(filePath);
            });
        } else {
            // 新项目
            if (events.onProjectSettingsChanged) {
                events.onProjectSettingsChanged({});
            }
        }

        windows.push(this);

        this.browserWindow.on('close', (event) => {
            if (!this.safeToClose) {
                event.preventDefault();
                this.tryClose();
            }
        });

        this.browserWindow.on('closed', () => {
            const idx = windows.indexOf(this);
            if (idx !== -1) windows.splice(idx, 1);
        });

        // dom-ready 后设置主题、缩放、动画、自动补全
        this.browserWindow.webContents.on('dom-ready', () => {
            const theme = getThemeFromMenu();
            this.browserWindow.webContents.send('change-theme', theme);
            const settings = ProjectWindow.getViewSettings();
            this.zoom(settings.zoom);
            this.browserWindow.webContents.send('set-animation-enabled', settings.animationEnabled);
            this.browserWindow.webContents.send('set-autocomplete-disabled', !!settings.autoCompleteDisabled);
        });

        // 窗口获得焦点时刷新项目设置
        this.browserWindow.on('focus', () => {
            if (events.onProjectSettingsChanged) {
                events.onProjectSettingsChanged(this.settings);
            }
        });
    }

    // ----- 实例方法 -----
    newInclude() {
        this.browserWindow.webContents.send('project-new-include');
    }

    save() {
        this.browserWindow.webContents.send('project-save');
    }

    exportJson() {
        this.browserWindow.webContents.send('project-export');
    }

    exportForWeb() {
        this.browserWindow.webContents.send('project-export-for-web');
    }

    exportJSOnly() {
        this.browserWindow.webContents.send('project-export-js-only');
    }

    tryClose() {
        this.browserWindow.webContents.send('project-tryClose');
    }

    stats() {
        this.browserWindow.webContents.send('project-stats');
    }

    keyboardShortcuts() {
        this.browserWindow.webContents.send('keyboard-shortcuts');
    }

    finalClose() {
        this.safeToClose = true;
        Inklecate.killSessions(this.browserWindow);
        this.browserWindow.close();
    }

    openDevTools() {
        this.browserWindow.webContents.openDevTools();
    }

    zoom(amount) {
        this.browserWindow.webContents.send('zoom', amount);
    }

    refreshProjectSettings(rootInkFilePath) {
        const self = this;
        const resolvedRootPath = path.resolve(rootInkFilePath);
        let basePath = rootInkFilePath;
        if (path.extname(resolvedRootPath) === '.ink') {
            basePath = rootInkFilePath.slice(0, resolvedRootPath.length - 4);
        }
        const settingsPath = basePath + '.settings.json';

        function completeSettings(settings, err) {
            if (events.onProjectSettingsChanged) {
                events.onProjectSettingsChanged(settings);
            }
            self.browserWindow.webContents.send('project-settings-changed', self.settings);
            if (err) {
                dialog.showErrorBox('Project Settings Error', err);
            }
        }

        fs.stat(settingsPath, (err, stats) => {
            if (err || !stats.isFile()) {
                if (events.onProjectSettingsChanged) {
                    events.onProjectSettingsChanged({});
                }
                return;
            }
            fs.readFile(settingsPath, 'utf8', (err, fileContent) => {
                if (err) {
                    completeSettings({}, 'File read error - failed to load project settings file at: ' + settingsPath);
                    return;
                }
                if (!fileContent) {
                    completeSettings({}, 'Project settings file appeared to be empty: ' + settingsPath);
                    return;
                }
                let settings = {};
                try {
                    settings = JSON.parse(fileContent);
                } catch (error) {
                    completeSettings({}, 'Project settings file appeared to be invalid JSON: ' + settingsPath + ': ' + error);
                    return;
                }
                self.settings = settings;
                completeSettings(settings);
            });
        });
    }

    // ----- 静态方法 -----
    static all() {
        return windows;
    }

    static setEvents(newEvents) {
        events = newEvents;
    }

    static createEmpty() {
        return new ProjectWindow();
    }

    static focused() {
        const browWin = BrowserWindow.getFocusedWindow();
        return browWin ? ProjectWindow.withWebContents(browWin.webContents) : null;
    }

    static withWebContents(webContents) {
        if (!webContents) return null;
        return windows.find(w => w.browserWindow.webContents === webContents) || null;
    }

    static withMainkInkPath(absPath) {
        if (!absPath) return null;
        return windows.find(w => w.mainInkAbsPath === absPath) || null;
    }

    static getRecentFiles() {
        if (!fs.existsSync(recentFilesPath)) {
            return [];
        }
        try {
            const json = fs.readFileSync(recentFilesPath, 'utf-8');
            return JSON.parse(json);
        } catch (e) {
            console.error('Error in recent files JSON parsing:', e);
            return [];
        }
    }

    static clearRecentFiles() {
        if (fs.existsSync(recentFilesPath)) {
            fs.unlinkSync(recentFilesPath);
        }
    }

    static open(filePath) {
        if (!filePath) {
            const multiSelectPaths = dialog.showOpenDialogSync({
                title: i18n._('Open main ink file'),
                properties: ['openFile'],
                filters: [
                    { name: i18n._('Ink files'), extensions: ['ink'] }
                ]
            });
            if (multiSelectPaths && multiSelectPaths.length > 0) {
                filePath = multiSelectPaths[0];
            }
        }
        if (filePath) {
            addRecentFile(filePath);
            return new ProjectWindow(filePath);
        }
        return null; // 用户取消
    }

    static getViewSettings() {
        const defaults = { theme: 'light', zoom: '100', animationEnabled: true };
        if (!fs.existsSync(viewSettingsPath)) {
            return defaults;
        }
        try {
            const json = fs.readFileSync(viewSettingsPath, 'utf-8');
            const loadedSettings = JSON.parse(json);
            // 补全缺失的键
            for (const key in defaults) {
                if (loadedSettings[key] === undefined) {
                    loadedSettings[key] = defaults[key];
                }
            }
            return loadedSettings;
        } catch (e) {
            console.error('Error in view settings JSON parsing:', e);
            return defaults;
        }
    }

    static addOrChangeViewSetting(name, data) {
        const viewSettings = ProjectWindow.getViewSettings();
        viewSettings[name] = data;
        fs.writeFileSync(viewSettingsPath, JSON.stringify(viewSettings), 'utf-8');
        if (events.onViewSettingsChanged) {
            events.onViewSettingsChanged(viewSettings);
        }
    }
}

// ----- IPC 事件监听（绑定到 ProjectWindow 实例）-----
ipcMain.on('main-file-saved', (event, absFilePath) => {
    addRecentFile(absFilePath);
    const win = ProjectWindow.withWebContents(event.sender);
    if (win) {
        win.mainInkAbsPath = absFilePath;
        win.refreshProjectSettings(absFilePath);
    }
});

ipcMain.on('project-final-close', (event) => {
    const win = ProjectWindow.withWebContents(event.sender);
    if (win) win.finalClose();
});

ipcMain.on('project-settings-needs-reload', (event, rootInkFilePath) => {
    const win = ProjectWindow.withWebContents(event.sender);
    if (win) win.refreshProjectSettings(rootInkFilePath);
});

ipcMain.on('set-native-window-title', (event, newWindowTitle) => {
    const win = ProjectWindow.withWebContents(event.sender);
    if (win) {
        win.browserWindow.title = newWindowTitle;
    }
});

// 导出 ProjectWindow 类
export { ProjectWindow };
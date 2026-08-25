// 全局异常捕获（放在最前面）
process.on('uncaughtException', (err) => {
    console.error('Uncaught Exception:', err);
});
process.on('unhandledRejection', (reason, promise) => {
    console.error('Unhandled Rejection at:', promise, 'reason:', reason);
});

import { app, BrowserWindow, ipcMain, dialog, Menu } from 'electron';
import i18n from './i18n/i18n.js';
import { ProjectWindow } from './projectWindow.js';
import { DocumentationWindow } from './documentationWindow.js';
import { AboutWindow } from './aboutWindow.js';
import { AppMenus } from './appmenus.js';
import { onForceQuit } from './forceQuitDetect.js';
import { Inklecate } from './inklecate.js';

// 此函数当前硬编码返回 false，可保留
function inkJSNeedsUpdating() {
    return false;
}

// 全局状态
let pendingPathToOpen = null;
let hasFinishedLaunch = false;
let isQuitting = false;

// ---------- IPC 处理 ----------
ipcMain.on('show-context-menu', (event) => {
    const template = [
        { label: 'Cut', role: 'cut' },
        { label: 'Copy', role: 'copy' },
        { label: 'Paste', role: 'paste' },
        { type: 'separator' },
    ];
    const menu = Menu.buildFromTemplate(template);
    menu.popup(BrowserWindow.fromWebContents(event.sender));
});

ipcMain.handle('showSaveDialog', async (event, saveOptions) => {
    return dialog.showSaveDialog(saveOptions);
});

ipcMain.handle('try-close', async (event) => {
    return dialog.showMessageBox({
        type: 'warning',
        message: i18n._('Would you like to save changes before exiting?'),
        detail: i18n._("Your changes will be lost if you don't save."),
        buttons: [
            i18n._('Save'),
            i18n._("Don't save"),
            i18n._('Cancel')
        ],
        defaultId: 0
    });
});

ipcMain.on('project-cancelled-close', () => {
    isQuitting = false;
});

// ---------- App 事件 ----------
app.on('will-finish-launching', () => {
    app.on('open-file', (event, path) => {
        ProjectWindow.open(path);
        event.preventDefault();
    });
});

app.on('open-file', (event, path) => {
    if (!hasFinishedLaunch) {
        pendingPathToOpen = path;
    } else {
        // 检查是否已有该文件的窗口
        const existingWin = ProjectWindow.withMainkInkPath(path);
        if (existingWin) {
            existingWin.browserWindow.focus();
            existingWin.browserWindow.webContents.send('open-main-ink');
        } else {
            ProjectWindow.open(path);
        }
    }
    event.preventDefault();
});

app.on('before-quit', () => {
    isQuitting = true;
});

// ---------- app ready ----------
app.on('ready', () => {
    app.on('window-all-closed', () => {
        if (process.platform !== 'darwin' || isQuitting) {
            app.quit();
        }
    });

    // 设置菜单回调
    AppMenus.setCallbacks({
        new: () => ProjectWindow.createEmpty(),
        newInclude: () => {
            const win = ProjectWindow.focused();
            if (win) win.newInclude();
        },
        open: () => {
            console.log('Test!');
            ProjectWindow.open();
        },
        clearRecent: () => {
            ProjectWindow.clearRecentFiles();
            AppMenus.setRecentFiles([]);
            AppMenus.refresh();
        },
        save: () => {
            const win = ProjectWindow.focused();
            if (win) win.save();
        },
        exportJson: () => {
            const win = ProjectWindow.focused();
            if (win) win.exportJson();
        },
        exportForWeb: () => {
            if (inkJSNeedsUpdating()) return;
            const win = ProjectWindow.focused();
            if (win) win.exportForWeb();
        },
        exportJSOnly: () => {
            if (inkJSNeedsUpdating()) return;
            const win = ProjectWindow.focused();
            if (win) win.exportJSOnly();
        },
        toggleTags: (item, focusedWindow) => {
            focusedWindow.webContents.send('set-tags-visible', item.checked);
        },
        nextIssue: (item, focusedWindow) => {
            focusedWindow.webContents.send('next-issue');
        },
        gotoAnything: (item, focusedWindow) => {
            focusedWindow.webContents.send('goto-anything');
        },
        addWatchExpression: (item, focusedWindow) => {
            focusedWindow.webContents.send('add-watch-expression');
        },
        showDocs: () => {
            DocumentationWindow.openDocumentation(ProjectWindow.getViewSettings().theme);
        },
        showAbout: () => {
            AboutWindow.showAboutWindow(ProjectWindow.getViewSettings().theme);
        },
        keyboardShortcuts: () => {
            const win = ProjectWindow.focused();
            if (win) win.keyboardShortcuts();
        },
        stats: () => {
            const win = ProjectWindow.focused();
            if (win) win.stats();
        },
        zoomIn: () => {
            const win = ProjectWindow.focused();
            if (win) {
                win.zoom(2);
                let zoom = ProjectWindow.getViewSettings().zoom;
                zoom = (parseInt(zoom) + Math.floor(2 * 100 / 12)).toString();
                ProjectWindow.addOrChangeViewSetting('zoom', zoom);
            }
        },
        zoomOut: () => {
            const win = ProjectWindow.focused();
            if (win) {
                win.zoom(-2);
                let zoom = ProjectWindow.getViewSettings().zoom;
                zoom = (parseInt(zoom) - Math.floor(2 * 100 / 12)).toString();
                ProjectWindow.addOrChangeViewSetting('zoom', zoom);
            }
        },
        zoom: (zoomPercent) => {
            const win = ProjectWindow.focused();
            if (win) {
                win.zoom(zoomPercent);
                ProjectWindow.addOrChangeViewSetting('zoom', zoomPercent.toString());
            }
        },
        toggleAnimation: () => {
            const animEnabled = !ProjectWindow.getViewSettings().animationEnabled;
            ProjectWindow.addOrChangeViewSetting('animationEnabled', animEnabled);
            ProjectWindow.all().forEach(eachWindow => {
                eachWindow.browserWindow.webContents.send('set-animation-enabled', animEnabled);
            });
        },
        toggleAutoComplete: () => {
            const autoCompleteDisabled = !ProjectWindow.getViewSettings().autoCompleteDisabled;
            ProjectWindow.addOrChangeViewSetting('autoCompleteDisabled', autoCompleteDisabled);
            ProjectWindow.all().forEach(eachWindow => {
                eachWindow.browserWindow.webContents.send('set-autocomplete-disabled', autoCompleteDisabled);
            });
        },
        insertSnippet: (focusedWindow, snippet) => {
            if (focusedWindow) {
                focusedWindow.webContents.send('insertSnippet', snippet);
            }
        },
        changeTheme: (newTheme) => {
            AboutWindow.changeTheme(newTheme);
            DocumentationWindow.changeTheme(newTheme);
            ProjectWindow.addOrChangeViewSetting('theme', newTheme);
        }
    });

    console.log('Testing!');

    // 初始化菜单数据
    AppMenus.setRecentFiles(ProjectWindow.getRecentFiles());
    AppMenus.setTheme(ProjectWindow.getViewSettings().theme);
    AppMenus.setZoom(ProjectWindow.getViewSettings().zoom);
    AppMenus.setAnimationEnabled(ProjectWindow.getViewSettings().animationEnabled);
    AppMenus.setAutoCompleteDisabled(ProjectWindow.getViewSettings().autoCompleteDisabled);
    AppMenus.refresh();

    // 设置项目窗口事件
    ProjectWindow.setEvents({
        onRecentFilesChanged: (recentFiles) => {
            AppMenus.setRecentFiles(recentFiles);
            AppMenus.refresh();
        },
        onProjectSettingsChanged: (settings) => {
            settings = settings || {};
            AppMenus.setCustomSnippetMenus(settings.customInkSnippets || []);
            AppMenus.refresh();
        },
        onViewSettingsChanged: (viewSettings) => {
            AppMenus.setTheme(viewSettings.theme);
            AppMenus.setZoom(viewSettings.zoom);
            AppMenus.setAnimationEnabled(viewSettings.animationEnabled);
            AppMenus.setAutoCompleteDisabled(viewSettings.autoCompleteDisabled);
            AppMenus.refresh();
        }
    });

    // Windows 命令行打开 .ink 文件
    if (process.platform === 'win32' && process.argv.length > 1 && !pendingPathToOpen) {
        for (let i = 1; i < process.argv.length; i++) {
            const arg = process.argv[i].toLowerCase();
            if (arg.endsWith('.ink')) {
                pendingPathToOpen = process.argv[1];
                break;
            }
        }
    }

    // 打开传入的文件或新建空窗口
    if (pendingPathToOpen) {
        ProjectWindow.open(pendingPathToOpen);
        pendingPathToOpen = null;
    } else {
        ProjectWindow.createEmpty();
    }

    // 应用主题
    const theme = ProjectWindow.getViewSettings().theme;
    AboutWindow.changeTheme(theme);
    DocumentationWindow.changeTheme(theme);

    hasFinishedLaunch = true;
});

// ---------- 退出清理 ----------
function finalQuit() {
    Inklecate.killSessions();
}

onForceQuit(finalQuit);
app.on('will-quit', finalQuit);
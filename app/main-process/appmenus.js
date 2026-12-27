import electron from "electron";
import lodash from "lodash";
import { ProjectWindow as ProjectWindow$0 } from "./projectWindow.js";
import { snippets } from "./inkSnippets.js";
import i18n from "./i18n/i18n.js";
const { template } = lodash;
const app = electron.app;
const dialog = electron.dialog;
const _ = lodash;
const Menu = electron.Menu;
const ProjectWindow = { ProjectWindow: ProjectWindow$0 }.ProjectWindow;
const inkSnippets = { snippets }.snippets;
let recentFiles = [];
let customInkSnippets = [];
let zoom = null;
let animationEnabled = null;
let autoCompleteDisabled = null; // default on
let callbacks = {};
let themeList = ['light', 'dark', 'contrast', 'focus']


function buildThemeMenu(currentTheme, themeList) {
    let _themes = [];
    for (const t of themeList) {
        _themes.push({
            label: t.substring(0, 1).toUpperCase() + t.substring(1),
            type: 'radio',
            checked: t === currentTheme,
            click: () => changeTheme(currentTheme, t)
        });
    }
    return _themes;
}

function changeTheme(currentTheme, targetTheme){
    if (currentTheme === targetTheme) return;
    ProjectWindow.all().forEach(window => {
        window.browserWindow.webContents.send('change-theme', targetTheme);
    });
    callbacks.changeTheme(targetTheme);
}

function buildZoomMenu() {
    let zoom_percents = [];
    for (const zoom_percent of ['50%', '75%', '100%', '125%', '150%', '175%', '200%', '250%', '300%']) {
        zoom_percents.push({
            label: zoom_percent.substring(0, 4),
            type: 'radio',
            checked: zoom_percent === (zoom + "%"),
            click: () => {
                zoom = zoom_percent.replace('%', '');
                callbacks.zoom(zoom);
            }
        });
    }
    return zoom_percents;
}

function buildSnippetMenuItems(menuItemsArray, parentMenuItem) {
    // Create new custom menus
    for (let menuItem of menuItemsArray) {
        let templateMenuItem = {};
        let valid = false;
        if (menuItem.separator) {
            templateMenuItem.type = "separator";
            valid = true;
        }
        else if (menuItem.name) {
            templateMenuItem.label = menuItem.name;
            if (menuItem.ink) {
                templateMenuItem.click = (item, focussedWindow) => callbacks.insertSnippet(focussedWindow, menuItem.ink);
                valid = true;
                if (menuItem.accelerator)
                    templateMenuItem.accelerator = menuItem.accelerator;
                else if (menuItem.shortcut)
                    templateMenuItem.accelerator = menuItem.shortcut;
            }
            else if (menuItem.submenu && Array.isArray(menuItem.submenu)) {
                valid = true;
                templateMenuItem.submenu = [];
                buildSnippetMenuItems(menuItem.submenu, templateMenuItem);
            }
        }
        if (valid) parentMenuItem.submenu.push(templateMenuItem);
    }
}

function buildInkSnippetsMenu(){
    let inkMenu = {
        label: i18n._('&Ink'),
        submenu: [],
        id: "ink"
    };
    for (var category of inkSnippets) {
        // Category separator?
        if (category.separator) {
            inkMenu.submenu.push({
                type: 'separator'
            });
            continue;
        }
        // Main categories
        var items = category.snippets.map(snippet => {
            if (snippet.separator) {
                return {
                    type: 'separator'
                };
            }
            else {
                return {
                    label: i18n._(snippet.name),
                    click: (item, focussedWindow) => callbacks.insertSnippet(focussedWindow, snippet.ink)
                };
            }
        });
        inkMenu.submenu.push({
            label: i18n._(category.categoryName),
            submenu: items
        });

    }
    if (customInkSnippets.length > 0) {
        // Add separator between built-in and custom snippets
        inkMenu.submenu.push({ type: "separator" });
        buildSnippetMenuItems(customInkSnippets, inkMenu);
    }
    return inkMenu;
}

function buildRecentFilesMenu() {
    let recentFilesSubmenu = recentFiles.map((path) => ({
        label: path,
        click: () => ProjectWindow.open(path)
    }));
    let hasRecentFiles = recentFiles.length > 0;
    if (!hasRecentFiles) {
        recentFilesSubmenu.push({
            label: i18n._('None'),
            enabled: false
        });
    }
    if (hasRecentFiles) {
        recentFilesSubmenu.push({ "type": "separator" });
        recentFilesSubmenu.push({
            label: i18n._('Clear'),
            enabled: hasRecentFiles,
            click: callbacks.clearRecent
        });
    }
    return recentFilesSubmenu;
}

function refresh() {
    let themes = buildThemeMenu(themeList[0], themeList); 
    let zoom_percents = buildZoomMenu();
    let inkMenu =  buildInkSnippetsMenu();
    let recentFilesSubmenu = buildRecentFilesMenu();    
    // Finally, put everything together into the full menu template
    let menuTemplate = [
        {
            label: i18n._('&File'),
            submenu: [
                {
                    label: i18n._('New Project'),
                    accelerator: 'CmdOrCtrl+N',
                    click: callbacks.new
                },
                {
                    label: i18n._('New Included Ink File'),
                    accelerator: 'CmdOrCtrl+Alt+N',
                    click: callbacks.newInclude
                },
                {
                    type: 'separator'
                },
                {
                    label: i18n._('Open...'),
                    accelerator: 'CmdOrCtrl+O',
                    click: callbacks.open
                },
                {
                    label: i18n._('Open Recent'),
                    id: "recent",
                    submenu: recentFilesSubmenu
                },
                {
                    type: 'separator'
                },
                {
                    label: i18n._('Save Project'),
                    accelerator: 'CmdOrCtrl+S',
                    enabled: callbacks.isFocusedWindow,
                    click: callbacks.save
                },
                {
                    type: 'separator'
                },
                {
                    label: i18n._('Export to JSON...'),
                    accelerator: 'CmdOrCtrl+Shift+S',
                    enabled: callbacks.isFocusedWindow,
                    click: callbacks.exportJson
                },
                {
                    label: i18n._('Export for web...'),
                    enabled: callbacks.isFocusedWindow,
                    click: callbacks.exportForWeb
                },
                {
                    label: i18n._('Export story.js only...'),
                    accelerator: 'CmdOrCtrl+Alt+S',
                    enabled: callbacks.isFocusedWindow,
                    click: callbacks.exportJSOnly
                },
                {
                    type: 'separator'
                },
                {
                    label: i18n._('Close'),
                    accelerator: 'CmdOrCtrl+W',
                    role: 'close'
                }
            ]
        },
        {
            label: i18n._('&Edit'),
            submenu: [
                {
                    label: i18n._('Undo'),
                    accelerator: 'CmdOrCtrl+Z',
                    role: 'undo'
                },
                {
                    label: i18n._('Redo'),
                    accelerator: 'Shift+CmdOrCtrl+Z',
                    role: 'redo'
                },
                {
                    type: 'separator'
                },
                {
                    label: i18n._('Cut'),
                    accelerator: 'CmdOrCtrl+X',
                    role: 'cut'
                },
                {
                    label: i18n._('Copy'),
                    accelerator: 'CmdOrCtrl+C',
                    role: 'copy'
                },
                {
                    label: i18n._('Paste'),
                    accelerator: 'CmdOrCtrl+V',
                    role: 'paste'
                },
                {
                    label: i18n._('Select All'),
                    accelerator: 'CmdOrCtrl+A',
                    role: 'selectall'
                },
                {
                    type: 'separator'
                },
                {
                    label: i18n._('Useful Keyboard Shortcuts'),
                    enabled: callbacks.isFocusedWindow,
                    click: callbacks.keyboardShortcuts
                }
            ]
        },
        {
            label: i18n._("&View"),
            submenu: [
                {
                    label: i18n._('Toggle Full Screen'),
                    accelerator: process.platform === 'darwin' ? 'Ctrl+Command+F' : 'F11',
                    click(item, focusedWindow) {
                        if (focusedWindow)
                            focusedWindow.setFullScreen(!focusedWindow.isFullScreen());
                    }
                },
                {
                    label: i18n._('Theme'),
                    submenu: themes
                },
                {
                    label: i18n._("Zoom %"),
                    submenu: zoom_percents
                },
                {
                    label: i18n._("Zoom (Increase) "),
                    accelerator: 'CmdOrCtrl+=',
                    click: callbacks.zoomIn
                },
                {
                    label: i18n._("Zoom (Decrease) "),
                    accelerator: 'CmdOrCtrl+-',
                    click: callbacks.zoomOut
                },
                {
                    label: i18n._("Auto-complete"),
                    type: "checkbox",
                    checked: !autoCompleteDisabled,
                    click: callbacks.toggleAutoComplete
                },
                {
                    label: i18n._("Play view animation"),
                    type: "checkbox",
                    checked: animationEnabled,
                    click: callbacks.toggleAnimation
                }
            ]
        },
        {
            label: i18n._('&Story'),
            submenu: [
                {
                    label: i18n._('Go to anything...'),
                    accelerator: 'CmdOrCtrl+P',
                    click: callbacks.gotoAnything
                },
                {
                    label: i18n._('Next Issue'),
                    accelerator: 'CmdOrCtrl+.',
                    click: callbacks.nextIssue
                },
                {
                    label: i18n._('Add watch expression...'),
                    click: callbacks.addWatchExpression
                },
                {
                    label: i18n._('Tags visible'),
                    type: "checkbox",
                    checked: true,
                    click: callbacks.toggleTags
                },
                {
                    label: i18n._('Word count and more'),
                    accelerator: 'CmdOrCtrl+Shift+C',
                    enabled: callbacks.isFocusedWindow,
                    click: callbacks.stats
                }
            ]
        },
        inkMenu,
        {
            label: i18n._('&Window'),
            role: 'window',
            submenu: [
                {
                    label: i18n._('Minimize'),
                    accelerator: 'CmdOrCtrl+M',
                    role: 'minimize'
                },
                {
                    label: i18n._('Close'),
                    accelerator: 'CmdOrCtrl+W',
                    role: 'close'
                },
                {
                    label: i18n._('Developer'),
                    submenu: [
                        {
                            label: i18n._('Reload web view'),
                            accelerator: 'CmdOrCtrl+R',
                            click(item, focusedWindow) {
                                if (!focusedWindow)
                                    return;
                                dialog.showMessageBox(focusedWindow, {
                                    type: 'question',
                                    buttons: [i18n._('Yes'), i18n._('Cancel')],
                                    title: i18n._('Reload?'),
                                    message: i18n._('Are you sure you want to reload the current window? Any unsaved changes will be lost.')
                                }).then(result => {
                                    let clickedOkay = result.response == 0;
                                    if (clickedOkay) {
                                        focusedWindow.reload();
                                    }
                                });
                            }
                        },
                        {
                            label: i18n._('Toggle Developer Tools'),
                            accelerator: process.platform === 'darwin' ? 'Alt+Command+I' : 'Ctrl+Shift+I',
                            click(item, focusedWindow) {
                                if (focusedWindow)
                                    focusedWindow.webContents.toggleDevTools();
                            }
                        },
                    ]
                },
            ]
        },
        {
            label: i18n._('&Help'),
            role: 'help',
            submenu: [
                {
                    label: i18n._('Show Documentation'),
                    accelerator: 'F1',
                    click: callbacks.showDocs
                },
            ]
        },
    ];
    
    const name = app.getName();
    const aboutWindowLabel = i18n._('About ') + name;
    // Mac specific menus
    if (process.platform === 'darwin') {
        menuTemplate.unshift({
            label: name,
            submenu: [
                {
                    label: aboutWindowLabel,
                    click: callbacks.showAbout
                    // role: 'about'
                },
                {
                    type: 'separator'
                },
                {
                    label: i18n._('Services'),
                    role: 'services',
                    submenu: []
                },
                {
                    type: 'separator'
                },
                {
                    label: i18n._('Hide ') + name,
                    accelerator: 'Command+H',
                    role: 'hide'
                },
                {
                    label: i18n._('Hide Others'),
                    accelerator: 'Command+Alt+H',
                    role: 'hideothers'
                },
                {
                    label: i18n._('Show All'),
                    role: 'unhide'
                },
                {
                    type: 'separator'
                },
                {
                    label: i18n._('Quit'),
                    accelerator: 'Command+Q',
                    click() { app.quit(); }
                },
            ]
        });
        var windowMenu = _.find(menuTemplate, menu => menu.role == "window");
        windowMenu.submenu.push({
            type: 'separator'
        }, {
            label: i18n._('Bring All to Front'),
            role: 'front'
        });
    }
    else {
        // Windows specific menu items
        menuTemplate.find(x => x.role === 'help').submenu.push({
            label: aboutWindowLabel,
            click: callbacks.showAbout
        });
    }
    const menu = Menu.buildFromTemplate(menuTemplate);
    Menu.setApplicationMenu(menu);
}

export const AppMenus = {
    setCallbacks: (c) => { callbacks = c; },
    setRecentFiles: (files) => { recentFiles = files; },
    setTheme: (t) => changeTheme(null, t),
    setZoom: (z) => zoom = z,
    setAnimationEnabled: (e) => animationEnabled = e,
    setAutoCompleteDisabled: (e) => autoCompleteDisabled = e,
    setCustomSnippetMenus: (snippets) => { 
        if (!Array.isArray(snippets)) { snippets = [] };
        customInkSnippets = snippets; 
    },
    refresh: refresh
};

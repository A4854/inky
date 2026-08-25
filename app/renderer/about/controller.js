import electron from "electron";
const ipc = electron.ipcRenderer;

ipc.on("set-about-data", (event, data) => {
    document.querySelector("#version-inky").textContent = "Inky version: " + data.inkyVersion;
    document.querySelector("#version-ink").textContent = "ink version: " + data.inkVersion;
    document.querySelector("#version-inkjs").textContent = "inkjs version: " + data.inkjsVersion;
});
function updateTheme(event, newTheme) {
    let themes = ["dark", "contrast", "focus"];
    themes = themes.filter(e => e !== newTheme);
    if (newTheme && newTheme.toLowerCase() !== 'main') {
        document.body.classList.add(newTheme);
    }
    for (const theme of themes) {
        document.body.classList.remove(theme);
    }
}
document.addEventListener('DOMContentLoaded', () => {
    const theme = window.localStorage.getItem('theme');
    updateTheme(null, theme);
});
ipc.on("change-theme", updateTheme);

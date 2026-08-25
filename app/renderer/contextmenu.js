import electron from "electron";
const { ipcRenderer } = electron;
// renderer
window.addEventListener('contextmenu', (e) => {
    e.preventDefault();
    ipcRenderer.send('show-context-menu');
});

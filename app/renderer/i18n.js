import electron from "electron";
const { ipcRenderer } = electron;
class i18n {
    _(msgid) {
        return ipcRenderer.sendSync('i18n._', msgid);
    }
}
export default new i18n();

import { app, ipcMain } from 'electron';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

class I18n {
    constructor() {
        this.currentLocale = null;
        this.msgs = {};
        // 等待 app ready 后获取系统语言
        app.on('ready', () => {
            this.switch(app.getLocale());
        });
        // 监听渲染进程的翻译请求（同步）
        ipcMain.on('i18n._', (event, msgid) => {
            event.returnValue = this._(msgid);
        });
    }

    // 翻译单个消息
    _(msgid) {
        if (!(msgid in this.msgs) || !this.msgs[msgid]?.length) {
            // 如果未找到翻译，返回原 msgid
            this.msgs[msgid] = msgid;
        }
        return this.msgs[msgid];
    }

    // 切换语言
    switch(lang) {
        this.currentLocale = lang;
        // 构建语言文件的绝对路径（相对于当前模块所在目录）
        const file = fileURLToPath(new URL(`./languages/${lang}.json`, import.meta.url));
        if (fs.existsSync(file)) {
            try {
                const content = fs.readFileSync(file, 'utf8');
                this.msgs = JSON.parse(content);
            } catch (err) {
                console.error(`Failed to parse language file ${file}:`, err);
                // 回退英文
                if (lang !== 'en') {
                    this.switch('en');
                }
            }
        } else {
            // 如果语言文件不存在，尝试回退到英文
            if (lang !== 'en') {
                console.warn(`Locale ${lang} not found, falling back to 'en'`);
                this.switch('en');
            } else {
                console.error(`Critical: English locale file missing!`);
                this.msgs = {};
            }
        }
    }
}

// 导出单例
export default new I18n();
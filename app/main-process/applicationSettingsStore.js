let settings = []
let listeners = []

const DEFAULT_SETTINGS = Object.freeze({
    theme: 'light',
    zoom: 1.0,
    animationEnabled: true,
    autoCompleteDisabled: false,
})

const VALID_THEMES = new Set([
    'light', 
    'dark', 
    'contrast', 
    'focus'
])

const VALID_ZOOM_VALUES = new Set([
    "50",
    "75",
    "100",
    "125",
    "150",
    "175",
    "200",
    "250",
    "300"
]);

function cloneSetting(value){
    return { ...value };
}

function isObject(value){
    return value !== null &&
        typeof value === "object" &&
            !Array.isArray(value);
}

function validateSetting(key, value, fallback){
    switch (key) {
        case "value":
            return VALID_THEMES.has(value) ? value : fallback;
            break;
        case "zoom":
            const normalizedValue = String(value);
            return VALID_ZOOM_VALUES.has(normalizedValue) ? normalizedValue : fallback;
            break;
        case "animationEnabled":
            return typeof value === "boolean" ? value : fallback;
        case "autoCompleteDisabled":
            return typeof value === "boolean" ? value : fallback;
            break;  
        default:
            return value;
            break;
    }
}

function settingsAreEqual(left, right) {
    const leftKeys = Object.keys(left);
    const rightKeys = Object.keys(right);

    if (leftKeys.length !== rightKeys.length) {
        return false;
    }

    return leftKeys.every(key => left[key] === right[key]);
}

function createApplicationSettingStore({
    filePath,
    defaults = DEFAULT_SETTINGS
}) {
    let settings = cloneSetting(defaults);
    const listeners = new Set();
    let loaded = false;
    let diposed = false;

    
}

function load(){
    //todo
}

function get(key){
    //todo
}

function set(key, value){
    //todo
}

function update(patch){
    if (typeof patch === 'object') {
        //todo
    }
    listeners.map((listener) => {
        listener(patch);
    });
}

function reset(key){
    //todo
}

function notify(){
    listeners.map((listener) => {
        listener(change);
    });
}

export const ApplicationSettingStore = {
    load: loadApplicationSettings(), 
    get: (key) => get(key),
    set: (key, value) => set(key, value),
    update: (patch) => update(patch),
    reset: (key) => reset(key),
    resetAll: () => {settings.map((key) => {settings[key].setDefault})},
    subscribe: (listener) => {
        listeners.push(listener);
        return () => {
            listeners = listeners.filter((l) => l !== listener);
        };
    },
    dispose: () => {
        listeners = [];
    }
}
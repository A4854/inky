const $ = window.$;
if (typeof $ !== 'function') {
    console.error('jQuery is not loaded or is not a function');
    // 如果未加载，可以尝试动态加载，但这里只做警告
}

export { $ };
export default $;
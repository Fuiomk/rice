(() => {
    'use strict';

    const MENU = Object.freeze([
        Object.freeze({ name: '饭',     price: 6, icon: 'rice-plate',     emoji: '🍛', kind: 'rice' }),
        Object.freeze({ name: '汤粉',   price: 5, icon: 'soup-noodle',    emoji: '🍲', kind: 'soup' }),
        Object.freeze({ name: '炒饭',   price: 6, icon: 'fried-rice',     emoji: '🍚', kind: 'rice' }),
        Object.freeze({ name: '炒粉',   price: 7, icon: 'fried-noodle',   emoji: '🍜', kind: 'fry' }),
        Object.freeze({ name: '炒河粉', price: 6, icon: 'hofan',          emoji: '🍝', kind: 'fry' }),
        Object.freeze({ name: '面',     price: 5, icon: 'noodle',         emoji: '🍜', kind: 'soup' }),
        Object.freeze({ name: '面+蛋',  price: 6, icon: 'noodle',         emoji: '🍜', kind: 'soup', extra: 'egg' }),
        Object.freeze({ name: '汤粉+蛋', price: 6, icon: 'soup-noodle',   emoji: '🍲', kind: 'soup', extra: 'egg' }),
        Object.freeze({ name: '白饭',   price: 2, icon: 'rice',           emoji: '🍚', kind: 'rice' }),
        Object.freeze({ name: '拌面',   price: 6, icon: 'mix-noodle',     emoji: '🍜', kind: 'fry' }),
        Object.freeze({ name: '拌粉',   price: 6, icon: 'mix-vermicelli', emoji: '🍜', kind: 'fry' }),
        Object.freeze({ name: '水饺',   price: 6, icon: 'dumpling',       emoji: '🥟', kind: 'dumpling' }),
        Object.freeze({ name: '混沌',   price: 6, icon: 'wonton',         emoji: '🍜', kind: 'soup' }),
    ]);

    window.RICE_CONFIG = Object.freeze({
        API_URL: 'https://api.yukiom.us.ci/',
        REFRESH_INTERVAL: 15000,
        PREVIEW_ROWS: 2,
        NAMES: Object.freeze(['周', '陈', '袁', '范', '祝', '何', '黄', '宋', '朱']),
        MENU,
    });
})();

(() => {
    'use strict';

    /* =====================================================================
       幻想乡 × 205 全站自定义双色线框矢量图标库（24×24 统一栅格）
       风格：Kizumi 轻漫画圆角线稿（1.9px）+ 当前主题色 16% 双色衬底
       零构建自动注入，支持 Light / Dark / 四角色强调色实时联动
       ===================================================================== */

    const SYMBOLS = `
<symbol id="gi-torii" viewBox="0 0 24 24">
    <path fill="currentColor" fill-opacity="0.16" stroke="none" d="M7.5 8.5h9v11.5h-9z"/>
    <path d="M3 5.5c4.5 1.1 13.5 1.1 18 0"/>
    <path d="M4.5 8.5h15"/>
    <path d="M7.5 8.5v11.5M16.5 8.5v11.5"/>
    <path d="M12 6.2v2.3"/>
    <path d="M5.5 20h4M14.5 20h4"/>
</symbol>

<symbol id="gi-rice-bowl" viewBox="0 0 24 24">
    <path fill="currentColor" fill-opacity="0.18" stroke="none" d="M5.2 13.5c0-3.8 3-6.5 6.8-6.5s6.8 2.7 6.8 6.5z"/>
    <path d="M5.2 13.5c0-3.8 3-6.5 6.8-6.5s6.8 2.7 6.8 6.5"/>
    <path d="M3.5 13.5h17a8.5 6 0 0 1-17 0z"/>
    <path d="M9.5 19.3v1.7h5v-1.7"/>
    <path d="M16.2 3.2l-3 6.2M19.2 4.6l-3.2 5.4"/>
</symbol>

<symbol id="gi-danmaku" viewBox="0 0 24 24">
    <path fill="currentColor" fill-opacity="0.18" stroke="none" d="M12 3.2l2.1 6.1 6.1 2.1-6.1 2.1-2.1 6.1-2.1-6.1-6.1-2.1 6.1-2.1z"/>
    <path d="M12 3.2l2.1 6.1 6.1 2.1-6.1 2.1-2.1 6.1-2.1-6.1-6.1-2.1 6.1-2.1z"/>
    <circle cx="12" cy="11.4" r="1.6" fill="currentColor" stroke="none"/>
    <circle cx="18.8" cy="5.2" r="1.2" fill="currentColor" stroke="none"/>
    <circle cx="5.2" cy="18.2" r="1.1" fill="currentColor" stroke="none"/>
</symbol>

<symbol id="gi-terminal" viewBox="0 0 24 24">
    <rect fill="currentColor" fill-opacity="0.14" stroke="none" x="3.2" y="4.5" width="17.6" height="15" rx="3"/>
    <rect x="3.2" y="4.5" width="17.6" height="15" rx="3"/>
    <path d="M7.5 10l3 2.5-3 2.5"/>
    <path d="M12.5 15h4"/>
</symbol>

<symbol id="gi-ofuda" viewBox="0 0 24 24">
    <path fill="currentColor" fill-opacity="0.16" stroke="none" d="M7 3h10v18l-5-2.6L7 21z"/>
    <path d="M7 3h10v18l-5-2.6L7 21z"/>
    <path d="M12 6.8v7.4M9.6 9.2h4.8M9.8 12.2h4.4"/>
</symbol>

<symbol id="gi-chef" viewBox="0 0 24 24">
    <path fill="currentColor" fill-opacity="0.16" stroke="none" d="M6.5 14h11v4.5a1.5 1.5 0 0 1-1.5 1.5H8a1.5 1.5 0 0 1-1.5-1.5z"/>
    <path d="M6.5 14.5H6a3.5 3.5 0 0 1-.4-7 4.5 4.5 0 0 1 8.4-1.5 4.5 4.5 0 0 1 4.4 1.5 3.5 3.5 0 0 1-.4 7h-.5"/>
    <path d="M6.5 14.5v4a1.5 1.5 0 0 0 1.5 1.5h8a1.5 1.5 0 0 0 1.5-1.5v-4z"/>
    <path d="M9.5 17.2h5"/>
</symbol>

<symbol id="gi-edit-note" viewBox="0 0 24 24">
    <path fill="currentColor" fill-opacity="0.14" stroke="none" d="M4.5 5.5A2 2 0 0 1 6.5 3.5h8l4 4V18.5a2 2 0 0 1-2 2h-10a2 2 0 0 1-2-2z"/>
    <path d="M12 4H6.5a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h11a2 2 0 0 0 2-2v-5.5"/>
    <path d="M18.6 3.9a2.1 2.1 0 0 1 3 3L13 15.5l-3.8 1 1-3.8z"/>
    <path d="M8 9.5h3.5M8 13h2"/>
</symbol>

<symbol id="gi-clock" viewBox="0 0 24 24">
    <circle fill="currentColor" fill-opacity="0.15" stroke="none" cx="12" cy="12" r="8.8"/>
    <circle cx="12" cy="12" r="8.8"/>
    <path d="M12 7.2V12l3.4 2"/>
</symbol>

<symbol id="gi-receipt" viewBox="0 0 24 24">
    <path fill="currentColor" fill-opacity="0.15" stroke="none" d="M5.5 3.5h13v17l-2.6-1.8-2.6 1.8-1.3-.9-1.3.9-2.6-1.8-2.6 1.8z"/>
    <path d="M5.5 3.5h13v17l-2.6-1.8-2.6 1.8-1.3-.9-1.3.9-2.6-1.8-2.6 1.8z"/>
    <path d="M9 8.5h6M9 12h6M9 15.5h3.5"/>
</symbol>

<symbol id="gi-megaphone" viewBox="0 0 24 24">
    <path fill="currentColor" fill-opacity="0.16" stroke="none" d="M4 10.5h4.2l8.3-4.5v12l-8.3-4.5H4z"/>
    <path d="M4 10.5h4.2l8.3-4.5v12l-8.3-4.5H4a1.2 1.2 0 0 1-1.2-1.2v-.6A1.2 1.2 0 0 1 4 10.5z"/>
    <path d="M6.8 13.5l1.2 5a1.2 1.2 0 0 0 1.2.9h1.2"/>
    <path d="M19.5 9.2a3.8 3.8 0 0 1 0 5.6"/>
</symbol>

<symbol id="gi-chart" viewBox="0 0 24 24">
    <rect fill="currentColor" fill-opacity="0.18" stroke="none" x="4" y="13" width="3.8" height="7" rx="1"/>
    <rect fill="currentColor" fill-opacity="0.18" stroke="none" x="10.1" y="9" width="3.8" height="11" rx="1"/>
    <rect fill="currentColor" fill-opacity="0.18" stroke="none" x="16.2" y="5" width="3.8" height="15" rx="1"/>
    <rect x="4" y="13" width="3.8" height="7" rx="1"/>
    <rect x="10.1" y="9" width="3.8" height="11" rx="1"/>
    <rect x="16.2" y="5" width="3.8" height="15" rx="1"/>
    <path d="M3 20h18"/>
</symbol>

<symbol id="gi-trash" viewBox="0 0 24 24">
    <path fill="currentColor" fill-opacity="0.16" stroke="none" d="M6.2 7h11.6l-.8 12.2a1.8 1.8 0 0 1-1.8 1.8H8.8a1.8 1.8 0 0 1-1.8-1.8z"/>
    <path d="M4 7h16"/>
    <path d="M9.5 4h5a1 1 0 0 1 1 1v2h-7V5a1 1 0 0 1 1-1z"/>
    <path d="M6.2 7l.8 12.2a1.8 1.8 0 0 0 1.8 1.8h6.4a1.8 1.8 0 0 0 1.8-1.8L17.8 7"/>
    <path d="M10.2 11v6M13.8 11v6"/>
</symbol>

<symbol id="gi-sunrise" viewBox="0 0 24 24">
    <path fill="currentColor" fill-opacity="0.2" stroke="none" d="M7.5 16.5a4.5 4.5 0 0 1 9 0z"/>
    <path d="M12 4.5v3M5.6 9.5l2 2M18.4 9.5l-2 2"/>
    <path d="M7.5 16.5a4.5 4.5 0 0 1 9 0"/>
    <path d="M3 16.5h18M5.5 20h13"/>
</symbol>

<symbol id="gi-celebrate" viewBox="0 0 24 24">
    <circle fill="currentColor" fill-opacity="0.18" stroke="none" cx="12" cy="12" r="8.5"/>
    <path d="M12 3.2l1.8 2.2 2.8-.4.6 2.8 2.5 1.4-.9 2.7.9 2.7-2.5 1.4-.6 2.8-2.8-.4-1.8 2.2-1.8-2.2-2.8.4-.6-2.8-2.5-1.4.9-2.7-.9-2.7 2.5-1.4.6-2.8 2.8.4z"/>
    <path d="M8.8 12.2l2.2 2.2 4.4-4.6"/>
</symbol>

<symbol id="gi-copy" viewBox="0 0 24 24">
    <rect fill="currentColor" fill-opacity="0.16" stroke="none" x="9" y="9" width="11.5" height="11.5" rx="2.4"/>
    <rect x="9" y="9" width="11.5" height="11.5" rx="2.4"/>
    <path d="M5.5 15H5a2 2 0 0 1-2-2V5.5a2 2 0 0 1 2-2h7.5a2 2 0 0 1 2 2v.5"/>
</symbol>

<symbol id="gi-list-check" viewBox="0 0 24 24">
    <rect fill="currentColor" fill-opacity="0.14" stroke="none" x="4" y="4" width="16" height="16" rx="3"/>
    <path d="M4.5 7.5l1.5 1.5 3-3M4.5 13l1.5 1.5 3-3M4.5 18.5l1.5 1.5 3-3"/>
    <path d="M12 7.5h7.5M12 13h7.5M12 18.5h5.5"/>
</symbol>

<symbol id="gi-download" viewBox="0 0 24 24">
    <path fill="currentColor" fill-opacity="0.16" stroke="none" d="M4 15.5h16v3a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2z"/>
    <path d="M12 4v11"/>
    <path d="M7.5 10.8L12 15.3l4.5-4.5"/>
    <path d="M4 16.5v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2"/>
</symbol>

<symbol id="gi-refresh" viewBox="0 0 24 24">
    <path d="M20.2 12a8.2 8.2 0 1 1-2.4-5.8"/>
    <path d="M20.2 3.8v4.8h-4.8"/>
</symbol>

<symbol id="gi-logout" viewBox="0 0 24 24">
    <path fill="currentColor" fill-opacity="0.14" stroke="none" d="M4.5 4.5h7v15h-7z"/>
    <path d="M10.5 4.5h-4a2 2 0 0 0-2 2v11a2 2 0 0 0 2 2h4"/>
    <path d="M15.5 8.5L19.5 12l-4 3.5"/>
    <path d="M9.5 12h10"/>
</symbol>

<symbol id="gi-check-circle" viewBox="0 0 24 24">
    <circle fill="currentColor" fill-opacity="0.16" stroke="none" cx="12" cy="12" r="9"/>
    <circle cx="12" cy="12" r="9"/>
    <path d="M8.2 12.2l2.6 2.6 5.2-5.4"/>
</symbol>

<symbol id="gi-alert" viewBox="0 0 24 24">
    <path fill="currentColor" fill-opacity="0.16" stroke="none" d="M12 3.8L2.8 19.5h18.4z"/>
    <path d="M12 3.8L2.8 19.5h18.4z"/>
    <path d="M12 9.8v4.4M12 17h.01"/>
</symbol>

<symbol id="gi-bulb" viewBox="0 0 24 24">
    <path fill="currentColor" fill-opacity="0.18" stroke="none" d="M12 3.2a5.8 5.8 0 0 0-3.5 10.4c.7.6 1 1.2 1 2.1h5c0-.9.3-1.5 1-2.1A5.8 5.8 0 0 0 12 3.2z"/>
    <path d="M9.5 18.2h5M10.3 21h3.4M12 3.2a5.8 5.8 0 0 0-3.5 10.4c.7.6 1 1.2 1 2.1h5c0-.9.3-1.5 1-2.1A5.8 5.8 0 0 0 12 3.2z"/>
</symbol>

<symbol id="gi-close" viewBox="0 0 24 24">
    <path d="M17.5 6.5l-11 11M6.5 6.5l11 11"/>
</symbol>

<symbol id="gi-volume-on" viewBox="0 0 24 24">
    <path fill="currentColor" fill-opacity="0.18" stroke="none" d="M4 9.5h3.8l4.7-4v13l-4.7-4H4z"/>
    <path d="M4 9.5h3.8l4.7-4v13l-4.7-4H4a1 1 0 0 1-1-1v-3a1 1 0 0 1 1-1z"/>
    <path d="M16 9a4.2 4.2 0 0 1 0 6"/>
    <path d="M18.6 6.5a7.6 7.6 0 0 1 0 11"/>
</symbol>

<symbol id="gi-volume-off" viewBox="0 0 24 24">
    <path fill="currentColor" fill-opacity="0.14" stroke="none" d="M4 9.5h3.8l4.7-4v13l-4.7-4H4z"/>
    <path d="M4 9.5h3.8l4.7-4v13l-4.7-4H4a1 1 0 0 1-1-1v-3a1 1 0 0 1 1-1z"/>
    <path d="M16.5 9.5l4.5 5M21 9.5l-4.5 5"/>
</symbol>

<symbol id="gi-heart" viewBox="0 0 24 24">
    <path fill="currentColor" fill-opacity="0.88" stroke="currentColor" d="M12 20.2s-7.5-4.7-8.8-9.2C2.3 7.6 4.7 4.5 8 4.5c1.9 0 3.3 1 4 2.4.7-1.4 2.1-2.4 4-2.4 3.3 0 5.7 3.1 4.8 6.5-1.3 4.5-8.8 9.2-8.8 9.2z"/>
</symbol>

<symbol id="gi-heart-empty" viewBox="0 0 24 24">
    <path d="M12 20.2s-7.5-4.7-8.8-9.2C2.3 7.6 4.7 4.5 8 4.5c1.9 0 3.3 1 4 2.4.7-1.4 2.1-2.4 4-2.4 3.3 0 5.7 3.1 4.8 6.5-1.3 4.5-8.8 9.2-8.8 9.2z"/>
</symbol>

<symbol id="gi-spell-star" viewBox="0 0 24 24">
    <path fill="currentColor" fill-opacity="0.28" stroke="currentColor" d="M12 3.2l2.6 5.5 6 .8-4.4 4.2 1.1 6-5.3-2.9-5.3 2.9 1.1-6-4.4-4.2 6-.8z"/>
</symbol>

<symbol id="gi-eye" viewBox="0 0 24 24">
    <path fill="currentColor" fill-opacity="0.14" stroke="none" d="M2.5 12s3.5-6.5 9.5-6.5S21.5 12 21.5 12s-3.5 6.5-9.5 6.5S2.5 12 2.5 12z"/>
    <path d="M2.5 12s3.5-6.5 9.5-6.5S21.5 12 21.5 12s-3.5 6.5-9.5 6.5S2.5 12 2.5 12z"/>
    <circle cx="12" cy="12" r="2.8"/>
</symbol>

<symbol id="gi-eye-off" viewBox="0 0 24 24">
    <path d="M10.4 5.8A9.8 9.8 0 0 1 12 5.5c6 0 9.5 6.5 9.5 6.5a16.8 16.8 0 0 1-3.1 4"/>
    <path d="M6.4 7.4A16.5 16.5 0 0 0 2.5 12s3.5 6.5 9.5 6.5c1.5 0 2.9-.4 4.1-1"/>
    <path d="M9.9 9.9a3 3 0 0 0 4.2 4.2"/>
    <path d="M3.5 3.5l17 17"/>
</symbol>

<symbol id="gi-cube" viewBox="0 0 24 24">
    <path fill="currentColor" fill-opacity="0.18" stroke="none" d="M12 3L4 7.5v9L12 21l8-4.5v-9z"/>
    <path d="M12 3L4 7.5v9L12 21l8-4.5v-9z"/>
    <path d="M12 12l8-4.5M12 12L4 7.5M12 12v9"/>
</symbol>

<symbol id="gi-expand" viewBox="0 0 24 24">
    <path d="M15 4h5v5M9 20H4v-5M20 4l-6 6M4 20l6-6"/>
</symbol>

<symbol id="gi-spark-burst" viewBox="0 0 24 24">
    <circle fill="currentColor" fill-opacity="0.22" stroke="none" cx="12" cy="12" r="5"/>
    <path d="M12 2.5v3.5M12 18v3.5M2.5 12H6M18 12h3.5M5.3 5.3l2.5 2.5M16.2 16.2l2.5 2.5M18.7 5.3l-2.5 2.5M7.8 16.2l-2.5 2.5"/>
    <circle cx="12" cy="12" r="3"/>
</symbol>

<symbol id="gi-wrench" viewBox="0 0 24 24">
    <path fill="currentColor" fill-opacity="0.16" stroke="none" d="M14.7 6.3a4.5 4.5 0 0 1 5.6 5.6l-8.4 8.4a2.2 2.2 0 0 1-3.1-3.1l8.4-8.4z"/>
    <path d="M14.7 6.3a4.5 4.5 0 0 0-5.8 5.8l-5 5a2.1 2.1 0 1 0 3 3l5-5a4.5 4.5 0 0 0 5.8-5.8l-2.3 2.3-2.9-2.9z"/>
</symbol>

<symbol id="gi-braces" viewBox="0 0 24 24">
    <rect fill="currentColor" fill-opacity="0.14" stroke="none" x="6" y="4.5" width="12" height="15" rx="3"/>
    <path d="M8.5 4.5C6.8 4.5 6 5.4 6 7v2.8c0 1.2-.7 2.2-2 2.2 1.3 0 2 1 2 2.2V17c0 1.6.8 2.5 2.5 2.5"/>
    <path d="M15.5 4.5c1.7 0 2.5.9 2.5 2.5v2.8c0 1.2.7 2.2 2 2.2-1.3 0-2 1-2 2.2V17c0 1.6-.8 2.5-2.5 2.5"/>
</symbol>

<symbol id="gi-key" viewBox="0 0 24 24">
    <circle fill="currentColor" fill-opacity="0.18" stroke="none" cx="8.2" cy="12" r="4.4"/>
    <circle cx="8.2" cy="12" r="4.4"/>
    <path d="M12.6 12H21"/>
    <path d="M17.5 12v3.2M20.5 12v2.4"/>
</symbol>

<symbol id="gi-regex" viewBox="0 0 24 24">
    <circle fill="currentColor" fill-opacity="0.18" stroke="none" cx="6.5" cy="17.5" r="2.2"/>
    <circle cx="6.5" cy="17.5" r="2.2"/>
    <path d="M15 4.5v11M10.3 7.3l9.4 5.4M19.7 7.3l-9.4 5.4"/>
</symbol>

<symbol id="gi-hash" viewBox="0 0 24 24">
    <rect fill="currentColor" fill-opacity="0.14" stroke="none" x="7.5" y="7.5" width="9" height="9" rx="1.5"/>
    <path d="M4.5 9h15M4.5 15h15M10 4.5l-2 15M16 4.5l-2 15"/>
</symbol>

<symbol id="gi-palette" viewBox="0 0 24 24">
    <path fill="currentColor" fill-opacity="0.16" stroke="none" d="M12 3.5a8.5 8.5 0 1 0 0 17h1.4a2.2 2.2 0 0 0 1.6-3.7 1.6 1.6 0 0 1 1.2-2.7h1.8a2.5 2.5 0 0 0 2.5-2.5A8.1 8.1 0 0 0 12 3.5z"/>
    <path d="M12 3.5a8.5 8.5 0 1 0 0 17h1.4a2.2 2.2 0 0 0 1.6-3.7 1.6 1.6 0 0 1 1.2-2.7h1.8a2.5 2.5 0 0 0 2.5-2.5A8.1 8.1 0 0 0 12 3.5z"/>
    <circle cx="8" cy="10.5" r="1" fill="currentColor" stroke="none"/>
    <circle cx="11.5" cy="7.5" r="1" fill="currentColor" stroke="none"/>
    <circle cx="15.5" cy="9" r="1" fill="currentColor" stroke="none"/>
</symbol>

<symbol id="gi-search" viewBox="0 0 24 24">
    <circle fill="currentColor" fill-opacity="0.14" stroke="none" cx="10.8" cy="10.8" r="6.5"/>
    <circle cx="10.8" cy="10.8" r="6.5"/>
    <path d="M15.6 15.6L20.5 20.5"/>
</symbol>

<symbol id="gi-globe" viewBox="0 0 24 24">
    <circle fill="currentColor" fill-opacity="0.14" stroke="none" cx="12" cy="12" r="8.5"/>
    <circle cx="12" cy="12" r="8.5"/>
    <path d="M3.5 12h17M12 3.5c2.4 2.4 3.5 5.2 3.5 8.5s-1.1 6.1-3.5 8.5c-2.4-2.4-3.5-5.2-3.5-8.5s1.1-6.1 3.5-8.5z"/>
</symbol>

<symbol id="gi-binary" viewBox="0 0 24 24">
    <rect fill="currentColor" fill-opacity="0.14" stroke="none" x="13" y="4" width="6.5" height="7" rx="3.2"/>
    <rect x="13" y="4" width="6.5" height="7" rx="3.2"/>
    <path d="M6 4.5l2-1v7.5M4.5 11h5.5"/>
    <rect x="4.5" y="13.5" width="6.5" height="7" rx="3.2"/>
    <path d="M16 14l2-1v7.5M14.5 20.5H20"/>
</symbol>

<symbol id="gi-text" viewBox="0 0 24 24">
    <rect fill="currentColor" fill-opacity="0.14" stroke="none" x="3.5" y="3.5" width="17" height="17" rx="3"/>
    <path d="M7.5 8V7h9v1M12 7v10M10 17h4"/>
</symbol>

<symbol id="gi-diff" viewBox="0 0 24 24">
    <rect fill="currentColor" fill-opacity="0.14" stroke="none" x="3.5" y="3.5" width="17" height="17" rx="3"/>
    <path d="M12 6.5v7M8.5 10h7M8.5 17.5h7"/>
</symbol>

<symbol id="gi-star" viewBox="0 0 24 24">
    <path fill="currentColor" fill-opacity="0.16" stroke="none" d="M12 3.4l2.55 5.17 5.7.83-4.12 4.02.97 5.68L12 16.42 6.9 19.1l.97-5.68L3.75 9.4l5.7-.83z"/>
    <path d="M12 3.4l2.55 5.17 5.7.83-4.12 4.02.97 5.68L12 16.42 6.9 19.1l.97-5.68L3.75 9.4l5.7-.83z"/>
</symbol>

<symbol id="gi-keyboard" viewBox="0 0 24 24">
    <rect fill="currentColor" fill-opacity="0.14" stroke="none" x="2.8" y="5.5" width="18.4" height="13" rx="2.6"/>
    <rect x="2.8" y="5.5" width="18.4" height="13" rx="2.6"/>
    <path d="M6.5 9.5h.01M10 9.5h.01M13.5 9.5h.01M17 9.5h.01M7.5 13h.01M11 13h.01M14.5 13h.01M17.5 13h.01M8 15.8h8"/>
</symbol>

<symbol id="gi-shield" viewBox="0 0 24 24">
    <path fill="currentColor" fill-opacity="0.16" stroke="none" d="M12 3.2l7.2 3v5.4c0 4.6-3.1 8.2-7.2 9.4-4.1-1.2-7.2-4.8-7.2-9.4V6.2z"/>
    <path d="M12 3.2l7.2 3v5.4c0 4.6-3.1 8.2-7.2 9.4-4.1-1.2-7.2-4.8-7.2-9.4V6.2z"/>
    <path d="M8.8 12.2l2.2 2.2 4.4-4.6"/>
</symbol>

<symbol id="gi-columns" viewBox="0 0 24 24">
    <rect fill="currentColor" fill-opacity="0.14" stroke="none" x="3.5" y="4.5" width="17" height="15" rx="2.5"/>
    <rect x="3.5" y="4.5" width="17" height="15" rx="2.5"/>
    <path d="M12 4.5v15"/>
</symbol>

<symbol id="gi-tree" viewBox="0 0 24 24">
    <rect fill="currentColor" fill-opacity="0.16" stroke="none" x="3.5" y="4" width="6.5" height="4.5" rx="1.2"/>
    <rect x="3.5" y="4" width="6.5" height="4.5" rx="1.2"/>
    <rect x="13" y="10" width="7.5" height="4" rx="1.2"/>
    <rect x="13" y="16.5" width="7.5" height="4" rx="1.2"/>
    <path d="M6.8 8.5V18.5H13M6.8 12H13"/>
</symbol>

<symbol id="gi-reset" viewBox="0 0 24 24">
    <path d="M4.2 12a7.8 7.8 0 1 0 2.3-5.5L4 9"/>
    <path d="M4 4.5V9h4.5"/>
</symbol>`;

    function ensureStyles() {
        if (document.getElementById('gensokyoIconStyles')) return;
        const style = document.createElement('style');
        style.id = 'gensokyoIconStyles';
        style.textContent =
            '.gi{width:1.15em;height:1.15em;display:inline-block;vertical-align:-0.2em;' +
            'fill:none;stroke:currentColor;stroke-width:1.9;stroke-linecap:round;stroke-linejoin:round;' +
            'flex-shrink:0;overflow:visible}' +
            '[data-icon]{display:inline-flex;align-items:center;justify-content:center;line-height:1;flex-shrink:0}' +
            '[data-icon] .gi{vertical-align:0}';
        (document.head || document.documentElement).appendChild(style);
    }

    function ensureSprite() {
        ensureStyles();
        if (document.getElementById('gensokyoIconSprite') || !document.body) return;
        const box = document.createElement('div');
        box.innerHTML = `<svg id="gensokyoIconSprite" xmlns="http://www.w3.org/2000/svg" width="0" height="0" style="position:absolute;width:0;height:0;overflow:hidden" aria-hidden="true" focusable="false">${SYMBOLS}</svg>`;
        document.body.prepend(box.firstElementChild);
    }

    function svg(name, cls = '') {
        ensureSprite();
        const safe = String(name || '').replace(/[^a-z0-9-]/gi, '');
        if (!safe) return '';
        return `<svg class="gi${cls ? ' ' + cls : ''}" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><use href="#gi-${safe}"/></svg>`;
    }

    function hydrate(root = document) {
        ensureSprite();
        root.querySelectorAll('[data-icon]').forEach((el) => {
            const name = el.dataset.icon;
            if (!name) return;
            el.innerHTML = svg(name, el.dataset.iconClass || '');
        });
    }

    window.GENSOKYO_ICONS = Object.freeze({
        ensureSprite,
        svg,
        hydrate,
    });

    if (document.body) hydrate(document);
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', () => hydrate(document));
    }
})();

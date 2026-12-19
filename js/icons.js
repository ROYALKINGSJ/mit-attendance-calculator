const shapes = {
 github:'<path d="M9 19c-4 1.2-4-2-6-2.5m12 5v-3.3c0-1 .2-1.6-.5-2.3 3.2-.4 6.5-1.6 6.5-7a5.2 5.2 0 0 0-1.4-3.6A4.8 4.8 0 0 0 19.5 2S18.3 1.7 16 3.3a13.6 13.6 0 0 0-8 0C5.7 1.7 4.5 2 4.5 2a4.8 4.8 0 0 0-.1 3.3A5.2 5.2 0 0 0 3 9c0 5.3 3.3 6.5 6.5 6.9-.6.6-.6 1.3-.6 2.2v3.4"/>',
 external:'<path d="M6 18 18 6M7 6h11v11"/>',
 moon:'<path d="M20.6 14.1A8.9 8.9 0 0 1 9.9 3.4a9 9 0 1 0 10.7 10.7Z"/>',
 sun:'<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.4 1.4m11.2 11.2L19 19M19 5l-1.4 1.4M6.4 17.6 5 19"/>',
 reset:'<path d="M3.5 10a8.5 8.5 0 1 1 1 7M3.5 4v6H10"/>',
 chart:'<path d="M4 19h16M6 15v-4m6 4V6m6 9V9"/>',
 sliders:'<path d="M3 7h5m4 0h9M3 17h10m4 0h4"/><circle cx="10" cy="7" r="2"/><circle cx="15" cy="17" r="2"/>',
 'chevron-down':'<path d="m6 9 6 6 6-6"/>', left:'<path d="m14.5 6-6 6 6 6"/>', right:'<path d="m9.5 6 6 6-6 6"/>',
 plus:'<path d="M12 5v14M5 12h14"/>', minus:'<path d="M5 12h14"/>', x:'<path d="m6 6 12 12M18 6 6 18"/>',
 calendar:'<rect x="3.5" y="5" width="17" height="16" rx="2"/><path d="M7.5 3v4m9-4v4M3.5 10h17m-12 4h1m4 0h1"/>',
 clock:'<circle cx="12" cy="12" r="8.7"/><path d="M12 6.5V12l3.5 2"/>',
 list:'<path d="M9 6h11M9 12h11M9 18h11M4 6h.1M4 12h.1M4 18h.1"/>',
 layers:'<path d="m3 8 9-5 9 5-9 5-9-5Zm0 4.3 9 5 9-5M3 16.5l9 5 9-5"/>',
 device:'<rect x="3" y="4" width="18" height="13" rx="2"/><path d="M8 20h8m-4-3v3"/>',
 pin:'<path d="M19 10c0 5-7 11-7 11S5 15 5 10a7 7 0 0 1 14 0Z"/><circle cx="12" cy="10" r="2"/>',
 check:'<path d="m5 12 4.5 4.5L19 7"/>', more:'<circle cx="5" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/>',
 dayoff:'<rect x="4" y="5" width="16" height="16" rx="2"/><path d="M8 3v4m8-4v4M4 10h16m-11 5h6"/>'
};
export const icon = name => '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (shapes[name] || '') + '</svg>';
export function initIcons() { document.querySelectorAll('i[data-icon]').forEach(el => {el.outerHTML = icon(el.dataset.icon);}); }

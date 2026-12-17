// SVG marker artwork for the live order tracking map.

const toDataUrl = (svg: string) =>
  `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(svg.trim())}`;

const GREEN = "#015A41";

// 60x84 artwork; the dot at (30, 69) marks the exact map position.
const pin = (art: string) => `
<svg xmlns="http://www.w3.org/2000/svg" width="120" height="168" viewBox="0 0 60 84">
  <defs>
    <filter id="s" x="-40%" y="-40%" width="180%" height="180%">
      <feDropShadow dx="0" dy="2" stdDeviation="2" flood-color="#000" flood-opacity="0.18"/>
    </filter>
  </defs>
  <circle cx="30" cy="69" r="14" fill="#CDE5C4" opacity="0.55"/>
  <path d="M30 63C30 63 7 42 7 26a23 23 0 1 1 46 0C53 42 30 63 30 63Z" fill="#FBEFCB" filter="url(#s)"/>
  <path d="M30 57.5C30 57.5 11.5 39.5 11.5 26a18.5 18.5 0 1 1 37 0C48.5 39.5 30 57.5 30 57.5Z" fill="${GREEN}"/>
  ${art}
  <circle cx="30" cy="69" r="6.5" fill="${GREEN}" stroke="#FFFFFF" stroke-width="2.5"/>
</svg>`;

const hotelArt = `
  <g fill="#FFFFFF">
    <path d="M19.2 13.5h1.7v7.3h1.3v-7.3h1.7v7.3h1.3v-7.3h1.7v9.2c0 1.7-1 3-2.4 3.500V38a1.650 1.650 0 0 1-3.3 0V26.200c-1.400-.500-2.400-1.800-2.400-3.500z"/>
    <ellipse cx="37.500" cy="19.500" rx="5" ry="6.500"/>
    <rect x="35.850" y="24" width="3.300" height="15.600" rx="1.650"/>
  </g>`;

const homeArt = `
  <path d="M30 12.500L16.500 24.500h3.800V37a1.500 1.500 0 0 0 1.500 1.500h5.700v-8.200h5v8.200h5.700a1.500 1.500 0 0 0 1.500-1.500V24.500h3.800z" fill="#FFFFFF" stroke="#FFFFFF" stroke-width="1.200" stroke-linejoin="round"/>`;

export const HOTEL_PIN_URL = toDataUrl(pin(hotelArt));

export const HOME_PIN_URL = toDataUrl(pin(homeArt));

export const RIDER_ICON_URL = toDataUrl(`
<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96" viewBox="0 0 96 96">
  <defs>
    <filter id="ep-rider-s" x="-30%" y="-30%" width="160%" height="160%">
      <feDropShadow dx="0" dy="2.5" stdDeviation="2.5" flood-color="#000" flood-opacity="0.3"/>
    </filter>
  </defs>
  <circle cx="48" cy="48" r="38" fill="#10B981" opacity="0.3">
    <animate attributeName="r" values="34;47" dur="1.6s" repeatCount="indefinite"/>
    <animate attributeName="opacity" values="0.45;0" dur="1.6s" repeatCount="indefinite"/>
  </circle>
  <circle cx="48" cy="48" r="35" fill="#FFFDF8" stroke="#0F3D2E" stroke-width="3.5" filter="url(#ep-rider-s)"/>
  <g transform="translate(16 16)">
    <path d="M8 55h48" stroke="#0F3D2E" stroke-opacity=".12" stroke-width="3" stroke-linecap="round"/>
    <!-- food box -->
    <rect x="4" y="19" width="19" height="19" rx="3.5" fill="#D9A441" stroke="#8C6415" stroke-width="1.6"/>
    <path d="M10 24v4a2 2 0 0 0 4 0v-4M12 24v10M18 24c-2.6 1-2.6 6 0 6.5V34" fill="none" stroke="#FFF" stroke-width="1.6" stroke-linecap="round"/>
    <!-- scooter body -->
    <path d="M6 45c0-6 4-8 10-8h11l4 7h11l5-17h5l-1 18a4 4 0 0 1-4 4H10a4 4 0 0 1-4-4z" fill="#0F3D2E"/>
    <path d="M47 27l-2-6h9" fill="none" stroke="#0F3D2E" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>
    <circle cx="53.5" cy="28" r="2.6" fill="#FACC15"/>
    <!-- rider -->
    <path d="M28 35l1-15c.3-4 3-6 6-5.5s5 3 4.500 6.500L38 29l6 4v10h-6v-7l-8-1z" fill="#10B981"/>
    <path d="M36 19l8 5 5-3" fill="none" stroke="#059669" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>
    <circle cx="35" cy="7.5" r="8" fill="#D9A441" stroke="#8C6415" stroke-width="1.6"/>
    <path d="M36 4.500h6.500c.8 2 .8 4.500 0 6.500H36a3.250 3.250 0 0 1 0-6.500z" fill="#0F3D2E"/>
    <!-- wheels -->
    <g fill="#1E293B">
      <circle cx="15" cy="49" r="7.5"/>
      <circle cx="48" cy="49" r="7.5"/>
    </g>
    <g fill="#E2E8F0">
      <circle cx="15" cy="49" r="3.2"/>
      <circle cx="48" cy="49" r="3.2"/>
    </g>
  </g>
</svg>`);

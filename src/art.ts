// 付属の背景。画像が用意されていないときに使う、一般的な喫茶店の店内の絵。
// 奥(壁、窓、棚、照明)と手前(カウンター)の2枚に分け、キャラクターはその間に立つ。

export const svgUrl = (svg: string): string => 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);

const cup = (x: number, y: number, c: string): string =>
  `<g transform="translate(${x},${y})"><path d="M0 0h54v30a27 24 0 01-54 0z" fill="${c}" stroke="#8a5a3c" stroke-width="4"/><path d="M54 8h8a12 12 0 010 24h-9" fill="none" stroke="#8a5a3c" stroke-width="5"/></g>`;
const jar = (x: number, y: number, c: string): string =>
  `<g transform="translate(${x},${y})"><rect x="0" y="14" width="62" height="86" rx="12" fill="#fff8ea" stroke="#8a5a3c" stroke-width="4"/><rect x="6" y="46" width="50" height="48" rx="8" fill="${c}"/><rect x="-4" y="0" width="70" height="20" rx="8" fill="#c99667" stroke="#8a5a3c" stroke-width="4"/></g>`;
const lamp = (x: number, len: number): string =>
  `<g transform="translate(${x},0)"><circle cx="0" cy="${len + 70}" r="250" fill="url(#glow)"/><path d="M0 0V${len}" stroke="#8a5a3c" stroke-width="6"/><path d="M-70 ${len + 70}q4-70 70-70t70 70z" fill="#f6c77f" stroke="#8a5a3c" stroke-width="5" stroke-linejoin="round"/><ellipse cx="0" cy="${len + 72}" rx="62" ry="10" fill="#fff6d2"/></g>`;

const panelLines = Array.from({ length: 11 }, (_, i) => `M${i * 192 + 96} 636V1080`).join(' ');

export const CAFE_BACK = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1920 1080" preserveAspectRatio="xMidYMid slice">
<defs>
  <linearGradient id="wall" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff5de"/><stop offset="1" stop-color="#fbe2bb"/></linearGradient>
  <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#cfeeff"/><stop offset="1" stop-color="#eefadf"/></linearGradient>
  <radialGradient id="glow"><stop offset="0" stop-color="#fff3c4" stop-opacity=".9"/><stop offset="1" stop-color="#fff3c4" stop-opacity="0"/></radialGradient>
  <pattern id="dots" width="72" height="72" patternUnits="userSpaceOnUse"><circle cx="18" cy="18" r="5" fill="#f4d3a2" opacity=".55"/><circle cx="54" cy="54" r="5" fill="#f7c9d3" opacity=".5"/></pattern>
</defs>
<rect width="1920" height="1080" fill="url(#wall)"/>
<rect width="1920" height="620" fill="url(#dots)"/>
<rect y="620" width="1920" height="460" fill="#ecc79b"/>
<path d="${panelLines}" stroke="#dcae7e" stroke-width="6"/>
<rect y="606" width="1920" height="30" fill="#c99667"/>
<rect y="606" width="1920" height="8" fill="#e3b888"/>

<g transform="translate(150,96)">
  <path d="M-16 470V180a206 206 0 01412 0v290z" fill="#a8724a"/>
  <path d="M10 448V180a180 180 0 01360 0v268z" fill="url(#sky)"/>
  <ellipse cx="110" cy="330" rx="120" ry="70" fill="#bfe6b0"/><ellipse cx="290" cy="350" rx="130" ry="80" fill="#a9dba0"/>
  <circle cx="250" cy="130" r="34" fill="#fff" opacity=".8"/><circle cx="210" cy="140" r="26" fill="#fff" opacity=".8"/>
  <path d="M190 4V448M10 250H370" stroke="#a8724a" stroke-width="16"/>
  <path d="M10 448V180q0-100 70-150q-10 200-30 418z" fill="#f9bccb" opacity=".95"/>
  <path d="M370 448V180q0-100-70-150q10 200 30 418z" fill="#f9bccb" opacity=".95"/>
  <rect x="-40" y="452" width="460" height="30" rx="12" fill="#b98258"/>
  <g transform="translate(160,398)"><rect x="0" y="22" width="60" height="34" rx="8" fill="#e58a6a"/><path d="M30 24q-34-30-22-60q20 14 22 60zM30 24q34-30 22-60q-20 14-22 60zM30 24q-4-40 0-70q8 30 0 70z" fill="#7cc48a"/></g>
</g>
<path d="M560 180L1050 1080H250L160 560z" fill="#fff8d6" opacity=".22"/>

<g transform="translate(700,236)">
  <rect width="430" height="270" rx="16" fill="#5f7362" stroke="#a8724a" stroke-width="18"/>
  <path d="M50 70h200M50 120h150M50 170h180M50 220h120" stroke="#f3f0e2" stroke-width="9" stroke-linecap="round" opacity=".75"/>
  <g transform="translate(300,120)" fill="none" stroke="#f3f0e2" stroke-width="7" stroke-linecap="round" opacity=".85"><path d="M0 20h70v26a35 30 0 01-70 0z"/><path d="M70 28h8a12 12 0 010 24h-10"/><path d="M22 6q-8-10 0-20M46 6q-8-10 0-20"/></g>
</g>

<g transform="translate(1270,170)">
  <rect x="0" y="150" width="540" height="24" rx="9" fill="#b98258"/><rect x="0" y="366" width="540" height="24" rx="9" fill="#b98258"/>
  <path d="M40 174l0 40M500 174l0 40M40 390l0 40M500 390l0 40" stroke="#8a5a3c" stroke-width="10" stroke-linecap="round"/>
  ${jar(30, 50, '#8a5a3c')}${jar(120, 50, '#c98f5c')}${jar(210, 50, '#f3d9a8')}
  ${cup(330, 102, '#fff8ea')}${cup(420, 102, '#f9bccb')}
  ${cup(40, 318, '#bfe0f5')}${cup(130, 318, '#fff8ea')}${cup(220, 318, '#c9ecd3')}
  <g transform="translate(340,262)"><rect x="0" y="40" width="80" height="64" rx="8" fill="#c99667" stroke="#8a5a3c" stroke-width="4"/><path d="M10 40q30-50 60 0z" fill="#e3b888" stroke="#8a5a3c" stroke-width="4"/><path d="M40 0v-22h34" stroke="#8a5a3c" stroke-width="6" fill="none" stroke-linecap="round"/><circle cx="78" cy="-22" r="8" fill="#8a5a3c"/></g>
  <g transform="translate(450,286)"><rect x="6" y="50" width="48" height="30" rx="6" fill="#e58a6a"/><path d="M30 52q-30-20-24-52q20 12 24 52zM30 52q30-20 24-52q-20 12-24 52z" fill="#7cc48a"/></g>
</g>

${lamp(640, 70)}${lamp(1180, 110)}${lamp(1700, 60)}
</svg>`;

export const CAFE_FRONT = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1920 1080" preserveAspectRatio="xMidYMid slice">
<defs>
  <linearGradient id="cf" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#c58f62"/><stop offset="1" stop-color="#a8724a"/></linearGradient>
  <linearGradient id="ct" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f3d2a8"/><stop offset="1" stop-color="#dfb080"/></linearGradient>
</defs>
<rect y="716" width="1920" height="364" fill="url(#cf)"/>
<path d="M0 760h1920M0 1000h1920" stroke="#96633f" stroke-width="5" opacity=".5"/>
<rect y="716" width="1920" height="16" fill="#7d5235" opacity=".35"/>
<rect y="664" width="1920" height="56" fill="url(#ct)"/>
<rect y="664" width="1920" height="9" fill="#fbe6c6"/>
<rect y="712" width="1920" height="8" fill="#b98258"/>
<g transform="translate(96,588)">
  <ellipse cx="60" cy="86" rx="74" ry="12" fill="#fff8ea" stroke="#8a5a3c" stroke-width="4"/>
  <path d="M16 20h88v36a44 34 0 01-88 0z" fill="#fff8ea" stroke="#8a5a3c" stroke-width="5"/>
  <ellipse cx="60" cy="22" rx="40" ry="9" fill="#8a5a3c"/>
  <path d="M104 30h10a16 16 0 010 32h-14" fill="none" stroke="#8a5a3c" stroke-width="6"/>
  <path d="M44 4q-10-14 0-28M72 4q-10-14 0-28" fill="none" stroke="#e9d6c2" stroke-width="6" stroke-linecap="round"/>
</g>
<g transform="translate(1730,560)">
  <rect x="0" y="26" width="76" height="86" rx="14" fill="#fff8ea" stroke="#8a5a3c" stroke-width="5"/>
  <rect x="8" y="60" width="60" height="46" rx="8" fill="#f7e7c8"/>
  <rect x="-6" y="8" width="88" height="24" rx="10" fill="#f9bccb" stroke="#8a5a3c" stroke-width="5"/>
  <circle cx="38" cy="4" r="9" fill="#f9bccb" stroke="#8a5a3c" stroke-width="5"/>
</g>
</svg>`;

const flagRow = (y: number, sag: number, colors: string[]): string => {
  const n = 14;
  const pts: string[] = [];
  for (let i = 0; i < n; i++) {
    const x1 = (i / n) * 1920;
    const x2 = ((i + 1) / n) * 1920;
    const xm = (x1 + x2) / 2;
    const t = (i + 0.5) / n;
    const ym = y + Math.sin(t * Math.PI) * sag;
    const y1 = y + Math.sin((i / n) * Math.PI) * sag;
    const y2 = y + Math.sin(((i + 1) / n) * Math.PI) * sag;
    pts.push(`<polygon points="${x1.toFixed(0)},${y1.toFixed(0)} ${x2.toFixed(0)},${y2.toFixed(0)} ${xm.toFixed(0)},${(ym + 72).toFixed(0)}" fill="${colors[i % colors.length]}" stroke="#8a5a3c" stroke-width="3" stroke-linejoin="round"/>`);
  }
  return `<path d="M0 ${y}Q960 ${y + sag * 2} 1920 ${y}" fill="none" stroke="#8a5a3c" stroke-width="5"/>${pts.join('')}`;
};

/** 商店街の大会会場の付属背景(assets/bg/festival.png が無いときに使う) */
export const FESTIVAL_BACK = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1920 1080" preserveAspectRatio="xMidYMid slice">
<defs>
  <linearGradient id="fsky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#bfe7ff"/><stop offset="65%" stop-color="#e9f8ff"/><stop offset="100%" stop-color="#fff4db"/></linearGradient>
  <linearGradient id="fground" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f3dfbe"/><stop offset="100%" stop-color="#e3c699"/></linearGradient>
</defs>
<rect width="1920" height="720" fill="url(#fsky)"/>
<g fill="#fff" opacity=".85">
  <ellipse cx="320" cy="150" rx="120" ry="44"/><ellipse cx="410" cy="164" rx="88" ry="34"/>
  <ellipse cx="1480" cy="130" rx="140" ry="48"/><ellipse cx="1600" cy="148" rx="96" ry="36"/>
</g>
<rect y="640" width="1920" height="440" fill="url(#fground)"/>
<g stroke="#8a5a3c" stroke-width="5" stroke-linejoin="round">
  <rect x="40" y="290" width="380" height="360" fill="#fff3d6"/><polygon points="20,290 230,170 440,290" fill="#e58a6a"/>
  <path d="M40 410h380M40 530h380M165 290v360M295 290v360" stroke="#a8724a" stroke-width="7"/>
  <rect x="1500" y="270" width="390" height="380" fill="#fff6e2"/><polygon points="1480,270 1695,155 1910,270" fill="#d97a6c"/>
  <path d="M1500 395h390M1500 520h390M1630 270v380M1760 270v380" stroke="#a8724a" stroke-width="7"/>
  <rect x="490" y="340" width="940" height="310" rx="16" fill="#fffaf0"/>
  <path d="M470 350l470-110 470 110z" fill="#f7b2c4"/>
  <rect x="640" y="390" width="640" height="84" rx="20" fill="#fff5d6" stroke="#c99667" stroke-width="6"/>
  <path d="M740 432h440" stroke="#e07a9a" stroke-width="10" stroke-linecap="round"/>
</g>
<g fill="#9fdcb4" stroke="#6aa37d" stroke-width="4">
  <circle cx="455" cy="590" r="56"/><circle cx="505" cy="610" r="44"/>
  <circle cx="1465" cy="590" r="56"/><circle cx="1415" cy="610" r="44"/>
</g>
${flagRow(56, 84, ['#f6a5b8', '#f7df94', '#9dcdf0', '#a9dba0', '#cbb2e8'])}
${flagRow(148, 70, ['#f7df94', '#a9dba0', '#f6a5b8', '#cbb2e8', '#9dcdf0'])}
</svg>`;

export const FESTIVAL_FRONT = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1920 1080" preserveAspectRatio="xMidYMid slice">
<defs>
  <linearGradient id="ft" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f7e2be"/><stop offset="1" stop-color="#e3be8d"/></linearGradient>
</defs>
<rect y="688" width="1920" height="392" fill="#d9b182"/>
<rect y="672" width="1920" height="44" fill="url(#ft)"/>
<rect y="672" width="1920" height="8" fill="#fff5df"/>
<rect y="716" width="1920" height="12" fill="#b38254" opacity=".45"/>
</svg>`;


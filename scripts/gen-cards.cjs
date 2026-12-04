/**
 * 生成 20 张代码抽卡卡面（HTML/SVG + Edge headless 截图）。
 * 卡池数据唯一来源是 dist/features/games.js 的 GACHA_CARDS，
 * 图标缺失或卡池变化会直接报错，避免图与逻辑对不上。
 *
 * 用法：npm run build && node scripts/gen-cards.cjs
 */
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const root = path.resolve(__dirname, '..');
const dist = path.join(root, 'dist');
const cardsFile = path.join(dist, 'features', 'games.js');
if (!fs.existsSync(cardsFile)) {
  throw new Error('找不到 dist/features/games.js，请先运行 npm run build');
}

const { GACHA_CARDS } = require(cardsFile);

const RARITY = {
  N: { accent: '#a8b8a6', deep: '#63745f', label: '常 见', tag: '入门收藏' },
  R: { accent: '#82bde8', deep: '#3e6f96', label: '稀 有', tag: '稀有收藏' },
  SR: { accent: '#c8a0ec', deep: '#75509c', label: '史 诗', tag: '史诗收藏' },
  SSR: { accent: '#f5cf83', deep: '#a87632', label: '传 说', tag: '服务器限定 · 传说卡' },
};

// 每个图标返回 300×300 viewBox 内的 SVG 内容，颜色写死以保证风格稳定。
const ICONS = {
  pumpkin: `<ellipse cx="150" cy="258" rx="100" ry="15" fill="rgba(0,0,0,.4)"/>
    <path d="M56 176c0-68 42-112 94-112s94 44 94 112c0 44-42 70-94 70s-94-26-94-70z" fill="#e89545"/>
    <path d="M68 176c0-58 36-96 82-96s82 38 82 96c0 36-36 58-82 58s-82-22-82-58z" fill="#f5b264"/>
    <path d="M150 80c-24 0-36 48-36 96 0 24 16 40 36 40M150 80c24 0 36 48 36 96 0 24-16 40-36 40M150 80v136" fill="none" stroke="#ffd79a" stroke-width="5" opacity=".7"/>
    <path d="M150 78c-7-18-1-30 11-34 6-2 10 4 6 10-4 6-12 10-17 24z" fill="#7fa05a"/>`,
  fish: `<ellipse cx="145" cy="158" rx="88" ry="54" fill="#7fc3d8"/>
    <path d="M225 158l60-42v84z" fill="#5a9fb8"/>
    <circle cx="100" cy="145" r="9" fill="#fff"/><circle cx="98" cy="145" r="4" fill="#274a58"/>
    <path d="M150 112c14 20 14 72 0 92" fill="none" stroke="#a8dcec" stroke-width="5" opacity=".8"/>
    <circle cx="76" cy="100" r="8" fill="rgba(255,255,255,.5)"/><circle cx="52" cy="76" r="5" fill="rgba(255,255,255,.4)"/>`,
  pickaxe: `<path d="M132 76l52 148" stroke="#9a6b3f" stroke-width="20" stroke-linecap="round"/>
    <path d="M60 98c24-30 60-44 92-44 34 0 70 14 92 44-28-14-58-20-92-20s-64 6-92 20z" fill="#b9c4c9"/>
    <path d="M60 98c26-14 56-20 92-20s66 6 92 20" fill="none" stroke="#e4ecf0" stroke-width="4"/>`,
  bread: `<path d="M62 180c0-52 38-88 88-88s88 36 88 88c0 30-38 50-88 50s-88-20-88-50z" fill="#d59a55"/>
    <path d="M78 174c0-40 32-70 72-70s72 30 72 70" fill="none" stroke="#f2c88a" stroke-width="10" stroke-linecap="round"/>
    <path d="M112 128l-14 32M150 116l-12 38M188 128l-14 32" stroke="#b4763c" stroke-width="5" stroke-linecap="round"/>`,
  glowstone: `<path d="M150 58l62 36v72l-62 36-62-36V94z" fill="#d8d28a"/>
    <path d="M150 82l40 23v46l-40 23-40-23v-46z" fill="#f7efb4"/>
    <path d="M150 82v92M110 105l80 46M190 105l-80 46" stroke="#fff9d6" stroke-width="4" opacity=".8"/>
    <circle cx="150" cy="128" r="14" fill="#fffbe4"/>`,
  cat: `<path d="M82 92l-8-56 48 32M218 92l8-56-48 32" fill="#b8a48c"/>
    <rect x="76" y="78" width="148" height="140" rx="18" fill="#c9b69d"/>
    <circle cx="118" cy="140" r="12" fill="#fff"/><circle cx="182" cy="140" r="12" fill="#fff"/>
    <circle cx="118" cy="142" r="5" fill="#3b3128"/><circle cx="182" cy="142" r="5" fill="#3b3128"/>
    <path d="M138 166l12 12 12-12z" fill="#e398a0"/>
    <path d="M76 165l-42-10M76 178l-40 8M224 165l42-10M224 178l40 8" stroke="#f0e4d2" stroke-width="4"/>`,
  coal: `<path d="M86 132l52-58 62 12 30 58-30 62-72 12-46-44z" fill="#394048"/>
    <path d="M138 74l10 66-48 76M148 140l62-54M148 140l16 82" fill="none" stroke="#20262d" stroke-width="6"/>
    <path d="M98 126l40-44 24 4" fill="none" stroke="#7d8992" stroke-width="6" opacity=".7"/>`,
  island: `<path d="M58 128h184l-92 126z" fill="#8a6b4a"/>
    <path d="M58 128h184v20H58z" fill="#7ba860"/>
    <path d="M150 126V70" stroke="#7a5939" stroke-width="14"/>
    <circle cx="150" cy="56" r="36" fill="#6fa268"/><circle cx="126" cy="70" r="24" fill="#86bd78"/><circle cx="176" cy="70" r="24" fill="#86bd78"/>
    <circle cx="150" cy="230" r="7" fill="#c9a15b" opacity=".7"/>`,
  redstone: `<path d="M54 86h92v54h46v62h54" fill="none" stroke="#d0564b" stroke-width="12" stroke-linejoin="round"/>
    <path d="M54 86h92v54h46v62h54" fill="none" stroke="#ff8f7d" stroke-width="4"/>
    <rect x="186" y="182" width="54" height="34" rx="6" fill="#4a4f55"/>
    <circle cx="54" cy="86" r="12" fill="#ff6b5e"/><circle cx="246" cy="216" r="10" fill="#ff6b5e"/>
    <circle cx="104" cy="58" r="6" fill="#ff8f7d" opacity=".8"/><circle cx="212" cy="160" r="5" fill="#ff8f7d" opacity=".8"/>`,
  book: `<path d="M150 82c-30-24-70-26-100-10v138c30-16 70-14 100 10z" fill="#7d6bb0"/>
    <path d="M150 82c30-24 70-26 100-10v138c-30-16-70-14-100 10z" fill="#9482c8"/>
    <path d="M150 82v138" stroke="#e8dcff" stroke-width="5"/>
    <path d="M72 118h56M72 142h56M172 118h56M172 142h56" stroke="#ddd0ff" stroke-width="4" opacity=".75"/>
    <path d="M150 52l6 18 18 6-18 6-6 18-6-18-18-6 18-6z" fill="#ffe9a8"/>`,
  ender: `<ellipse cx="150" cy="152" rx="80" ry="96" fill="#6b4a9c"/>
    <ellipse cx="150" cy="148" rx="58" ry="74" fill="#9d76d6"/>
    <path d="M118 142l22 10-22 10M182 142l-22 10 22 10" fill="none" stroke="#f4e9ff" stroke-width="6" stroke-linecap="round"/>
    <circle cx="72" cy="78" r="6" fill="#c9a8f0"/><circle cx="232" cy="110" r="5" fill="#c9a8f0"/><circle cx="222" cy="222" r="7" fill="#c9a8f0"/>`,
  diamond: `<path d="M150 54l82 78-82 118-82-118z" fill="#69c4dc"/>
    <path d="M150 54l82 78H68z" fill="#9ee0ef"/>
    <path d="M68 132h164l-82 118z" fill="#4aa9c6"/>
    <path d="M150 54v250M68 132h164" stroke="#d8f6ff" stroke-width="4" opacity=".7"/>
    <path d="M108 132l42-78" stroke="#fff" stroke-width="6" opacity=".6"/>`,
  disc: `<circle cx="150" cy="150" r="102" fill="#2f343a"/>
    <circle cx="150" cy="150" r="80" fill="none" stroke="#69737d" stroke-width="3"/>
    <circle cx="150" cy="150" r="62" fill="none" stroke="#69737d" stroke-width="3"/>
    <circle cx="150" cy="150" r="30" fill="#d76f9b"/>
    <circle cx="150" cy="150" r="9" fill="#2f343a"/>
    <path d="M60 78c22-22 50-34 80-34" fill="none" stroke="#9fb0bd" stroke-width="5" opacity=".7"/>`,
  dragon: `<path d="M46 96l88 44-50 66z" fill="#6d5b8f"/><path d="M254 96l-88 44 50 66z" fill="#6d5b8f"/>
    <path d="M46 96l88 44-88 22z" fill="#8f7cb4"/><path d="M254 96l-88 44 88 22z" fill="#8f7cb4"/>
    <path d="M112 116c0-34 18-56 38-56s38 22 38 56v50c0 34-18 56-38 56s-38-22-38-56z" fill="#8a6ba8"/>
    <path d="M126 132l20 8-20 8M174 132l-20 8 20 8" fill="none" stroke="#ffe9a8" stroke-width="6" stroke-linecap="round"/>`,
  beacon: `<path d="M70 232h160l-22-40H92z" fill="#8e99a3"/>
    <path d="M92 192h116l-20-38H112z" fill="#b6c0c8"/>
    <path d="M112 154h76l-16-32h-44z" fill="#d6dde2"/>
    <path d="M150 24v100" stroke="#f5e6a8" stroke-width="24" opacity=".35"/>
    <path d="M150 24v100" stroke="#fff7d6" stroke-width="8" opacity=".8"/>
    <circle cx="150" cy="96" r="14" fill="#fff3b8"/>`,
  wither: `<circle cx="150" cy="82" r="44" fill="#d9d4c8"/><circle cx="92" cy="176" r="40" fill="#c9c4b8"/><circle cx="208" cy="176" r="40" fill="#c9c4b8"/>
    <path d="M124 78l16 6-16 6M176 78l-16 6 16 6" stroke="#4a4038" stroke-width="6"/>
    <path d="M74 172l16 6-16 6M110 172l-16 6 16 6M190 172l16 6-16 6M226 172l-16 6 16 6" stroke="#4a4038" stroke-width="5"/>
    <path d="M150 122v50M110 212l40-40 40 40" stroke="#6b5f52" stroke-width="10"/>`,
  netherite: `<path d="M54 176l40-64h112l40 64-96 52z" fill="#3b3b44"/>
    <path d="M54 176l96-64 96 64-96 52z" fill="#55555f"/>
    <path d="M94 112h112l40 64-96-50-96 50z" fill="#6c6c76"/>
    <path d="M150 126v102M54 176l96-64 96 64" fill="none" stroke="#d0a95f" stroke-width="5" opacity=".85"/>`,
  potion: `<path d="M130 58h40v36l30 44c16 24 16 52-2 70-18 18-78 18-96 0-18-18-18-46-2-70l30-44z" fill="#cfe0e8" opacity=".9"/>
    <path d="M104 164c14-14 78-14 92 0 12 14 12 34-2 46-18 14-70 14-88 0-14-12-14-32-2-46z" fill="#a878d8"/>
    <rect x="126" y="46" width="48" height="18" rx="5" fill="#8e6b45"/>
    <circle cx="132" cy="186" r="7" fill="rgba(255,255,255,.6)"/><circle cx="166" cy="196" r="5" fill="rgba(255,255,255,.5)"/>`,
  pie: `<ellipse cx="150" cy="220" rx="116" ry="22" fill="rgba(0,0,0,.4)"/>
    <ellipse cx="150" cy="208" rx="114" ry="26" fill="#e9e2d4"/>
    <ellipse cx="150" cy="202" rx="90" ry="18" fill="#f8f2e6"/>
    <path d="M62 192l88-104 88 104z" fill="#c98a4c"/>
    <path d="M78 188l72-86 72 86z" fill="#e8a75c"/>
    <path d="M150 102c-22 0-38 34-38 72h76c0-38-16-72-38-72z" fill="#f5c07a"/>
    <path d="M112 174c18-12 58-12 76 0" fill="none" stroke="#fff0cb" stroke-width="6" opacity=".85"/>
    <path d="M150 92c-8-16-2-26 8-30 6-2 10 4 6 9-4 5-10 9-14 21z" fill="#7fa05a"/>`,
  whale: `<path d="M56 150c0-46 44-78 100-78 44 0 78 24 88 58 4 14 4 28 0 42-12 34-48 56-88 56-56 0-100-32-100-78z" fill="#6ba8c9"/>
    <path d="M232 142l52-40-8 48 8 48-52-40z" fill="#4c8aab"/>
    <circle cx="106" cy="140" r="8" fill="#fff"/><circle cx="104" cy="140" r="4" fill="#244454"/>
    <path d="M82 176c30 18 90 18 122 0" fill="none" stroke="#a5d5ea" stroke-width="6" opacity=".7"/>
    <path d="M138 66c-6-22 2-36 14-42M150 66c8-24 22-30 34-30" fill="none" stroke="#bfe6f5" stroke-width="6" stroke-linecap="round" opacity=".8"/>`,
};

// 校验：卡池里的每个图标都必须实现，且 ID 唯一。
const ids = new Set();
for (const card of GACHA_CARDS) {
  if (!/^[a-z0-9_-]+$/.test(card.id)) throw new Error(`卡牌 ID 不合法：${card.id}`);
  if (ids.has(card.id)) throw new Error(`卡牌 ID 重复：${card.id}`);
  ids.add(card.id);
  if (!ICONS[card.icon]) throw new Error(`卡牌 ${card.name} 的图标 ${card.icon} 未实现`);
  if (!RARITY[card.rarity]) throw new Error(`卡牌 ${card.name} 的稀有度 ${card.rarity} 未配置`);
}
if (GACHA_CARDS.length !== 20) throw new Error(`卡池应为 20 张，当前 ${GACHA_CARDS.length} 张`);

const outDir = path.join(root, 'public', 'cards');
fs.mkdirSync(outDir, { recursive: true });

const data = GACHA_CARDS.map((card) => ({
  ...card,
  accent: RARITY[card.rarity].accent,
  deep: RARITY[card.rarity].deep,
  label: RARITY[card.rarity].label,
  tag: RARITY[card.rarity].tag,
  iconSvg: ICONS[card.icon],
}));

const html = `<!DOCTYPE html><html lang="zh-CN"><head><meta charset="utf-8"><style>
*{margin:0;padding:0;box-sizing:border-box}
body{width:640px;height:900px;overflow:hidden;background:#0d0a08;font-family:"Microsoft YaHei","PingFang SC",sans-serif}
.card{display:none;position:relative;width:640px;height:900px;
  background:radial-gradient(circle at 50% 34%, var(--glow), transparent 58%),linear-gradient(160deg,var(--bg1) 0%,var(--bg2) 60%,var(--bg3) 100%);
  border:3px solid var(--deep);box-shadow:inset 0 0 0 6px var(--bg2),inset 0 0 0 8px var(--accent),inset 0 0 90px rgba(0,0,0,.72)}
.card.on{display:block}
.corner{position:absolute;width:54px;height:54px;border:2px solid var(--accent);opacity:.8}
.tl{top:20px;left:20px;border-right:0;border-bottom:0}.tr{top:20px;right:20px;border-left:0;border-bottom:0}
.bl{bottom:20px;left:20px;border-right:0;border-top:0}.br{bottom:20px;right:20px;border-left:0;border-top:0}
.rarity{position:absolute;top:42px;width:100%;text-align:center}
.rarity b{font-size:82px;font-weight:900;letter-spacing:10px;line-height:1;color:var(--accent);text-shadow:0 0 34px var(--glow),0 3px 0 var(--deep)}
.rarity span{display:block;margin-top:8px;font-size:16px;letter-spacing:8px;color:var(--accent);opacity:.85}
.art{position:absolute;top:196px;left:0;width:100%;height:430px;display:flex;align-items:center;justify-content:center}
.halo{position:absolute;width:390px;height:390px;border-radius:50%;background:radial-gradient(circle,var(--glow) 0%,transparent 70%)}
.ring{position:absolute;width:320px;height:320px;border-radius:50%;border:1px dashed var(--accent);opacity:.35;transform:rotate(12deg)}
.stars{position:absolute;width:430px;height:400px}
.info{position:absolute;bottom:128px;width:100%;text-align:center}
.info h1{font-size:50px;font-weight:800;color:#fff6e6;letter-spacing:4px;text-shadow:0 3px 18px rgba(0,0,0,.85)}
.info p{margin-top:12px;font-size:18px;color:var(--accent);letter-spacing:6px}
.line{position:absolute;bottom:92px;left:90px;right:90px;height:1px;background:linear-gradient(90deg,transparent,var(--accent),transparent)}
.foot{position:absolute;bottom:50px;width:100%;text-align:center;font-size:14px;letter-spacing:5px;color:var(--accent);opacity:.6}
</style></head><body>
${data.map((card, i) => `<div class="card" data-i="${i}" style="--accent:${card.accent};--deep:${card.deep};--glow:${card.accent}33;--bg1:${card.rarity === 'N' ? '#17201a' : card.rarity === 'R' ? '#101922' : card.rarity === 'SR' ? '#1b1424' : '#241a12'};--bg2:#120d0a;--bg3:#1a1512">
  <div class="corner tl"></div><div class="corner tr"></div><div class="corner bl"></div><div class="corner br"></div>
  <div class="rarity"><b>${card.rarity}</b><span>${card.label}</span></div>
  <div class="art"><div class="halo"></div><div class="ring"></div>
    <svg class="stars" viewBox="0 0 430 400" fill="${card.accent}">
      <path d="M68 92l4 12 12 4-12 4-4 12-4-12-12-4 12-4z" opacity=".8"/>
      <path d="M362 70l3 10 10 3-10 3-3 10-3-10-10-3 10-3z" opacity=".7"/>
      <path d="M92 300l3 9 9 3-9 3-3 9-3-9-9-3 9-3z" opacity=".6"/>
      <path d="M340 290l4 12 12 4-12 4-4 12-4-12-12-4 12-4z" opacity=".75"/>
    </svg>
    <svg width="300" height="300" viewBox="0 0 300 300">${card.iconSvg}</svg>
  </div>
  <div class="info"><h1>${card.name}</h1><p>${card.tag}</p></div>
  <div class="line"></div><div class="foot">QQBOT · GACHA COLLECTION · ${String(i + 1).padStart(2, '0')}/20</div>
</div>`).join('\n')}
<script>
var i = Number((location.hash || '#0').slice(1)) || 0;
document.querySelectorAll('.card')[i].classList.add('on');
</script></body></html>`;

const renderHtml = path.join(__dirname, '.card-render.html');
fs.writeFileSync(renderHtml, html, 'utf8');

const edge = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
if (!fs.existsSync(edge)) {
  fs.rmSync(renderHtml, { force: true });
  throw new Error(`找不到 Edge：${edge}`);
}

console.log(`开始生成 ${data.length} 张卡面…`);
for (let i = 0; i < data.length; i++) {
  const card = data[i];
  const png = path.join(outDir, `${card.id}.png`);
  execFileSync(edge, [
    '--headless=new', '--disable-gpu', '--hide-scrollbars', '--force-device-scale-factor=1',
    '--window-size=640,900', `--screenshot=${png}`,
    `file:///${renderHtml.replace(/\\/g, '/')}#${i}`,
  ], { stdio: 'ignore' });
  const size = fs.statSync(png).size;
  if (size < 10000) throw new Error(`${card.name} 卡面生成异常，仅 ${size} 字节`);
  console.log(`  ${String(i + 1).padStart(2, '0')}/20  ${card.rarity.padEnd(3)}  ${card.name}  ${(size / 1024).toFixed(0)}KB`);
}
fs.rmSync(renderHtml, { force: true });
const total = data.reduce((sum, card) => sum + fs.statSync(path.join(outDir, `${card.id}.png`)).size, 0);
console.log(`完成：20 张卡面，共 ${(total / 1024 / 1024).toFixed(2)}MB，输出目录 ${outDir}`);

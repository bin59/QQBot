/**
 * 生成「新人入群欢迎」卡片的配图 public/welcome-card.png（1200×600，2:1）。
 * 用法：node scripts/gen-welcomecard.cjs（需要本机 Edge headless，生成后图片随部署包走，运行时不需要 Edge）
 */
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const root = path.resolve(__dirname, '..');
const html = `<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<title>欢迎入群 · 欢迎卡</title>
<style>
  * { box-sizing: border-box; }
  body {
    margin: 0; width: 1200px; height: 600px; overflow: hidden;
    background: #fff1f6;
    background-image:
      radial-gradient(circle at 86% 16%, rgba(255,170,200,.55), transparent 45%),
      radial-gradient(circle at 8% 96%, rgba(255,214,150,.5), transparent 42%),
      radial-gradient(rgba(255,150,185,.35) 2.5px, transparent 2.5px);
    background-size: auto, auto, 28px 28px;
    font-family: "Microsoft YaHei", "PingFang SC", sans-serif; color: #6b2340;
    display: flex; align-items: center; justify-content: space-between; padding: 0 70px;
  }
  .left { max-width: 780px; }
  .badge {
    display: inline-block; padding: 6px 18px; border-radius: 999px; margin-bottom: 20px;
    background: #ffffff; border: 2px solid #ffb3cc; color: #e2518a; font-size: 18px; letter-spacing: 3px;
    box-shadow: 0 3px 0 #ffd3e2;
  }
  h1 {
    margin: 0 0 12px; font-size: 112px; font-weight: 900; letter-spacing: 8px; line-height: 1.05;
    color: #ff5c93;
    text-shadow: 4px 4px 0 #ffffff, 8px 8px 0 rgba(255,170,200,.5);
  }
  .sub { margin: 0 0 24px; font-size: 24px; color: #b0517a; letter-spacing: 2px; white-space: nowrap; }
  .chips { display: flex; flex-wrap: nowrap; gap: 8px; max-width: 800px; }
  .chip {
    padding: 6px 11px; border-radius: 10px; font-size: 17px; white-space: nowrap; color: #a03e68;
    background: #ffffff; border: 1.5px solid #ffc4d8; box-shadow: 0 2px 0 #ffe0ea;
  }
  .foot { margin-top: 26px; font-size: 18px; color: #c47c98; letter-spacing: 1px; }
  .art {
    width: 300px; height: 300px; border-radius: 50%; display: flex; align-items: center; justify-content: center;
    font-size: 150px; background: radial-gradient(circle at 35% 32%, #ffffff, #ffe3ee 72%);
    border: 6px solid #ffbcd4; box-shadow: 0 10px 0 #ffd3e2;
  }
</style>
</head>
<body>
  <div class="left">
    <div class="badge">WELCOME · 新成员驾到</div>
    <h1>欢迎入群</h1>
    <div class="sub">🎃猫娘机器人 · 南瓜国际服ai助手 · 陪你玩转群聊</div>
    <div class="chips">
      <div class="chip">📅 签到</div><div class="chip">🃏 抽卡</div><div class="chip">🎣 钓鱼</div>
      <div class="chip">🔮 运势</div><div class="chip">💗 好感</div><div class="chip">🐾 养成</div>
      <div class="chip">🎮 小游戏</div>
    </div>
    <div class="foot">发 /玩法 看全部玩法 · 只 @机器人 会弹玩法欢迎卡</div>
  </div>
  <div class="art">🎉</div>
</body>
</html>
`;

const htmlPath = path.join(root, 'scripts', 'welcome-card.html');
const pngPath = path.join(root, 'public', 'welcome-card.png');
fs.writeFileSync(htmlPath, html, 'utf8');

const edge = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
if (!fs.existsSync(edge)) throw new Error(`找不到 Edge：${edge}`);
execFileSync(edge, [
  '--headless=new', '--disable-gpu', '--hide-scrollbars',
  '--window-size=1200,600', '--virtual-time-budget=1500',
  `--screenshot=${pngPath}`,
  `file:///${htmlPath.replace(/\\/g, '/')}`,
], { stdio: 'ignore' });
const size = fs.statSync(pngPath).size;
if (size < 10000) throw new Error(`welcome-card.png 生成失败（只有 ${size} 字节）`);
console.log(`✓ welcome-card.png  ${(size / 1024).toFixed(0)}KB  (1200×600)`);
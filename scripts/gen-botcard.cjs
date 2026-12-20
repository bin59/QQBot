/**
 * 生成「@机器人」欢迎卡的配图 public/bot-card.png（1200×600，2:1）。
 * 用法：node scripts/gen-botcard.cjs（需要本机 Edge headless，生成后图片随部署包走，运行时不需要 Edge）
 */
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const root = path.resolve(__dirname, '..');
const html = `<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<title>🎃猫娘机器人 · 欢迎卡</title>
<style>
  * { box-sizing: border-box; }
  body {
    margin: 0; width: 1200px; height: 600px; overflow: hidden;
    background: #0a0f1c;
    background-image:
      radial-gradient(circle at 84% 20%, rgba(0,217,255,.20), transparent 42%),
      radial-gradient(circle at 10% 92%, rgba(255,120,200,.16), transparent 45%),
      linear-gradient(rgba(0,217,255,.05) 1px, transparent 1px),
      linear-gradient(90deg, rgba(0,217,255,.05) 1px, transparent 1px);
    background-size: auto, auto, 34px 34px, 34px 34px;
    font-family: "Microsoft YaHei", "PingFang SC", sans-serif; color: #d7e6f2;
    display: flex; align-items: center; justify-content: space-between; padding: 0 64px;
  }
  .left { max-width: 760px; }
  .badge {
    display: inline-block; padding: 6px 16px; border-radius: 999px; margin-bottom: 22px;
    border: 1px solid rgba(0,217,255,.45); color: #7fe9ff; font-size: 18px; letter-spacing: 3px;
    background: rgba(0,217,255,.08);
  }
  h1 { margin: 0 0 14px; font-size: 74px; font-weight: 900; letter-spacing: 5px; color: #f2fdff;
       text-shadow: 0 0 24px rgba(0,217,255,.6), 0 0 60px rgba(0,217,255,.25); }
  .sub { margin: 0 0 26px; font-size: 20px; color: #9dbdd2; letter-spacing: 1px; white-space: nowrap; }
  .chips { display: flex; flex-wrap: wrap; gap: 12px; max-width: 720px; }
  .chip { padding: 8px 16px; border-radius: 8px; font-size: 19px; color: #a9e9ff;
          background: rgba(16,28,46,.9); border: 1px solid rgba(0,217,255,.24); }
  .foot { margin-top: 30px; font-size: 18px; color: #5f7d92; letter-spacing: 1px; }
  .art {
    width: 330px; height: 330px; border-radius: 50%; display: flex; align-items: center; justify-content: center;
    font-size: 190px; background: radial-gradient(circle at 35% 30%, rgba(0,217,255,.28), rgba(10,15,28,.9) 70%);
    border: 2px solid rgba(0,217,255,.4); box-shadow: 0 0 60px rgba(0,217,255,.3);
  }
</style>
</head>
<body>
  <div class="left">
    <div class="badge">QQ 群 · 玩法总览</div>
    <h1>🎃猫娘机器人</h1>
    <div class="sub">南瓜国际服ai助手 · 签到 · 抽卡 · 钓鱼 · 运势 · 好感 · 养成 · 小游戏</div>
    <div class="chips">
      <div class="chip">🎮 娱乐</div><div class="chip">💗 互动</div>
      <div class="chip">🐾 养成</div><div class="chip">🏆 排行</div>
      <div class="chip">🎉 活动</div><div class="chip">🖥 服务器</div>
      <div class="chip">🔧 工具</div><div class="chip">📖 全部</div>
    </div>
    <div class="foot">@机器人 出这张卡 · 点按钮挑一个玩法 · /玩法 看分类</div>
  </div>
  <div class="art">🎃</div>
</body>
</html>
`;

const htmlPath = path.join(root, 'scripts', 'bot-card.html');
const pngPath = path.join(root, 'public', 'bot-card.png');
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
if (size < 10000) throw new Error(`bot-card.png 生成失败（只有 ${size} 字节）`);
console.log(`✓ bot-card.png  ${(size / 1024).toFixed(0)}KB  (1200×600)`);
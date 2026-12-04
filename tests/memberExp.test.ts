import assert from 'node:assert/strict';
import test from 'node:test';
import { FISH_EXP_RATE, memberExp, memberLevel } from '../src/db';

test('经验公式：发言 1、积分 2、命令 3', () => {
  assert.equal(memberExp({ messageCount: 10, commandCount: 2, earnedPoints: 5 }), 10 + 10 + 6);
  assert.equal(memberExp({}), 0);
  assert.equal(memberExp({ earnedPoints: -5 }), 0, '负积分不扣经验');
});

test('钓鱼积分只按 20% 计入经验', () => {
  assert.equal(FISH_EXP_RATE, 0.2);
  // 纯钓鱼 100 分：只算 20 分 → 40 经验，而不是 200
  assert.equal(memberExp({ earnedPoints: 100, fishPoints: 100 }), 40);
  // 签到 100 + 钓鱼 100：签到 200 经验 + 钓鱼 40 经验
  assert.equal(memberExp({ earnedPoints: 200, fishPoints: 100 }), 240);
  // 20% 折算后向下取整（25 分钓鱼 → 5 分 → 10 经验）
  assert.equal(memberExp({ earnedPoints: 25, fishPoints: 25 }), 10);
  // 游戏里 `fishPoints` 理论上不会超过累计获得，异常数据也不会算成负经验
  assert.equal(memberExp({ earnedPoints: 10, fishPoints: 999 }), 4);
});

test('经验改变后等级仍按平方根增长，钓鱼不再把等级冲飞', () => {
  const pureFish = memberExp({ earnedPoints: 1000, fishPoints: 1000 });
  assert.equal(pureFish, 400);
  assert.equal(memberLevel(pureFish).level, Math.floor(Math.sqrt(400 / 10)) + 1);
  // 同样 1000 分如果是签到拿的，经验是 2000，等级明显更高
  assert.ok(memberLevel(memberExp({ earnedPoints: 1000 })).level > memberLevel(pureFish).level);
});

import assert from 'node:assert/strict';
import test from 'node:test';
import { dailySeed, parseDice, previousDate, shanghaiDate } from '../src/features/popular';

test('日期按东八区计算', () => {
  assert.equal(shanghaiDate(new Date('2026-12-01T16:00:00Z')), '2026-12-02');
});

test('前一天跨月正确', () => {
  assert.equal(previousDate('2026-03-01'), '2026-02-28');
  assert.equal(previousDate('2024-03-01'), '2024-02-29');
});

test('每日运势同一用户同一天稳定，不同用户不同', () => {
  const first = dailySeed('user-A', '2026-12-01');
  assert.equal(first, dailySeed('user-A', '2026-12-01'));
  assert.notEqual(first, dailySeed('user-B', '2026-12-01'));
  assert.notEqual(first, dailySeed('user-A', '2026-12-02'));
});

test('骰子语法解析', () => {
  assert.deepEqual(
    { notation: parseDice('3d6')?.notation, count: parseDice('3d6')?.rolls.length },
    { notation: '3d6', count: 3 },
  );
  assert.equal(parseDice('2d20')?.notation, '2d20');
  assert.equal(parseDice('5')?.notation, '5d6');
  assert.equal(parseDice('0'), null);
  assert.equal(parseDice('30d6'), null);
  const rolled = parseDice('2d6')!;
  assert.ok(rolled.rolls.every((value) => value >= 1 && value <= 6));
  assert.equal(rolled.total, rolled.rolls[0]! + rolled.rolls[1]!);
});

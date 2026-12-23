/**
 * 群友档案 ·「⚡ 一键获取群成员 / 同步群成员」走的是 **官方 QQ 机器人接口**
 * `GET /v2/groups/{group_openid}/members`（群成员列表：member_openid / username / member_role /
 * joined_at / union_openid，游标分页每次最多 30 条）。
 *
 * 它和「从 Q群 导入」是两回事：那个是 qun.qq.com（Q群管家）的名单，能补 QQ 号 / 群名片 / 群内最后发言。
 * 官方群成员列表是 QQ 开放平台的**内邀（白名单）能力**：应用没开通时平台回
 * `40012010 应用无接口访问权限` / `11253 应用无接口访问权限`，这里只负责识别这种报错并给一句人话提示，
 * 不会自动改用 Q群管家 的 Cookie。
 */
export function isOfficialMembersDenied(message: string): boolean {
  return /40012010|11253|无接口访问权限|无接口权限|无权限|permission|not allowed|unauthorized/i.test(String(message ?? ''));
}

/** 官方群成员列表没权限时给后台的提示（HTTP 502 的 error 里会带上这句）。 */
export const OFFICIAL_MEMBERS_DENIED_HINT =
  '官方「群成员列表」接口（GET /v2/groups/{group_openid}/members）是 QQ 开放平台的内邀（白名单）能力，' +
  '40012010 / 11253 = 应用还没开通这个接口权限，需要到 QQ 开放平台申请（「群成员列表 / 群成员管理」）；' +
  '另外「从 Q群 导入」是另一种数据来源（qun.qq.com 的 QQ 号 / 群名片 / 群内最后发言），和这里的官方成员名单不是一回事。';
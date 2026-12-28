#!/usr/bin/env bash
#=============================================================
# 生成「只含更新文件」的增量更新包
#
#   在项目根目录运行：
#     bash scripts/package-patch.sh
#     bash scripts/package-patch.sh --from dist-deploy/xxx.tar.gz   # 指定对比基线包
#
# 对比基线：优先 dist-deploy/.patch-base.sha256；没有则从最近一个
# qqbot-patch-*-update.tar.gz 提取文件哈希作为基线。
# 产物：dist-deploy/qqbot-patch-YYYYMMDD-HHMM-update.tar.gz
#       dist-deploy/.patch-base.sha256（下一轮的基线）
# 解压：tar -xzf <包> -C <项目根目录>
#=============================================================
set -euo pipefail

ROOT_DIR=$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)
cd "${ROOT_DIR}"

ok()   { printf '\033[32m  ✓ %s\033[0m\n' "$*"; }
step() { printf '\n\033[36m==> %s\033[0m\n' "$*"; }
die()  { printf '\033[31m  ✗ %s\033[0m\n' "$*"; exit 1; }

command -v tar >/dev/null 2>&1 || die "找不到 tar"
command -v sha256sum >/dev/null 2>&1 || die "找不到 sha256sum"

FROM=""
[ "${1:-}" = "--from" ] && { FROM="${2:-}"; [ -f "$FROM" ] || die "基线包不存在：$FROM"; }
[ "${1:-}" = "--from" ] && shift 2 || true

step "编译 TypeScript"
npm run build
ok "dist/ 已更新"

NAME="qqbot-patch-$(date +%Y%m%d-%H%M)-update"
mkdir -p dist-deploy
BASE="dist-deploy/.patch-base.sha256"
TMP="$(mktemp -d /tmp/qqbot-patch-XXXXXX)"
STAGE="${TMP}/stage"
mkdir -p "${STAGE}"
trap 'rm -rf "${TMP}"' EXIT

# ---------- 候选文件（与既有增量包口径一致，排除用户媒体素材） ----------
list_candidates() {
  (
    [ -d dist ] && find dist -type f -print
    [ -d public ] && find public -type f \
      ! -path 'public/cards/*' \
      ! -path 'public/greetings/*' \
      ! -path 'public/msg-media/*' \
      ! -path 'public/mcres-icons/*' \
      -print
    for f in data/join-times.json CHANGELOG.md README.md deploy/schema.sql; do
      [ -f "$f" ] && printf '%s\n' "$f"
    done
  ) | LC_ALL=C sort -u
}

# 统一用「路径  哈希」格式，避开 sha256sum 文本/二进制前缀差异
hash_file() { sha256sum "$1" | awk '{ sub(/^\*/, "", $2); print $2 "  " $1 }'; }

CURRENT="${TMP}/current.sha256"
list_candidates | while IFS= read -r f; do
  hash_file "$f"
done > "${CURRENT}"

# ---------- 基线 ----------
hash_tar_baseline() {
  local archive="$1" out="$2" src="${TMP}/baseline-src"
  rm -rf "${src}"
  mkdir -p "${src}"
  tar -xzf "${archive}" -C "${src}"
  # 兼容带单层根目录的归档
  if [ "$(find "${src}" -mindepth 1 -maxdepth 1 -type f | wc -l | tr -d ' ')" = "0" ] && \
     [ "$(find "${src}" -mindepth 1 -maxdepth 1 -type d | wc -l | tr -d ' ')" = "1" ]; then
    src="$(find "${src}" -mindepth 1 -maxdepth 1 -type d | head -1)"
  fi
  (cd "${src}" && list_candidates | while IFS= read -r f; do hash_file "$f"; done) > "${out}"
}

BASELINE="${TMP}/baseline.sha256"
: > "${BASELINE}"
if [ -n "${FROM}" ]; then
  step "从指定基线包提取哈希：${FROM}"
  hash_tar_baseline "${FROM}" "${BASELINE}"
elif [ -f "${BASE}" ]; then
  cp -f "${BASE}" "${BASELINE}"
else
  PREV=$(ls -t dist-deploy/qqbot-patch-*-update.tar.gz 2>/dev/null | head -1 || true)
  if [ -n "${PREV}" ]; then
    step "从上一更新包提取基线：${PREV}"
    hash_tar_baseline "${PREV}" "${BASELINE}"
  else
    step "没有找到基线，本次将包含全部候选文件"
  fi
fi
LC_ALL=C sort -o "${BASELINE}" "${BASELINE}"

# ---------- 差异 ----------
CHANGED="${TMP}/changed.txt"
DELETED="${TMP}/deleted.txt"
comm -23 <(LC_ALL=C sort "${CURRENT}") "${BASELINE}" | cut -d' ' -f1 > "${CHANGED}"
comm -13 <(LC_ALL=C sort "${CURRENT}") "${BASELINE}" | cut -d' ' -f1 > "${DELETED}"
# 删除清单只保留真正被删的文件（内容变更的旧哈希不算删除），且限当前维护范围
grep -E '^(dist/|public/|data/join-times\.json$|CHANGELOG\.md$|README\.md$|deploy/schema\.sql$)' "${DELETED}" | \
  grep -v -E '^public/(cards|greetings|msg-media|mcres-icons)/' | \
  comm -23 <(LC_ALL=C sort) <(LC_ALL=C sort "${CHANGED}") > "${TMP}/delete-filtered.txt" || true

COUNT=$(wc -l < "${CHANGED}" | tr -d ' ')
DELCOUNT=$(wc -l < "${TMP}/delete-filtered.txt" | tr -d ' ')
step "差异：新增/更新 ${COUNT} 个文件，删除 ${DELCOUNT} 个文件"

if [ "${COUNT}" = "0" ] && [ "${DELCOUNT}" = "0" ]; then
  die "没有检测到任何更新文件，未生成更新包"
fi

# ---------- 组装 ----------
while IFS= read -r f; do
  [ -n "$f" ] || continue
  mkdir -p "${STAGE}/$(dirname "$f")"
  cp -f "$f" "${STAGE}/$f"
done < "${CHANGED}"

cp -f "${CHANGED}" "${STAGE}/PATCH_FILES.txt"
if [ "${DELCOUNT}" != "0" ]; then
  cp -f "${TMP}/delete-filtered.txt" "${STAGE}/PATCH_DELETE.txt"
fi
cat > "${STAGE}/PATCH_README.txt" <<EOF
QQBot 增量更新包（只含本次新增/变化的文件）
生成时间：$(date '+%Y-%m-%d %H:%M:%S')
新增/更新：${COUNT} 个文件（见 PATCH_FILES.txt）$([ "${DELCOUNT}" != "0" ] && echo "，需删除：${DELCOUNT} 个（见 PATCH_DELETE.txt）")

部署（在项目根目录执行）：
  tar -xzf ${NAME}.tar.gz -C .
$([ "${DELCOUNT}" != "0" ] && printf '  while IFS= read -r f; do rm -f -- "$f"; done < PATCH_DELETE.txt\n')
然后按平时方式重启服务。
EOF

ARCHIVE="dist-deploy/${NAME}.tar.gz"
step "打包"
tar -czf "${ARCHIVE}" -C "${STAGE}" $(find "${STAGE}" -type f | sed "s#^${STAGE}/##" | LC_ALL=C sort)
ok "生成 ${ARCHIVE}（$(du -h "${ARCHIVE}" | cut -f1)）"

# 保存本轮基线，供下一轮对比
cp -f "${CURRENT}" "${BASE}"
# 只保留最新一个增量包
find dist-deploy -maxdepth 1 -name 'qqbot-patch-*-update.tar.gz' ! -name "${NAME}.tar.gz" -delete

printf '\n本次包含：\n'
sed 's/^/  /' "${CHANGED}"
[ "${DELCOUNT}" != "0" ] && { printf '\n需删除：\n'; sed 's/^/  /' "${TMP}/delete-filtered.txt"; }
printf '\n'

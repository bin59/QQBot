#!/usr/bin/env bash
#=============================================================
# 生成云端更新包（自包含 dist + public + 增量其他文件）并按提交信息 git commit
#
#   在项目根目录运行：
#     bash scripts/package-patch.sh
#     bash scripts/package-patch.sh --msg "fix: 本次更新一句话"
#     bash scripts/package-patch.sh --from dist-deploy/xxx.tar.gz   # 指定对比基线包
#     bash scripts/package-patch.sh --with-data                     # 全量包带上本机业务数据
#
# 关键约束：update 包始终自包含全部 dist 代码模块（含未变化但启动必需的模块，
# 如 dist/db/types/ops.js）与全部 public 非媒体资源，避免线上回滚后缺文件崩溃；
# 打包前对 dist 做 require 闭环校验，缺模块直接报错停止。
# 对比基线：优先 dist-deploy/.patch-base.sha256；没有则从最近一个
# qqbot-patch-*-update.tar.gz 提取文件哈希作为基线。
# 产物：dist-deploy/qqbot-patch-YYYYMMDD-HHMM-update.tar.gz  只含新增/变化文件
#       dist-deploy/qqbot-patch-YYYYMMDD-HHMM-full.tar.gz    完整可部署包
#       dist-deploy/.patch-base.sha256（下一轮的基线）
# 两个包都附带 UPDATE.md（改动清单 + 更新方法）与 COMMIT-MESSAGE.txt。
# 解压：tar -xzf <包> -C /opt/qqbot && systemctl restart qqbot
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
MSG=""
WITH_DATA=0
while [ $# -gt 0 ]; do
  case "$1" in
    --from)      FROM="${2:-}"; [ -f "$FROM" ] || die "基线包不存在：$FROM"; shift 2 ;;
    --msg)       MSG="${2:-}"; [ -n "$MSG" ] || die "--msg 不能为空"; shift 2 ;;
    --with-data) WITH_DATA=1; shift ;;
    *)           die "未知参数：$1" ;;
  esac
done

step "编译 TypeScript 与 Vue 前端"
npm run build
npm run build:vue
ok "dist/ 与 public/app/ 已更新"

STAMP="$(date +%Y%m%d-%H%M)"
NAME="qqbot-patch-${STAMP}"
mkdir -p dist-deploy
BASE="dist-deploy/.patch-base.sha256"
TMP="$(mktemp -d /tmp/qqbot-patch-XXXXXX)"
STAGE="${TMP}/stage"
FULL="${TMP}/full"
mkdir -p "${STAGE}" "${FULL}"
trap 'rm -rf "${TMP}"' EXIT

# ---------- 候选文件（排除用户媒体素材与含密钥文件） ----------
list_candidates() {
  (
    [ -d dist ] && find dist -type f -print
    [ -d public ] && find public -type f \
      ! -path 'public/cards/*' \
      ! -path 'public/greetings/*' \
      ! -path 'public/msg-media/*' \
      ! -path 'public/mcres-icons/*' \
      ! -path 'public/avatars/*' \
      -print
    for f in .env.example CHANGELOG.md README.md package.json package-lock.json \
             deploy/schema.sql deploy/deploy.sh deploy/deploy.env.example \
             deploy/Caddyfile.example deploy/export-local-data.sh deploy/qqbot.service; do
      [ -f "$f" ] && printf '%s\n' "$f"
    done
    [ -d deploy/migrations ] && find deploy/migrations -type f -print || true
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
grep -E '^(dist/|public/|CHANGELOG\.md$|README\.md$|deploy/schema\.sql$)' "${DELETED}" | \
  grep -v -E '^public/(cards|greetings|msg-media|mcres-icons)/' | \
  comm -23 <(LC_ALL=C sort) <(LC_ALL=C sort "${CHANGED}") > "${TMP}/delete-filtered.txt" || true

COUNT=$(wc -l < "${CHANGED}" | tr -d ' ')
DELCOUNT=$(wc -l < "${TMP}/delete-filtered.txt" | tr -d ' ')
step "差异：新增/更新 ${COUNT} 个文件，删除 ${DELCOUNT} 个文件"

# ---------- 自包含保障：把全部 dist 代码与 public 非媒体资源并入更新包 ----------
# 线上回滚后可能缺少本地未变化的文件（如 dist/db/types/ops.js），
# 但 dist/db/types.js 会 require 它，所以不能只按哈希差打增量。
(cd "${ROOT_DIR}" && list_candidates | grep -E '^(dist/|public/)' | LC_ALL=C sort -u) > "${TMP}/self-contained.txt"
cat "${CHANGED}" "${TMP}/self-contained.txt" | LC_ALL=C sort -u > "${TMP}/changed-merge.txt"
mv "${TMP}/changed-merge.txt" "${CHANGED}"
COUNT=$(wc -l < "${CHANGED}" | tr -d ' ')
step "自包含补齐后：更新包共 ${COUNT} 个文件（全部 dist + public 非媒体资源）"

# ---------- require 闭环校验 ----------
PY_BIN="python3"
command -v "${PY_BIN}" >/dev/null 2>&1 || PY_BIN="python"
"${PY_BIN}" - "${ROOT_DIR}" <<'PY'
import pathlib, re, sys
root = pathlib.Path(sys.argv[1]) / 'dist'
missing = []
for f in root.rglob('*.js'):
    src = f.read_text(encoding='utf-8', errors='ignore')
    for m in re.finditer(r'require\(["\'](\.[^"\']+)["\']\)', src):
        target = (f.parent / m.group(1)).resolve()
        cands = [target, pathlib.Path(str(target) + '.js'), target / 'index.js']
        if not any(c.exists() and c.is_file() for c in cands):
            missing.append((f.relative_to(root).as_posix(), m.group(1)))
if missing:
    print('dist require 闭环校验失败：', missing[:10], file=sys.stderr)
    sys.exit(1)
print('dist require 闭环校验通过')
PY
ok "dist 模块无缺失"

if [ "${COUNT}" = "0" ] && [ "${DELCOUNT}" = "0" ]; then
  die "没有检测到任何更新文件，未生成更新包"
fi

# ---------- 提交信息 ----------
default_commit_message() {
  local section version first title kind body
  version=$(sed -n 's/^## \([0-9][0-9.]*\).*/\1/p' CHANGELOG.md | head -1 || true)
  section=$(awk '/^## [0-9]/{ if (found) exit; found=1; next } found{ print }' CHANGELOG.md)
  first=$(printf '%s\n' "$section" | grep -m1 '^- ' | sed 's/^- //' || true)
  title=$(printf '%s' "$first" | sed 's/^\*\*\([^*]*\)\*\*.*/\1/')
  [ -n "$title" ] || title="更新至 ${version}"
  case "$first" in
    *修复*|*修正*|*排查*) kind=fix ;;
    *新增*|*支持*|*加入*) kind=feat ;;
    *) kind=chore ;;
  esac
  body=$(printf '%s\n' "$section" | grep '^- ' | sed 's/^- /- /' | tr '\n' ' ' | sed 's/  */ /g; s/ *$//')
  if [ -n "$body" ]; then
    printf '%s: %s（%s） - %s\n' "$kind" "$title" "$version" "$body"
  else
    printf '%s: %s（%s）\n' "$kind" "$title" "$version"
  fi
}

if [ -z "${MSG}" ]; then
  MSG="$(default_commit_message)"
fi
step "提交信息：${MSG}"

# CHANGELOG 最新一节作为 UPDATE.md 的「本次更新」摘要
SECTION=$(awk '/^## [0-9]/{ if (found) exit; found=1; next } found{ print }' CHANGELOG.md)

{
  printf '# QQBot 云端更新包（%s）\n\n' "${STAMP}"
  printf -- '- 自包含更新包：包含全部 dist 代码模块与 public 非媒体资源（含 dist/db/types/ops.js / ops.js.map），不依赖线上既有文件\n'
  printf -- '- 改动文件：%s 个\n' "${COUNT}"
  printf -- '- 提交信息（COMMIT-MESSAGE.txt）：`%s`\n\n' "${MSG}"
  printf '## 文件清单\n'
  while IFS= read -r f; do [ -n "$f" ] && printf -- '- `%s`\n' "$f"; done < "${CHANGED}"
  if [ "${DELCOUNT}" != "0" ]; then
    printf '\n## 需删除的文件\n'
    while IFS= read -r f; do [ -n "$f" ] && printf -- '- `%s`\n' "$f"; done < "${TMP}/delete-filtered.txt"
  fi
  printf '\n## 更新方法\n\n```bash\n'
  printf 'tar -xzf %s-update.tar.gz -C /opt/qqbot\n' "${NAME}"
  if [ "${DELCOUNT}" != "0" ]; then
    printf 'while IFS= read -r f; do rm -f -- "/opt/qqbot/$f"; done < /opt/qqbot/PATCH_DELETE.txt\n'
  fi
  printf 'systemctl restart qqbot\n```\n\n## 本次更新\n\n%s\n' "${SECTION}"
} > "${TMP}/UPDATE.md"
printf '%s\n' "${MSG}" > "${TMP}/COMMIT-MESSAGE.txt"

# ---------- 组装增量包 ----------
while IFS= read -r f; do
  [ -n "$f" ] || continue
  mkdir -p "${STAGE}/$(dirname "$f")"
  cp -f "$f" "${STAGE}/$f"
done < "${CHANGED}"

cp -f "${CHANGED}" "${STAGE}/PATCH_FILES.txt"
cp -f "${TMP}/UPDATE.md" "${STAGE}/UPDATE.md"
cp -f "${TMP}/COMMIT-MESSAGE.txt" "${STAGE}/COMMIT-MESSAGE.txt"
if [ "${DELCOUNT}" != "0" ]; then
  cp -f "${TMP}/delete-filtered.txt" "${STAGE}/PATCH_DELETE.txt"
fi
cat > "${STAGE}/PATCH_README.txt" <<EOF
QQBot 自包含更新包（全部 dist + public 非媒体资源 + 其他新增/变化文件）
生成时间：$(date '+%Y-%m-%d %H:%M:%S')
文件总数：${COUNT} 个（见 PATCH_FILES.txt）$([ "${DELCOUNT}" != "0" ] && echo "，需删除：${DELCOUNT} 个（见 PATCH_DELETE.txt）")

部署（在项目根目录执行）：
  tar -xzf ${NAME}-update.tar.gz -C .
$([ "${DELCOUNT}" != "0" ] && printf '  while IFS= read -r f; do rm -f -- "$f"; done < PATCH_DELETE.txt\n')
然后按平时方式重启服务。
EOF

ARCHIVE_UPDATE="dist-deploy/${NAME}-update.tar.gz"
step "打包增量包"
tar -czf "${ARCHIVE_UPDATE}" -C "${STAGE}" $(find "${STAGE}" -type f | sed "s#^${STAGE}/##" | LC_ALL=C sort)
ok "生成 ${ARCHIVE_UPDATE}（$(du -h "${ARCHIVE_UPDATE}" | cut -f1)）"

# ---------- 组装全量包 ----------
if [ "${WITH_DATA}" = "1" ]; then
  step "导出本机数据"
  node scripts/sync-db.mjs --full --no-use \
    --exclude logs,messages,events,command_usage,ai_logs,settings \
    --out deploy/data.sql
  ok "deploy/data.sql 已生成（业务表，可重复导入）"
fi

cp -a dist "${FULL}/"
[ -d public ] && cp -a public "${FULL}/"
cp -f package.json "${FULL}/"
[ -f package-lock.json ] && cp -f package-lock.json "${FULL}/"
cp -f README.md "${FULL}/" 2>/dev/null || true
cp -f CHANGELOG.md "${FULL}/" 2>/dev/null || true
cp -f .env.example "${FULL}/" 2>/dev/null || true
[ -d data ] && cp -a data "${FULL}/" 2>/dev/null || true
mkdir -p "${FULL}/deploy"
for f in deploy/*; do
  [ -f "$f" ] || continue
  case "$(basename "$f")" in
    deploy.env|data.sql) continue ;;
  esac
  cp -f "$f" "${FULL}/deploy/"
done
[ -f deploy/data.sql ] && cp -f deploy/data.sql "${FULL}/deploy/"
[ -d deploy/migrations ] && cp -a deploy/migrations "${FULL}/deploy/"
chmod +x "${FULL}"/deploy/*.sh 2>/dev/null || true
cp -f "${TMP}/UPDATE.md" "${FULL}/UPDATE.md"
cp -f "${TMP}/COMMIT-MESSAGE.txt" "${FULL}/COMMIT-MESSAGE.txt"

ARCHIVE_FULL="dist-deploy/${NAME}-full.tar.gz"
step "打全量包"
tar -czf "${ARCHIVE_FULL}" -C "${FULL}" $(find "${FULL}" -type f | sed "s#^${FULL}/##" | LC_ALL=C sort)
ok "生成 ${ARCHIVE_FULL}（$(du -h "${ARCHIVE_FULL}" | cut -f1)）"

# 保存本轮基线，供下一轮对比
cp -f "${CURRENT}" "${BASE}"
# 只保留最新一组增量/全量包
find dist-deploy -maxdepth 1 -name 'qqbot-patch-*-update.tar.gz' ! -name "${NAME}-update.tar.gz" -delete
find dist-deploy -maxdepth 1 -name 'qqbot-patch-*-full.tar.gz' ! -name "${NAME}-full.tar.gz" -delete

# ---------- git commit ----------
step "提交代码"
git add -A
if git diff --cached --quiet; then
  ok "没有待提交的改动，跳过 commit"
else
  git commit -m "${MSG}"
  ok "已提交：$(git rev-parse --short HEAD)"
fi

printf '\n本次包含：\n'
sed 's/^/  /' "${CHANGED}"
[ "${DELCOUNT}" != "0" ] && { printf '\n需删除：\n'; sed 's/^/  /' "${TMP}/delete-filtered.txt"; }
printf '\n'

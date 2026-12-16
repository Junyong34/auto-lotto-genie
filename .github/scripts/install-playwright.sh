#!/usr/bin/env bash
# Playwright Chromium과 시스템 의존성을 설치한다.
set -euo pipefail

SOURCES_DIR="${APT_SOURCES_DIR:-/etc/apt/sources.list.d}"
MAX_ATTEMPTS=3
WAIT_SECONDS="${INSTALL_WAIT_SECONDS:-30}"

# 러너에 기본 등록된 Microsoft 저장소는 Chromium 의존성 설치에 쓰이지 않지만,
# 이 저장소가 403을 반환하면 apt-get update 전체가 실패하므로 비활성화한다.
# (apt는 .disabled 확장자를 읽지 않는다)
for file in "$SOURCES_DIR"/*.list "$SOURCES_DIR"/*.sources; do
  if [[ -f "$file" ]] && grep -q 'packages\.microsoft\.com' "$file"; then
    echo "apt 저장소 비활성화: $file"
    sudo mv "$file" "$file.disabled"
  fi
done

for ((attempt = 1; attempt <= MAX_ATTEMPTS; attempt++)); do
  if npx playwright install --with-deps chromium; then
    exit 0
  fi
  echo "::warning::Playwright 설치 실패 (${attempt}/${MAX_ATTEMPTS})"
  if ((attempt < MAX_ATTEMPTS)); then
    sleep $((WAIT_SECONDS * attempt))
  fi
done

echo "::error::Playwright 설치가 ${MAX_ATTEMPTS}회 모두 실패했습니다."
exit 1

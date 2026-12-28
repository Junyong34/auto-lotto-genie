import { writeFileSync } from 'node:fs';
import dayjs from 'dayjs';
import type { Page } from 'playwright';
import { SiteMaintenanceError } from './maintenance';

export async function captureErrorScreenshot(
  page: Page,
  step: string,
): Promise<void> {
  const timestamp = dayjs().format('YYYYMMDD-HHmmss');
  const path = `./src/screens-images/errors/${step}-error-${timestamp}.png`;
  try {
    await page.screenshot({ path, fullPage: true, timeout: 3_000 });
    console.log(`[${step}] 오류 화면 저장: ${path}`);
  } catch (error) {
    console.warn(`[${step}] 오류 화면 캡처 실패:`, error);
  }
}

export async function reportFailure(
  step: string,
  error: unknown,
  notify: (message: string) => Promise<void>,
): Promise<void> {
  const message = error instanceof Error ? error.message : String(error);
  const file = process.env.LOTTO_FAILURE_FILE;
  if (!file) {
    await notify(`[${step}] ${message}`);
    return;
  }

  // Actions에서는 재시도 중 알림을 보내지 않고 마지막 실패 사유만 전달한다.
  // Playwright 호출 로그에는 입력값이 포함될 수 있어 원문을 전달하지 않는다.
  let reason = '오류가 발생했습니다.';
  if (error instanceof SiteMaintenanceError) {
    reason = '동행복권 사이트 점검 중입니다.';
  } else if (error instanceof Error && error.name === 'TimeoutError') {
    reason = '대기 시간을 초과했습니다.';
  } else if (message.startsWith('예치금이 부족합니다')) {
    reason = '예치금이 부족합니다.';
  }
  writeFileSync(file, `[${step}] ${reason}`);
}

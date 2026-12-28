import dayjs from 'dayjs';
import type { Page } from 'playwright';
import { assertNotUnderMaintenance } from './maintenance';

const LOGIN_TIMEOUT = 30_000;

export async function login(
  page: Page,
  credentials: { USER_ID: string; USER_PW: string },
  debugMode: boolean,
): Promise<void> {
  await page.goto('https://dhlottery.co.kr/login', {
    waitUntil: 'domcontentloaded',
    timeout: LOGIN_TIMEOUT,
  });
  assertNotUnderMaintenance(await page.title());

  const id = page.locator('[placeholder="아이디"]');
  const password = page.locator('[placeholder="비밀번호"]');
  const submit = page.locator('form[name="loginForm"] #btnLogin');
  await Promise.all(
    [id, password, submit].map((element) =>
      element.waitFor({ state: 'visible', timeout: LOGIN_TIMEOUT }),
    ),
  );

  // 폰트나 이미지 로딩이 늦어도 디버그 캡처 때문에 로그인을 중단하지 않는다.
  if (debugMode) {
    try {
      await page.screenshot({
        path: `./src/screens-images/debug/login-debug-${dayjs().format('YYYYMMDD-HHmmss')}.png`,
        fullPage: true,
        timeout: 3_000,
      });
    } catch (error) {
      console.warn('로그인 화면 캡처 실패:', error);
    }
  }

  await id.fill(credentials.USER_ID);
  await password.fill(credentials.USER_PW);
  await submit.click({ timeout: LOGIN_TIMEOUT });
}

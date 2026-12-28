import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { chromium, errors } from 'playwright';
import { reportFailure } from '../playwright/failure';
import { login } from '../playwright/login';
import { SiteMaintenanceError } from '../playwright/maintenance';

const credentials = { USER_ID: 'test', USER_PW: 'dummy' };

test('이미지가 로딩 중이어도 뒤늦게 표시되는 폼을 기다려 한 번만 로그인한다', async (t) => {
  const browser = await chromium.launch({
    executablePath: process.env.TEST_CHROMIUM_PATH,
  });
  t.after(() => browser.close());
  const page = await browser.newPage({ offline: true });
  page.setDefaultTimeout(1_000);
  await page.route('**/*', async (route) => {
    if (route.request().resourceType() === 'image') return;
    await route.fulfill({
      contentType: 'text/html; charset=utf-8',
      body: `<img src="/slow.png">
        <form name="loginForm" hidden>
          <input placeholder="아이디">
          <input placeholder="비밀번호" type="password">
          <button type="button" id="btnLogin" onclick="this.textContent += '!'">로그인</button>
        </form>
        <script>setTimeout(() => document.forms[0].hidden = false, 300)</script>`,
    });
  });

  const screenshot = t.mock.method(page, 'screenshot', async () => {
    throw new errors.TimeoutError('캡처 시간 초과');
  });
  const warning = t.mock.method(console, 'warn', () => {});
  await login(page, credentials, true);
  assert.equal(screenshot.mock.callCount(), 1);
  assert.equal(warning.mock.callCount(), 1);
  assert.equal(await page.getByPlaceholder('아이디').inputValue(), 'test');
  assert.equal(await page.getByPlaceholder('비밀번호').inputValue(), 'dummy');
  assert.equal(await page.locator('#btnLogin').textContent(), '로그인!');

  await page.route('**/login', (route) =>
    route.fulfill({
      contentType: 'text/html; charset=utf-8',
      body: '<title>시스템 점검 페이지</title>',
    }),
  );
  await assert.rejects(login(page, credentials, false), SiteMaintenanceError);
});

test('Actions 재시도 중에는 마지막 실패 사유만 남기고 로컬에서는 한 번 알린다', async (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'lotto-test-'));
  const file = join(dir, 'failure.txt');
  const previous = process.env.LOTTO_FAILURE_FILE;
  t.after(() => {
    if (previous === undefined) delete process.env.LOTTO_FAILURE_FILE;
    else process.env.LOTTO_FAILURE_FILE = previous;
    rmSync(dir, { recursive: true });
  });

  const alerts: string[] = [];
  const notify = async (message: string) => {
    alerts.push(message);
  };
  process.env.LOTTO_FAILURE_FILE = file;
  await reportFailure('로그인', new SiteMaintenanceError('점검'), notify);
  assert.match(readFileSync(file, 'utf8'), /점검/);
  await reportFailure('로그인', new errors.TimeoutError('비공개 입력값'), notify);
  assert.equal(readFileSync(file, 'utf8'), '[로그인] 대기 시간을 초과했습니다.');
  assert.equal(alerts.length, 0);

  delete process.env.LOTTO_FAILURE_FILE;
  await reportFailure('로그인', new Error('실패'), notify);
  assert.deepEqual(alerts, ['[로그인] 실패']);
});

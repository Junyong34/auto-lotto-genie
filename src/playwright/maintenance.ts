// 동행복권 사이트 점검으로 진행할 수 없을 때 발생하는 오류
export class SiteMaintenanceError extends Error {
  constructor(pageTitle: string) {
    super(
      `🛠️ 동행복권 사이트 점검 중입니다. 점검이 끝난 뒤 다시 실행해주세요. (페이지 제목: ${pageTitle})`,
    );
    this.name = 'SiteMaintenanceError';
  }
}

// 점검 페이지 제목 예시: "시스템 점검 페이지"
export function assertNotUnderMaintenance(pageTitle: string): void {
  if (pageTitle.includes('점검')) {
    throw new SiteMaintenanceError(pageTitle);
  }
}

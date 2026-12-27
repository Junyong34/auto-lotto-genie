// 로또 번호 추천 시스템 (TypeScript)
//
// 어떤 조합이든 1등 확률은 1/8,145,060으로 같고, 과거 출현 빈도로는 예측할 수 없다.
// 그래서 당첨 확률 대신 실제로 바꿀 수 있는 두 가지만 최적화한다.
//   1. 5장의 번호를 겹치지 않게 나눠 "1장 이상 당첨"될 확률을 높인다.
//   2. 사람들이 덜 고르는 번호를 써서 1~3등 당첨금을 나눠 갖는 인원을 줄인다.
import { randomInt } from 'crypto';

interface LottoCombination {
  numbers: number[];
  // 평균적인 조합을 1로 본 예상 구매량 배율 (낮을수록 당첨금을 덜 나눈다)
  popularity: number;
}

const MAX_NUMBER = 45;
const NUMBERS_PER_TICKET = 6;
const TICKET_COUNT = 5;
const CANDIDATE_COUNT = 5000;
const SELECTION_RATIO = 0.01;

// 로또 용지는 한 줄에 번호가 7개씩 배치된다.
const SLIP_COLUMNS = 7;
const BIRTHDAY_MAX = 31;

// 번호별 인기도(로그 배율, 평균 0). 인덱스 0이 1번이며 음수일수록 덜 팔린다.
// 800~1255회차의 판매액 대비 3~5등 당첨자 수를 회귀해 추정한 값이다.
// prettier-ignore
const NUMBER_POPULARITY = [
  -0.003,  0.009,  0.047,  0.056,  0.013,  0.011,  0.079,
   0.003,  0.033,  0.030,  0.048,  0.054,  0.031, -0.012,
  -0.030, -0.001,  0.048,  0.019,  0.014,  0.009, -0.012,
  -0.034, -0.023,  0.018,  0.029, -0.026,  0.017, -0.016,
  -0.074, -0.029, -0.007, -0.026,  0.025,  0.013, -0.028,
  -0.061, -0.016, -0.001,  0.002, -0.014, -0.032, -0.022,
  -0.054, -0.044, -0.043,
];

export default class LottoAnalyzer {
  // 겹치지 않는 5개 조합 추천
  public recommendCombinations(): LottoCombination[] {
    const candidates: { tickets: number[][]; popularity: number }[] = [];

    while (candidates.length < CANDIDATE_COUNT) {
      const tickets = this.drawDisjointTickets();
      if (tickets.some((ticket) => this.isPopularPattern(ticket))) continue;

      const total = tickets.reduce(
        (sum, ticket) => sum + this.calculatePopularity(ticket),
        0,
      );
      candidates.push({ tickets, popularity: total / TICKET_COUNT });
    }

    // 최저값 하나로 고정하지 않고 하위 1% 안에서 무작위로 골라 매주 번호가 달라지게 한다.
    candidates.sort((a, b) => a.popularity - b.popularity);
    const { tickets } =
      candidates[randomInt(Math.ceil(CANDIDATE_COUNT * SELECTION_RATIO))];

    return tickets.map((numbers) => ({
      numbers,
      popularity: this.calculatePopularity(numbers),
    }));
  }

  // 추천 조합 출력
  public printRecommendations(): number[][] {
    const combinations = this.recommendCombinations();

    console.log(`\n=== 추천 로또 번호 ${TICKET_COUNT}개 조합 ===`);
    combinations.forEach(({ numbers, popularity }, index) => {
      console.log(
        `${index + 1}번째: [${numbers.join(
          ', ',
        )}] (예상 인기도: ${popularity.toFixed(2)}배)`,
      );
    });

    console.log('\n최종 추천 결과:');
    const result = combinations.map(({ numbers }) => numbers);
    console.log(JSON.stringify(result));
    return result;
  }

  // 서로 다른 번호 30개를 무작위로 뽑아 6개씩 5장으로 나눈다.
  private drawDisjointTickets(): number[][] {
    const pool = Array.from({ length: MAX_NUMBER }, (_, i) => i + 1);

    for (let i = 0; i < TICKET_COUNT * NUMBERS_PER_TICKET; i++) {
      const j = randomInt(i, MAX_NUMBER);
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }

    return Array.from({ length: TICKET_COUNT }, (_, i) =>
      pool
        .slice(i * NUMBERS_PER_TICKET, (i + 1) * NUMBERS_PER_TICKET)
        .sort((a, b) => a - b),
    );
  }

  private calculatePopularity(ticket: number[]): number {
    return Math.exp(
      ticket.reduce((sum, num) => sum + NUMBER_POPULARITY[num - 1], 0),
    );
  }

  // 구매가 몰리기 쉬운 조합인지 확인한다.
  private isPopularPattern(ticket: number[]): boolean {
    const isBirthdayOnly = ticket.every((num) => num <= BIRTHDAY_MAX);

    const rows = new Set(ticket.map((num) => Math.ceil(num / SLIP_COLUMNS)));
    const columns = new Set(ticket.map((num) => num % SLIP_COLUMNS));
    const isClusteredOnSlip = rows.size <= 2 || columns.size <= 2;

    return isBirthdayOnly || isClusteredOnSlip || this.hasArithmeticRun(ticket);
  }

  // 간격이 일정한 번호가 4개 이상인지 확인한다. (연속 번호, 용지의 세로줄·대각선 포함)
  private hasArithmeticRun(ticket: number[]): boolean {
    const numbers = new Set(ticket);

    return ticket.some((start) =>
      ticket.some((next) => {
        const step = next - start;
        return (
          step > 0 &&
          numbers.has(start + step * 2) &&
          numbers.has(start + step * 3)
        );
      }),
    );
  }
}

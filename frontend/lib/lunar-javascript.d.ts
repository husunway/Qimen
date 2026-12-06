// lunar-javascript 没有自带类型；这里只声明 lib/engine.ts 用到的部分
declare module "lunar-javascript" {
  export interface JieQi {
    getName(): string;
    getSolar(): Solar;
  }
  export interface Lunar {
    getYearInGanZhi(): string;
    getYearInGanZhiExact(): string;
    getMonthInGanZhiExact(): string;
    getDayInGanZhi(): string;
    getDayInGanZhiExact(): string;
    getDayInGanZhiExact2(): string;
    getTimeInGanZhi(): string;
    getYearZhi(): string;
    getMonth(): number;
    getDay(): number;
    getMonthInChinese(): string;
    getDayInChinese(): string;
    getPrevJieQi(wholeDay?: boolean): JieQi;
    getNextJieQi(wholeDay?: boolean): JieQi;
  }
  export interface Solar {
    getYear(): number;
    getMonth(): number;
    getDay(): number;
    getLunar(): Lunar;
    next(days: number): Solar;
    toYmdHms(): string;
  }
  const lunar: {
    Solar: {
      fromYmd(y: number, m: number, d: number): Solar;
      fromYmdHms(y: number, m: number, d: number, h: number, mi: number, s: number): Solar;
    };
  };
  export default lunar;
}

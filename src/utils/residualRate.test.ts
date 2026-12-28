import { describe, expect, it } from "vitest";
import {
  INITIAL_RESIDUAL_RATE,
  MIN_RESIDUAL_RATE,
  buildResidualByYearArray,
  interpolateResidualRate,
  validateDepreciationRates,
} from "./residualRate";

describe("residualRate 残值率计算", () => {
  const depreciationRate3 = 0.5; // 3 年折旧 50%
  const depreciationRate5 = 0.6; // 5 年折旧 60%
  const depreciationRate8 = 0.8; // 8 年折旧 80%

  it("0 年残值率应为 95%", () => {
    expect(
      interpolateResidualRate(0, depreciationRate3, depreciationRate5, depreciationRate8)
    ).toBe(0.95);
  });

  it("3 年残值率应为 50%", () => {
    expect(
      interpolateResidualRate(3, depreciationRate3, depreciationRate5, depreciationRate8)
    ).toBe(0.5);
  });

  it("5 年残值率应为 40%", () => {
    expect(
      interpolateResidualRate(5, depreciationRate3, depreciationRate5, depreciationRate8)
    ).toBe(0.4);
  });

  it("8 年残值率应为 20%", () => {
    expect(
      interpolateResidualRate(8, depreciationRate3, depreciationRate5, depreciationRate8)
    ).toBeCloseTo(0.2, 10);
  });

  it("10 年残值率应衰减到约 17%", () => {
    const rate10 = interpolateResidualRate(
      10,
      depreciationRate3,
      depreciationRate5,
      depreciationRate8
    );
    // 8 年残值率 20% - 2 年 × 1.5% = 17%
    expect(rate10).toBeCloseTo(0.17, 2);
  });

  it("12 年残值率应衰减到约 14%", () => {
    const rate12 = interpolateResidualRate(
      12,
      depreciationRate3,
      depreciationRate5,
      depreciationRate8
    );
    // 8 年残值率 20% - 4 年 × 1.5% = 14%
    expect(rate12).toBeCloseTo(0.14, 2);
  });

  it("15 年残值率应衰减到约 9.5%", () => {
    const rate15 = interpolateResidualRate(
      15,
      depreciationRate3,
      depreciationRate5,
      depreciationRate8
    );
    // 8 年残值率 20% - 7 年 × 1.5% = 9.5%
    expect(rate15).toBeCloseTo(0.095, 2);
  });

  it("20 年残值率应衰减到最低 3%（报废价格）", () => {
    const rate20 = interpolateResidualRate(
      20,
      depreciationRate3,
      depreciationRate5,
      depreciationRate8
    );
    expect(rate20).toBe(MIN_RESIDUAL_RATE);
  });

  it("25 年残值率应保持最低 3%（报废价格）", () => {
    const rate25 = interpolateResidualRate(
      25,
      depreciationRate3,
      depreciationRate5,
      depreciationRate8
    );
    expect(rate25).toBe(MIN_RESIDUAL_RATE);
  });

  it("残值率应随年份单调递减", () => {
    const rates: number[] = [];
    for (let year = 0; year <= 30; year++) {
      rates.push(
        interpolateResidualRate(
          year,
          depreciationRate3,
          depreciationRate5,
          depreciationRate8
        )
      );
    }
    for (let i = 1; i < rates.length; i++) {
      expect(rates[i]).toBeLessThanOrEqual(rates[i - 1]!);
    }
  });

  it("残值率应始终大于等于最低残值率", () => {
    for (let year = 0; year <= 50; year++) {
      const rate = interpolateResidualRate(
        year,
        depreciationRate3,
        depreciationRate5,
        depreciationRate8
      );
      expect(rate).toBeGreaterThanOrEqual(MIN_RESIDUAL_RATE);
    }
  });

  it("3 年折旧率低于 0.05 时，前 3 年残值不应超过 95%", () => {
    expect(interpolateResidualRate(0, 0.02, 0.6, 0.8)).toBe(INITIAL_RESIDUAL_RATE);
    expect(interpolateResidualRate(1, 0.02, 0.6, 0.8)).toBe(INITIAL_RESIDUAL_RATE);
    expect(interpolateResidualRate(3, 0.02, 0.6, 0.8)).toBe(INITIAL_RESIDUAL_RATE);
  });

  it("8 年折旧率过高时，残值不应跌破 3% 后反弹", () => {
    const rate8 = interpolateResidualRate(8, 0.5, 0.6, 0.99);
    const rate9 = interpolateResidualRate(9, 0.5, 0.6, 0.99);
    expect(rate8).toBeCloseTo(MIN_RESIDUAL_RATE, 10);
    expect(rate9).toBeCloseTo(MIN_RESIDUAL_RATE, 10);
    expect(rate9).toBeLessThanOrEqual(rate8);
  });

  it("折旧率倒挂时，插值结果仍保持单调不增", () => {
    const rates = [0, 1, 2, 3, 4, 5, 6, 7, 8].map((year) =>
      interpolateResidualRate(year, 0.7, 0.5, 0.8)
    );
    for (let i = 1; i < rates.length; i++) {
      expect(rates[i]).toBeLessThanOrEqual(rates[i - 1]!);
    }
  });
});

describe("validateDepreciationRates 折旧率校验", () => {
  it("合法的单调折旧率应通过", () => {
    expect(validateDepreciationRates(0.5, 0.6, 0.8)).toBeNull();
  });

  it("超出 0–1 范围应报错", () => {
    expect(validateDepreciationRates(-0.1, 0.6, 0.8)).not.toBeNull();
    expect(validateDepreciationRates(0.5, 0.6, 1.1)).not.toBeNull();
  });

  it("3 年折旧率低于 0.05 应报错", () => {
    expect(validateDepreciationRates(0.02, 0.6, 0.8)).not.toBeNull();
  });

  it("折旧率须满足 3 年 ≤ 5 年 ≤ 8 年", () => {
    expect(validateDepreciationRates(0.6, 0.5, 0.8)).not.toBeNull();
    expect(validateDepreciationRates(0.5, 0.85, 0.8)).not.toBeNull();
  });

  it("8 年折旧率高于 0.97 应报错", () => {
    expect(validateDepreciationRates(0.5, 0.6, 0.99)).not.toBeNull();
  });
});

describe("buildResidualByYearArray 逐年总残值", () => {
  const price = 100000;
  const depreciationRate3 = 0.5;
  const depreciationRate5 = 0.6;
  const depreciationRate8 = 0.8;

  it("无选配时各年残值应为车价 × 当年残值率", () => {
    const arr = buildResidualByYearArray(
      price,
      depreciationRate3,
      depreciationRate5,
      depreciationRate8,
      5,
      0,
      0.2
    );
    expect(arr).toHaveLength(6);
    expect(arr[0]).toBeCloseTo(price * 0.95, 6);
    expect(arr[3]).toBeCloseTo(price * 0.5, 6);
    expect(arr[5]).toBeCloseTo(price * 0.4, 6);
  });

  it("选配购车当年按原值计入，分析期末按选配残值率计入", () => {
    const optionCost = 20000;
    const optionResidualRate = 0.2;
    const arr = buildResidualByYearArray(
      price,
      depreciationRate3,
      depreciationRate5,
      depreciationRate8,
      5,
      optionCost,
      optionResidualRate
    );

    // 第 0 年：车辆 95% + 选配原值
    expect(arr[0]).toBeCloseTo(price * 0.95 + optionCost, 6);
    // 第 5 年：车辆 40% + 选配 20%
    expect(arr[5]).toBeCloseTo(price * 0.4 + optionCost * optionResidualRate, 6);
    // 选配第 0 年价值 = 选配原价（不再随分析年数变化）
    expect(arr[0]! - price * 0.95).toBeCloseTo(optionCost, 6);
    expect(arr[5]! - price * 0.4).toBeCloseTo(optionCost * optionResidualRate, 6);
  });

  it("选配第 0 年残值不应随分析年数变化", () => {
    const optionCost = 20000;
    const optionResidualRate = 0.2;
    for (const analysisYears of [1, 3, 5, 8]) {
      const arr = buildResidualByYearArray(
        price,
        depreciationRate3,
        depreciationRate5,
        depreciationRate8,
        analysisYears,
        optionCost,
        optionResidualRate
      );
      expect(arr[0]! - price * 0.95).toBeCloseTo(optionCost, 6);
    }
  });

  it("总残值应随年份单调不增", () => {
    const arr = buildResidualByYearArray(
      price,
      depreciationRate3,
      depreciationRate5,
      depreciationRate8,
      8,
      20000,
      0.2
    );
    for (let i = 1; i < arr.length; i++) {
      expect(arr[i]).toBeLessThanOrEqual(arr[i - 1]!);
    }
  });
});

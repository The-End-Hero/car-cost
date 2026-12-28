/**
 * 车辆残值率曲线计算
 * 已知点：(0, 0.95) 即购车后马上当二手卖约 95%，(3, 1-r3), (5, 1-r5), (8, 1-r8)
 * 8 年后继续衰减，最低不低于 MIN_RESIDUAL_RATE（约报废价格）
 */
import { add, divide, max, min, multiply, subtract } from "mathjs";

/** 购车后立即卖出的残值率（新车落地按 95% 计） */
export const INITIAL_RESIDUAL_RATE = 0.95;
/** 最低残值率（约等于报废价格） */
export const MIN_RESIDUAL_RATE = 0.03;
/** 8 年后每年残值衰减率 */
export const POST_8_DECAY_RATE = 0.015;
/** 3 年折旧率下限（新车落地残值按 95% 计） */
export const MIN_DEPRECIATION_RATE_3 = 0.05;
/** 8 年折旧率上限（残值率最低 3%） */
export const MAX_DEPRECIATION_RATE_8 = 0.97;

function clampResidualRate(rate: number): number {
  return max(
    MIN_RESIDUAL_RATE,
    min(INITIAL_RESIDUAL_RATE, rate)
  ) as number;
}

/**
 * 校验 3/5/8 年折旧率是否合法且单调。
 * @returns 错误提示；合法时返回 null
 */
export function validateDepreciationRates(
  depreciationRate3: number,
  depreciationRate5: number,
  depreciationRate8: number
): string | null {
  const rates = [depreciationRate3, depreciationRate5, depreciationRate8];
  if (rates.some((rate) => !Number.isFinite(rate) || rate < 0 || rate > 1)) {
    return "折旧率须在 0–1 之间";
  }
  if (depreciationRate3 < MIN_DEPRECIATION_RATE_3) {
    return "3 年折旧率不能低于 0.05（新车落地残值按 95% 计）";
  }
  if (
    depreciationRate3 > depreciationRate5 ||
    depreciationRate5 > depreciationRate8
  ) {
    return "折旧率须满足：3 年 ≤ 5 年 ≤ 8 年";
  }
  if (depreciationRate8 > MAX_DEPRECIATION_RATE_8) {
    return "8 年折旧率不能高于 0.97（残值率最低 3%）";
  }
  return null;
}

/**
 * 根据 3/5/8 年折旧率做分段线性插值，得到指定年份末的车辆残值率（0~1）
 * 同时对越界/倒挂输入做防御，保证结果单调不增。
 */
export function interpolateResidualRate(
  year: number,
  depreciationRate3: number,
  depreciationRate5: number,
  depreciationRate8: number
): number {
  const r3 = clampResidualRate(subtract(1, depreciationRate3) as number);
  const r5 = min(
    r3,
    clampResidualRate(subtract(1, depreciationRate5) as number)
  ) as number;
  const r8 = min(
    r5,
    clampResidualRate(subtract(1, depreciationRate8) as number)
  ) as number;

  if (year <= 0) return INITIAL_RESIDUAL_RATE;
  if (year <= 3) {
    return add(
      INITIAL_RESIDUAL_RATE,
      multiply(
        divide(
          subtract(r3, INITIAL_RESIDUAL_RATE) as number,
          3
        ),
        year
      )
    ) as number;
  }
  if (year <= 5) {
    return add(
      r3,
      multiply(
        divide(subtract(r5, r3) as number, 2),
        subtract(year, 3) as number
      )
    ) as number;
  }
  if (year <= 8) {
    return add(
      r5,
      multiply(
        divide(subtract(r8, r5) as number, 3),
        subtract(year, 5) as number
      )
    ) as number;
  }
  const yearsAfter8 = subtract(year, 8) as number;
  const decayedRate = subtract(
    r8,
    multiply(yearsAfter8, POST_8_DECAY_RATE)
  ) as number;
  return max(MIN_RESIDUAL_RATE, decayedRate) as number;
}

/**
 * 选配在某一年末的价值比例（0~1）
 * 购车时（第 0 年）按原值计，分析期末等于 optionResidualRate，
 * 中间年份按车辆残值下降进度等比插值。
 */
function optionValueFractionAtYear(
  year: number,
  analysisYears: number,
  rateAtYear: number,
  rateAtStart: number,
  rateAtEnd: number,
  optionResidualRate: number
): number {
  const totalDrop = subtract(rateAtStart, rateAtEnd) as number;
  const progress =
    totalDrop > 1e-12
      ? (divide(
          subtract(rateAtStart, rateAtYear) as number,
          totalDrop
        ) as number)
      : analysisYears > 0
        ? (divide(year, analysisYears) as number)
        : 1;
  const clampedProgress = min(1, max(0, progress)) as number;
  return subtract(
    1,
    multiply(
      subtract(1, optionResidualRate) as number,
      clampedProgress
    )
  ) as number;
}

/**
 * 生成 0..analysisYears 每年末的总残值（车辆 + 选配）。
 */
export function buildResidualByYearArray(
  price: number,
  depreciationRate3: number,
  depreciationRate5: number,
  depreciationRate8: number,
  analysisYears: number,
  optionCost: number,
  optionResidualRate: number
): number[] {
  const rateAtStart = interpolateResidualRate(
    0,
    depreciationRate3,
    depreciationRate5,
    depreciationRate8
  );
  const rateAtEnd = interpolateResidualRate(
    analysisYears,
    depreciationRate3,
    depreciationRate5,
    depreciationRate8
  );
  const arr: number[] = [];
  for (let year = 0; year <= analysisYears; year++) {
    const rate = interpolateResidualRate(
      year,
      depreciationRate3,
      depreciationRate5,
      depreciationRate8
    );
    const vehicleResidual = multiply(price, rate) as number;
    const optionResidual =
      optionCost > 0
        ? (multiply(
            optionCost,
            optionValueFractionAtYear(
              year,
              analysisYears,
              rate,
              rateAtStart,
              rateAtEnd,
              optionResidualRate
            )
          ) as number)
        : 0;
    arr.push(add(vehicleResidual, optionResidual) as number);
  }
  return arr;
}

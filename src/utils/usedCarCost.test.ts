import { describe, expect, it } from "vitest";
import {
  SCRAP_VALUE_EV,
  SCRAP_VALUE_FUEL,
  buildUsedCarResidualByYear,
  calcUsedCarCost,
} from "./usedCarCost";

describe("usedCarCost 二手车使用成本计算", () => {
  const baseInput = {
    purchasePrice: 20000,
    oneTimeFee: 2000,
    analysisYears: 5,
    mileagePerYear: 12000,
    energyCostPerKm: 0.6,
    insurancePerYear: 2500,
    maintenancePerYear: 3000,
    parkingPerYear: 600,
    violationAccidentPerYear: 500,
    finalResidualValue: 3000,
    marketReturnRate: 0.04,
  };

  it("应正确计算使用成本、综合持有成本与每公里成本", () => {
    const result = calcUsedCarCost(baseInput);

    const annualUsage = 2500 + 3000 + 600 + 500 + 12000 * 0.6;
    expect(result.annualUsageCost).toBe(annualUsage);
    expect(result.monthlyUsageCost).toBeCloseTo(annualUsage / 12, 10);
    expect(result.usageCostPerKm).toBe(1.15);
    expect(result.totalUsageCost).toBe(annualUsage * 5);
    expect(result.totalMileage).toBe(60000);

    expect(result.totalCashOutflow).toBe(20000 + 2000 + annualUsage * 5);
    expect(result.depreciation).toBe(17000);
    expect(result.finalResidualValue).toBe(3000);
    expect(result.netOwnershipCost).toBe(
      20000 + 2000 + annualUsage * 5 - 3000
    );
    expect(result.averageAnnualOwnershipCost).toBeCloseTo(
      result.netOwnershipCost / 5,
      10
    );
    expect(result.averageMonthlyOwnershipCost).toBeCloseTo(
      result.netOwnershipCost / 60,
      10
    );
    expect(result.ownershipCostPerKm).toBe(1.47);
  });

  it("应复用机会成本分析并保持购车资金与残值口径一致", () => {
    const result = calcUsedCarCost(baseInput);
    const { summary, efficiency, series } = result.financial;

    expect(result.financial.monthlyPayment).toBe(0);
    expect(summary.vehicleResidual).toBe(3000);
    expect(summary.totalResidualAtEnd).toBe(3000);
    expect(summary.totalOutflow).toBeCloseTo(result.totalCashOutflow, 6);
    expect(series).toHaveLength(6);
    expect(series[0]?.loanRemaining).toBe(0);

    // 第 0 年：花掉一次性费用，车辆按原价计残值
    expect(series[0]?.netWealthLoss).toBeCloseTo(2000, 6);

    const last = series[series.length - 1]!;
    expect(summary.netWealthImpact).toBeCloseTo(
      last.opportunityCostWealth - 3000,
      6
    );
    expect(efficiency.annualCost).toBeCloseTo(
      summary.netWealthImpact / 5,
      6
    );
    expect(efficiency.monthlyCost).toBeCloseTo(
      summary.netWealthImpact / 60,
      6
    );
    expect(summary.lostInvestmentGain).toBeCloseTo(
      last.opportunityCostWealth - summary.totalOutflow,
      6
    );
  });

  it("残值应按直线从购车价衰减到期末残值", () => {
    const residual = buildUsedCarResidualByYear(20000, 3000, 5);
    expect(residual).toHaveLength(6);
    expect(residual).toEqual([20000, 16600, 13200, 9800, 6400, 3000]);
    for (let i = 1; i < residual.length; i++) {
      expect(residual[i]).toBeLessThanOrEqual(residual[i - 1]!);
    }
  });

  it("期末残值高于购车价时按购车价封顶，不产生负折旧", () => {
    const result = calcUsedCarCost({
      ...baseInput,
      finalResidualValue: 30000,
    });
    expect(result.finalResidualValue).toBe(20000);
    expect(result.depreciation).toBe(0);
  });

  it("年里程为 0 时每公里成本应返回 0", () => {
    const result = calcUsedCarCost({
      ...baseInput,
      mileagePerYear: 0,
    });
    expect(result.usageCostPerKm).toBe(0);
    expect(result.ownershipCostPerKm).toBe(0);
    expect(result.totalMileage).toBe(0);
  });

  it("理财收益率越高，净财富缩水越大", () => {
    const low = calcUsedCarCost({
      ...baseInput,
      marketReturnRate: 0.01,
    });
    const high = calcUsedCarCost({
      ...baseInput,
      marketReturnRate: 0.1,
    });
    expect(high.financial.summary.netWealthImpact).toBeGreaterThan(
      low.financial.summary.netWealthImpact
    );
  });

  it("报废保底残值应作为残值下限，折旧不会超过购车价减去保底值", () => {
    const result = calcUsedCarCost({
      ...baseInput,
      scrapValue: SCRAP_VALUE_FUEL,
      finalResidualValue: 500,
    });
    expect(result.scrapValue).toBe(SCRAP_VALUE_FUEL);
    expect(result.finalResidualValue).toBe(SCRAP_VALUE_FUEL);
    expect(result.depreciation).toBe(20000 - SCRAP_VALUE_FUEL);
    expect(result.residualByYear[0]).toBe(20000);
    expect(result.residualByYear[result.residualByYear.length - 1]).toBe(
      SCRAP_VALUE_FUEL
    );
  });

  it("预计卖车残值高于报废保底时应按预计卖价计", () => {
    const result = calcUsedCarCost({
      ...baseInput,
      scrapValue: SCRAP_VALUE_FUEL,
      finalResidualValue: 8000,
    });
    expect(result.finalResidualValue).toBe(8000);
    expect(result.depreciation).toBe(20000 - 8000);
    expect(result.residualByYear[result.residualByYear.length - 1]).toBe(8000);
  });

  it("新能源车报废保底应高于燃油车", () => {
    const fuel = calcUsedCarCost({
      ...baseInput,
      scrapValue: SCRAP_VALUE_FUEL,
      finalResidualValue: 0,
    });
    const ev = calcUsedCarCost({
      ...baseInput,
      scrapValue: SCRAP_VALUE_EV,
      finalResidualValue: 0,
    });
    expect(SCRAP_VALUE_EV).toBeGreaterThan(SCRAP_VALUE_FUEL);
    expect(ev.finalResidualValue).toBe(SCRAP_VALUE_EV);
    expect(ev.depreciation).toBeLessThan(fuel.depreciation);
  });

  it("报废保底残值高于购车价时应按购车价封顶", () => {
    const result = calcUsedCarCost({
      ...baseInput,
      purchasePrice: 2000,
      finalResidualValue: 0,
      scrapValue: SCRAP_VALUE_FUEL,
    });
    expect(result.scrapValue).toBe(2000);
    expect(result.finalResidualValue).toBe(2000);
    expect(result.depreciation).toBe(0);
  });
});

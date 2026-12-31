import { describe, expect, it } from "vitest";
import { calcUsageCost } from "./usageCost";

describe("usageCost 纯使用成本计算", () => {
  const baseInput = {
    analysisYears: 5,
    mileagePerYear: 12000,
    energyCostPerKm: 0.6,
    insurancePerYear: 5000,
    maintenancePerYear: 1500,
    parkingPerYear: 1200,
    violationAccidentPerYear: 500,
  };

  it("应只汇总持有期使用成本，不包含任何购车相关支出", () => {
    const result = calcUsageCost(baseInput);

    const annualEnergy = 12000 * 0.6;
    const annualFixed = 5000 + 1500 + 1200 + 500;
    const annualUsage = annualFixed + annualEnergy;

    expect(result.annualFixedCost).toBe(annualFixed);
    expect(result.annualEnergyCost).toBe(annualEnergy);
    expect(result.annualUsageCost).toBe(annualUsage);
    expect(result.monthlyUsageCost).toBeCloseTo(annualUsage / 12, 10);
    expect(result.dailyUsageCost).toBeCloseTo(annualUsage / 365, 10);
    expect(result.usageCostPerKm).toBe(1.28);
    expect(result.totalUsageCost).toBe(annualUsage * 5);
    expect(result.totalFixedCost).toBe(annualFixed * 5);
    expect(result.totalEnergyCost).toBe(annualEnergy * 5);
    expect(result.totalMileage).toBe(60000);
  });

  it("应给出各项持有期合计与从大到小排序的构成占比", () => {
    const result = calcUsageCost(baseInput);

    expect(result.totalInsurance).toBe(25000);
    expect(result.totalMaintenance).toBe(7500);
    expect(result.totalEnergy).toBe(36000);
    expect(result.totalParking).toBe(6000);
    expect(result.totalViolationAccident).toBe(2500);

    expect(result.breakdown.map((item) => item.key)).toEqual([
      "energy",
      "insurance",
      "maintenance",
      "parking",
      "violationAccident",
    ]);
    expect(result.breakdown[0]?.annual).toBe(7200);
    expect(result.breakdown[0]?.total).toBe(36000);
    const shareSum = result.breakdown.reduce((sum, item) => sum + item.share, 0);
    expect(shareSum).toBeCloseTo(1, 10);
  });

  it("逐年累计现金流出应从第 0 年的 0 开始线性增长", () => {
    const result = calcUsageCost(baseInput);
    const annualFixed = 5000 + 1500 + 1200 + 500;
    const annualEnergy = 12000 * 0.6;
    const annualUsage = annualFixed + annualEnergy;

    expect(result.yearly).toHaveLength(6);
    expect(result.yearly[0]).toMatchObject({
      year: 0,
      annualOutflow: 0,
      cumulativeOutflow: 0,
      cumulativeFixedCost: 0,
      cumulativeEnergyCost: 0,
    });
    for (let year = 1; year <= 5; year++) {
      const point = result.yearly[year]!;
      expect(point.year).toBe(year);
      expect(point.annualOutflow).toBe(annualUsage);
      expect(point.cumulativeOutflow).toBe(annualUsage * year);
      expect(point.cumulativeFixedCost).toBe(annualFixed * year);
      expect(point.cumulativeEnergyCost).toBe(annualEnergy * year);
    }
  });

  it("年里程为 0 时能源与每公里成本应为 0，但固定持有成本仍存在", () => {
    const result = calcUsageCost({
      ...baseInput,
      mileagePerYear: 0,
      energyCostPerKm: 0.6,
    });

    expect(result.annualEnergyCost).toBe(0);
    expect(result.usageCostPerKm).toBe(0);
    expect(result.totalMileage).toBe(0);
    expect(result.annualUsageCost).toBe(5000 + 1500 + 1200 + 500);
    expect(result.breakdown.map((item) => item.key)).not.toContain("energy");
  });

  it("全部费用为 0 时各项指标应为 0 且不产生 NaN", () => {
    const result = calcUsageCost({
      analysisYears: 3,
      mileagePerYear: 10000,
      energyCostPerKm: 0,
      insurancePerYear: 0,
      maintenancePerYear: 0,
      parkingPerYear: 0,
      violationAccidentPerYear: 0,
    });

    expect(result.annualUsageCost).toBe(0);
    expect(result.monthlyUsageCost).toBe(0);
    expect(result.usageCostPerKm).toBe(0);
    expect(result.totalUsageCost).toBe(0);
    expect(result.breakdown).toEqual([]);
    expect(result.yearly[3]?.cumulativeOutflow).toBe(0);
  });

  it("负数费用应按 0 处理，持有年数不足 1 年按 1 年处理", () => {
    const result = calcUsageCost({
      analysisYears: 0,
      mileagePerYear: -100,
      energyCostPerKm: -1,
      insurancePerYear: -100,
      maintenancePerYear: -100,
      parkingPerYear: -100,
      violationAccidentPerYear: -100,
    });

    expect(result.annualUsageCost).toBe(0);
    expect(result.yearly).toHaveLength(2);
    expect(result.yearly[1]?.year).toBe(1);
  });

  it("未填写的费用项应按 0 计", () => {
    const result = calcUsageCost({
      analysisYears: 2,
      mileagePerYear: 10000,
      energyCostPerKm: 0.5,
      insurancePerYear: 3000,
    });

    expect(result.annualUsageCost).toBe(3000 + 5000);
    expect(result.totalUsageCost).toBe(16000);
  });
});

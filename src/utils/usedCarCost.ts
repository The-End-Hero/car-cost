/**
 * 低价二手车使用成本与财务影响计算
 * 一次性付款，不涉及贷款；残值按直线折旧从购车价衰减到期末残值。
 */
import { add, divide, max, min, multiply, round, subtract } from "mathjs";
import {
  calculateCarFinancial,
  type CarFinancialResult,
} from "./carFinancialAnalyzer";

/** 普通燃油家用轿车报废保底残值（元），约 1.2–1.4 吨 × 2,500–2,800 元/吨 */
export const SCRAP_VALUE_FUEL = 3000;
/** 新能源车报废保底残值（元），电池回收价值波动较大，取保守固定值 */
export const SCRAP_VALUE_EV = 6000;

export interface UsedCarCostInput {
  /** 购车价（元），一次性付清 */
  purchasePrice: number;
  /** 持有年数 */
  analysisYears: number;
  /** 年里程（公里） */
  mileagePerYear: number;
  /** 过户、上牌、整备等一次性费用（元） */
  oneTimeFee?: number;
  /** 每公里能源费用（元/公里） */
  energyCostPerKm?: number;
  /** 年保险（元/年） */
  insurancePerYear?: number;
  /** 年保养/维修费用（元/年） */
  maintenancePerYear?: number;
  /** 年停车费（元/年） */
  parkingPerYear?: number;
  /** 年事故违章费（元/年） */
  violationAccidentPerYear?: number;
  /** 持有期末预计残值（元），如卖二手价格 */
  finalResidualValue?: number;
  /** 报废保底残值（元），期末残值不会低于该值 */
  scrapValue?: number;
  /** 理财年化收益率（机会成本），如 0.04 表示 4% */
  marketReturnRate?: number;
}

export interface UsedCarCostResult {
  /** 年使用成本（保险 + 保养维修 + 停车 + 违章 + 能源） */
  annualUsageCost: number;
  /** 月使用成本 */
  monthlyUsageCost: number;
  /** 每公里使用成本（元/公里） */
  usageCostPerKm: number;
  /** 持有期总使用成本 */
  totalUsageCost: number;
  /** 持有期总里程 */
  totalMileage: number;
  /** 一次性费用 */
  oneTimeFee: number;
  /** 持有期总保险 */
  totalInsurance: number;
  /** 持有期总保养维修 */
  totalMaintenance: number;
  /** 持有期总能源费用 */
  totalEnergy: number;
  /** 持有期总停车费 */
  totalParking: number;
  /** 持有期总事故违章费 */
  totalViolationAccident: number;
  /** 账面总支出 = 购车价 + 一次性费用 + 持有期使用成本 */
  totalCashOutflow: number;
  /** 账面折旧 = 购车价 - 期末残值 */
  depreciation: number;
  /** 期末残值（已按报废保底残值兜底） */
  finalResidualValue: number;
  /** 报废保底残值（已按购车价封顶） */
  scrapValue: number;
  /** 持有期净成本 = 总现金支出 - 期末残值 */
  netOwnershipCost: number;
  /** 年均综合成本（名义口径，含折旧，不含机会成本） */
  averageAnnualOwnershipCost: number;
  /** 月均综合成本（名义口径） */
  averageMonthlyOwnershipCost: number;
  /** 每公里综合成本（名义口径） */
  ownershipCostPerKm: number;
  /** 每年末残值（车辆，不含选配） */
  residualByYear: number[];
  /** 现金流与机会成本分析结果 */
  financial: CarFinancialResult;
}

/**
 * 生成 0..analysisYears 每年末残值：第 0 年为购车价，期末为 finalResidualValue，线性衰减。
 */
export function buildUsedCarResidualByYear(
  purchasePrice: number,
  finalResidualValue: number,
  analysisYears: number
): number[] {
  const price = max(0, purchasePrice) as number;
  const residual = min(
    price,
    max(0, finalResidualValue) as number
  ) as number;
  const years = max(1, analysisYears) as number;
  const arr: number[] = [];
  for (let year = 0; year <= analysisYears; year++) {
    const progress = divide(year, years) as number;
    arr.push(
      add(
        price,
        multiply(subtract(residual, price) as number, progress)
      ) as number
    );
  }
  return arr;
}

/**
 * 计算低价二手车的使用成本与财务影响。
 */
export function calcUsedCarCost(input: UsedCarCostInput): UsedCarCostResult {
  const {
    purchasePrice,
    analysisYears,
    mileagePerYear,
    oneTimeFee = 0,
    energyCostPerKm = 0,
    insurancePerYear = 0,
    maintenancePerYear = 0,
    parkingPerYear = 0,
    violationAccidentPerYear = 0,
    finalResidualValue = 0,
    scrapValue = 0,
    marketReturnRate = 0,
  } = input;

  const price = max(0, purchasePrice) as number;
  const years = max(1, analysisYears) as number;
  const mileage = max(0, mileagePerYear) as number;
  const effectiveScrapValue = min(
    price,
    max(0, scrapValue) as number
  ) as number;
  // 车辆报废也有价值：期末残值取“预计卖价”和“报废保底残值”的较高者
  const residual = min(
    price,
    max(
      max(0, finalResidualValue) as number,
      effectiveScrapValue
    ) as number
  ) as number;

  const annualEnergyCost = multiply(mileage, energyCostPerKm) as number;
  const annualUsageCost = add(
    add(
      add(
        add(insurancePerYear, maintenancePerYear) as number,
        parkingPerYear
      ) as number,
      violationAccidentPerYear
    ) as number,
    annualEnergyCost
  ) as number;
  const monthlyUsageCost = divide(annualUsageCost, 12) as number;
  const usageCostPerKm =
    mileage > 0
      ? (round(divide(annualUsageCost, mileage), 2) as number)
      : 0;

  const totalUsageCost = multiply(annualUsageCost, years) as number;
  const totalMileage = multiply(mileage, years) as number;
  const totalInsurance = multiply(insurancePerYear, years) as number;
  const totalMaintenance = multiply(maintenancePerYear, years) as number;
  const totalEnergy = multiply(annualEnergyCost, years) as number;
  const totalParking = multiply(parkingPerYear, years) as number;
  const totalViolationAccident = multiply(
    violationAccidentPerYear,
    years
  ) as number;

  const totalCashOutflow = add(
    add(price, oneTimeFee) as number,
    totalUsageCost
  ) as number;
  const depreciation = subtract(price, residual) as number;
  const netOwnershipCost = subtract(
    totalCashOutflow,
    residual
  ) as number;
  const averageAnnualOwnershipCost = divide(
    netOwnershipCost,
    years
  ) as number;
  const averageMonthlyOwnershipCost = divide(
    averageAnnualOwnershipCost,
    12
  ) as number;
  const ownershipCostPerKm =
    totalMileage > 0
      ? (round(divide(netOwnershipCost, totalMileage), 2) as number)
      : 0;

  const residualByYear = buildUsedCarResidualByYear(price, residual, years);
  const financial = calculateCarFinancial(
    {
      price,
      downPayment: price,
      taxAndInsurance: oneTimeFee,
      loanMonths: 0,
      annualLoanRate: 0,
      monthlyOpEx: monthlyUsageCost,
      residualRate: price > 0 ? (divide(residual, price) as number) : 0,
      residualByYear,
      marketReturnRate,
    },
    years
  );

  return {
    annualUsageCost,
    monthlyUsageCost,
    usageCostPerKm,
    totalUsageCost,
    totalMileage,
    oneTimeFee,
    totalInsurance,
    totalMaintenance,
    totalEnergy,
    totalParking,
    totalViolationAccident,
    totalCashOutflow,
    depreciation,
    finalResidualValue: residual,
    scrapValue: effectiveScrapValue,
    netOwnershipCost,
    averageAnnualOwnershipCost,
    averageMonthlyOwnershipCost,
    ownershipCostPerKm,
    residualByYear,
    financial,
  };
}

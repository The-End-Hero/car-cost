/**
 * 纯使用成本（持有成本吞噬现金流）计算
 * 不含购车款、首付、贷款、购置税、折旧与残值等购车相关项目，
 * 仅统计持有期间持续发生的现金流出：保险、保养维修、停车、事故违章、能源。
 * 使用 mathjs 进行数值运算，保证结果精度一致
 */
import { add, divide, max, multiply, round } from "mathjs";

export interface UsageCostInput {
  /** 持有年数 */
  analysisYears: number;
  /** 年里程（公里），可为 0 */
  mileagePerYear: number;
  /** 每公里能源费用（元/公里），可为 0 */
  energyCostPerKm?: number;
  /** 年保险（元/年） */
  insurancePerYear?: number;
  /** 年保养/维修费用（元/年） */
  maintenancePerYear?: number;
  /** 年停车费（元/年） */
  parkingPerYear?: number;
  /** 年事故违章费（元/年） */
  violationAccidentPerYear?: number;
}

export type UsageCostBreakdownKey =
  | "insurance"
  | "maintenance"
  | "energy"
  | "parking"
  | "violationAccident";

export interface UsageCostBreakdownItem {
  key: UsageCostBreakdownKey;
  /** 展示名称 */
  name: string;
  /** 每年金额（元/年） */
  annual: number;
  /** 持有期合计金额（元） */
  total: number;
  /** 占持有期总使用成本的比例 0~1 */
  share: number;
}

export interface UsageCostYearPoint {
  year: number;
  /** 当年现金流出（元） */
  annualOutflow: number;
  /** 截至当年末累计现金流出（元） */
  cumulativeOutflow: number;
  /** 截至当年末累计固定持有成本（元） */
  cumulativeFixedCost: number;
  /** 截至当年末累计能源费用（元） */
  cumulativeEnergyCost: number;
}

export interface UsageCostResult {
  /** 年固定持有成本（保险 + 保养维修 + 停车 + 事故违章） */
  annualFixedCost: number;
  /** 年能源费用（里程 × 每公里能源费用） */
  annualEnergyCost: number;
  /** 年使用成本合计 */
  annualUsageCost: number;
  /** 月均使用成本 */
  monthlyUsageCost: number;
  /** 日均使用成本 */
  dailyUsageCost: number;
  /** 每公里使用成本（年里程为 0 时返回 0） */
  usageCostPerKm: number;
  /** 持有期总使用成本 */
  totalUsageCost: number;
  /** 持有期固定持有成本 */
  totalFixedCost: number;
  /** 持有期能源费用 */
  totalEnergyCost: number;
  /** 持有期总里程 */
  totalMileage: number;
  /** 持有期保险合计 */
  totalInsurance: number;
  /** 持有期保养维修合计 */
  totalMaintenance: number;
  /** 持有期能源合计 */
  totalEnergy: number;
  /** 持有期停车合计 */
  totalParking: number;
  /** 持有期事故违章合计 */
  totalViolationAccident: number;
  /** 费用构成（按持有期金额从大到小排序，过滤金额为 0 的项目） */
  breakdown: UsageCostBreakdownItem[];
  /** 逐年累计现金流出（含第 0 年，便于绘图） */
  yearly: UsageCostYearPoint[];
}

/**
 * 计算持有期间的纯使用成本与现金流吞噬情况（不含任何购车相关支出）
 */
export function calcUsageCost(input: UsageCostInput): UsageCostResult {
  const {
    analysisYears,
    mileagePerYear,
    energyCostPerKm = 0,
    insurancePerYear = 0,
    maintenancePerYear = 0,
    parkingPerYear = 0,
    violationAccidentPerYear = 0,
  } = input;

  const years = max(1, analysisYears) as number;
  const mileage = max(0, mileagePerYear) as number;

  const safeInsurance = max(0, insurancePerYear) as number;
  const safeMaintenance = max(0, maintenancePerYear) as number;
  const safeParking = max(0, parkingPerYear) as number;
  const safeViolationAccident = max(0, violationAccidentPerYear) as number;
  const safeEnergyPerKm = max(0, energyCostPerKm) as number;

  const annualEnergyCost = multiply(mileage, safeEnergyPerKm) as number;
  const annualFixedCost = add(
    add(
      add(safeInsurance, safeMaintenance) as number,
      safeParking
    ) as number,
    safeViolationAccident
  ) as number;
  const annualUsageCost = add(annualFixedCost, annualEnergyCost) as number;

  const monthlyUsageCost = divide(annualUsageCost, 12) as number;
  const dailyUsageCost = divide(annualUsageCost, 365) as number;
  const usageCostPerKm =
    mileage > 0
      ? (round(divide(annualUsageCost, mileage), 2) as number)
      : 0;

  const totalUsageCost = multiply(annualUsageCost, years) as number;
  const totalFixedCost = multiply(annualFixedCost, years) as number;
  const totalEnergyCost = multiply(annualEnergyCost, years) as number;
  const totalMileage = multiply(mileage, years) as number;

  const totalInsurance = multiply(safeInsurance, years) as number;
  const totalMaintenance = multiply(safeMaintenance, years) as number;
  const totalParking = multiply(safeParking, years) as number;
  const totalViolationAccident = multiply(
    safeViolationAccident,
    years
  ) as number;

  const shareOf = (value: number): number =>
    totalUsageCost > 0
      ? (divide(value, totalUsageCost) as number)
      : 0;

  const breakdown: UsageCostBreakdownItem[] = (
    [
      {
        key: "insurance",
        name: "保险",
        annual: safeInsurance,
        total: totalInsurance,
      },
      {
        key: "maintenance",
        name: "保养维修",
        annual: safeMaintenance,
        total: totalMaintenance,
      },
      {
        key: "energy",
        name: "能源",
        annual: annualEnergyCost,
        total: totalEnergyCost,
      },
      {
        key: "parking",
        name: "停车",
        annual: safeParking,
        total: totalParking,
      },
      {
        key: "violationAccident",
        name: "事故违章",
        annual: safeViolationAccident,
        total: totalViolationAccident,
      },
    ] as UsageCostBreakdownItem[]
  )
    .filter((item) => item.total > 0)
    .map((item) => ({ ...item, share: shareOf(item.total) }))
    .sort((a, b) => b.total - a.total);

  const yearly: UsageCostYearPoint[] = [
    {
      year: 0,
      annualOutflow: 0,
      cumulativeOutflow: 0,
      cumulativeFixedCost: 0,
      cumulativeEnergyCost: 0,
    },
  ];
  for (let year = 1; year <= years; year++) {
    yearly.push({
      year,
      annualOutflow: annualUsageCost,
      cumulativeOutflow: multiply(annualUsageCost, year) as number,
      cumulativeFixedCost: multiply(annualFixedCost, year) as number,
      cumulativeEnergyCost: multiply(annualEnergyCost, year) as number,
    });
  }

  return {
    annualFixedCost,
    annualEnergyCost,
    annualUsageCost,
    monthlyUsageCost,
    dailyUsageCost,
    usageCostPerKm,
    totalUsageCost,
    totalFixedCost,
    totalEnergyCost,
    totalMileage,
    totalInsurance,
    totalMaintenance,
    totalEnergy: totalEnergyCost,
    totalParking,
    totalViolationAccident,
    breakdown,
    yearly,
  };
}

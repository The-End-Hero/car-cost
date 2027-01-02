import { Typography } from "antd";
import type {
  UsageCostMileageScenario,
  UsageCostResult,
} from "@/utils/usageCost";

interface UsageFixedCostDetailProps {
  result: UsageCostResult;
  scenarios: UsageCostMileageScenario[];
  energyCostPerKm: number;
  currentMileage: number;
}

function formatMoney(n: number) {
  return new Intl.NumberFormat("zh-CN", {
    style: "decimal",
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(n);
}

function formatPercent(value: number) {
  return `${(value * 100).toFixed(1)}%`;
}

function formatPerKm(value: number) {
  return value.toFixed(2);
}

const UsageFixedCostDetail = ({
  result,
  scenarios,
  energyCostPerKm,
  currentMileage,
}: UsageFixedCostDetailProps) => {
  const fixedMonthly = result.annualFixedCost / 12;
  const fixedDaily = result.annualFixedCost / 365;
  const fixedPerKm =
    currentMileage > 0 ? result.annualFixedCost / currentMileage : null;
  const fixedShare =
    result.annualUsageCost > 0
      ? result.annualFixedCost / result.annualUsageCost
      : 0;
  const energyIncreasePer1000Km = energyCostPerKm * 1000;

  const metrics = [
    { label: "固定月均", value: `${formatMoney(fixedMonthly)} 元/月` },
    { label: "固定日均", value: `${formatMoney(fixedDaily)} 元/日` },
    {
      label: "固定成本占当前年使用成本",
      value: result.annualUsageCost > 0 ? formatPercent(fixedShare) : "—",
    },
    {
      label: "当前里程固定成本分摊",
      value: fixedPerKm === null ? "—" : `${formatPerKm(fixedPerKm)} 元/公里`,
    },
    {
      label: "每公里能源费用",
      value: `${formatPerKm(energyCostPerKm)} 元/公里`,
    },
    {
      label: "里程每增加 1,000 公里",
      value: `年成本增加 ${formatMoney(energyIncreasePer1000Km)} 元`,
    },
  ];

  return (
    <div>
      <div className="rounded-lg border border-solid border-gray-200 dark:border-[var(--border-default)] p-4">
        <div className="text-xs text-gray-500 dark:text-[var(--text-tertiary)]">
          最低年持有成本（年里程为 0，即使完全不开车也会发生）
        </div>
        <div className="mt-1 flex flex-wrap items-baseline gap-x-2">
          <span className="text-2xl font-semibold">
            {formatMoney(result.annualFixedCost)}
          </span>
          <span className="text-sm text-gray-600 dark:text-[var(--text-secondary)]">
            元/年
          </span>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 mt-4 text-sm">
          {metrics.map((metric) => (
            <div key={metric.label}>
              <div className="text-xs text-gray-500 dark:text-[var(--text-tertiary)]">
                {metric.label}
              </div>
              <div className="font-medium mt-0.5">{metric.value}</div>
            </div>
          ))}
        </div>
        <Typography.Paragraph
          type="secondary"
          className="text-xs !mt-3 !mb-0"
        >
          年固定持有成本 = 年保险 + 年保养/维修 + 年停车费 + 年事故违章费；能源费用
          = 年里程 × 每公里能源费用。年里程为 0 时能源费用为 0，但固定持有成本仍需支付。
        </Typography.Paragraph>
      </div>

      <div className="mt-5">
        <div className="font-medium mb-2">固定支出构成</div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm border-collapse">
            <thead>
              <tr className="text-left text-gray-500 dark:text-[var(--text-tertiary)] border-b border-solid border-gray-200 dark:border-[var(--border-default)]">
                <th className="py-1.5 pr-3 font-medium">项目</th>
                <th className="py-1.5 px-3 font-medium text-right">每年</th>
                <th className="py-1.5 px-3 font-medium text-right">每月</th>
                <th className="py-1.5 px-3 font-medium text-right">
                  占固定支出
                </th>
                <th className="py-1.5 pl-3 font-medium text-right">
                  持有期合计
                </th>
              </tr>
            </thead>
            <tbody>
              {result.fixedBreakdown.map((item) => (
                <tr
                  key={item.key}
                  className="border-b border-solid border-gray-100 dark:border-[var(--border-default)]"
                >
                  <td className="py-1.5 pr-3">{item.name}</td>
                  <td className="py-1.5 px-3 text-right">
                    {formatMoney(item.annual)} 元/年
                  </td>
                  <td className="py-1.5 px-3 text-right">
                    {formatMoney(item.monthly)} 元/月
                  </td>
                  <td className="py-1.5 px-3 text-right">
                    {result.annualFixedCost > 0
                      ? formatPercent(item.shareOfFixed)
                      : "—"}
                  </td>
                  <td className="py-1.5 pl-3 text-right">
                    {formatMoney(item.total)} 元
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="font-medium">
                <td className="pt-1.5 pr-3">合计</td>
                <td className="pt-1.5 px-3 text-right">
                  {formatMoney(result.annualFixedCost)} 元/年
                </td>
                <td className="pt-1.5 px-3 text-right">
                  {formatMoney(fixedMonthly)} 元/月
                </td>
                <td className="pt-1.5 px-3 text-right">
                  {result.annualFixedCost > 0 ? "100.0%" : "—"}
                </td>
                <td className="pt-1.5 pl-3 text-right">
                  {formatMoney(result.totalFixedCost)} 元
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      </div>

      <div className="mt-5">
        <div className="font-medium mb-2">不同年里程下的年成本对比</div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm border-collapse">
            <thead>
              <tr className="text-left text-gray-500 dark:text-[var(--text-tertiary)] border-b border-solid border-gray-200 dark:border-[var(--border-default)]">
                <th className="py-1.5 pr-3 font-medium">年里程（公里）</th>
                <th className="py-1.5 px-3 font-medium text-right">
                  年能源费用
                </th>
                <th className="py-1.5 px-3 font-medium text-right">
                  年使用成本
                </th>
                <th className="py-1.5 px-3 font-medium text-right">
                  每公里使用成本
                </th>
                <th className="py-1.5 pl-3 font-medium text-right">
                  固定成本占比
                </th>
              </tr>
            </thead>
            <tbody>
              {scenarios.map((scenario) => {
                const isCurrent = scenario.mileagePerYear === currentMileage;
                return (
                  <tr
                    key={scenario.mileagePerYear}
                    className={`border-b border-solid border-gray-100 dark:border-[var(--border-default)] ${
                      isCurrent ? "bg-gray-50 dark:bg-[var(--bg-elevated)]" : ""
                    }`}
                  >
                    <td className="py-1.5 pr-3">
                      <span className="inline-flex flex-wrap items-center gap-1.5">
                        <span>{formatMoney(scenario.mileagePerYear)}</span>
                        {scenario.mileagePerYear === 0 && (
                          <span className="text-xs text-gray-500 dark:text-[var(--text-tertiary)]">
                            （最低成本）
                          </span>
                        )}
                        {isCurrent && (
                          <span className="text-xs text-gray-500 dark:text-[var(--text-tertiary)]">
                            （当前）
                          </span>
                        )}
                      </span>
                    </td>
                    <td className="py-1.5 px-3 text-right">
                      {formatMoney(scenario.annualEnergyCost)} 元
                    </td>
                    <td className="py-1.5 px-3 text-right">
                      {formatMoney(scenario.annualUsageCost)} 元
                    </td>
                    <td className="py-1.5 px-3 text-right">
                      {scenario.mileagePerYear > 0
                        ? `${formatPerKm(scenario.usageCostPerKm)} 元/公里`
                        : "—"}
                    </td>
                    <td className="py-1.5 pl-3 text-right">
                      {scenario.annualUsageCost > 0
                        ? formatPercent(scenario.fixedCostShare)
                        : "—"}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <Typography.Paragraph
          type="secondary"
          className="text-xs !mt-2 !mb-0"
        >
          年里程为 0 时无法计算“每公里成本”，因此以“—”显示；固定成本占比 =
          年固定持有成本 ÷ 年使用成本。
        </Typography.Paragraph>
      </div>
    </div>
  );
};

export default UsageFixedCostDetail;

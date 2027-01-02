import { motion } from "motion/react";
import {
  Button,
  Card,
  Form,
  InputNumber,
  Statistic,
  Switch,
  Typography,
} from "antd";
import { useWatch } from "antd/es/form/Form";
import { useEffect, useMemo, useRef, useState } from "react";
import * as echarts from "echarts";
import { snapdom } from "@zumer/snapdom";
import { divide, round } from "mathjs";
import { useThemeMode } from "@/hooks/useThemeMode";
import { DESIGN_TOKENS } from "@/theme/tokens";
import CostViewSwitch from "@/components/CostViewSwitch";
import UsageFixedCostDetail from "@/components/UsageFixedCostDetail";
import {
  calcUsageCost,
  calcUsageCostMileageScenarios,
} from "@/utils/usageCost";

const DEFAULT_ANALYSIS_YEARS = 5;
const DEFAULT_INSURANCE = 5000;
const DEFAULT_MAINTENANCE = 1500;
const DEFAULT_PARKING = 1200;
const DEFAULT_VIOLATION_ACCIDENT = 500;
const DEFAULT_MILEAGE = 12000;
const DEFAULT_ENERGY_COST_PER_KM = 0.6;

const INPUT_NUMBER_WIDTH = 260;

function formatMoney(n: number) {
  return new Intl.NumberFormat("zh-CN", {
    style: "decimal",
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(n);
}

interface FormValues {
  analysisYears: number;
  insurancePerYear: number;
  maintenancePerYear: number;
  parkingPerYear: number;
  violationAccidentPerYear: number;
  mileagePerYear: number;
  energyCostPerKm: number;
}

const UsageCostHome = () => {
  const [form] = Form.useForm<FormValues>();
  const formValues = useWatch([], form) as FormValues | undefined;

  const usage = useMemo(() => {
    const vals = formValues as Partial<FormValues> | undefined;
    if (!vals || typeof vals !== "object") return null;
    const analysisYears = vals.analysisYears ?? DEFAULT_ANALYSIS_YEARS;
    const insurancePerYear = vals.insurancePerYear ?? DEFAULT_INSURANCE;
    const maintenancePerYear = vals.maintenancePerYear ?? DEFAULT_MAINTENANCE;
    const parkingPerYear = vals.parkingPerYear ?? DEFAULT_PARKING;
    const violationAccidentPerYear =
      vals.violationAccidentPerYear ?? DEFAULT_VIOLATION_ACCIDENT;
    const mileagePerYear = vals.mileagePerYear ?? DEFAULT_MILEAGE;
    const energyCostPerKm =
      vals.energyCostPerKm ?? DEFAULT_ENERGY_COST_PER_KM;

    if (
      !Number.isInteger(analysisYears) ||
      analysisYears < 1 ||
      insurancePerYear < 0 ||
      maintenancePerYear < 0 ||
      parkingPerYear < 0 ||
      violationAccidentPerYear < 0 ||
      mileagePerYear < 0 ||
      energyCostPerKm < 0
    ) {
      return null;
    }

    const input = {
      analysisYears,
      insurancePerYear,
      maintenancePerYear,
      parkingPerYear,
      violationAccidentPerYear,
      mileagePerYear,
      energyCostPerKm,
    };

    return {
      result: calcUsageCost(input),
      scenarios: calcUsageCostMileageScenarios(input, [
        0, 5000, 10000, 15000, 20000, mileagePerYear,
      ]),
    };
  }, [formValues]);

  const result = usage?.result ?? null;
  const mileageScenarios = usage?.scenarios ?? [];
  const currentMileage = formValues?.mileagePerYear ?? DEFAULT_MILEAGE;
  const currentEnergyCostPerKm =
    formValues?.energyCostPerKm ?? DEFAULT_ENERGY_COST_PER_KM;

  const reportRef = useRef<HTMLDivElement>(null);
  const [isSavingReport, setIsSavingReport] = useState(false);
  const [showFixedDetail, setShowFixedDetail] = useState(true);
  const lineChartRef = useRef<HTMLDivElement>(null);
  const pieChartRef = useRef<HTMLDivElement>(null);
  const { isDark } = useThemeMode();

  const handleSaveReport = async () => {
    if (!reportRef.current) return;
    setIsSavingReport(true);
    await new Promise((r) => setTimeout(r, 200));
    try {
      const shot = await snapdom(reportRef.current, {
        backgroundColor: isDark ? DESIGN_TOKENS.bgDeep : "#ffffff",
        width: 672,
      });
      await shot.download({
        filename: "usage-cost-report.png",
      });
    } catch {
      // 忽略截图错误，避免打断用户操作
    } finally {
      setIsSavingReport(false);
    }
  };

  useEffect(() => {
    if (!lineChartRef.current || !result) return;
    const chart = echarts.init(
      lineChartRef.current,
      isDark ? "dark" : undefined
    );
    const years = result.yearly.map((point) => point.year);
    chart.setOption({
      backgroundColor: "transparent",
      tooltip: {
        trigger: "axis",
        valueFormatter: (value: number) =>
          `${round(divide(value, 10000), 2)} 万元`,
      },
      legend: {
        data: ["累计现金流出", "累计固定持有成本", "累计能源费用"],
        bottom: 0,
      },
      grid: {
        left: "3%",
        right: "4%",
        bottom: "15%",
        top: "10%",
        containLabel: true,
      },
      xAxis: { type: "category", data: years, name: "年" },
      yAxis: {
        type: "value",
        name: "元",
        axisLabel: {
          formatter: (v: number) => `${divide(Number(v), 10000)}万`,
        },
      },
      series: [
        {
          name: "累计现金流出",
          type: "line",
          data: result.yearly.map((point) => point.cumulativeOutflow),
          smooth: true,
        },
        {
          name: "累计固定持有成本",
          type: "line",
          data: result.yearly.map((point) => point.cumulativeFixedCost),
          smooth: true,
        },
        {
          name: "累计能源费用",
          type: "line",
          data: result.yearly.map((point) => point.cumulativeEnergyCost),
          smooth: true,
        },
      ],
    });
    return () => {
      chart.dispose();
    };
  }, [result, isDark]);

  useEffect(() => {
    if (!pieChartRef.current || !result) return;
    const chart = echarts.init(pieChartRef.current, isDark ? "dark" : undefined);
    chart.setOption({
      backgroundColor: "transparent",
      tooltip: {
        trigger: "item",
        valueFormatter: (value: number) =>
          `${round(divide(value, 10000), 2)} 万元`,
      },
      legend: { orient: "vertical", right: 10, top: "center" },
      series: [
        {
          type: "pie",
          radius: ["40%", "70%"],
          center: ["40%", "50%"],
          data: result.breakdown.map((item) => ({
            value: item.total,
            name: item.name,
          })),
          emphasis: {
            itemStyle: {
              shadowBlur: 10,
              shadowOffsetX: 0,
              shadowColor: "rgba(0,0,0,0.2)",
            },
          },
        },
      ],
    });
    return () => {
      chart.dispose();
    };
  }, [result, isDark]);

  const fixedShare =
    result && result.totalUsageCost > 0
      ? result.totalFixedCost / result.totalUsageCost
      : 0;

  return (
    <motion.div
      className="w-screen min-h-screen flex flex-col items-center justify-center p-4"
      initial={{ opacity: 0, filter: "blur(8px)" }}
      animate={{ opacity: 1, filter: "blur(0px)" }}
      exit={{ opacity: 0, filter: "blur(8px)" }}
      transition={{ duration: 0.3 }}
    >
      <div className="max-w-2xl w-full">
        <div className="mb-4 flex justify-center">
          <CostViewSwitch />
        </div>
        <div ref={reportRef} className="w-full">
          <Card className="w-full">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-4">
              <Typography.Title level={2} className="!mb-0">
                纯使用成本计算器
              </Typography.Title>
              {!isSavingReport && (
                <Button type="primary" onClick={handleSaveReport}>
                  保存报告为图片
                </Button>
              )}
            </div>
            <Typography.Paragraph type="secondary" className="!mb-4">
              不考虑购车款、首付、贷款月供、购置税与折旧，只计算持有期间持续吞噬现金流的费用：保险、保养维修、停车、事故违章与能源。
            </Typography.Paragraph>

            <Form
              form={form}
              layout="vertical"
              initialValues={{
                analysisYears: DEFAULT_ANALYSIS_YEARS,
                insurancePerYear: DEFAULT_INSURANCE,
                maintenancePerYear: DEFAULT_MAINTENANCE,
                parkingPerYear: DEFAULT_PARKING,
                violationAccidentPerYear: DEFAULT_VIOLATION_ACCIDENT,
                mileagePerYear: DEFAULT_MILEAGE,
                energyCostPerKm: DEFAULT_ENERGY_COST_PER_KM,
              }}
            >
              <Typography.Title level={5}>持有与里程参数</Typography.Title>
              <Form.Item
                name="analysisYears"
                label="持有年数"
                rules={[
                  { required: true, message: "请输入持有年数" },
                  { type: "number", min: 1, message: "持有年数须至少 1 年" },
                ]}
              >
                <InputNumber
                  style={{ width: INPUT_NUMBER_WIDTH }}
                  min={1}
                  step={1}
                  precision={0}
                  suffix="年"
                />
              </Form.Item>
              <Form.Item
                name="mileagePerYear"
                label="年里程（公里）"
                rules={[
                  { required: true, message: "请输入年里程" },
                  { type: "number", min: 0, message: "不能为负" },
                ]}
              >
                <InputNumber
                  style={{ width: INPUT_NUMBER_WIDTH }}
                  min={0}
                  suffix="公里"
                />
              </Form.Item>
              <Form.Item
                name="energyCostPerKm"
                label="每公里能源费用"
                rules={[{ type: "number", min: 0, message: "不能为负" }]}
                extra="仅供参考：油车约 0.5～0.9 元/公里，电车约 0.1～0.25 元/公里。"
              >
                <InputNumber
                  style={{ width: INPUT_NUMBER_WIDTH }}
                  min={0}
                  step={0.01}
                  suffix="元/公里"
                />
              </Form.Item>

              <Typography.Title level={5} className="!mt-6">
                每年固定发生的费用
              </Typography.Title>
              <Form.Item
                name="insurancePerYear"
                label="年保险（元/年）"
                rules={[{ type: "number", min: 0, message: "不能为负" }]}
                extra="填写年均保费即可；新车可按 NCD 递减后的年均值估算。"
              >
                <InputNumber
                  style={{ width: INPUT_NUMBER_WIDTH }}
                  min={0}
                  suffix="元/年"
                />
              </Form.Item>
              <Form.Item
                name="maintenancePerYear"
                label="年保养/维修（元/年）"
                rules={[{ type: "number", min: 0, message: "不能为负" }]}
              >
                <InputNumber
                  style={{ width: INPUT_NUMBER_WIDTH }}
                  min={0}
                  suffix="元/年"
                />
              </Form.Item>
              <Form.Item
                name="parkingPerYear"
                label="年停车费（元/年）"
                rules={[{ type: "number", min: 0, message: "不能为负" }]}
              >
                <InputNumber
                  style={{ width: INPUT_NUMBER_WIDTH }}
                  min={0}
                  suffix="元/年"
                />
              </Form.Item>
              <Form.Item
                name="violationAccidentPerYear"
                label="年事故违章费（元/年）"
                rules={[{ type: "number", min: 0, message: "不能为负" }]}
              >
                <InputNumber
                  style={{ width: INPUT_NUMBER_WIDTH }}
                  min={0}
                  suffix="元/年"
                />
              </Form.Item>
            </Form>

            {result && (
              <>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mt-6">
                  <Card size="small" title="现金流吞噬速度（不含购车）">
                    <Statistic
                      title="年使用成本"
                      value={formatMoney(result.annualUsageCost)}
                      suffix="元/年"
                    />
                    <Statistic
                      title="月均使用成本"
                      value={formatMoney(result.monthlyUsageCost)}
                      suffix="元/月"
                    />
                    <Statistic
                      title="日均使用成本"
                      value={formatMoney(result.dailyUsageCost)}
                      suffix="元/日"
                    />
                    <Statistic
                      title="每公里使用成本"
                      value={result.usageCostPerKm.toFixed(2)}
                      suffix="元/公里"
                    />
                  </Card>
                  <Card size="small" title="持有期总现金流出">
                    <Statistic
                      title="持有期总使用成本"
                      value={formatMoney(result.totalUsageCost)}
                      suffix="元"
                    />
                    <Statistic
                      title="固定持有成本（保险/保养/停车/违章）"
                      value={formatMoney(result.totalFixedCost)}
                      suffix="元"
                    />
                    <Statistic
                      title="能源费用"
                      value={formatMoney(result.totalEnergyCost)}
                      suffix="元"
                    />
                    <Statistic
                      title="持有期总里程"
                      value={formatMoney(result.totalMileage)}
                      suffix="公里"
                    />
                    <Typography.Text type="secondary" className="text-xs block mt-1">
                      固定持有成本占比 {(fixedShare * 100).toFixed(1)}%；不包含购车款、贷款月供、购置税、折旧、残值与理财机会成本。
                    </Typography.Text>
                  </Card>
                </div>

                <div className="mt-4">
                  <Card
                    size="small"
                    title="固定成本明细与最低年成本"
                    extra={
                      <span className="inline-flex items-center gap-2 text-sm">
                        <span className="text-gray-500 dark:text-[var(--text-tertiary)]">
                          详细分析
                        </span>
                        <Switch
                          checked={showFixedDetail}
                          onChange={setShowFixedDetail}
                        />
                      </span>
                    }
                  >
                    {showFixedDetail ? (
                      <UsageFixedCostDetail
                        result={result}
                        scenarios={mileageScenarios}
                        energyCostPerKm={currentEnergyCostPerKm}
                        currentMileage={currentMileage}
                      />
                    ) : (
                      <Typography.Text type="secondary">
                        打开“详细分析”可查看最低年持有成本、固定支出构成与不同里程下的年成本对比。
                      </Typography.Text>
                    )}
                  </Card>
                </div>

                <div className="mt-4">
                  <Card size="small" title="持有期费用构成">
                    {result.breakdown.length === 0 ? (
                      <Typography.Text type="secondary">
                        暂无费用支出
                      </Typography.Text>
                    ) : (
                      <div className="space-y-1">
                        {result.breakdown.map((item) => (
                          <div
                            key={item.key}
                            className="flex flex-wrap items-center justify-between gap-x-3 gap-y-0.5 text-sm border-b border-solid border-gray-100 dark:border-[var(--border-default)] py-1 last:border-b-0"
                          >
                            <span className="font-medium">{item.name}</span>
                            <span className="text-gray-600 dark:text-[var(--text-secondary)]">
                              {formatMoney(item.annual)} 元/年 · 共{" "}
                              {formatMoney(item.total)} 元 ·{" "}
                              {(item.share * 100).toFixed(1)}%
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </Card>
                </div>

                <div className="mt-6">
                  <Typography.Title level={5}>
                    累计现金流出随年份变化
                  </Typography.Title>
                  <Typography.Text
                    type="secondary"
                    className="text-xs block mb-2"
                  >
                    第 0 年无购车支出，从第 1 年起每年重复发生相同使用成本；固定持有成本与能源费用分别累计。
                  </Typography.Text>
                  <div ref={lineChartRef} style={{ height: 320 }} />
                </div>

                <div className="mt-6">
                  <Typography.Title level={5}>
                    持有期现金流出构成
                  </Typography.Title>
                  <div ref={pieChartRef} style={{ height: 320 }} />
                </div>
              </>
            )}
          </Card>
        </div>
      </div>
    </motion.div>
  );
};

export default UsageCostHome;

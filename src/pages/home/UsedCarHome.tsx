import { motion } from "motion/react";
import { Button, Card, Form, InputNumber, Select, Statistic, Typography } from "antd";
import { useWatch } from "antd/es/form/Form";
import { useEffect, useMemo, useRef, useState } from "react";
import * as echarts from "echarts";
import { snapdom } from "@zumer/snapdom";
import { divide, round } from "mathjs";
import { useThemeMode } from "@/hooks/useThemeMode";
import { DESIGN_TOKENS } from "@/theme/tokens";
import CostViewSwitch from "@/components/CostViewSwitch";
import {
  SCRAP_VALUE_EV,
  SCRAP_VALUE_FUEL,
  calcUsedCarCost,
} from "@/utils/usedCarCost";

const DEFAULT_PURCHASE_PRICE = 20000;
const DEFAULT_ONE_TIME_FEE = 2000;
const DEFAULT_ANALYSIS_YEARS = 5;
const DEFAULT_MILEAGE = 12000;
const DEFAULT_ENERGY_COST_PER_KM = 0.6;
const DEFAULT_INSURANCE = 2500;
const DEFAULT_MAINTENANCE = 3000;
const DEFAULT_PARKING_FEE_PER_YEAR = 0;
const DEFAULT_VIOLATION_ACCIDENT_FEE_PER_YEAR = 0;
const DEFAULT_SCRAP_VALUE = SCRAP_VALUE_FUEL;
const DEFAULT_FINAL_RESIDUAL = SCRAP_VALUE_FUEL;
const DEFAULT_MARKET_RETURN_RATE = 0.04;

const INPUT_NUMBER_WIDTH = 260;

function formatMoney(n: number) {
  return new Intl.NumberFormat("zh-CN", {
    style: "decimal",
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(n);
}

interface FormValues {
  purchasePrice: number;
  oneTimeFee: number;
  analysisYears: number;
  mileagePerYear: number;
  energyCostPerKm: number;
  insurancePerYear: number;
  maintenancePerYear: number;
  parkingPerYear: number;
  violationAccidentPerYear: number;
  vehicleType: "fuel" | "ev";
  scrapValue: number;
  finalResidualValue: number;
  marketReturnRate: number;
}

const UsedCarHome = () => {
  const [form] = Form.useForm<FormValues>();
  const formValues = useWatch([], form) as FormValues | undefined;

  const result = useMemo(() => {
    const vals = formValues as Partial<FormValues> | undefined;
    if (!vals || typeof vals !== "object") return null;
    const purchasePrice = vals.purchasePrice ?? DEFAULT_PURCHASE_PRICE;
    const oneTimeFee = vals.oneTimeFee ?? DEFAULT_ONE_TIME_FEE;
    const analysisYears = vals.analysisYears ?? DEFAULT_ANALYSIS_YEARS;
    const mileagePerYear = vals.mileagePerYear ?? DEFAULT_MILEAGE;
    const energyCostPerKm =
      vals.energyCostPerKm ?? DEFAULT_ENERGY_COST_PER_KM;
    const insurancePerYear = vals.insurancePerYear ?? DEFAULT_INSURANCE;
    const maintenancePerYear =
      vals.maintenancePerYear ?? DEFAULT_MAINTENANCE;
    const parkingPerYear = vals.parkingPerYear ?? DEFAULT_PARKING_FEE_PER_YEAR;
    const violationAccidentPerYear =
      vals.violationAccidentPerYear ??
      DEFAULT_VIOLATION_ACCIDENT_FEE_PER_YEAR;
    const finalResidualValue =
      vals.finalResidualValue ?? DEFAULT_FINAL_RESIDUAL;
    const scrapValue = vals.scrapValue ?? DEFAULT_SCRAP_VALUE;
    const marketReturnRate =
      vals.marketReturnRate ?? DEFAULT_MARKET_RETURN_RATE;

    if (
      purchasePrice <= 0 ||
      oneTimeFee < 0 ||
      !Number.isInteger(analysisYears) ||
      analysisYears < 1 ||
      mileagePerYear <= 0 ||
      energyCostPerKm < 0 ||
      insurancePerYear < 0 ||
      maintenancePerYear < 0 ||
      parkingPerYear < 0 ||
      violationAccidentPerYear < 0 ||
      scrapValue < 0 ||
      scrapValue > purchasePrice ||
      finalResidualValue < 0 ||
      finalResidualValue > purchasePrice ||
      marketReturnRate < 0
    ) {
      return null;
    }

    return calcUsedCarCost({
      purchasePrice,
      oneTimeFee,
      analysisYears,
      mileagePerYear,
      energyCostPerKm,
      insurancePerYear,
      maintenancePerYear,
      parkingPerYear,
      violationAccidentPerYear,
      finalResidualValue,
      scrapValue,
      marketReturnRate,
    });
  }, [formValues]);

  const reportRef = useRef<HTMLDivElement>(null);
  const [isSavingReport, setIsSavingReport] = useState(false);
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
        filename: "used-car-cost-report.png",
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
    const series = result.financial.series;
    const years = series.map((point) => point.year);
    chart.setOption({
      backgroundColor: "transparent",
      tooltip: {
        trigger: "axis",
        valueFormatter: (value: number) =>
          `${round(divide(value, 10000), 2)} 万元`,
      },
      legend: {
        data: [
          "累计现金支出",
          "机会成本财富",
          "当年卖出残值",
          "净财富缩水",
        ],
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
          name: "累计现金支出",
          type: "line",
          data: series.map((point) => point.totalOutflow),
          smooth: true,
        },
        {
          name: "机会成本财富",
          type: "line",
          data: series.map((point) => point.opportunityCostWealth),
          smooth: true,
        },
        {
          name: "当年卖出残值",
          type: "line",
          data: years.map((year) => result.residualByYear[year] ?? 0),
          smooth: true,
        },
        {
          name: "净财富缩水",
          type: "line",
          data: series.map((point) => point.netWealthLoss),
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
    const data = [
      { value: result.depreciation, name: "折旧（购车价-残值）" },
      { value: result.oneTimeFee, name: "一次性费用" },
      { value: result.totalInsurance, name: "保险" },
      { value: result.totalMaintenance, name: "保养维修" },
      { value: result.totalEnergy, name: "能源" },
      { value: result.totalParking, name: "停车" },
      { value: result.totalViolationAccident, name: "事故违章" },
    ].filter((item) => item.value > 0);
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
          data,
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
                低价二手车使用成本与财务影响
              </Typography.Title>
              {!isSavingReport && (
                <Button type="primary" onClick={handleSaveReport}>
                  保存报告为图片
                </Button>
              )}
            </div>

            <Form
              form={form}
              layout="vertical"
              initialValues={{
                purchasePrice: DEFAULT_PURCHASE_PRICE,
                oneTimeFee: DEFAULT_ONE_TIME_FEE,
                analysisYears: DEFAULT_ANALYSIS_YEARS,
                mileagePerYear: DEFAULT_MILEAGE,
                energyCostPerKm: DEFAULT_ENERGY_COST_PER_KM,
                insurancePerYear: DEFAULT_INSURANCE,
                maintenancePerYear: DEFAULT_MAINTENANCE,
                parkingPerYear: DEFAULT_PARKING_FEE_PER_YEAR,
                violationAccidentPerYear: DEFAULT_VIOLATION_ACCIDENT_FEE_PER_YEAR,
                vehicleType: "fuel",
                scrapValue: DEFAULT_SCRAP_VALUE,
                finalResidualValue: DEFAULT_FINAL_RESIDUAL,
                marketReturnRate: DEFAULT_MARKET_RETURN_RATE,
              }}
            >
              <Typography.Title level={5}>购车与使用参数</Typography.Title>
              <Form.Item
                name="purchasePrice"
                label="购车价（元）"
                rules={[
                  { required: true, message: "请输入购车价" },
                  { type: "number", min: 1, message: "购车价须大于 0" },
                ]}
              >
                <InputNumber
                  style={{ width: INPUT_NUMBER_WIDTH }}
                  min={1}
                  suffix="元"
                />
              </Form.Item>
              <Form.Item
                name="oneTimeFee"
                label="过户、上牌、整备等一次性费用（元）"
                rules={[
                  { type: "number", min: 0, message: "不能为负" },
                ]}
              >
                <InputNumber
                  style={{ width: INPUT_NUMBER_WIDTH }}
                  min={0}
                  suffix="元"
                />
              </Form.Item>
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
                  { type: "number", min: 1, message: "年里程须大于 0" },
                ]}
              >
                <InputNumber
                  style={{ width: INPUT_NUMBER_WIDTH }}
                  min={1}
                  suffix="公里"
                />
              </Form.Item>
              <Form.Item
                name="energyCostPerKm"
                label="每公里能源费用"
                rules={[
                  { type: "number", min: 0, message: "不能为负" },
                ]}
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
                年度使用费用
              </Typography.Title>
              <Form.Item
                name="insurancePerYear"
                label="年保险（元/年）"
                rules={[
                  { type: "number", min: 0, message: "不能为负" },
                ]}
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
                rules={[
                  { type: "number", min: 0, message: "不能为负" },
                ]}
                extra="低价二手车建议预留较高的保养与维修预算。"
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
                rules={[
                  { type: "number", min: 0, message: "不能为负" },
                ]}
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
                rules={[
                  { type: "number", min: 0, message: "不能为负" },
                ]}
              >
                <InputNumber
                  style={{ width: INPUT_NUMBER_WIDTH }}
                  min={0}
                  suffix="元/年"
                />
              </Form.Item>

              <Typography.Title level={5} className="!mt-6">
                残值与机会成本
              </Typography.Title>
              <Form.Item
                name="vehicleType"
                label="车辆类型"
                extra="不同类型车辆的报废保底残值参考不同：普通燃油家用轿车约 2,000–3,600 元，新能源车约 4,000–8,000 元。"
              >
                <Select
                  style={{ width: INPUT_NUMBER_WIDTH }}
                  options={[
                    { label: "燃油车", value: "fuel" },
                    { label: "新能源车", value: "ev" },
                  ]}
                  onChange={(value: "fuel" | "ev") => {
                    const prevScrap = form.getFieldValue("scrapValue") as
                      | number
                      | undefined;
                    const currentResidual = form.getFieldValue(
                      "finalResidualValue"
                    ) as number | undefined;
                    const nextScrap =
                      value === "ev" ? SCRAP_VALUE_EV : SCRAP_VALUE_FUEL;
                    form.setFieldValue("scrapValue", nextScrap);
                    if (
                      typeof currentResidual === "number" &&
                      (typeof prevScrap !== "number" ||
                        currentResidual <= prevScrap ||
                        currentResidual < nextScrap)
                    ) {
                      form.setFieldValue("finalResidualValue", nextScrap);
                    }
                  }}
                />
              </Form.Item>
              <Form.Item
                name="scrapValue"
                label="报废保底残值（元）"
                dependencies={["purchasePrice"]}
                rules={[
                  { required: true, message: "请输入报废保底残值" },
                  { type: "number", min: 0, message: "不能为负" },
                  {
                    validator: (_, value) => {
                      const purchasePrice = form.getFieldValue("purchasePrice") as
                        | number
                        | undefined;
                      if (
                        typeof value === "number" &&
                        typeof purchasePrice === "number" &&
                        value > purchasePrice
                      ) {
                        return Promise.reject(
                          new Error("报废保底残值不能高于购车价")
                        );
                      }
                      return Promise.resolve();
                    },
                  },
                ]}
                extra="车辆报废也有价值：普通燃油家用轿车按约 1.2–1.4 吨 × 2,500–2,800 元/吨估算，取 3,000 元；新能源车因电池回收价值较高，默认 6,000 元。可按当地行情调整。"
              >
                <InputNumber
                  style={{ width: INPUT_NUMBER_WIDTH }}
                  min={0}
                  suffix="元"
                />
              </Form.Item>
              <Form.Item
                name="finalResidualValue"
                label="期末预计残值（元）"
                dependencies={["purchasePrice"]}
                rules={[
                  { type: "number", min: 0, message: "不能为负" },
                  {
                    validator: (_, value) => {
                      const purchasePrice = form.getFieldValue("purchasePrice") as
                        | number
                        | undefined;
                      if (
                        typeof value === "number" &&
                        typeof purchasePrice === "number" &&
                        value > purchasePrice
                      ) {
                        return Promise.reject(
                          new Error("期末残值不能高于购车价")
                        );
                      }
                      return Promise.resolve();
                    },
                  },
                ]}
                extra="持有期末卖二手的预计价格。若低于报废保底残值，则按报废保底残值计算（直接报废可填 0）；各年残值按直线折旧从购车价衰减到该期末残值。"
              >
                <InputNumber
                  style={{ width: INPUT_NUMBER_WIDTH }}
                  min={0}
                  suffix="元"
                />
              </Form.Item>
              <Form.Item
                name="marketReturnRate"
                label="理财年化收益率（机会成本）"
                rules={[
                  { required: true },
                  { type: "number", min: 0, message: "不能为负" },
                ]}
                extra="用于衡量购车款与养车支出若拿去理财、期末本应获得的财富。"
              >
                <InputNumber
                  style={{ width: INPUT_NUMBER_WIDTH }}
                  min={0}
                  step={0.01}
                  suffix="如 0.04 即 4%"
                />
              </Form.Item>
            </Form>

            {result && (
              <>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mt-6">
                  <Card size="small" title="使用成本（不含购车与折旧）">
                    <Statistic
                      title="年使用成本"
                      value={formatMoney(result.annualUsageCost)}
                      suffix="元/年"
                    />
                    <Statistic
                      title="月使用成本"
                      value={formatMoney(result.monthlyUsageCost)}
                      suffix="元/月"
                    />
                    <Statistic
                      title="每公里使用成本"
                      value={result.usageCostPerKm.toFixed(2)}
                      suffix="元/公里"
                    />
                    <Statistic
                      title="持有期总使用成本"
                      value={formatMoney(result.totalUsageCost)}
                      suffix="元"
                    />
                  </Card>
                  <Card size="small" title="综合持有成本（名义口径）">
                    <Statistic
                      title="账面总支出"
                      value={formatMoney(result.totalCashOutflow)}
                      suffix="元"
                    />
                    <Statistic
                      title="账面折旧（购车价-期末残值）"
                      value={formatMoney(result.depreciation)}
                      suffix="元"
                    />
                    <Statistic
                      title="期末残值（保底/卖价取高）"
                      value={formatMoney(result.finalResidualValue)}
                      suffix="元"
                    />
                    <Statistic
                      title="净持有成本（总支出-残值）"
                      value={formatMoney(result.netOwnershipCost)}
                      suffix="元"
                    />
                    <Statistic
                      title="年均综合成本"
                      value={formatMoney(result.averageAnnualOwnershipCost)}
                      suffix="元/年"
                    />
                    <Statistic
                      title="月均综合成本"
                      value={formatMoney(result.averageMonthlyOwnershipCost)}
                      suffix="元/月"
                    />
                    <Statistic
                      title="每公里综合成本"
                      value={result.ownershipCostPerKm.toFixed(2)}
                      suffix="元/公里"
                    />
                    <Typography.Text
                      type="secondary"
                      className="text-xs block mt-1"
                    >
                      报废保底残值 ¥{formatMoney(result.scrapValue)}
                      ；折旧上限 = 购车价 − 报废保底残值。
                    </Typography.Text>
                  </Card>
                </div>

                <div className="mt-4">
                  <Card size="small" title="实际财务影响（机会成本口径）">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4">
                      <Statistic
                        title="错失的理财收益"
                        value={formatMoney(
                          result.financial.summary.lostInvestmentGain
                        )}
                        suffix="元"
                      />
                      <Statistic
                        title="净财富缩水"
                        value={formatMoney(
                          result.financial.summary.netWealthImpact
                        )}
                        suffix="元"
                      />
                      <Statistic
                        title="年均实际财务成本"
                        value={formatMoney(
                          result.financial.efficiency.annualCost
                        )}
                        suffix="元/年"
                      />
                      <Statistic
                        title="月均实际财务成本"
                        value={formatMoney(
                          result.financial.efficiency.monthlyCost
                        )}
                        suffix="元/月"
                      />
                    </div>
                    <Typography.Text
                      type="secondary"
                      className="text-xs block mt-2"
                    >
                      净财富缩水 = 假设不买车、把购车款与养车支出按理财年化收益率复利投入，期末本应拥有的财富 − 期末卖车残值。
                    </Typography.Text>
                  </Card>
                </div>

                <div className="mt-6">
                  <Typography.Title level={5}>
                    现金流与财富随年份变化
                  </Typography.Title>
                  <Typography.Text
                    type="secondary"
                    className="text-xs block mb-2"
                  >
                    累计现金支出含购车款、一次性费用与各年使用成本；当年卖出残值按直线折旧估算；净财富缩水 = 机会成本财富 − 当年残值。
                  </Typography.Text>
                  <div ref={lineChartRef} style={{ height: 320 }} />
                </div>

                <div className="mt-6">
                  <Typography.Title level={5}>
                    持有期净成本构成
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

export default UsedCarHome;

import { getLoginFailures, getRateLimitHits, getTopPaths, type LoginFailureReport, type TopPathItem } from "@/api/monitoring";
import { dataScopeLabel } from "@/api/platform";
import useReport from "@/hooks/useReport";
import { Alert, Button, Col, Row, Segmented, Space, Statistic, Table, Tag, Typography } from "antd";
import { useCallback, useState } from "react";

const REASON_LABELS: Record<string, string> = {
  "invalid username or password": "账号或密码错误",
  "invalid captcha": "验证码错误",
  "user disabled": "账号已禁用",
  "user locked": "账号已锁定",
  "password expired": "密码已过期",
  unknown: "未知原因"
};

function reasonLabel(reason: string) {
  const text = String(reason || "").trim();
  if (!text) return "未知原因";
  return REASON_LABELS[text.toLowerCase()] || text;
}

const METHOD_COLORS: Record<string, string> = {
  GET: "blue",
  POST: "green",
  PUT: "gold",
  PATCH: "purple",
  DELETE: "red"
};

type TrafficReport = {
  failures?: LoginFailureReport;
  topPaths?: TopPathItem[];
  rateLimitHits?: number;
};

async function fetchTrafficReport(days: number, signal: AbortSignal): Promise<TrafficReport> {
  const [failures, topPaths, rateLimitHits] = await Promise.allSettled([getLoginFailures(days, signal), getTopPaths(days, 20, signal), getRateLimitHits(signal)]);
  if (failures.status === "rejected" && topPaths.status === "rejected" && rateLimitHits.status === "rejected") {
    throw new Error("安全与流量统计加载失败");
  }
  return {
    failures: failures.status === "fulfilled" ? failures.value : undefined,
    topPaths: topPaths.status === "fulfilled" ? topPaths.value : undefined,
    rateLimitHits: rateLimitHits.status === "fulfilled" ? rateLimitHits.value : undefined
  };
}

export default function SecurityTraffic() {
  const [days, setDays] = useState(7);
  const load = useCallback((signal: AbortSignal) => fetchTrafficReport(days, signal), [days]);
  const { data, loading, failed, refresh } = useReport(load);

  const failures = data?.failures;
  const topPaths = data?.topPaths;
  const rateLimitHits = data?.rateLimitHits;
  const failureTotal = (failures?.list || []).reduce((sum, item) => sum + Number(item.count || 0), 0);
  const topPathTotal = (topPaths || []).reduce((sum, item) => sum + Number(item.total_count || 0), 0);
  const topPathFailed = (topPaths || []).reduce((sum, item) => sum + Number(item.fail_count || 0), 0);

  return (
    <section className="admin-card" aria-label="登录安全与限流监控">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="m-0 text-base font-semibold">登录失败归因与限流监控</h2>
          {failures?.data_scope ? (
            <Typography.Text type="secondary" className="text-xs">
              登录失败数据范围：{dataScopeLabel(failures.data_scope)}
            </Typography.Text>
          ) : null}
        </div>
        <Space wrap>
          <Segmented aria-label="安全监控统计时段" options={[1, 7, 30].map(value => ({ value, label: `近 ${value} 天` }))} value={days} onChange={setDays} />
          <Button size="small" onClick={refresh} loading={loading}>
            刷新监控
          </Button>
        </Space>
      </div>

      {failed ? (
        <Alert type="warning" showIcon title="登录失败归因、高频路径与限流统计加载失败，请刷新重试" />
      ) : (
        <>
          <Row gutter={[12, 12]} className="mb-3">
            <Col xs={24} sm={8}>
              <div className="rounded border border-black/5 bg-black/[0.02] p-3">
                <Statistic
                  title="进程内 429 限流命中"
                  value={rateLimitHits ?? "—"}
                  suffix={rateLimitHits != null ? "次" : undefined}
                  valueStyle={rateLimitHits && rateLimitHits > 0 ? { color: "#cf1322" } : undefined}
                />
                <Typography.Text type="secondary" className="text-xs">
                  服务端启动以来累计计数
                </Typography.Text>
              </div>
            </Col>
            <Col xs={12} sm={8}>
              <div className="rounded border border-black/5 bg-black/[0.02] p-3">
                <Statistic title={`近 ${days} 天登录失败`} value={failures ? failureTotal : "—"} suffix={failures ? "次" : undefined} />
                <Typography.Text type="secondary" className="text-xs">
                  {failures ? `涉及 ${failures.list.length} 类失败原因` : "暂不可用"}
                </Typography.Text>
              </div>
            </Col>
            <Col xs={12} sm={8}>
              <div className="rounded border border-black/5 bg-black/[0.02] p-3">
                <Statistic title={`近 ${days} 天 Top20 路径请求`} value={topPaths ? topPathTotal : "—"} suffix={topPaths ? "次" : undefined} />
                <Typography.Text type="secondary" className="text-xs">
                  {topPaths ? `其中 ≥400 错误 ${topPathFailed} 次` : "暂不可用"}
                </Typography.Text>
              </div>
            </Col>
          </Row>

          <Row gutter={[16, 16]}>
            <Col xs={24} lg={10}>
              <div className="mb-2 flex items-center justify-between">
                <Typography.Text strong>登录失败归因</Typography.Text>
                <Typography.Text type="secondary" className="text-xs">
                  按原因聚合
                </Typography.Text>
              </div>
              {!loading && !failures ? (
                <Alert type="warning" showIcon title="登录失败归因加载失败" />
              ) : (
                <Table
                  size="small"
                  loading={loading}
                  dataSource={failures?.list ?? []}
                  rowKey={row => `${row.reason}-${row.code || ""}`}
                  pagination={false}
                  locale={{ emptyText: "该时段暂无登录失败记录" }}
                  columns={[
                    {
                      title: "失败原因",
                      dataIndex: "reason",
                      render: (value: string) => {
                        const translated = reasonLabel(value);
                        return translated !== value ? (
                          <span>
                            {translated}
                            <div className="text-xs text-black/45">{value}</div>
                          </span>
                        ) : (
                          <span className="break-all">{translated}</span>
                        );
                      }
                    },
                    {
                      title: "错误码",
                      dataIndex: "code",
                      width: 88,
                      render: (code?: string) => (code ? <Tag color="orange">{code}</Tag> : "—")
                    },
                    { title: "次数", dataIndex: "count", width: 72, align: "right" }
                  ]}
                />
              )}
            </Col>

            <Col xs={24} lg={14}>
              <div className="mb-2 flex items-center justify-between">
                <Typography.Text strong>高频访问路径 Top 20</Typography.Text>
                <Typography.Text type="secondary" className="text-xs">
                  总请求 / 成功 / 错误
                </Typography.Text>
              </div>
              {!loading && !topPaths ? (
                <Alert type="warning" showIcon title="高频路径统计加载失败" />
              ) : (
                <Table
                  size="small"
                  loading={loading}
                  dataSource={topPaths ?? []}
                  rowKey={row => `${row.method}:${row.path}`}
                  pagination={{ pageSize: 8, hideOnSinglePage: true, size: "small" }}
                  locale={{ emptyText: "该时段暂无访问记录" }}
                  columns={[
                    {
                      title: "方法",
                      dataIndex: "method",
                      width: 76,
                      render: (method: string) => <Tag color={METHOD_COLORS[method] || "default"}>{method}</Tag>
                    },
                    {
                      title: "路径",
                      dataIndex: "path",
                      render: (path: string) => <span className="break-all">{path}</span>
                    },
                    { title: "总数", dataIndex: "total_count", width: 72, align: "right" },
                    {
                      title: "错误",
                      dataIndex: "fail_count",
                      width: 72,
                      align: "right",
                      render: (count: number) => (count > 0 ? <Typography.Text type="danger">{count}</Typography.Text> : 0)
                    }
                  ]}
                />
              )}
            </Col>
          </Row>
        </>
      )}
    </section>
  );
}

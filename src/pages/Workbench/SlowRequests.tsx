import { hasPermission } from "@/api/announcement";
import { getSlowRequests } from "@/api/monitoring";
import useReport from "@/hooks/useReport";
import { canAccessMenuPath } from "@/utils/menuUtils";
import { Alert, Button, Segmented, Space, Table, Typography } from "antd";
import { useCallback, useState } from "react";
import { Link } from "react-router";

const auditPath = "/management/auditadmin";

export default function SlowRequests() {
  const [days, setDays] = useState(7);
  const load = useCallback((signal: AbortSignal) => getSlowRequests(days, signal), [days]);
  const { data, loading, failed, refresh } = useReport(load);
  const canAudit = (hasPermission("audit:read") || hasPermission("*")) && canAccessMenuPath(auditPath);

  return (
    <section className="admin-card" aria-label="慢请求排行">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h2 className="m-0 text-base font-semibold">慢请求排行</h2>
        <Space wrap>
          <Segmented aria-label="慢请求统计时段" options={[1, 7, 30].map(value => ({ value, label: "近 " + value + " 天" }))} value={days} onChange={setDays} />
          <Button size="small" onClick={refresh} loading={loading}>
            刷新排行
          </Button>
        </Space>
      </div>
      {failed ? (
        <Alert type="warning" showIcon title="慢请求统计加载失败，请刷新重试" />
      ) : (
        <Table
          size="small"
          dataSource={data ?? []}
          loading={loading}
          rowKey="path"
          pagination={false}
          locale={{ emptyText: "该时段暂无慢请求记录" }}
          columns={[
            { title: "请求路径", dataIndex: "path", render: (path: string) => <span className="break-all">{path || "未知路径"}</span> },
            { title: "记录数", dataIndex: "count", width: 85, align: "right" },
            {
              title: "操作",
              width: 96,
              hidden: !canAudit,
              render: (_, row) => {
                if (!row.path) return "—";
                const query = new URLSearchParams({ slowPath: row.path, days: String(days) });
                return <Link to={{ pathname: auditPath, search: query.toString() }}>查看审计</Link>;
              }
            }
          ]}
        />
      )}
      <Typography.Text type="secondary">按审计记录数列出前 20 条路径，同一路径每分钟最多记录一次。</Typography.Text>
    </section>
  );
}

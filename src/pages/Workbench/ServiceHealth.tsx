import { getHealthReport } from "@/api/monitoring";
import useReport from "@/hooks/useReport";
import { Alert, Button, Descriptions, Skeleton, Tag } from "antd";

export default function ServiceHealth() {
  const { data, loading, refresh } = useReport(getHealthReport);
  const { status, mail } = data ?? {};
  return (
    <section className="admin-card" aria-label="服务健康">
      <div className="mb-3 flex items-center justify-between">
        <h2 className="m-0 text-base font-semibold">服务健康</h2>
        <Button size="small" onClick={refresh} loading={loading}>
          刷新状态
        </Button>
      </div>
      {loading ? (
        <Skeleton active paragraph={{ rows: 1 }} />
      ) : (
        <>
          {(!status || !mail) && (
            <Alert
              className="mb-3"
              showIcon
              type="warning"
              title={status ? "邮件状态加载失败，请刷新重试" : mail ? "数据库和任务状态加载失败，请刷新重试" : "服务状态加载失败，请刷新重试"}
            />
          )}
          {status?.draining && <Alert className="mb-3" showIcon type="warning" title="服务正在停止接收新请求" />}
          <Descriptions layout="vertical" column={{ xs: 1, sm: 2, md: 3 }} size="small">
            <Descriptions.Item label="数据库">
              {status ? (
                <>
                  <Tag color={status.database_ok ? "green" : "red"}>{status.database_ok ? "连接正常" : "连接失败"}</Tag>
                  {status.database_latency_ms != null && <span>{status.database_latency_ms} ms</span>}
                </>
              ) : (
                "暂不可用"
              )}
            </Descriptions.Item>
            <Descriptions.Item label="邮件发送">
              {mail ? (
                <>
                  <Tag color={mail.ok ? "green" : "red"}>{mail.ok ? "未熔断" : "已熔断"}</Tag>
                  {mail.mail_pending != null && <span>待发送 {mail.mail_pending} 封</span>}
                </>
              ) : (
                "暂不可用"
              )}
            </Descriptions.Item>
            <Descriptions.Item label="近 24 小时任务失败">
              {status?.job_failures_24h != null ? <Tag color={status.job_failures_24h ? "orange" : "green"}>{status.job_failures_24h} 次</Tag> : "暂不可用"}
            </Descriptions.Item>
          </Descriptions>
        </>
      )}
    </section>
  );
}

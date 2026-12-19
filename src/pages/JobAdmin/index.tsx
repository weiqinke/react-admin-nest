import { hasPermission } from "@/api/announcement";
import { cancelJobRun, listJobRuns, listJobs, previewJob, runJob, setJobEnabled } from "@/api/platform";
import PageIntroduction from "@/components/PageIntroduction";
import { Alert, Button, Descriptions, Drawer, Form, InputNumber, Modal, Segmented, Space, Spin, Switch, Table, Tag, Typography, message } from "antd";
import Schedule from "./Schedule";
import { FC, useEffect, useState } from "react";

const infos = [{ title: "系统管理" }, { title: "定时任务" }];

function intervalText(seconds: number) {
  if (!seconds) return "—";
  if (seconds % 86400 === 0) return `${seconds / 86400} 天`;
  if (seconds % 3600 === 0) return `${seconds / 3600} 小时`;
  return `${seconds} 秒`;
}

const JobAdmin: FC = () => {
  const [list, setList] = useState<any[]>([]);
  const [view, setView] = useState("任务列表");
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [runs, setRuns] = useState<any[]>([]);
  const [code, setCode] = useState("");
  const [runTarget, setRunTarget] = useState<any>(null);
  const [runningWithParams, setRunningWithParams] = useState(false);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [previewData, setPreviewData] = useState<any>(null);
  const [runForm] = Form.useForm();
  const canWrite = hasPermission("job:write") || hasPermission("*");

  const openParamRun = (row: any) => {
    setRunTarget(row);
    setPreviewData(null);
    runForm.resetFields();
    if (row.code === "log.purge") {
      runForm.setFieldsValue({ retention_days: 90 });
    }
  };

  const loadPurgePreview = async () => {
    if (runTarget?.code !== "log.purge") return;
    const retentionDays = runForm.getFieldValue("retention_days");
    setPreviewLoading(true);
    try {
      const res = await previewJob("log.purge", retentionDays || undefined);
      setPreviewData(res.data?.data || null);
    } catch {
      setPreviewData(null);
    } finally {
      setPreviewLoading(false);
    }
  };

  const submitParamRun = async (values: { retention_days?: number }) => {
    if (!runTarget?.code) return;
    const params: Record<string, number> = {};
    if (values.retention_days != null) params.retention_days = Number(values.retention_days);
    setRunningWithParams(true);
    try {
      const res = await runJob(runTarget.code, Object.keys(params).length ? params : undefined);
      const run = res.data?.data;
      message.success(run?.message ? `已执行：${run.message}` : "已执行");
      setRunTarget(null);
      setPreviewData(null);
      load();
    } finally {
      setRunningWithParams(false);
    }
  };

  const load = () => {
    setLoading(true);
    setFailed(false);
    listJobs()
      .then(res => setList(res.data?.data?.list || []))
      .catch(() => setFailed(true))
      .finally(() => setLoading(false));
  };

  const openRuns = (jobCode: string) => {
    setCode(jobCode);
    listJobRuns(jobCode, 20)
      .then(res => setRuns(res.data?.data?.list || []))
      .catch(() => setRuns([]));
  };

  const refreshRuns = () => {
    if (!code) return;
    listJobRuns(code, 20)
      .then(res => setRuns(res.data?.data?.list || []))
      .catch(() => setRuns([]));
  };

  useEffect(() => {
    load();
  }, []);

  const columns: any = [
    { title: "任务", dataIndex: "name" },
    { title: "编码", dataIndex: "code" },
    {
      title: "调度",
      width: 160,
      render: (row: any) =>
        row.cron_expr ? (
          <span>
            cron <code>{row.cron_expr}</code>
          </span>
        ) : (
          intervalText(row.interval_seconds)
        )
    },
    {
      title: "处理器",
      dataIndex: "has_handler",
      width: 90,
      render: (value: boolean) => (value ? <Tag color="blue">已注册</Tag> : <Tag>无</Tag>)
    },
    {
      title: "启用",
      dataIndex: "enabled",
      width: 90,
      render: (enabled: boolean, row: any) => (
        <Switch
          checked={Boolean(enabled)}
          disabled={!canWrite}
          onChange={async checked => {
            await setJobEnabled(row.code, checked);
            message.success(checked ? "已启用" : "已停用");
            load();
          }}
        />
      )
    },
    {
      title: "最近结果",
      dataIndex: "last_status",
      width: 110,
      render: (value: string) => (value ? <Tag color={value === "success" ? "green" : "red"}>{value === "success" ? "成功" : "失败"}</Tag> : "—")
    },
    { title: "最近执行", dataIndex: "last_run_at", responsive: ["lg"], width: 180, render: (value: string) => value || "—" },
    { title: "下次执行", dataIndex: "next_run_at", responsive: ["lg"], width: 180, render: (value: string) => value || "—" },
    { title: "错误", dataIndex: "last_error", ellipsis: true, responsive: ["xl"], render: (value: string) => value || "—" },
    {
      title: "操作",
      width: 260,
      render: (row: any) => (
        <Space>
          {canWrite ? (
            <>
              <Button
                size="small"
                type="primary"
                onClick={async () => {
                  await runJob(row.code);
                  message.success("已执行");
                  load();
                }}>
                立即执行
              </Button>
              <Button size="small" onClick={() => openParamRun(row)}>
                带参执行
              </Button>
            </>
          ) : null}
          <Button size="small" onClick={() => openRuns(row.code)}>
            记录
          </Button>
        </Space>
      )
    }
  ];

  return (
    <div className="admin-page">
      <PageIntroduction
        infos={infos}
        introduction="有 cron_expr（五段）时按表达式触发，否则用固定间隔。ticket.due_remind 会给到期未关闭工单发一次提醒。announcement.start 在预约公告到点后补发「新公告」。log.purge 按保留天数清理日志。"
      />
      <div className="admin-card">
        <Space className="mb-3" wrap>
          <Segmented options={["任务列表", "任务排期"]} value={view} onChange={setView} />
          <Button onClick={load} loading={loading}>
            刷新
          </Button>
        </Space>
        <Spin spinning={loading}>
          {failed ? (
            <Alert type="warning" showIcon title="任务加载失败，请刷新重试" />
          ) : view === "任务排期" ? (
            <Schedule jobs={list} onHistory={openRuns} />
          ) : (
            <Table rowKey="code" columns={columns} dataSource={list} pagination={false} scroll={{ x: 1280 }} />
          )}
        </Spin>
      </div>
      <Drawer open={Boolean(code)} title={code ? `${code} 的执行记录` : "执行记录"} size={640} onClose={() => setCode("")}>
        <Table
          rowKey="id"
          dataSource={runs}
          pagination={false}
          columns={[
            { title: "开始", dataIndex: "started_at" },
            { title: "结束", dataIndex: "finished_at", render: (value: string) => value || "—" },
            {
              title: "结果",
              dataIndex: "status",
              width: 100,
              render: (value: string) => {
                const color = value === "success" ? "green" : value === "running" ? "blue" : value === "cancelled" ? "default" : "red";
                const label = value === "success" ? "成功" : value === "running" ? "运行中" : value === "cancelled" ? "已取消" : "失败";
                return <Tag color={color}>{label}</Tag>;
              }
            },
            { title: "说明", dataIndex: "message", ellipsis: true },
            {
              title: "操作",
              width: 90,
              render: (row: any) =>
                canWrite && (row.status === "running" || !row.finished_at) ? (
                  <Button
                    size="small"
                    danger
                    onClick={async () => {
                      await cancelJobRun(String(row.id));
                      message.success("已请求取消");
                      refreshRuns();
                      load();
                    }}>
                    取消
                  </Button>
                ) : null
            }
          ]}
        />
      </Drawer>
      <Modal
        open={Boolean(runTarget)}
        title={runTarget ? `带参执行：${runTarget.name || runTarget.code}` : "带参执行"}
        okText="执行任务"
        cancelText="取消"
        confirmLoading={runningWithParams}
        onOk={() => runForm.submit()}
        onCancel={() => {
          setRunTarget(null);
          setPreviewData(null);
        }}
        destroyOnHidden>
        <Form form={runForm} layout="vertical" onFinish={submitParamRun}>
          <Alert
            className="mb-3"
            type="info"
            showIcon
            title={
              runTarget?.code === "log.purge"
                ? "本次手动执行传入的 retention_days 将临时覆盖系统参数 log.retention_days，并记录到本次执行说明中。"
                : "后端白名单支持传入 retention_days（1–3650）。留空将按任务默认配置执行，传入值会写入本次执行记录。"
            }
          />
          <Form.Item
            name="retention_days"
            label="日志保留天数（retention_days）"
            extra="范围 1–3650 天；留空则使用默认系统参数。"
            rules={[
              {
                validator: (_, value) => {
                  if (value == null || value === "") return Promise.resolve();
                  if (Number.isInteger(value) && value >= 1 && value <= 3650) return Promise.resolve();
                  return Promise.reject(new Error("请填写 1 到 3650 之间的整数"));
                }
              }
            ]}>
            <InputNumber min={1} max={3650} precision={0} placeholder="留空按默认配置执行" className="w-full" />
          </Form.Item>
          {runTarget?.code === "log.purge" ? (
            <div className="mb-2">
              <Space className="mb-2">
                <Button size="small" loading={previewLoading} onClick={loadPurgePreview}>
                  预估将清理条数
                </Button>
                <Typography.Text type="secondary" className="text-xs">
                  调用 GET /api/jobs/log.purge/preview，仅统计不删除
                </Typography.Text>
              </Space>
              {previewData ? (
                <Descriptions size="small" bordered column={3}>
                  <Descriptions.Item label="登录日志">{previewData.login_log ?? 0}</Descriptions.Item>
                  <Descriptions.Item label="审计日志">{previewData.audit_log ?? 0}</Descriptions.Item>
                  <Descriptions.Item label="访问日志">{previewData.api_access_log ?? 0}</Descriptions.Item>
                </Descriptions>
              ) : null}
            </div>
          ) : null}
        </Form>
      </Modal>
    </div>
  );
};

export default JobAdmin;

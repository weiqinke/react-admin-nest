import { Button, Space, Table, Tag } from "antd";
import dayjs from "dayjs";

type Job = { code: string; name: string; enabled: boolean; next_run_at?: string; failure_streak?: number };

export default function Schedule({ jobs, onHistory }: { jobs: Job[]; onHistory: (code: string) => void }) {
  const times = new Map<number, number>();
  const rows = jobs
    .filter(job => job.enabled)
    .map(job => {
      const date = job.next_run_at ? dayjs(job.next_run_at) : null;
      const time = date?.isValid() ? date.valueOf() : null;
      const minute = time === null ? null : Math.floor(time / 60000);
      if (minute !== null) times.set(minute, (times.get(minute) || 0) + 1);
      return { ...job, time, minute };
    })
    .sort((a, b) => (a.time ?? Infinity) - (b.time ?? Infinity));
  const concentrated = [...times.values()].filter(count => count > 1).length;
  const missing = rows.filter(row => row.time === null).length;

  return (
    <>
      <Space wrap className="mb-3">
        <span>已启用 {rows.length} 项 · 服务器时间</span>
        {concentrated > 0 && <Tag color="orange">{concentrated} 个时段有多项任务在同一分钟执行</Tag>}
        {missing > 0 && <Tag>{missing} 项待排期</Tag>}
      </Space>
      <Table
        rowKey="code"
        size="small"
        pagination={false}
        scroll={{ x: 660 }}
        dataSource={rows}
        locale={{ emptyText: "暂无已启用的任务" }}
        columns={[
          { title: "下次执行", width: 190, render: (_, row) => (row.time === null ? "待排期" : dayjs(row.time).format("YYYY-MM-DD HH:mm:ss")) },
          { title: "任务", render: (_, row) => row.name || row.code },
          {
            title: "同分钟任务",
            width: 120,
            render: (_, row) => {
              if (row.minute === null) return "—";
              const count = times.get(row.minute) || 1;
              return count > 1 ? <Tag color="orange">{count} 项集中</Tag> : "1 项";
            }
          },
          {
            title: "连续失败",
            width: 110,
            render: (_, row) => (Number(row.failure_streak) > 0 ? <Tag color="red">{row.failure_streak} 次</Tag> : (row.failure_streak ?? "—"))
          },
          {
            title: "操作",
            width: 100,
            render: (_, row) => (
              <Button size="small" type="link" onClick={() => onHistory(row.code)}>
                执行记录
              </Button>
            )
          }
        ]}
      />
    </>
  );
}

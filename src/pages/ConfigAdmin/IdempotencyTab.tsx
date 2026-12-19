import { getIdempotencyRecord, listIdempotencyRecords } from "@/api/ops";
import { Alert, Button, Descriptions, Drawer, Input, Select, Space, Table, Tag, Typography } from "antd";
import dayjs from "dayjs";
import { FC, useCallback, useEffect, useMemo, useState } from "react";

type IdempotencyRecord = {
  id: string;
  user_id: string;
  method: string;
  path: string;
  key: string;
  http_status: number;
  expires_at: string;
  created_at: string;
};

type IdempotencyDetail = {
  key: string;
  first_request_id?: string;
  http_status?: number;
  path?: string;
  method?: string;
  user_id?: string;
  expires_at?: string;
};

const METHOD_COLORS: Record<string, string> = {
  POST: "green",
  PUT: "gold",
  PATCH: "purple",
  DELETE: "red"
};

function formatTime(value?: string) {
  if (!value) return "—";
  const parsed = dayjs(value);
  return parsed.isValid() ? parsed.format("YYYY-MM-DD HH:mm:ss") : value;
}

function isExpired(expiresAt?: string) {
  if (!expiresAt) return false;
  const ts = dayjs(expiresAt).valueOf();
  return Number.isFinite(ts) && ts < Date.now();
}

const IdempotencyTab: FC = () => {
  const [records, setRecords] = useState<IdempotencyRecord[]>([]);
  const [limit, setLimit] = useState(50);
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);
  const [keyword, setKeyword] = useState("");
  const [method, setMethod] = useState<string | undefined>();
  const [detailKey, setDetailKey] = useState("");
  const [detail, setDetail] = useState<IdempotencyDetail | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState("");

  const load = useCallback(
    (nextLimit = limit) => {
      setLoading(true);
      setFailed(false);
      listIdempotencyRecords(nextLimit)
        .then(res => {
          setRecords(res.data?.data?.list || []);
        })
        .catch(() => {
          setRecords([]);
          setFailed(true);
        })
        .finally(() => setLoading(false));
    },
    [limit]
  );

  useEffect(() => {
    load(limit);
  }, [limit, load]);

  const openDetail = (key: string) => {
    const cleanKey = key.trim();
    if (!cleanKey) return;
    setDetailKey(cleanKey);
    setDetail(null);
    setDetailError("");
    setDetailLoading(true);
    getIdempotencyRecord(cleanKey)
      .then(res => {
        setDetail(res.data?.data || null);
      })
      .catch(error => {
        setDetailError(error?.code === 40401 ? "该幂等键不存在或已过期。" : error?.message || "加载幂等键详情失败");
      })
      .finally(() => setDetailLoading(false));
  };

  const filtered = useMemo(() => {
    const term = keyword.trim().toLowerCase();
    return records.filter(item => {
      if (method && String(item.method || "").toUpperCase() !== method) return false;
      if (!term) return true;
      return [item.key, item.path, item.user_id, String(item.http_status)].some(field =>
        String(field || "")
          .toLowerCase()
          .includes(term)
      );
    });
  }, [records, keyword, method]);

  const columns: any = [
    {
      title: "幂等键",
      dataIndex: "key",
      width: 240,
      render: (value: string) => (
        <Typography.Text copyable={{ text: value }} className="break-all font-mono text-xs">
          {value}
        </Typography.Text>
      )
    },
    {
      title: "方法",
      dataIndex: "method",
      width: 84,
      render: (value: string) => <Tag color={METHOD_COLORS[value] || "default"}>{value || "—"}</Tag>
    },
    {
      title: "请求路径",
      dataIndex: "path",
      render: (value: string) => <span className="break-all">{value || "—"}</span>
    },
    {
      title: "状态码",
      dataIndex: "http_status",
      width: 88,
      render: (status: number) => <Tag color={status >= 400 ? "red" : "green"}>{status}</Tag>
    },
    {
      title: "用户 ID",
      dataIndex: "user_id",
      width: 170,
      ellipsis: true,
      render: (value: string) => value || "—"
    },
    {
      title: "创建时间",
      dataIndex: "created_at",
      width: 170,
      responsive: ["lg"],
      render: (value: string) => formatTime(value)
    },
    {
      title: "过期时间",
      dataIndex: "expires_at",
      width: 190,
      render: (value: string) => (
        <Space size={4} wrap>
          <span>{formatTime(value)}</span>
          {isExpired(value) ? <Tag>已过期</Tag> : <Tag color="blue">有效</Tag>}
        </Space>
      )
    },
    {
      title: "操作",
      width: 88,
      render: (row: IdempotencyRecord) => (
        <Button size="small" type="link" onClick={() => openDetail(row.key)}>
          详情
        </Button>
      )
    }
  ];

  return (
    <>
      <div className="admin-toolbar">
        <Input.Search allowClear placeholder="筛选幂等键 / 路径 / 用户 ID" style={{ width: 240 }} value={keyword} onChange={event => setKeyword(event.target.value)} />
        <Select
          allowClear
          placeholder="方法"
          style={{ width: 110 }}
          value={method}
          onChange={setMethod}
          options={["POST", "PUT", "PATCH", "DELETE"].map(item => ({ value: item, label: item }))}
        />
        <Select
          style={{ width: 120 }}
          value={limit}
          onChange={setLimit}
          options={[
            { value: 20, label: "最近 20 条" },
            { value: 50, label: "最近 50 条" },
            { value: 100, label: "最近 100 条" }
          ]}
        />
        <Button onClick={() => load(limit)} loading={loading}>
          刷新
        </Button>
        <Input.Search allowClear placeholder="按精确幂等键查首次 Request ID" enterButton="查键详情" style={{ width: 300 }} onSearch={value => openDetail(value)} />
      </div>
      {failed ? <Alert className="mb-3" type="warning" showIcon title="幂等记录加载失败，请确认具备 config:read 权限后重试" /> : null}
      <Table
        rowKey="id"
        loading={loading}
        columns={columns}
        dataSource={filtered}
        pagination={{ pageSize: 20, hideOnSinglePage: true }}
        scroll={{ x: 1060 }}
        locale={{ emptyText: loading ? "加载中…" : "暂无幂等请求记录" }}
      />
      <Drawer
        title={detailKey ? `幂等键详情：${detailKey}` : "幂等键详情"}
        open={Boolean(detailKey)}
        size={520}
        onClose={() => {
          setDetailKey("");
          setDetail(null);
          setDetailError("");
        }}>
        {detailLoading ? (
          <Typography.Text type="secondary">加载中…</Typography.Text>
        ) : detailError ? (
          <Alert type="warning" showIcon title={detailError} />
        ) : detail ? (
          <Descriptions column={1} bordered size="small">
            <Descriptions.Item label="幂等键">
              <Typography.Text copyable>{detail.key}</Typography.Text>
            </Descriptions.Item>
            <Descriptions.Item label="首次 Request ID">
              {detail.first_request_id ? <Typography.Text copyable>{detail.first_request_id}</Typography.Text> : "—"}
            </Descriptions.Item>
            <Descriptions.Item label="请求方法">{detail.method || "—"}</Descriptions.Item>
            <Descriptions.Item label="请求路径">{detail.path || "—"}</Descriptions.Item>
            <Descriptions.Item label="HTTP 状态码">{detail.http_status ?? "—"}</Descriptions.Item>
            <Descriptions.Item label="发起用户 ID">{detail.user_id || "—"}</Descriptions.Item>
            <Descriptions.Item label="过期时间">{formatTime(detail.expires_at)}</Descriptions.Item>
          </Descriptions>
        ) : null}
      </Drawer>
    </>
  );
};

export default IdempotencyTab;

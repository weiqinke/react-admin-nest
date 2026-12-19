import { listTicketLinks } from "@/api/platform";
import { Alert, Button, Spin, Tag, Typography, theme } from "antd";
import { useEffect, useState } from "react";

type Props = {
  ticketId: string;
  disabled: boolean;
  onOpen: (id: string) => void;
};

type Link = { id: string; relation: "blocks" | "duplicates" | "relates" };

// 旧版只返回工单 ID。双向关系共用一个 rel_type，无法从中推断阻塞方向。
function normalizeLinks(data: any, current: string): Link[] {
  const rows = data?.list ?? data?.links ?? data;
  if (!Array.isArray(rows)) throw new Error("缺少关联工单列表");
  const links = new Map<string, Link>();
  for (const row of rows) {
    const value = row?.linked_id ?? row?.id ?? row;
    if (typeof value !== "string" && typeof value !== "number") continue;
    const id = String(value);
    if (!id || id === current) continue;
    const relation = row.rel_type === "blocks" || row.rel_type === "duplicates" ? row.rel_type : "relates";
    links.set(id, { id, relation });
  }
  return [...links.values()];
}

export default function TicketLinks({ ticketId, disabled, onOpen }: Props) {
  const { token } = theme.useToken();
  const [links, setLinks] = useState<Link[]>([]);
  const [status, setStatus] = useState<"loading" | "loaded" | "failed">("loading");
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    let active = true;
    setStatus("loading");
    listTicketLinks(ticketId)
      .then(res => {
        if (!active) return;
        setLinks(normalizeLinks(res.data?.data, ticketId));
        setStatus("loaded");
      })
      .catch(() => {
        if (active) setStatus("failed");
      });
    return () => {
      active = false;
    };
  }, [ticketId, retry]);

  if (status === "loading") return <Spin size="small" />;
  if (status === "failed")
    return (
      <Alert
        type="warning"
        title="无法加载关联工单"
        action={
          <Button size="small" onClick={() => setRetry(n => n + 1)}>
            重试
          </Button>
        }
      />
    );
  if (!links.length) return <Typography.Text type="secondary">暂无关联工单</Typography.Text>;
  const line = "1px solid " + token.colorBorder;
  return (
    <section aria-label="工单关系图" className="my-2 max-h-72 overflow-auto">
      <Typography.Text strong>当前工单 #{ticketId}</Typography.Text>
      {links.map(({ id, relation }, index) => (
        <div key={id} className="ml-3 flex items-center">
          <span aria-hidden className="mr-2 grid w-4 shrink-0 self-stretch grid-rows-2">
            <span style={{ borderLeft: line, borderBottom: line }} />
            {index + 1 < links.length && <span style={{ borderLeft: line }} />}
          </span>
          {relation === "blocks" ? <Tag color="volcano">阻塞</Tag> : relation === "duplicates" ? <Tag color="gold">重复</Tag> : <Tag color="blue">关联</Tag>}
          <Button type="link" disabled={disabled} className="min-w-0" title={id} onClick={() => onOpen(id)}>
            <span className="truncate">#{id}</span>
          </Button>
        </div>
      ))}
    </section>
  );
}

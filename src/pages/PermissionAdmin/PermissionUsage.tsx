import { getPermissionUsage, listPermissionMenus } from "@/api/permission";
import useReport from "@/hooks/useReport";
import { Alert, Button, Drawer, Input, Segmented, Space, Spin, Table, Tag, Typography } from "antd";
import { useCallback, useState } from "react";

type Permission = { code: string; name: string };

function PermissionMenus({ code }: { code: string }) {
  const load = useCallback((signal: AbortSignal) => listPermissionMenus(code, signal), [code]);
  const { data, loading, failed, refresh } = useReport(load);
  if (loading) return <Spin size="small" />;
  if (failed)
    return (
      <Alert
        type="warning"
        title="关联菜单加载失败"
        action={
          <Button size="small" onClick={refresh}>
            重试
          </Button>
        }
      />
    );
  if (!data?.length) return <Typography.Text type="secondary">未关联菜单</Typography.Text>;
  return (
    <Space wrap>
      <Typography.Text type="secondary">关联菜单</Typography.Text>
      {data.map(menu => (
        <Tag key={menu.id}>
          {menu.title} {menu.full_path}
        </Tag>
      ))}
    </Space>
  );
}

export default function PermissionUsage({ permissions, onClose }: { permissions: Permission[]; onClose: () => void }) {
  const [days, setDays] = useState(30);
  const [used, setUsed] = useState("unused");
  const [keyword, setKeyword] = useState("");
  const load = useCallback((signal: AbortSignal) => getPermissionUsage(days, signal), [days]);
  const { data, loading, failed, refresh } = useReport(load);
  const names = new Map(permissions.map(item => [item.code, item.name]));
  const codes = used === "unused" ? data?.unused : data?.used;
  const search = keyword.trim().toLowerCase();
  const rows = (codes ?? []).map(code => ({ code, name: names.get(code) || "" })).filter(row => (row.code + " " + row.name).toLowerCase().includes(search));

  return (
    <Drawer open title="权限使用分析" size={720} onClose={onClose}>
      <Space wrap className="mb-3">
        <Segmented aria-label="权限统计时段" value={days} onChange={setDays} options={[7, 30, 90].map(value => ({ value, label: "近 " + value + " 天" }))} />
        <Button loading={loading} onClick={refresh}>
          刷新
        </Button>
      </Space>
      <Typography.Paragraph type="secondary">按审计记录匹配权限码。部分读取操作可能没有审计记录，调整权限前请展开核对关联菜单。</Typography.Paragraph>
      {failed ? (
        <Alert showIcon type="warning" title="权限统计加载失败，请刷新重试" />
      ) : (
        <>
          <Space wrap className="mb-3">
            <Segmented
              aria-label="审计匹配情况"
              value={used}
              onChange={setUsed}
              options={[
                { value: "unused", label: "无记录 " + (data?.unused.length ?? "—") },
                { value: "used", label: "有记录 " + (data?.used.length ?? "—") }
              ]}
            />
            <Input allowClear aria-label="筛选权限" placeholder="搜索权限码或名称" value={keyword} onChange={e => setKeyword(e.target.value)} />
          </Space>
          <Table
            rowKey="code"
            loading={loading}
            dataSource={rows}
            size="small"
            pagination={{ pageSize: 10, hideOnSinglePage: true }}
            locale={{ emptyText: search ? "没有匹配的权限" : "此分组暂无权限" }}
            expandable={{ expandedRowRender: row => <PermissionMenus code={row.code} /> }}
            columns={[
              { title: "权限码", dataIndex: "code", render: code => <span className="break-all">{code}</span> },
              { title: "显示名称", dataIndex: "name" }
            ]}
          />
        </>
      )}
    </Drawer>
  );
}

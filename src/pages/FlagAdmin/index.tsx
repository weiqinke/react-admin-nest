import { hasPermission } from "@/api/announcement";
import { listFlags, upsertFlag } from "@/api/ops";
import { findRoles } from "@/api/role";
import PageIntroduction from "@/components/PageIntroduction";
import { Button, Form, Input, Modal, Select, Space, Switch, Table, Tag, message } from "antd";
import { FC, useEffect, useMemo, useState } from "react";

const infos = [{ title: "系统管理" }, { title: "Feature Flag" }];

function normalizeRoleCodes(codes?: string[]) {
  if (!Array.isArray(codes)) return [];
  return Array.from(new Set(codes.map(item => String(item || "").trim()).filter(Boolean)));
}

const FlagAdmin: FC = () => {
  const [list, setList] = useState<any[]>([]);
  const [roles, setRoles] = useState<any[]>([]);
  const [draft, setDraft] = useState<any>(null);
  const [saving, setSaving] = useState(false);
  const canWrite = hasPermission("config:write") || hasPermission("*");
  const canReadRoles = hasPermission("role:read") || hasPermission("*");

  const load = () => {
    listFlags()
      .then(res => setList(res.data?.data?.list || []))
      .catch(() => setList([]));
  };

  useEffect(() => {
    load();
    if (canReadRoles) {
      findRoles()
        .then(res => setRoles(res.data?.data || []))
        .catch(() => setRoles([]));
    }
  }, [canReadRoles]);

  const roleLabelByCode = useMemo(() => {
    const map = new Map<string, string>();
    for (const item of roles) {
      if (item?.code) map.set(String(item.code), item.name ? `${item.name}（${item.code}）` : String(item.code));
    }
    return map;
  }, [roles]);

  const roleOptions = useMemo(
    () =>
      roles.map(item => ({
        value: String(item.code),
        label: item.name ? `${item.name}（${item.code}）` : String(item.code)
      })),
    [roles]
  );

  const save = async (values: any) => {
    setSaving(true);
    try {
      await upsertFlag({
        code: values.code,
        name: values.name,
        description: values.description || "",
        enabled: Boolean(values.enabled),
        role_codes: normalizeRoleCodes(values.role_codes)
      });
      message.success("已保存");
      setDraft(null);
      load();
    } finally {
      setSaving(false);
    }
  };

  const columns: any = [
    { title: "编码", dataIndex: "code", width: 180 },
    { title: "名称", dataIndex: "name" },
    { title: "说明", dataIndex: "description", ellipsis: true, responsive: ["lg"] },
    {
      title: "生效范围",
      dataIndex: "role_codes",
      width: 220,
      render: (codes?: string[]) => {
        const items = normalizeRoleCodes(codes);
        if (!items.length) return <Tag color="green">全员生效</Tag>;
        return (
          <Space wrap size={[4, 4]}>
            {items.map(code => (
              <Tag key={code} color="geekblue">
                {roleLabelByCode.get(code) || code}
              </Tag>
            ))}
          </Space>
        );
      }
    },
    {
      title: "状态",
      dataIndex: "enabled",
      width: 90,
      render: (value: boolean) => (value ? <Tag color="blue">开启</Tag> : <Tag>关闭</Tag>)
    },
    {
      title: "操作",
      width: 160,
      render: (row: any) =>
        canWrite ? (
          <>
            <Button size="small" type="link" onClick={() => setDraft(row)}>
              编辑
            </Button>
            <Switch
              size="small"
              checked={Boolean(row.enabled)}
              onChange={async checked => {
                await upsertFlag({
                  code: row.code,
                  name: row.name,
                  description: row.description || "",
                  enabled: checked,
                  role_codes: normalizeRoleCodes(row.role_codes)
                });
                message.success(checked ? "已开启" : "已关闭");
                load();
              }}
            />
          </>
        ) : null
    }
  ];

  return (
    <div className="admin-page">
      <PageIntroduction
        infos={infos}
        introduction="功能开关按编码 upsert，支持配置 role_codes 按角色灰度生效（留空表示全员生效）。业务侧可通过 GET /api/me/flags 读取当前用户生效集合。"
      />
      <div className="admin-card">
        <div className="admin-toolbar">
          <Button onClick={load}>刷新</Button>
          {canWrite ? (
            <Button type="primary" onClick={() => setDraft({ enabled: true })}>
              新建 Flag
            </Button>
          ) : null}
        </div>
        <Table rowKey="code" columns={columns} dataSource={list} pagination={false} scroll={{ x: 900 }} />
      </div>
      <Modal
        open={Boolean(draft)}
        title={draft?.code ? "编辑 Flag" : "新建 Flag"}
        confirmLoading={saving}
        okButtonProps={{ htmlType: "submit", form: "flag-edit-form" }}
        onCancel={() => setDraft(null)}
        destroyOnHidden>
        <Form
          key={draft?.code || "new"}
          id="flag-edit-form"
          layout="vertical"
          onFinish={save}
          initialValues={{
            code: draft?.code || "",
            name: draft?.name || "",
            description: draft?.description || "",
            enabled: draft?.enabled !== false,
            role_codes: normalizeRoleCodes(draft?.role_codes)
          }}>
          <Form.Item name="code" label="编码" rules={[{ required: true, message: "请填写编码" }]}>
            <Input disabled={list.some(item => item.code === draft?.code)} placeholder="例如 ai.chat" />
          </Form.Item>
          <Form.Item name="name" label="名称" rules={[{ required: true, message: "请填写名称" }]}>
            <Input />
          </Form.Item>
          <Form.Item name="description" label="说明">
            <Input.TextArea rows={3} />
          </Form.Item>
          <Form.Item name="role_codes" label="灰度角色" extra="留空表示全员生效；填写或选择角色编码后，仅命中这些角色的用户生效。">
            <Select
              mode={canReadRoles && roleOptions.length ? "multiple" : "tags"}
              allowClear
              showSearch={{ optionFilterProp: "label" }}
              placeholder={canReadRoles && roleOptions.length ? "留空则全员生效，可多选角色" : "留空则全员生效，输入角色编码后回车添加"}
              options={roleOptions}
              tokenSeparators={[",", " "]}
            />
          </Form.Item>
          <Form.Item name="enabled" label="开启" valuePropName="checked">
            <Switch />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
};

export default FlagAdmin;

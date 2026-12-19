import { getPreferences, putPreferences } from "@/api/ops";
import { DownOutlined, SettingOutlined, UpOutlined } from "@ant-design/icons";
import { Button, Checkbox, Modal, Space, message } from "antd";
import { useEffect, useState } from "react";

const names = {
  entries: "快捷入口",
  todos: "待办",
  inbox: "未读消息",
  tickets: "未关闭工单",
  announcements: "公告",
  changelog: "最近变更"
};
export type PanelKey = keyof typeof names;
const keys = Object.keys(names) as PanelKey[];
type Layout = { order: PanelKey[]; hidden: PanelKey[] };
const initial: Layout = { order: keys, hidden: [] };

function parseLayout(value: unknown): Layout {
  try {
    const raw = typeof value === "string" ? JSON.parse(value) : value;
    if (!raw || typeof raw !== "object" || !("order" in raw) || !Array.isArray(raw.order)) return initial;
    const ordered = raw.order.filter((key: PanelKey) => keys.includes(key));
    const order = Array.from(new Set<PanelKey>([...ordered, ...keys]));
    const hidden = "hidden" in raw && Array.isArray(raw.hidden) ? raw.hidden : [];
    const validHidden = keys.filter(key => hidden.includes(key));
    return { order, hidden: validHidden.length < keys.length ? validHidden : [] };
  } catch {
    return initial;
  }
}

export function useHomeLayout() {
  const [layout, setLayout] = useState(initial);
  const [draft, setDraft] = useState<Layout | null>(null);
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    getPreferences()
      .then(res => {
        if (active) setLayout(parseLayout(res.data?.data?.home_layout));
      })
      .catch(() => {
        if (active) message.warning("无法读取个人布局，暂时显示默认布局");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const save = async () => {
    if (!draft || saving) return;
    setSaving(true);
    try {
      await putPreferences({ home_layout: JSON.stringify(draft) });
      setLayout(draft);
      setDraft(null);
      message.success("工作台布局已保存");
    } catch {
      // 请求拦截器提示错误，保留草稿便于重试。
    } finally {
      setSaving(false);
    }
  };

  const move = (index: number, offset: number) => {
    if (!draft) return;
    const order = [...draft.order];
    const next = index + offset;
    [order[index], order[next]] = [order[next], order[index]];
    setDraft({ ...draft, order });
  };

  const editor = (
    <>
      <Button icon={<SettingOutlined />} loading={loading} onClick={() => setDraft(layout)}>
        自定义布局
      </Button>
      {draft && (
        <Modal
          open
          title="自定义工作台"
          okText="保存布局"
          confirmLoading={saving}
          cancelButtonProps={{ disabled: saving }}
          onCancel={() => {
            if (!saving) setDraft(null);
          }}
          onOk={save}>
          {draft.order.map((key, index) => {
            const checked = !draft.hidden.includes(key);
            return (
              <div key={key} className="flex items-center justify-between py-2">
                <Checkbox
                  checked={checked}
                  disabled={saving || (checked && draft.hidden.length === keys.length - 1)}
                  onChange={() => setDraft({ ...draft, hidden: checked ? [...draft.hidden, key] : draft.hidden.filter(item => item !== key) })}>
                  {names[key]}
                </Checkbox>
                <Space>
                  <Button size="small" aria-label={"上移" + names[key]} icon={<UpOutlined />} disabled={saving || index === 0} onClick={() => move(index, -1)} />
                  <Button
                    size="small"
                    aria-label={"下移" + names[key]}
                    icon={<DownOutlined />}
                    disabled={saving || index === keys.length - 1}
                    onClick={() => move(index, 1)}
                  />
                </Space>
              </div>
            );
          })}
          <Button className="mt-2" type="link" disabled={saving} onClick={() => setDraft(initial)}>
            恢复默认布局
          </Button>
        </Modal>
      )}
    </>
  );
  return { visible: layout.order.filter(key => !layout.hidden.includes(key)), editor };
}

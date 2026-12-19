import { Button, Input, Modal, Popconfirm, Select, Space, Typography, message } from "antd";
import { useEffect, useState } from "react";

type Props = {
  viewerId: string;
  disabled: boolean;
  onInsert: (reply: string) => void;
};

function readReplies(key: string): string[] {
  const saved: unknown = JSON.parse(localStorage.getItem(key) || "[]");
  if (!Array.isArray(saved)) return [];
  return [...new Set(saved.filter((item): item is string => typeof item === "string" && !!item.trim() && item.length <= 1024))];
}

export default function QuickReplies({ viewerId, disabled, onInsert }: Props) {
  const key = "ticket.quickReplies." + viewerId;
  const [replies, setReplies] = useState<string[]>([]);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState("");
  const [text, setText] = useState("");

  useEffect(() => {
    const load = () => {
      try {
        setReplies(readReplies(key));
      } catch {
        setReplies([]);
      }
    };
    load();
    const sync = (event: StorageEvent) => {
      if (!event.key || event.key === key) load();
    };
    window.addEventListener("storage", sync);
    return () => window.removeEventListener("storage", sync);
  }, [key]);

  const edit = (reply: string) => {
    setEditing(reply);
    setText(reply);
  };

  const update = (previous: string, next: string) => {
    try {
      const current = readReplies(key);
      if (previous && !current.includes(previous)) {
        setReplies(current);
        message.warning("这条常用语已在其他页面修改，请重新选择");
        return;
      }
      if (next !== previous && current.includes(next)) {
        message.info("已保存相同的常用语");
        return;
      }
      const updated = previous ? current.map(item => (item === previous ? next : item)).filter(Boolean) : [next, ...current];
      localStorage.setItem(key, JSON.stringify(updated));
      setReplies(updated);
      if (!previous || editing === previous) edit("");
      if (next) setOpen(false);
    } catch {
      message.error("无法保存常用语，请检查浏览器本地存储");
    }
  };

  return (
    <>
      <Space wrap className="mb-2">
        {replies.length > 0 && (
          <Select
            aria-label="插入快捷回复"
            placeholder="插入快捷回复"
            showSearch
            disabled={disabled}
            value={null}
            style={{ width: 200 }}
            options={replies.map(value => ({ value, label: value }))}
            onSelect={onInsert}
          />
        )}
        <Button
          disabled={disabled}
          onClick={() => {
            edit("");
            setOpen(true);
          }}>
          {replies.length ? "管理常用语" : "添加快捷回复"}
        </Button>
      </Space>
      <Modal
        open={open}
        title="快捷回复"
        onCancel={() => setOpen(false)}
        okText={editing ? "保存修改" : "添加常用语"}
        okButtonProps={{ disabled: !text.trim() || text.trim() === editing }}
        onOk={() => update(editing, text.trim())}>
        <Typography.Paragraph type="secondary">常用语保存在本机浏览器中，供当前账号使用。</Typography.Paragraph>
        <Input.TextArea aria-label="常用语内容" rows={3} showCount maxLength={1024} value={text} onChange={e => setText(e.target.value)} placeholder="输入常用回复" />
        {editing && (
          <Button type="link" onClick={() => edit("")}>
            取消编辑
          </Button>
        )}
        <div className="mt-6 max-h-60 overflow-auto">
          {replies.map(reply => (
            <div key={reply} className="flex items-start gap-2 py-2">
              <span className="min-w-0 flex-1 whitespace-pre-wrap break-all">{reply}</span>
              <Button size="small" onClick={() => edit(reply)}>
                编辑
              </Button>
              <Popconfirm title="删除这条常用语？" onConfirm={() => update(reply, "")}>
                <Button danger size="small">
                  删除
                </Button>
              </Popconfirm>
            </div>
          ))}
        </div>
      </Modal>
    </>
  );
}

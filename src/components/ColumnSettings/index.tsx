import type { ColumnSettingItem } from "@/hooks/useColumnSettings";
import { ArrowDownOutlined, ArrowUpOutlined, SettingOutlined } from "@ant-design/icons";
import { Button, Checkbox, Popover, Space, Typography } from "antd";
import { FC } from "react";

type ColumnSettingsProps = {
  items: ColumnSettingItem[];
  visibleCount: number;
  isCustomized?: boolean;
  onToggle: (key: string, visible: boolean) => void;
  onMove: (key: string, direction: "up" | "down") => void;
  onReset: () => void;
};

const ColumnSettings: FC<ColumnSettingsProps> = ({ items, visibleCount, isCustomized, onToggle, onMove, onReset }) => {
  const content = (
    <div className="w-[240px]">
      <div className="mb-2 flex items-center justify-between border-b border-black/5 pb-2">
        <Typography.Text strong>列显示与顺序</Typography.Text>
        <Button size="small" type="link" className="px-0" disabled={!isCustomized} onClick={onReset}>
          恢复默认
        </Button>
      </div>
      <div className="flex max-h-[300px] flex-col gap-1 overflow-auto">
        {items.map((item, index) => {
          const disableHide = item.visible && visibleCount <= 1;
          return (
            <div key={item.key} className="flex items-center justify-between gap-2 rounded px-1 py-0.5 hover:bg-black/[0.03]">
              <Checkbox checked={item.visible} disabled={disableHide} onChange={event => onToggle(item.key, event.target.checked)}>
                <span className="text-sm">{item.label}</span>
              </Checkbox>
              <Space size={2}>
                <Button
                  size="small"
                  type="text"
                  aria-label={`上移 ${item.label}`}
                  disabled={index === 0}
                  icon={<ArrowUpOutlined />}
                  onClick={() => onMove(item.key, "up")}
                />
                <Button
                  size="small"
                  type="text"
                  aria-label={`下移 ${item.label}`}
                  disabled={index === items.length - 1}
                  icon={<ArrowDownOutlined />}
                  onClick={() => onMove(item.key, "down")}
                />
              </Space>
            </div>
          );
        })}
      </div>
      <Typography.Text type="secondary" className="mt-2 block text-xs">
        偏好按当前账号保存在本机，至少保留 1 个数据列。
      </Typography.Text>
    </div>
  );

  return (
    <Popover trigger="click" placement="bottomRight" content={content}>
      <Button icon={<SettingOutlined />}>列设置{isCustomized ? ` (${visibleCount}/${items.length})` : ""}</Button>
    </Popover>
  );
};

export default ColumnSettings;

import { Checkbox, Modal, Segmented, Typography, theme } from "antd";
import { useState } from "react";

type Announcement = { title?: string; content?: string; level?: string; type?: string };

export default function AnnouncementPreview({ draft, onClose }: { draft: Announcement; onClose: () => void }) {
  const [mobile, setMobile] = useState(false);
  const { token } = theme.useToken();
  const required = draft.level === "required";
  const width = required ? 640 : draft.type === "notification" ? 520 : 600;

  return (
    <Modal open title="公告预览" width={760} onCancel={onClose} footer={null}>
      <Segmented
        aria-label="预览设备"
        options={[
          { label: "桌面端", value: "desktop" },
          { label: "手机端", value: "mobile" }
        ]}
        value={mobile ? "mobile" : "desktop"}
        onChange={value => setMobile(value === "mobile")}
      />
      <div style={{ background: token.colorFillQuaternary, marginTop: 16, padding: 12, borderRadius: token.borderRadiusLG }}>
        <article
          style={{
            margin: "auto",
            width: mobile ? 358 : width,
            maxWidth: "100%",
            overflowWrap: "anywhere",
            padding: mobile ? 16 : 24,
            borderRadius: token.borderRadiusLG,
            background: token.colorBgElevated,
            boxShadow: token.boxShadowTertiary
          }}>
          <Typography.Title level={5} style={{ marginTop: 0 }}>
            {draft.title?.trim() || "未填写标题"}
          </Typography.Title>
          <div className="max-h-[360px] overflow-auto whitespace-pre-wrap">{draft.content || <Typography.Text type="secondary">暂无正文</Typography.Text>}</div>
          {required && (
            <Checkbox className="mt-4" disabled>
              我已阅读上述内容
            </Checkbox>
          )}
        </article>
      </div>
    </Modal>
  );
}

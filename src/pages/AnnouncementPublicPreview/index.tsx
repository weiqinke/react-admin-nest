import { getAnnouncementPreviewByToken } from "@/api/announcement";
import { Button, Card, Result, Skeleton, Space, Tag, Typography } from "antd";
import { FC, useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router";

type PublicAnnouncement = {
  id: string;
  title: string;
  content: string;
  type?: string;
  level?: string;
};

const AnnouncementPublicPreview: FC = () => {
  const [params] = useSearchParams();
  const token = useMemo(() => (params.get("token") || "").trim(), [params]);
  const [loading, setLoading] = useState(Boolean(token));
  const [item, setItem] = useState<PublicAnnouncement | null>(null);
  const [errorMessage, setErrorMessage] = useState("");
  const [revision, setRevision] = useState(0);

  useEffect(() => {
    if (!token) {
      setItem(null);
      setErrorMessage("");
      setLoading(false);
      return;
    }
    const controller = new AbortController();
    setLoading(true);
    setErrorMessage("");
    setItem(null);
    getAnnouncementPreviewByToken(token, controller.signal)
      .then(res => {
        if (controller.signal.aborted) return;
        const data = res.data?.data;
        if (!data?.title && !data?.content) {
          setErrorMessage("未找到对应的公告内容");
          return;
        }
        setItem(data);
      })
      .catch(error => {
        if (controller.signal.aborted) return;
        if (error?.code === 40401) {
          setErrorMessage("预览链接无效或已过期，请联系发布人重新生成。");
        } else {
          setErrorMessage(error?.message || "公告预览加载失败，请稍后重试。");
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [token, revision]);

  if (!token) {
    return (
      <div className="mx-auto max-w-[680px] px-4 py-16">
        <Result status="warning" title="缺少预览令牌" subTitle="请使用公告管理员分享的完整链接打开本页。" extra={<Link to="/login">返回登录</Link>} />
      </div>
    );
  }

  if (loading) {
    return (
      <div className="mx-auto max-w-[760px] px-4 py-12">
        <Card>
          <Skeleton active title={{ width: "45%" }} paragraph={{ rows: 6 }} />
        </Card>
      </div>
    );
  }

  if (errorMessage || !item) {
    return (
      <div className="mx-auto max-w-[680px] px-4 py-16">
        <Result
          status="error"
          title="无法打开公告预览"
          subTitle={errorMessage || "预览链接无效或已过期"}
          extra={
            <Space>
              <Button onClick={() => setRevision(value => value + 1)}>重试</Button>
              <Link to="/login">
                <Button type="primary">返回登录</Button>
              </Link>
            </Space>
          }
        />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-[760px] px-4 py-12">
      <Card
        title={
          <Space wrap>
            <span>{item.title || "未命名公告"}</span>
            {item.type === "notification" ? <Tag color="#108ee9">普通通知</Tag> : <Tag color="#87d068">系统公告</Tag>}
            {item.level === "required" ? <Tag color="#f50">必须确认</Tag> : <Tag>普通</Tag>}
          </Space>
        }
        extra={<Typography.Text type="secondary">只读分享预览</Typography.Text>}>
        <div className="min-h-[160px] whitespace-pre-wrap leading-7 [overflow-wrap:anywhere]">
          {item.content || <Typography.Text type="secondary">暂无正文</Typography.Text>}
        </div>
        <div className="mt-6 flex items-center justify-between border-t border-black/5 pt-4 text-xs text-black/45">
          <span>该链接为只读预览，无需登录即可查看公告正文，过期后需重新生成。</span>
          <Link to="/login">登录系统</Link>
        </div>
      </Card>
    </div>
  );
};

export default AnnouncementPublicPreview;

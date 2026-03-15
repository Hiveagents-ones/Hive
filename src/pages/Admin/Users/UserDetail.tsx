import { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  Card, Descriptions, Tabs, Table, Tag, Statistic, Row, Col, Spin, Button, Typography, Space, Badge,
} from 'antd';
import { ArrowLeftOutlined } from '@ant-design/icons';
import { getUserDetail } from '@/api/admin';
import type { UserDetailData } from '@/api/admin';

export default function UserDetail() {
  const { id } = useParams<{ id: string }>();
  const [data, setData] = useState<UserDetailData | null>(null);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

  useEffect(() => {
    if (!id) return;
    getUserDetail(Number(id)).then(setData).finally(() => setLoading(false));
  }, [id]);

  if (loading) return <Spin size="large" style={{ display: 'block', margin: '100px auto' }} />;
  if (!data) return <Typography.Text type="danger">用户不存在</Typography.Text>;

  const statusColor: Record<string, string> = {
    running: 'processing', failed: 'error', completed: 'success', pending: 'default',
  };

  return (
    <div>
      <Space style={{ marginBottom: 16 }}>
        <Button icon={<ArrowLeftOutlined />} onClick={() => navigate('/admin/users')}>返回</Button>
        <Typography.Title level={4} style={{ margin: 0 }}>{data.username}</Typography.Title>
      </Space>

      {/* User info card */}
      <Card style={{ marginBottom: 16 }}>
        <Descriptions column={3}>
          <Descriptions.Item label="ID">{data.id}</Descriptions.Item>
          <Descriptions.Item label="用户名">{data.username}</Descriptions.Item>
          <Descriptions.Item label="邮箱">{data.email || '-'}</Descriptions.Item>
          <Descriptions.Item label="状态">
            <Badge status={data.is_active ? 'success' : 'error'} text={data.is_active ? '活跃' : '禁用'} />
          </Descriptions.Item>
          <Descriptions.Item label="Staff">{data.is_staff ? '是' : '否'}</Descriptions.Item>
          <Descriptions.Item label="注册时间">{new Date(data.date_joined).toLocaleString('zh-CN')}</Descriptions.Item>
          {data.tenant && (
            <>
              <Descriptions.Item label="租户">{data.tenant.name}</Descriptions.Item>
              <Descriptions.Item label="套餐"><Tag>{data.tenant.tier}</Tag></Descriptions.Item>
              <Descriptions.Item label="余额">{data.tenant.wallet_balance}</Descriptions.Item>
            </>
          )}
        </Descriptions>
      </Card>

      <Tabs defaultActiveKey="projects" items={[
        {
          key: 'projects',
          label: `项目 (${data.projects.length})`,
          children: (
            <Table
              dataSource={data.projects}
              rowKey="id"
              size="small"
              pagination={false}
              onRow={(r) => ({ onClick: () => navigate(`/admin/projects/${r.id}`), style: { cursor: 'pointer' } })}
              columns={[
                { title: '名称', dataIndex: 'name' },
                { title: '状态', dataIndex: 'status', render: (v: string) => <Tag>{v}</Tag> },
                { title: '阶段', dataIndex: 'phase' },
                { title: '创建时间', dataIndex: 'created_at', render: (v: string) => new Date(v).toLocaleDateString('zh-CN') },
              ]}
            />
          ),
        },
        {
          key: 'consumption',
          label: '消费概况',
          children: data.consumption ? (
            <Row gutter={16}>
              <Col span={8}><Card><Statistic title="余额" value={data.consumption.wallet_balance} /></Card></Col>
              <Col span={8}><Card><Statistic title="总充值" value={data.consumption.total_deposit} /></Card></Col>
              <Col span={8}><Card><Statistic title="总消费" value={data.consumption.total_deduction} /></Card></Col>
            </Row>
          ) : <Typography.Text type="secondary">无租户关联</Typography.Text>,
        },
        {
          key: 'activity',
          label: '最近活动',
          children: (
            <div>
              <Typography.Text strong>最近执行</Typography.Text>
              <Table
                dataSource={data.recent_executions}
                rowKey="id"
                size="small"
                pagination={false}
                style={{ marginBottom: 16, marginTop: 8 }}
                onRow={(r) => ({ onClick: () => navigate(`/admin/executions/${r.id}`), style: { cursor: 'pointer' } })}
                columns={[
                  { title: '项目', dataIndex: 'project_name' },
                  { title: '状态', dataIndex: 'status', render: (v: string) => <Tag color={statusColor[v]}>{v}</Tag> },
                  { title: '成本', dataIndex: 'total_cost_usd' },
                  { title: '时间', dataIndex: 'created_at', render: (v: string) => new Date(v).toLocaleString('zh-CN') },
                ]}
              />
              <Typography.Text strong>最近对话</Typography.Text>
              <Table
                dataSource={data.recent_conversations}
                rowKey="id"
                size="small"
                pagination={false}
                style={{ marginTop: 8 }}
                columns={[
                  { title: '标题', dataIndex: 'title' },
                  { title: '时间', dataIndex: 'created_at', render: (v: string) => new Date(v).toLocaleString('zh-CN') },
                ]}
              />
            </div>
          ),
        },
        {
          key: 'tickets',
          label: '工单',
          children: (
            <div>
              {Object.entries(data.ticket_stats).length > 0 ? (
                <Space>
                  {Object.entries(data.ticket_stats).map(([status, count]) => (
                    <Tag key={status}>{status}: {count}</Tag>
                  ))}
                </Space>
              ) : (
                <Typography.Text type="secondary">暂无工单</Typography.Text>
              )}
            </div>
          ),
        },
      ]} />
    </div>
  );
}

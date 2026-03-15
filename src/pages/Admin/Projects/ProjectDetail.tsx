import { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  Card, Descriptions, Tabs, Table, Tag, Statistic, Row, Col, Spin, Button, Typography, Space,
} from 'antd';
import { ArrowLeftOutlined } from '@ant-design/icons';
import { getProjectDetail } from '@/api/admin';
import type { ProjectDetailData } from '@/api/admin';

export default function ProjectDetail() {
  const { id } = useParams<{ id: string }>();
  const [data, setData] = useState<ProjectDetailData | null>(null);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

  useEffect(() => {
    if (!id) return;
    getProjectDetail(Number(id)).then(setData).finally(() => setLoading(false));
  }, [id]);

  if (loading) return <Spin size="large" style={{ display: 'block', margin: '100px auto' }} />;
  if (!data) return <Typography.Text type="danger">项目不存在</Typography.Text>;

  const statusColor: Record<string, string> = {
    running: 'processing', failed: 'error', completed: 'success', pending: 'default',
    draft: 'default', in_progress: 'processing', archived: 'warning',
  };

  return (
    <div>
      <Space style={{ marginBottom: 16 }}>
        <Button icon={<ArrowLeftOutlined />} onClick={() => navigate('/admin/projects')}>返回</Button>
        <Typography.Title level={4} style={{ margin: 0 }}>{data.name}</Typography.Title>
        <Tag color={statusColor[data.status] || 'default'}>{data.status}</Tag>
      </Space>

      {/* Summary cards */}
      <Row gutter={16} style={{ marginBottom: 16 }}>
        <Col span={6}>
          <Card><Statistic title="进度" value={data.progress || 0} suffix="%" /></Card>
        </Col>
        <Col span={6}>
          <Card><Statistic title="总成本" value={data.total_cost} prefix="$" /></Card>
        </Col>
        <Col span={6}>
          <Card><Statistic title="文件数" value={data.file_count} /></Card>
        </Col>
        <Col span={6}>
          <Card><Statistic title="产出物" value={data.artifact_count} /></Card>
        </Col>
      </Row>

      {/* Project info */}
      <Card style={{ marginBottom: 16 }}>
        <Descriptions column={3}>
          <Descriptions.Item label="ID">{data.id}</Descriptions.Item>
          <Descriptions.Item label="阶段">{data.phase}</Descriptions.Item>
          <Descriptions.Item label="类型">{data.artifact_type}</Descriptions.Item>
          <Descriptions.Item label="租户">{data.tenant?.name || '-'}</Descriptions.Item>
          <Descriptions.Item label="创建时间">{new Date(data.created_at).toLocaleString('zh-CN')}</Descriptions.Item>
          <Descriptions.Item label="更新时间">{new Date(data.updated_at).toLocaleString('zh-CN')}</Descriptions.Item>
        </Descriptions>
        {data.description && <Typography.Paragraph style={{ marginTop: 8 }}>{data.description}</Typography.Paragraph>}
      </Card>

      <Tabs defaultActiveKey="requirements" items={[
        {
          key: 'requirements',
          label: `需求 (${data.requirements.length})`,
          children: (
            <Table
              dataSource={data.requirements}
              rowKey="id"
              size="small"
              pagination={false}
              columns={[
                { title: '内容', dataIndex: 'content', ellipsis: true },
                { title: '类型', dataIndex: 'type', render: (v: string) => <Tag>{v}</Tag> },
                { title: '状态', dataIndex: 'status', render: (v: string) => <Tag color={statusColor[v]}>{v}</Tag> },
                { title: '角色', dataIndex: 'role' },
                { title: '交付标准', dataIndex: 'delivery_standards_count' },
              ]}
            />
          ),
        },
        {
          key: 'team',
          label: `团队 (${data.team_members.length})`,
          children: (
            <Table
              dataSource={data.team_members}
              rowKey="id"
              size="small"
              pagination={false}
              columns={[
                { title: 'Agent', dataIndex: 'agent_name' },
                { title: '编号', dataIndex: 'agent_no' },
                { title: '角色', dataIndex: 'role' },
                { title: '状态', dataIndex: 'status', render: (v: string) => <Tag>{v}</Tag> },
                { title: '成本', dataIndex: 'cost' },
              ]}
            />
          ),
        },
        {
          key: 'executions',
          label: `执行历史 (${data.execution_rounds.length})`,
          children: (
            <Table
              dataSource={data.execution_rounds}
              rowKey="id"
              size="small"
              pagination={false}
              onRow={(r) => ({ onClick: () => navigate(`/admin/executions/${r.id}`), style: { cursor: 'pointer' } })}
              columns={[
                { title: '轮次', dataIndex: 'round_number' },
                { title: '状态', dataIndex: 'status', render: (v: string) => <Tag color={statusColor[v]}>{v}</Tag> },
                { title: '成本', dataIndex: 'total_cost_usd' },
                { title: 'Tokens', dataIndex: 'total_tokens', render: (v: number) => v?.toLocaleString() },
                { title: '开始', dataIndex: 'started_at', render: (v: string) => v ? new Date(v).toLocaleString('zh-CN') : '-' },
                { title: '结束', dataIndex: 'completed_at', render: (v: string) => v ? new Date(v).toLocaleString('zh-CN') : '-' },
                { title: '错误', dataIndex: 'error_message', ellipsis: true },
              ]}
            />
          ),
        },
        {
          key: 'cost',
          label: '成本明细',
          children: (
            <Table
              dataSource={data.cost_by_model}
              rowKey="model_name"
              size="small"
              pagination={false}
              columns={[
                { title: '模型', dataIndex: 'model_name' },
                { title: '总成本', dataIndex: 'total_cost' },
                { title: 'Tokens', dataIndex: 'total_tokens', render: (v: number) => v?.toLocaleString() },
                { title: '调用次数', dataIndex: 'call_count' },
              ]}
            />
          ),
        },
      ]} />
    </div>
  );
}

import { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  Card, Descriptions, Tabs, Table, Tag, Statistic, Row, Col, Spin, Button, Typography, Space, Progress,
} from 'antd';
import { ArrowLeftOutlined } from '@ant-design/icons';
import { getExecutionDetail } from '@/api/admin';
import type { ExecutionDetailData } from '@/api/admin';

export default function ExecutionDetail() {
  const { id } = useParams<{ id: string }>();
  const [data, setData] = useState<ExecutionDetailData | null>(null);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

  useEffect(() => {
    if (!id) return;
    getExecutionDetail(id).then(setData).finally(() => setLoading(false));
  }, [id]);

  if (loading) return <Spin size="large" style={{ display: 'block', margin: '100px auto' }} />;
  if (!data) return <Typography.Text type="danger">执行不存在</Typography.Text>;

  const statusColor: Record<string, string> = {
    running: 'processing', failed: 'error', completed: 'success', pending: 'default', cancelled: 'warning',
  };

  const logLevelColor: Record<string, string> = {
    ERROR: 'red', WARNING: 'orange', INFO: 'blue', DEBUG: 'default',
    error: 'red', warning: 'orange', info: 'blue', debug: 'default',
  };

  return (
    <div>
      <Space style={{ marginBottom: 16 }}>
        <Button icon={<ArrowLeftOutlined />} onClick={() => navigate(-1)}>返回</Button>
        <Typography.Title level={4} style={{ margin: 0 }}>
          执行详情 - {data.project_name || 'N/A'}
        </Typography.Title>
        <Tag color={statusColor[data.status]}>{data.status}</Tag>
      </Space>

      {/* Summary */}
      <Row gutter={16} style={{ marginBottom: 16 }}>
        <Col span={4}><Card><Statistic title="轮次" value={data.round_number} /></Card></Col>
        <Col span={4}><Card><Statistic title="成本 (USD)" value={data.total_cost_usd} precision={4} /></Card></Col>
        <Col span={4}><Card><Statistic title="Tokens" value={data.total_tokens} /></Card></Col>
        <Col span={4}><Card><Statistic title="LLM 调用" value={data.total_llm_calls} /></Card></Col>
        <Col span={4}><Card><Statistic title="阶段" value={data.execution_phase || '-'} /></Card></Col>
        <Col span={4}>
          <Card>
            {data.progress ? (
              <div>
                <Typography.Text type="secondary" style={{ fontSize: 12 }}>进度</Typography.Text>
                <Progress percent={data.progress.progress_percent} size="small" />
                <Typography.Text type="secondary" style={{ fontSize: 12 }}>
                  {data.progress.completed_tasks}/{data.progress.total_tasks} 任务
                </Typography.Text>
              </div>
            ) : (
              <Statistic title="进度" value="-" />
            )}
          </Card>
        </Col>
      </Row>

      <Card style={{ marginBottom: 16 }}>
        <Descriptions column={3} size="small">
          <Descriptions.Item label="项目">{data.project_name}</Descriptions.Item>
          <Descriptions.Item label="租户">{data.tenant_name}</Descriptions.Item>
          <Descriptions.Item label="开始时间">{data.started_at ? new Date(data.started_at).toLocaleString('zh-CN') : '-'}</Descriptions.Item>
          <Descriptions.Item label="结束时间">{data.completed_at ? new Date(data.completed_at).toLocaleString('zh-CN') : '-'}</Descriptions.Item>
          {data.error_message && (
            <Descriptions.Item label="错误信息" span={2}>
              <Typography.Text type="danger">{data.error_message}</Typography.Text>
            </Descriptions.Item>
          )}
          {data.summary && (
            <Descriptions.Item label="摘要" span={3}>{data.summary}</Descriptions.Item>
          )}
        </Descriptions>
      </Card>

      <Tabs defaultActiveKey="selections" items={[
        {
          key: 'selections',
          label: `Agent 选择 (${data.agent_selections.length})`,
          children: (
            <Table
              dataSource={data.agent_selections}
              rowKey="id"
              size="small"
              pagination={false}
              columns={[
                { title: '顺序', dataIndex: 'selection_order', width: 60 },
                { title: 'Agent', dataIndex: 'agent_name' },
                { title: '角色', dataIndex: 'role_assigned' },
                { title: 'S_base', dataIndex: 's_base_score' },
                { title: '匹配度', dataIndex: 'requirement_fit_score' },
                { title: '总分', dataIndex: 'total_score' },
                {
                  title: '选中', dataIndex: 'is_selected',
                  render: (v: boolean) => v ? <Tag color="success">是</Tag> : <Tag>否</Tag>,
                },
              ]}
            />
          ),
        },
        {
          key: 'logs',
          label: `日志 (${data.logs.length})`,
          children: (
            <Table
              dataSource={data.logs}
              rowKey="id"
              size="small"
              pagination={{ pageSize: 20 }}
              columns={[
                {
                  title: '时间', dataIndex: 'timestamp', width: 170,
                  render: (v: string) => new Date(v).toLocaleString('zh-CN'),
                },
                {
                  title: '级别', dataIndex: 'level', width: 80,
                  render: (v: string) => <Tag color={logLevelColor[v] || 'default'}>{v}</Tag>,
                },
                { title: 'Agent', dataIndex: 'agent_name', width: 120 },
                { title: '来源', dataIndex: 'source', width: 100 },
                { title: '消息', dataIndex: 'message', ellipsis: true },
              ]}
            />
          ),
        },
        {
          key: 'artifacts',
          label: `产出物 (${data.artifacts.length})`,
          children: (
            <Table
              dataSource={data.artifacts}
              rowKey="id"
              size="small"
              pagination={false}
              columns={[
                { title: '文件名', dataIndex: 'file_name' },
                { title: '路径', dataIndex: 'file_path', ellipsis: true },
                { title: '类型', dataIndex: 'artifact_type', render: (v: string) => <Tag>{v}</Tag> },
                { title: '语言', dataIndex: 'language' },
                { title: '大小', dataIndex: 'size_bytes', render: (v: number) => v ? `${(v / 1024).toFixed(1)} KB` : '-' },
                { title: 'Agent', dataIndex: 'agent_name' },
              ]}
            />
          ),
        },
      ]} />
    </div>
  );
}

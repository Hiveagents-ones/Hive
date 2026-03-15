import { useEffect, useState } from 'react';
import { Row, Col, Card, Statistic, Table, Spin, Typography } from 'antd';
import {
  UserOutlined,
  ProjectOutlined,
  ThunderboltOutlined,
  DollarOutlined,
  CheckCircleOutlined,
  CloseCircleOutlined,
  PlayCircleOutlined,
} from '@ant-design/icons';
import * as echarts from 'echarts/core';
import { LineChart } from 'echarts/charts';
import { GridComponent, TooltipComponent, LegendComponent } from 'echarts/components';
import { CanvasRenderer } from 'echarts/renderers';
import { useNavigate } from 'react-router-dom';
import { getDashboard, getOperationsOverview } from '@/api/admin';
import type { DashboardStats, OperationsOverview } from '@/api/admin';

echarts.use([LineChart, GridComponent, TooltipComponent, LegendComponent, CanvasRenderer]);

export default function AdminDashboard() {
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [ops, setOps] = useState<OperationsOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

  useEffect(() => {
    Promise.all([getDashboard(), getOperationsOverview()])
      .then(([d, o]) => { setStats(d); setOps(o); })
      .finally(() => setLoading(false));
  }, []);

  // ECharts trend chart
  useEffect(() => {
    if (!stats) return;
    const dom = document.getElementById('trend-chart');
    if (!dom) return;
    const chart = echarts.init(dom);
    chart.setOption({
      tooltip: { trigger: 'axis' },
      legend: { data: ['新增用户', '执行次数', '成本 (USD)'] },
      grid: { left: 40, right: 20, top: 40, bottom: 30 },
      xAxis: {
        type: 'category',
        data: stats.user_growth_7d?.map((p) => p.date.slice(5)) || [],
      },
      yAxis: [
        { type: 'value', name: '次数' },
        { type: 'value', name: 'USD', position: 'right' },
      ],
      series: [
        {
          name: '新增用户',
          type: 'line',
          data: stats.user_growth_7d?.map((p) => p.value) || [],
          smooth: true,
        },
        {
          name: '执行次数',
          type: 'line',
          data: stats.execution_trend_7d?.map((p) => p.value) || [],
          smooth: true,
        },
        {
          name: '成本 (USD)',
          type: 'line',
          yAxisIndex: 1,
          data: stats.cost_trend_7d?.map((p) => p.value) || [],
          smooth: true,
        },
      ],
    });
    const resize = () => chart.resize();
    window.addEventListener('resize', resize);
    return () => { chart.dispose(); window.removeEventListener('resize', resize); };
  }, [stats]);

  if (loading) return <Spin size="large" style={{ display: 'block', margin: '100px auto' }} />;

  return (
    <div>
      <Typography.Title level={4} style={{ marginBottom: 24 }}>Dashboard</Typography.Title>

      {/* Stat cards */}
      <Row gutter={[16, 16]}>
        <Col xs={12} sm={8} lg={6} xl={4}>
          <Card><Statistic title="总用户" value={stats?.total_users} prefix={<UserOutlined />} /></Card>
        </Col>
        <Col xs={12} sm={8} lg={6} xl={4}>
          <Card><Statistic title="总项目" value={stats?.total_projects} prefix={<ProjectOutlined />} /></Card>
        </Col>
        <Col xs={12} sm={8} lg={6} xl={4}>
          <Card><Statistic title="今日执行" value={stats?.executions_today} prefix={<ThunderboltOutlined />} /></Card>
        </Col>
        <Col xs={12} sm={8} lg={6} xl={4}>
          <Card><Statistic title="总成本 (USD)" value={stats?.total_cost_usd} prefix={<DollarOutlined />} precision={2} /></Card>
        </Col>
        <Col xs={12} sm={8} lg={6} xl={4}>
          <Card><Statistic title="活跃项目" value={stats?.active_projects} prefix={<CheckCircleOutlined />} /></Card>
        </Col>
        <Col xs={12} sm={8} lg={6} xl={4}>
          <Card><Statistic title="运行中" value={stats?.running_executions} prefix={<PlayCircleOutlined />} valueStyle={{ color: '#1677ff' }} /></Card>
        </Col>
        <Col xs={12} sm={8} lg={6} xl={4}>
          <Card><Statistic title="失败执行" value={stats?.failed_executions} prefix={<CloseCircleOutlined />} valueStyle={{ color: '#ff4d4f' }} /></Card>
        </Col>
        <Col xs={12} sm={8} lg={6} xl={4}>
          <Card><Statistic title="今日活跃" value={stats?.active_users_today} prefix={<UserOutlined />} /></Card>
        </Col>
      </Row>

      {/* Trend chart */}
      <Card style={{ marginTop: 24 }} title="7日趋势">
        <div id="trend-chart" style={{ height: 320 }} />
      </Card>

      {/* Quick lists */}
      <Row gutter={16} style={{ marginTop: 24 }}>
        <Col span={12}>
          <Card title="运行中的执行" size="small">
            <Table
              dataSource={ops?.running_executions || []}
              rowKey="id"
              size="small"
              pagination={false}
              columns={[
                { title: '项目', dataIndex: 'project_name', ellipsis: true },
                { title: '阶段', dataIndex: 'execution_phase' },
                {
                  title: '开始时间', dataIndex: 'started_at',
                  render: (v: string) => v ? new Date(v).toLocaleString('zh-CN') : '-',
                },
              ]}
              onRow={(r) => ({ onClick: () => navigate(`/admin/executions/${r.id}`), style: { cursor: 'pointer' } })}
            />
          </Card>
        </Col>
        <Col span={12}>
          <Card title="最近失败" size="small">
            <Table
              dataSource={ops?.recent_failures || []}
              rowKey="id"
              size="small"
              pagination={false}
              columns={[
                { title: '项目', dataIndex: 'project_name', ellipsis: true },
                { title: '错误', dataIndex: 'error_message', ellipsis: true },
                {
                  title: '时间', dataIndex: 'completed_at',
                  render: (v: string) => v ? new Date(v).toLocaleString('zh-CN') : '-',
                },
              ]}
              onRow={(r) => ({ onClick: () => navigate(`/admin/executions/${r.id}`), style: { cursor: 'pointer' } })}
            />
          </Card>
        </Col>
      </Row>
    </div>
  );
}

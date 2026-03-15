import { useEffect, useState } from 'react';
import { Card, Table, Typography, Row, Col, Spin } from 'antd';
import { useNavigate } from 'react-router-dom';
import * as echarts from 'echarts/core';
import { LineChart } from 'echarts/charts';
import { GridComponent, TooltipComponent } from 'echarts/components';
import { CanvasRenderer } from 'echarts/renderers';
import { getOperationsOverview } from '@/api/admin';
import type { OperationsOverview } from '@/api/admin';

echarts.use([LineChart, GridComponent, TooltipComponent, CanvasRenderer]);

export default function OperationsPage() {
  const [data, setData] = useState<OperationsOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

  useEffect(() => {
    getOperationsOverview().then(setData).finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    if (!data) return;
    const dom = document.getElementById('success-rate-chart');
    if (!dom) return;
    const chart = echarts.init(dom);
    chart.setOption({
      tooltip: { trigger: 'axis' },
      grid: { left: 40, right: 20, top: 20, bottom: 30 },
      xAxis: { type: 'category', data: data.success_trend_7d.map((p) => p.date.slice(5)) },
      yAxis: { type: 'value', max: 100, axisLabel: { formatter: '{value}%' } },
      series: [{
        type: 'line',
        data: data.success_trend_7d.map((p) => p.success_rate),
        smooth: true,
        areaStyle: { opacity: 0.15 },
        itemStyle: { color: '#52c41a' },
      }],
    });
    const resize = () => chart.resize();
    window.addEventListener('resize', resize);
    return () => { chart.dispose(); window.removeEventListener('resize', resize); };
  }, [data]);

  if (loading) return <Spin size="large" style={{ display: 'block', margin: '100px auto' }} />;

  return (
    <div>
      <Typography.Title level={4}>运营监控</Typography.Title>

      <Card title="执行成功率趋势 (7天)" style={{ marginBottom: 24 }}>
        <div id="success-rate-chart" style={{ height: 280 }} />
      </Card>

      <Row gutter={16}>
        <Col span={12}>
          <Card title={`运行中 (${data?.running_executions.length || 0})`} size="small">
            <Table
              dataSource={data?.running_executions || []}
              rowKey="id"
              size="small"
              pagination={false}
              onRow={(r) => ({ onClick: () => navigate(`/admin/executions/${r.id}`), style: { cursor: 'pointer' } })}
              columns={[
                { title: '项目', dataIndex: 'project_name', ellipsis: true },
                { title: '租户', dataIndex: 'tenant_name' },
                { title: '阶段', dataIndex: 'execution_phase' },
                { title: '成本', dataIndex: 'total_cost_usd' },
                { title: '开始', dataIndex: 'started_at', render: (v: string) => v ? new Date(v).toLocaleString('zh-CN') : '-' },
              ]}
            />
          </Card>
        </Col>
        <Col span={12}>
          <Card title={`最近失败 (${data?.recent_failures.length || 0})`} size="small">
            <Table
              dataSource={data?.recent_failures || []}
              rowKey="id"
              size="small"
              pagination={false}
              onRow={(r) => ({ onClick: () => navigate(`/admin/executions/${r.id}`), style: { cursor: 'pointer' } })}
              columns={[
                { title: '项目', dataIndex: 'project_name', ellipsis: true },
                { title: '错误', dataIndex: 'error_message', ellipsis: true },
                { title: '成本', dataIndex: 'total_cost_usd' },
                { title: '时间', dataIndex: 'completed_at', render: (v: string) => v ? new Date(v).toLocaleString('zh-CN') : '-' },
              ]}
            />
          </Card>
        </Col>
      </Row>
    </div>
  );
}

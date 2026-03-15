import { useEffect, useState } from 'react';
import { Card, Table, Tag, Typography, Row, Col, Spin, Statistic, Alert } from 'antd';
import * as echarts from 'echarts/core';
import { LineChart, PieChart, BarChart } from 'echarts/charts';
import { GridComponent, TooltipComponent, LegendComponent } from 'echarts/components';
import { CanvasRenderer } from 'echarts/renderers';
import { getFinanceOverview } from '@/api/admin';
import type { FinanceOverview } from '@/api/admin';

echarts.use([LineChart, PieChart, BarChart, GridComponent, TooltipComponent, LegendComponent, CanvasRenderer]);

export default function FinancePage() {
  const [data, setData] = useState<FinanceOverview | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    getFinanceOverview().then(setData).finally(() => setLoading(false));
  }, []);

  // Finance trend chart
  useEffect(() => {
    if (!data) return;
    const dom = document.getElementById('finance-trend-chart');
    if (!dom) return;
    const chart = echarts.init(dom);
    chart.setOption({
      tooltip: { trigger: 'axis' },
      legend: { data: ['充值', '消费'] },
      grid: { left: 50, right: 20, top: 40, bottom: 30 },
      xAxis: { type: 'category', data: data.finance_trend_30d.map((p) => p.date.slice(5)) },
      yAxis: { type: 'value' },
      series: [
        { name: '充值', type: 'bar', data: data.finance_trend_30d.map((p) => Number(p.deposits)), itemStyle: { color: '#52c41a' } },
        { name: '消费', type: 'bar', data: data.finance_trend_30d.map((p) => Number(p.deductions)), itemStyle: { color: '#ff4d4f' } },
      ],
    });
    const resize = () => chart.resize();
    window.addEventListener('resize', resize);
    return () => { chart.dispose(); window.removeEventListener('resize', resize); };
  }, [data]);

  // Model cost pie chart
  useEffect(() => {
    if (!data) return;
    const dom = document.getElementById('model-cost-chart');
    if (!dom) return;
    const chart = echarts.init(dom);
    chart.setOption({
      tooltip: { trigger: 'item', formatter: '{b}: {c} ({d}%)' },
      series: [{
        type: 'pie',
        radius: ['40%', '70%'],
        data: data.cost_by_model.map((m) => ({ name: m.model_name, value: Number(m.total_cost) })),
        label: { show: true, formatter: '{b}\n{d}%' },
      }],
    });
    const resize = () => chart.resize();
    window.addEventListener('resize', resize);
    return () => { chart.dispose(); window.removeEventListener('resize', resize); };
  }, [data]);

  if (loading) return <Spin size="large" style={{ display: 'block', margin: '100px auto' }} />;
  if (!data) return null;

  return (
    <div>
      <Typography.Title level={4}>财务中心</Typography.Title>

      {/* Balance by tier */}
      <Row gutter={16} style={{ marginBottom: 24 }}>
        {data.balance_by_tier.map((t) => (
          <Col span={8} key={t.tier}>
            <Card>
              <Statistic title={`${t.tier} 套餐 (${t.count} 租户)`} value={t.total_balance} prefix="¥" precision={2} />
              <Typography.Text type="secondary">平均: ¥{Number(t.avg_balance).toFixed(2)}</Typography.Text>
            </Card>
          </Col>
        ))}
      </Row>

      {/* Low balance warnings */}
      {data.low_balance_warnings.length > 0 && (
        <Alert
          type="warning"
          showIcon
          style={{ marginBottom: 24 }}
          message={`${data.low_balance_warnings.length} 个租户余额不足`}
          description={
            <Table
              dataSource={data.low_balance_warnings}
              rowKey="id"
              size="small"
              pagination={false}
              columns={[
                { title: '租户', dataIndex: 'name' },
                { title: '套餐', dataIndex: 'tier', render: (v: string) => <Tag>{v}</Tag> },
                { title: '余额', dataIndex: 'wallet_balance', render: (v: string) => <Typography.Text type="danger">{v}</Typography.Text> },
              ]}
            />
          }
        />
      )}

      {/* Charts */}
      <Row gutter={16} style={{ marginBottom: 24 }}>
        <Col span={14}>
          <Card title="充值/消费趋势 (30天)">
            <div id="finance-trend-chart" style={{ height: 320 }} />
          </Card>
        </Col>
        <Col span={10}>
          <Card title="模型成本分布">
            <div id="model-cost-chart" style={{ height: 320 }} />
          </Card>
        </Col>
      </Row>

      {/* Top consumers */}
      <Card title="高消费租户 Top 10">
        <Table
          dataSource={data.top_consumers}
          rowKey="id"
          size="small"
          pagination={false}
          columns={[
            { title: '租户', dataIndex: 'name' },
            { title: '套餐', dataIndex: 'tier', render: (v: string) => <Tag>{v}</Tag> },
            { title: '总消费', dataIndex: 'total_spend' },
            { title: '当前余额', dataIndex: 'wallet_balance' },
          ]}
        />
      </Card>
    </div>
  );
}

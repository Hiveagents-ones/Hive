import { useEffect, useState } from 'react';
import { Table, Card, Select, Typography, Space, message } from 'antd';
import { getTickets, updateTicketStatus } from '@/api/admin';
import type { AdminTicket, PaginatedResponse } from '@/api/admin';

export default function TicketList() {
  const [data, setData] = useState<PaginatedResponse<AdminTicket> | null>(null);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [statusFilter, setStatusFilter] = useState<string | undefined>();

  const fetchData = (p: number, st?: string) => {
    setLoading(true);
    getTickets({ page: p, status: st || undefined })
      .then(setData)
      .finally(() => setLoading(false));
  };

  useEffect(() => { fetchData(page, statusFilter); }, [page, statusFilter]);

  const handleStatusChange = async (id: number, newStatus: string) => {
    try {
      await updateTicketStatus(id, newStatus);
      message.success('状态已更新');
      fetchData(page, statusFilter);
    } catch {
      message.error('更新失败');
    }
  };

  return (
    <div>
      <Typography.Title level={4}>工单管理</Typography.Title>
      <Card>
        <Space style={{ marginBottom: 16 }}>
          <Select
            placeholder="状态筛选"
            allowClear
            style={{ width: 140 }}
            onChange={(v) => { setStatusFilter(v); setPage(1); }}
            options={[
              { label: 'Open', value: 'open' },
              { label: 'In Progress', value: 'in_progress' },
              { label: 'Resolved', value: 'resolved' },
              { label: 'Closed', value: 'closed' },
            ]}
          />
        </Space>
        <Table
          loading={loading}
          dataSource={data?.results || []}
          rowKey="id"
          pagination={{
            current: page,
            total: data?.count || 0,
            pageSize: 20,
            onChange: setPage,
            showTotal: (t) => `共 ${t} 条`,
          }}
          columns={[
            { title: 'ID', dataIndex: 'id', width: 60 },
            { title: '用户', dataIndex: 'username' },
            { title: '描述', dataIndex: 'description_preview', ellipsis: true },
            {
              title: '状态', dataIndex: 'status',
              render: (v: string, r: AdminTicket) => (
                <Select
                  value={v}
                  size="small"
                  style={{ width: 120 }}
                  onChange={(newV) => handleStatusChange(r.id, newV)}
                  onClick={(e) => e.stopPropagation()}
                  options={[
                    { label: 'Open', value: 'open' },
                    { label: 'In Progress', value: 'in_progress' },
                    { label: 'Resolved', value: 'resolved' },
                    { label: 'Closed', value: 'closed' },
                  ]}
                />
              ),
            },
            {
              title: '创建时间', dataIndex: 'created_at',
              render: (v: string) => new Date(v).toLocaleDateString('zh-CN'),
            },
          ]}
        />
      </Card>
    </div>
  );
}

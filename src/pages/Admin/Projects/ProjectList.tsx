import { useEffect, useState } from 'react';
import { Table, Input, Card, Tag, Select, Space, Typography, Progress } from 'antd';
import { useNavigate } from 'react-router-dom';
import { getProjects } from '@/api/admin';
import type { AdminProject, PaginatedResponse } from '@/api/admin';

const { Search } = Input;

export default function ProjectList() {
  const [data, setData] = useState<PaginatedResponse<AdminProject> | null>(null);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string | undefined>();
  const navigate = useNavigate();

  const fetchData = (p: number, s: string, st?: string) => {
    setLoading(true);
    getProjects({ page: p, search: s || undefined, status: st || undefined })
      .then(setData)
      .finally(() => setLoading(false));
  };

  useEffect(() => { fetchData(page, search, statusFilter); }, [page, search, statusFilter]);

  const statusColor: Record<string, string> = {
    draft: 'default',
    in_progress: 'processing',
    completed: 'success',
    failed: 'error',
    archived: 'warning',
  };

  return (
    <div>
      <Typography.Title level={4}>项目管理</Typography.Title>
      <Card>
        <Space style={{ marginBottom: 16 }}>
          <Search
            placeholder="搜索项目名称"
            allowClear
            onSearch={(v) => { setSearch(v); setPage(1); }}
            style={{ width: 240 }}
          />
          <Select
            placeholder="状态筛选"
            allowClear
            style={{ width: 140 }}
            onChange={(v) => { setStatusFilter(v); setPage(1); }}
            options={[
              { label: 'Draft', value: 'draft' },
              { label: 'In Progress', value: 'in_progress' },
              { label: 'Completed', value: 'completed' },
              { label: 'Failed', value: 'failed' },
              { label: 'Archived', value: 'archived' },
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
          onRow={(r) => ({ onClick: () => navigate(`/admin/projects/${r.id}`), style: { cursor: 'pointer' } })}
          columns={[
            { title: 'ID', dataIndex: 'id', width: 60 },
            { title: '名称', dataIndex: 'name', ellipsis: true },
            { title: '租户', dataIndex: 'tenant_name', render: (v: string) => v || '-' },
            {
              title: '状态', dataIndex: 'status',
              render: (v: string) => <Tag color={statusColor[v] || 'default'}>{v}</Tag>,
            },
            { title: '阶段', dataIndex: 'phase' },
            {
              title: '进度', dataIndex: 'progress',
              render: (v: number) => <Progress percent={v || 0} size="small" style={{ width: 100 }} />,
            },
            { title: '成本', dataIndex: 'total_cost', render: (v: string) => v || '0' },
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

import { useEffect, useState } from 'react';
import { Table, Input, Card, Tag, Typography } from 'antd';
import { getAgents } from '@/api/admin';
import type { AdminAgent, PaginatedResponse } from '@/api/admin';

const { Search } = Input;

export default function AgentList() {
  const [data, setData] = useState<PaginatedResponse<AdminAgent> | null>(null);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');

  const fetchData = (p: number, s: string) => {
    setLoading(true);
    getAgents({ page: p, search: s || undefined })
      .then(setData)
      .finally(() => setLoading(false));
  };

  useEffect(() => { fetchData(page, search); }, [page, search]);

  return (
    <div>
      <Typography.Title level={4}>Agent 管理</Typography.Title>
      <Card>
        <Search
          placeholder="搜索 Agent 名称/编号"
          allowClear
          onSearch={(v) => { setSearch(v); setPage(1); }}
          style={{ width: 300, marginBottom: 16 }}
        />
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
            { title: '编号', dataIndex: 'agent_no', width: 80 },
            { title: '名称', dataIndex: 'name' },
            { title: '职责', dataIndex: 'duty', ellipsis: true },
            { title: '来源', dataIndex: 'source_type', render: (v: string) => <Tag>{v}</Tag> },
            { title: '租户', dataIndex: 'tenant_name' },
            {
              title: '标签', dataIndex: 'tags',
              render: (v: string[]) => v?.map((t: string) => <Tag key={t}>{t}</Tag>) || '-',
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

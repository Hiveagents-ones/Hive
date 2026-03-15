import { useEffect, useState } from 'react';
import { Table, Input, Card, Tag, Space, Typography } from 'antd';
import { useNavigate } from 'react-router-dom';
import { getUsers } from '@/api/admin';
import type { AdminUser, PaginatedResponse } from '@/api/admin';

const { Search } = Input;

export default function UserList() {
  const [data, setData] = useState<PaginatedResponse<AdminUser> | null>(null);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const navigate = useNavigate();

  const fetchData = (p: number, s: string) => {
    setLoading(true);
    getUsers({ page: p, search: s || undefined })
      .then(setData)
      .finally(() => setLoading(false));
  };

  useEffect(() => { fetchData(page, search); }, [page, search]);

  return (
    <div>
      <Typography.Title level={4}>用户管理</Typography.Title>
      <Card>
        <Space style={{ marginBottom: 16 }}>
          <Search
            placeholder="搜索用户名/邮箱"
            allowClear
            onSearch={(v) => { setSearch(v); setPage(1); }}
            style={{ width: 300 }}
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
          onRow={(r) => ({ onClick: () => navigate(`/admin/users/${r.id}`), style: { cursor: 'pointer' } })}
          columns={[
            { title: 'ID', dataIndex: 'id', width: 60 },
            { title: '用户名', dataIndex: 'username' },
            { title: '邮箱', dataIndex: 'email', ellipsis: true },
            { title: '租户', dataIndex: 'tenant_name', render: (v: string) => v || '-' },
            {
              title: '角色', dataIndex: 'is_staff',
              render: (_: unknown, r: AdminUser) => (
                <Space>
                  {r.is_staff && <Tag color="red">Staff</Tag>}
                  {!r.is_active && <Tag color="default">禁用</Tag>}
                </Space>
              ),
            },
            {
              title: '注册时间', dataIndex: 'date_joined',
              render: (v: string) => new Date(v).toLocaleDateString('zh-CN'),
            },
            {
              title: '最后登录', dataIndex: 'last_login',
              render: (v: string) => v ? new Date(v).toLocaleDateString('zh-CN') : '-',
            },
          ]}
        />
      </Card>
    </div>
  );
}

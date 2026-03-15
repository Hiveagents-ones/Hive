import { useEffect, useState } from 'react';
import { useNavigate, Outlet } from 'react-router-dom';
import { Spin, Result, Button } from 'antd';
import { getAdminMe } from '@/api/admin';
import AdminLayout from './AdminLayout';

export default function AdminApp() {
  const [loading, setLoading] = useState(true);
  const [authorized, setAuthorized] = useState(false);
  const navigate = useNavigate();

  useEffect(() => {
    getAdminMe()
      .then((me) => {
        if (me.is_staff) {
          setAuthorized(true);
        } else {
          navigate('/login', { replace: true });
        }
      })
      .catch(() => {
        navigate('/login', { replace: true });
      })
      .finally(() => setLoading(false));
  }, [navigate]);

  if (loading) {
    return (
      <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100vh' }}>
        <Spin size="large" tip="验证权限..." />
      </div>
    );
  }

  if (!authorized) {
    return (
      <Result
        status="403"
        title="无权访问"
        subTitle="您没有管理员权限"
        extra={<Button type="primary" onClick={() => navigate('/login')}>去登录</Button>}
      />
    );
  }

  return (
    <AdminLayout>
      <Outlet />
    </AdminLayout>
  );
}

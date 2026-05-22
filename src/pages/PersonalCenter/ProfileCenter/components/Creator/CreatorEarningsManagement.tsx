import React from "react";
import { Card, Button, Table, Input, Select } from "antd";
import styles from "./Creator.module.css";


const settlementColumns = [
  { title: "时间", dataIndex: "date", key: "date" },
  { title: "金额", dataIndex: "amount", key: "amount" },
  { title: "状态", dataIndex: "status", key: "status" },
];

const settlementData = [
  { date: "2025-05-15", amount: "+¥3,420", status: "已到账" },
  { date: "2025-04-15", amount: "+¥2,890", status: "已到账" },
  { date: "2025-03-15", amount: "+¥2,156", status: "已到账" },
];

const CreatorEarningsManagement: React.FC = () => {
  return (
    <div className={styles.container}>
      <div className={styles.pageHeader}>
        <div  className={styles.title}>收益管理</div>
        <div className={styles.desc}>查看余额与提现</div>
      </div>

      {/* 余额卡片 */}
      <Card className={styles.balanceCard}>
        <div  className={styles.balanceLabel}>可提现余额</div>
        <div className={styles.balanceValue}>¥12,580.00</div>
        <div  className={styles.balanceMeta}>
          累计收益 ¥45,200 · 本月已结算 ¥8,020
        </div>
        <div className={styles.balanceActions}>
          <Button type="primary" className={styles.withdrawBtn}>申请提现</Button>
          <Button className={styles.settingsBtn}>收款设置</Button>
        </div>
      </Card>

      {/* 结算记录 */}
      <Card className={styles.settlementCard}>
        <div className={styles.settlementTitle}>结算记录</div>
        <Table
          dataSource={settlementData}
          columns={settlementColumns}
          pagination={false}
          rowKey="date"
          className={styles.table}
        />
      </Card>

      {/* 收款信息 */}
      <Card className={styles.paymentCard}>
        <div className={styles.paymentTitle}>收款信息</div>
        <div className={styles.formItem}>
          <div className={styles.formLabel}>收款方式</div>
          <Select defaultValue="银行卡" className={styles.select}>
            <Select.Option value="银行卡">银行卡</Select.Option>
            <Select.Option value="支付宝">支付宝</Select.Option>
            <Select.Option value="微信">微信</Select.Option>
          </Select>
        </div>
        <div className={styles.formItem}>
          <div className={styles.formLabel}>收款账号</div>
          <Input placeholder="4321 3000 XXXX XXXX" className={styles.input} />
        </div>
        <Button type="primary" className={styles.saveBtn}>保存设置</Button>
      </Card>
    </div>
  );
};

export default CreatorEarningsManagement;
import React, { useState } from "react";
import { Card, Button, Table, Typography, Radio, Input } from "antd";
import { PricingModal } from "../../../../../components";
import styles from "./AccountBilling.module.css";

const { Text } = Typography;

export const AccountBilling: React.FC = () => {
  const columns = [
    {
      title: "类型",
      dataIndex: "type",
      key: "type",
    },
    {
      title: "时间",
      dataIndex: "time",
      key: "time",
    },
    {
      title: "金额",
      dataIndex: "amount",
      key: "amount",
      render: (amount: string) => {
        const isPositive = amount.startsWith("+");
        return (
          <span
            style={{
              color: isPositive ? "#3ac1b3" : "#ff4d4f",
              fontWeight: 500,
            }}
          >
            {amount}
          </span>
        );
      },
    },
    {
      title: "状态",
      dataIndex: "status",
      key: "status",
      render: (status: string) => (
        <span className={styles.statusDot}>{status}</span>
      ),
    },
  ];
  const [showModal, setShowModal] = useState(false);
  const data = [
    {
      key: "1",
      type: "充值",
      time: "2025-05-15 14:32",
      amount: "+500",
      status: "已完成",
    },
    {
      key: "2",
      type: "消费",
      time: "2025-05-14 09:18",
      amount: "-120 Tokens",
      status: "已完成",
    },
    {
      key: "3",
      type: "订阅扣费",
      time: "2025-05-01 00:00",
      amount: "-¥99",
      status: "已完成",
    },
    {
      key: "4",
      type: "充值",
      time: "2025-04-20 11:05",
      amount: "+¥200",
      status: "已完成",
    },
  ];

  // 发票金额：只允许数字
  const handleAmountInput = (e: React.FormEvent<HTMLInputElement>) => {
    e.currentTarget.value = e.currentTarget.value.replace(/\D/g, "");
  };

  // 邮箱：只允许字母、数字、@、.、-、_
  const handleEmailInput = (e: React.FormEvent<HTMLInputElement>) => {
    e.currentTarget.value = e.currentTarget.value.replace(/[^a-zA-Z0-9@.\-_]/g, "");
  };

  return (
    <div className={styles.accountWrap}>
      <header className={styles.pageHeader}>
        <div className={styles.accountTitle}>账户与账单</div>
        <div className={styles.accountDesc}>管理余额、套餐与发票</div>
      </header>
      {showModal && (
        <PricingModal handleShowModal={() => setShowModal(false)} />
      )}
      <div className={styles.scrollableContent}>
        <div className={styles.balanceCard}>
          <div className={styles.balanceRow}>
            <div>
              <div className={styles.label}>账户余额</div>
              <div className={styles.balanceNum}>
                <span className={styles.tokenNum}>2,450</span>
                <span className={styles.tokenText}>Tokens</span>
              </div>
            </div>
            <Button
              type="primary"
              className={styles.rechargeBtn}
              onClick={() => setShowModal(true)}
            >
              立即充值
            </Button>
          </div>
        </div>

        <div className={styles.divider}>
          <span className={styles.dividerText}>CURRENT PLAN</span>
        </div>

        <Card className={styles.planCard}>
          <div className={styles.planRow}>
            <div>
              <div className={styles.planName}>PRO 会员</div>
              <div className={styles.planDesc}>
                每月 50,000 Tokens · 优先客服支持
              </div>
            </div>
            <div className={styles.planPrice}>
              <div className={styles.price}>¥99/月</div>
              <div className={styles.renewTip}>自动续费已开启</div>
            </div>
          </div>
        </Card>

        <div className={styles.divider}>
          <span className={styles.sectionLabel}>TRANSACTION HISTORY</span>
        </div>
        <Card className={styles.recordCard}>
          <Table
            columns={columns}
            dataSource={data}
            pagination={false}
            className={styles.transactionTable}
          />
        </Card>

        <div className={styles.divider}>
          <span className={styles.sectionLabel}>INVOICE</span>
        </div>
        <Card className={styles.invoiceCard}>
          <div className={styles.invoiceHeader}>发票管理</div>
          <div className={styles.invoiceForm}>
            <div className={styles.formGroup}>
              <div className={styles.invoiceTypeRow}>
                <div className={styles.typeColumn}>
                  <Text className={styles.formLab}>发票类型</Text>
                  <Radio.Group
                    defaultValue="ele"
                    className={styles.radioBtnGroup}
                  >
                    <Radio.Button value="ele">数电普票</Radio.Button>
                    <Radio.Button value="spe">数电专票</Radio.Button>
                  </Radio.Group>
                </div>

                <div className={styles.typeColumn}>
                  <Text className={styles.formLab}>抬头类型</Text>
                  <Radio.Group
                    defaultValue="corp"
                    className={styles.radioBtnGroup}
                  >
                    <Radio.Button value="corp">企业单位</Radio.Button>
                    <Radio.Button value="person">个人/非企业</Radio.Button>
                  </Radio.Group>
                </div>
              </div>
            </div>

            <div className={styles.formItem}>
              <Text className={styles.formLab}>发票抬头</Text>
              <Input
                defaultValue="上海乙岁科技有限公司"
                className={styles.formInput}
              />
            </div>

            <div className={styles.formItem}>
              <Text className={styles.formLab}>纳税人识别号</Text>
              <Input
                defaultValue="91310115MAEB2UMG6U"
                className={styles.formInput}
              />
            </div>

            {/* 发票金额：只允许数字 */}
            <div className={styles.formItem}>
              <Text className={styles.formLab}>发票金额</Text>
              <Input
                defaultValue="50000"
                className={styles.formInput}
                onInput={handleAmountInput}
              />
            </div>

            {/* 邮箱：严格过滤 */}
            <div className={styles.formItem}>
              <Text className={styles.formLab}>邮箱</Text>
              <Input
                defaultValue="p11820236@qq.com"
                className={styles.formInput}
                onInput={handleEmailInput}
              />
            </div>

            <Button type="primary" className={styles.invoiceBtn}>
              申请发票
            </Button>
          </div>
        </Card>
      </div>
    </div>
  );
};

export default AccountBilling;
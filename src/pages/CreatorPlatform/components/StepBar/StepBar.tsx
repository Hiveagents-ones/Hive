import { Steps } from "antd";
import styles from "./StepBar.module.css";

interface StepBarProps {
  activeStep: number;
}
const description = "This is a description.";
const steps = [
  { title: "基础配置与代码草稿", description },
  { title: "测试", description },
  { title: "入库前准备", description },
];

const StepBar = ({ activeStep }: StepBarProps) => {
  return (
    <div className={styles.stepBar}>
      <div className={styles.stepBarTitle}>步骤导航</div>
      <Steps
        className={styles.steps}
        direction="vertical"
        current={activeStep - 1}
        items={steps}
      />
    </div>
  );
};

export default StepBar;

import WorkDetail from "./WorkDetail/WorkDetail";
import WorkTab from "./WorkTab/WorkTab";
import styles from "./WorkSpace.module.css";

const WorkSpace = () => {
  return (
    <div className={styles.container}>
      <div className={styles.workDetail}>
        <WorkDetail />
      </div>
      <div className={styles.workTab}>
        <WorkTab />
      </div>
    </div>
  );
};
export default WorkSpace;

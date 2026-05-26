import { RoundTableLayout } from "../RoundTableLayout/RoundTableLayout";
import Delivery from "./Delivery";
import styles from "./DeliveryPage.module.css";

const DeliveryPage = () => {
  return (
    <RoundTableLayout activeTab="desk">
      <div className={styles.content}>
        <Delivery />
      </div>
    </RoundTableLayout>
  );
};

export default DeliveryPage;

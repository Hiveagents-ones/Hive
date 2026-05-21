import { useState } from "react";
import WorkDetail from "./WorkDetail/WorkDetail";
import WorkTab from "./WorkTab/WorkTab";
import Mailbox from "./Mailbox/Mailbox";
import styles from "./WorkSpace.module.css";

const WorkSpace = () => {
  const [mailboxOpen, setMailboxOpen] = useState(false);

  return (
    <div className={styles.container}>
      <div className={styles.workDetail}>
        <WorkDetail onOpenMailbox={() => setMailboxOpen(true)} />
      </div>
      <div className={styles.workTab}>
        <WorkTab />
      </div>
      <Mailbox open={mailboxOpen} onClose={() => setMailboxOpen(false)} />
    </div>
  );
};
export default WorkSpace;

import { Button } from "antd";
import { useDarkModeValue } from "@/hooks/useDarkMode";
import skillWorkbenchSandboxBtnIcon from "@/assets/skillWorkbench_sandbox_btn_icon.png";
import skillWorkbenchSandboxLightBtnIcon from "@/assets/skillWorkbench_sandbox_light_btn_icon.png";
import styles from "./ConfirmButton.module.css";

interface ConfirmButtonProps {
  text: string;
  onClick?: () => void;
  className?: string;
}

const ConfirmButton = ({ text, onClick, className }: ConfirmButtonProps) => {
  const isDarkMode = useDarkModeValue();

  return (
    <Button
      className={`${styles.confirmButton} ${className || ""}`}
      onClick={onClick}
    >
      <img
        className={styles.icon}
        src={isDarkMode ? skillWorkbenchSandboxBtnIcon : skillWorkbenchSandboxLightBtnIcon}
        alt=""
      />
      <span>{text}</span>
    </Button>
  );
};

export default ConfirmButton;

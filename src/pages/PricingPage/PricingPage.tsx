import { useNavigate } from "react-router-dom";
import { PricingModal } from "@/components/PricingModal";

export interface PricingPageProps {}

export function PricingPage({}: PricingPageProps) {
  const navigate = useNavigate();

  const handleClose = () => {
    // 关闭时回到上一页，如果没有历史则回首页
    if (window.history.length > 1) {
      navigate(-1);
    } else {
      navigate("/");
    }
  };

  return <PricingModal handleShowModal={handleClose} />;
}

export default PricingPage;

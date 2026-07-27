import { useEffect, type ReactNode } from "react";
import { isAuthenticated } from "@/api/auth";
import { useAppContext } from "@/contexts/AppContext";

interface ProjectAuthGuardProps {
  children: ReactNode;
}

export default function ProjectAuthGuard({ children }: ProjectAuthGuardProps) {
  const { setShowLoginModal } = useAppContext();
  const authenticated = isAuthenticated();

  useEffect(() => {
    if (!authenticated) {
      setShowLoginModal(true);
    }
  }, [authenticated, setShowLoginModal]);

  if (!authenticated) {
    return null;
  }

  return children;
}

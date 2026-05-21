import { useState, useEffect, useCallback } from "react";
import WorkDetail from "./WorkDetail/WorkDetail";
import WorkTab from "./WorkTab/WorkTab";
import Mailbox from "./Mailbox/Mailbox";
import Poke from "../../components/PokeBall/Poke";
import PokeChat from "../../components/PokeChat/PokeChat";
import styles from "./WorkSpace.module.css";

const POKE_SIZE = 80;
const POKE_MARGIN = 20;

const WorkSpace = () => {
  const [mailboxOpen, setMailboxOpen] = useState(false);
  const [pokePosition, setPokePosition] = useState<{ x: number; y: number }>({
    x: window.innerWidth - POKE_SIZE - POKE_MARGIN,
    y: window.innerHeight - POKE_SIZE - POKE_MARGIN,
  });
  const [pokeVisible, setPokeVisible] = useState(true);
  const [pokeChatVisible, setPokeChatVisible] = useState(false);
  const [pokeChatKey, setPokeChatKey] = useState(0);

  useEffect(() => {
    const handleResize = () => {
      setPokePosition({
        x: window.innerWidth - POKE_SIZE - POKE_MARGIN,
        y: window.innerHeight - POKE_SIZE - POKE_MARGIN,
      });
    };

    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  const handleTogglePokeChat = useCallback(
    (position: { x: number; y: number }) => {
      const newVisible = !pokeChatVisible;

      if (newVisible) {
        setPokePosition(position);
        setPokeChatVisible(true);
        setPokeVisible(false);
      } else {
        setPokeChatVisible(false);
      }

      if (!newVisible) {
        setPokeChatKey((prev) => prev + 1);
      }
    },
    [pokeChatVisible],
  );

  const handlePokeChatClose = useCallback(
    (clickPosition?: { x: number; y: number }) => {
      if (clickPosition) {
        const ballWidth = 80;
        const ballHeight = 80;
        const screenWidth = window.innerWidth;
        const screenHeight = window.innerHeight;

        const targetX = clickPosition.x - ballWidth / 2;
        const targetY = clickPosition.y - ballHeight / 2;

        const safeX = Math.max(0, Math.min(screenWidth - ballWidth, targetX));
        const safeY = Math.max(0, Math.min(screenHeight - ballHeight, targetY));

        setPokePosition({ x: safeX, y: safeY });
      }

      setPokeChatVisible(false);
      setTimeout(() => {
        setPokeVisible(true);
      }, 10);
    },
    [],
  );

  const handlePokeChatCompleteClose = useCallback(() => {
    setPokeChatVisible(false);
    setPokeVisible(true);
  }, []);

  return (
    <div className={styles.container}>
      <div className={styles.workDetail}>
        <WorkDetail onOpenMailbox={() => setMailboxOpen(true)} />
      </div>
      <div className={styles.workTab}>
        <WorkTab />
      </div>
      <Mailbox open={mailboxOpen} onClose={() => setMailboxOpen(false)} />

      {/* 精灵球 */}
      <Poke
        onClick={handleTogglePokeChat}
        visible={pokeVisible}
        initialPosition={pokePosition}
      />

      {/* 精灵球对话框 */}
      <PokeChat
        key={pokeChatKey}
        visible={true}
        showChat={pokeChatVisible}
        showRecord={false}
        onClose={handlePokeChatCompleteClose}
        onCloseChat={handlePokeChatClose}
        pokePosition={pokePosition}
        draggable={true}
      />
    </div>
  );
};
export default WorkSpace;

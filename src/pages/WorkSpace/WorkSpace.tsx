import { useState, useEffect, useCallback } from "react";
import { useParams } from "react-router-dom";
import WorkDetail from "./WorkDetail/WorkDetail";
import WorkTab from "./WorkTab/WorkTab";
import Mailbox from "./Mailbox/Mailbox";
import Poke from "../../components/PokeBall/Poke";
import PokeChat from "../../components/PokeChat/PokeChat";
import RoundContextTabs from "@/components/RoundContextTabs/RoundContextTabs";
import { RoundTableLayout } from "../RoundTableMeeting/components/RoundTableLayout/RoundTableLayout";
import { useRoundTableLayout } from "../RoundTableMeeting/components/RoundTableLayout/context";
import styles from "./WorkSpace.module.css";
import { useWorkSpaceData } from "./useWorkSpaceData";

const POKE_SIZE = 80;
const POKE_MARGIN = 20;

/**
 * The actual office body (WorkDetail / WorkTab / Mailbox + 精灵球). Pure on
 * props so it can render both inside RoundTableLayout (office tab, with a
 * round selector) and in the standalone, layout-less fallback.
 *
 * ``selectedInnerRound`` scopes the gantt / task graph / mailbox; when
 * ``undefined`` the data hook falls back to the latest inner round.
 */
const WorkSpaceContent = ({
  roundId,
  selectedInnerRound,
}: {
  roundId: string | null;
  selectedInnerRound?: number;
}) => {
  const data = useWorkSpaceData(roundId, selectedInnerRound);
  const [mailboxOpen, setMailboxOpen] = useState(false);
  const [mailboxAgentNo, setMailboxAgentNo] = useState<string>("");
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
    <>
      <div className={styles.body}>
        <div className={styles.workDetail}>
          <WorkDetail
            data={data}
            onOpenMailbox={(agentNo) => {
              setMailboxAgentNo(agentNo ?? "");
              setMailboxOpen(true);
            }}
          />
        </div>
        <div className={styles.workTab}>
          <WorkTab data={data} />
        </div>
      </div>
      <Mailbox
        open={mailboxOpen}
        onClose={() => setMailboxOpen(false)}
        agents={data.agents.map((a) => ({ id: a.agentNo, name: a.name }))}
        inbox={data.mailboxInbox}
        outbox={data.mailboxOutbox}
        initialAgentId={mailboxAgentNo}
      />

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
    </>
  );
};

/**
 * Office body rendered *inside* RoundTableLayout so it can read the shared
 * sidebar's ``selectedInnerRound`` and scope the view to the picked round.
 */
const WorkSpaceOfficeBody = ({ roundId }: { roundId: string }) => {
  const { selectedInnerRound } = useRoundTableLayout();
  return (
    <div className={styles.page}>
      <WorkSpaceContent roundId={roundId} selectedInnerRound={selectedInnerRound} />
    </div>
  );
};

const WorkSpace = () => {
  const { roundId } = useParams<{ roundId?: string }>();

  if (roundId) {
    return (
      <RoundTableLayout activeTab="office">
        <WorkSpaceOfficeBody roundId={roundId} />
      </RoundTableLayout>
    );
  }

  return (
    <div className={styles.container}>
      <div className={styles.topBar}>
        <RoundContextTabs roundId={roundId ?? ""} active="office" />
      </div>
      <WorkSpaceContent roundId={null} />
    </div>
  );
};
export default WorkSpace;

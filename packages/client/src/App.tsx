import { useGame } from "@/net/useGame";
import { JoinScreen } from "@/components/JoinScreen";
import { Lobby } from "@/components/Lobby";
import { GameTable } from "@/components/GameTable";
import { Toasts } from "@/components/Toasts";

export default function App() {
  const game = useGame();

  return (
    <>
      {!game.pub ? (
        <JoinScreen game={game} />
      ) : game.pub.phase === "LOBBY" ? (
        <Lobby game={game} />
      ) : (
        <GameTable game={game} />
      )}
      <Toasts toasts={game.toasts} />
    </>
  );
}

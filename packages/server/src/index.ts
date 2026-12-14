import { Server } from "colyseus";
import { WebSocketTransport } from "@colyseus/ws-transport";
import { NinjaRoom } from "./NinjaRoom";

const port = Number(process.env.PORT ?? 2567);

const gameServer = new Server({
  transport: new WebSocketTransport(),
});

gameServer.define("ninja", NinjaRoom);

gameServer
  .listen(port)
  .then(() => {
    console.log(`Night of the Ninja server listening on ws://localhost:${port}`);
  })
  .catch((err) => {
    console.error("Failed to start server:", err);
    process.exit(1);
  });

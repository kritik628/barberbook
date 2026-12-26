import { useEffect } from "react";
import { io } from "socket.io-client";

// Calls onChange whenever any booking of this shop changes.
export function useLiveShop(shopId, onChange) {
  useEffect(() => {
    if (!shopId) return;
    const socket = io();
    let connectedBefore = false;
    socket.on("connect", () => {
      socket.emit("watch-shop", shopId);
      if (connectedBefore) onChange(); // we may have missed something while offline
      connectedBefore = true;
    });
    socket.on("slots-changed", onChange);
    return () => socket.disconnect();
  }, [shopId, onChange]);
}

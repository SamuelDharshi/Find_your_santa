"use client";
import { ConnectButton, useConnectModal } from "@rainbow-me/rainbowkit";
import { useAccount } from "wagmi";

/** Always-visible connect button. RainbowKit's own button stays hidden while it waits on a wallet extension, so we draw ours until an account exists. */
export function WalletButton({ label = "Connect" }: { label?: string }) {
  const { address } = useAccount();
  const { openConnectModal } = useConnectModal();
  if (address) return <ConnectButton chainStatus="none" showBalance={false} accountStatus="avatar" />;
  return <button type="button" className="btn" onClick={() => openConnectModal?.()}>{label}</button>;
}

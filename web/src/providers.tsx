"use client";
import "@rainbow-me/rainbowkit/styles.css";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { WagmiProvider, http } from "wagmi";
import { sepolia } from "wagmi/chains";
import { getDefaultConfig, RainbowKitProvider, lightTheme } from "@rainbow-me/rainbowkit";
import { coinbaseWallet, injectedWallet, metaMaskWallet, rainbowWallet, walletConnectWallet } from "@rainbow-me/rainbowkit/wallets";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { ZamaProvider } from "@zama-fhe/react-sdk";
import { createConfig as createZamaConfig } from "@zama-fhe/react-sdk/wagmi";
import { web } from "@zama-fhe/sdk/web";
import { sepolia as sepoliaFhe } from "@zama-fhe/sdk/chains";
import { RPC_URL } from "@/chain";

const wagmiConfig = getDefaultConfig({
  appName: "Find Your Santa",
  // WalletConnect needs a real project id for mobile wallets; injected wallets (MetaMask etc.) work without it.
  projectId: process.env.NEXT_PUBLIC_WC_PROJECT_ID ?? "find-your-santa-dev",
  wallets: [{ groupName: "Popular", wallets: [metaMaskWallet, rainbowWallet, coinbaseWallet, walletConnectWallet, injectedWallet] }],
  chains: [sepolia],
  transports: { [sepolia.id]: http(RPC_URL) },
  ssr: true,
});

export function Providers({ children }: { children: ReactNode }) {
  const [queryClient] = useState(() => new QueryClient({ defaultOptions: { queries: { retry: 1, refetchOnWindowFocus: false } } }));
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  // the Zama SDK spins up wasm workers, so it is built on the client only
  const zamaConfig = useMemo(
    () => (mounted
      ? createZamaConfig({ chains: [{ ...sepoliaFhe, network: RPC_URL }], wagmiConfig, relayers: { [sepoliaFhe.id]: web() } })
      : null),
    [mounted],
  );
  return (
    <WagmiProvider config={wagmiConfig}>
      <QueryClientProvider client={queryClient}>
        <RainbowKitProvider theme={lightTheme({ accentColor: "#D7374A", borderRadius: "large", fontStack: "system" })}>
          {zamaConfig ? <ZamaProvider config={zamaConfig}>{children}</ZamaProvider> : null}
        </RainbowKitProvider>
      </QueryClientProvider>
    </WagmiProvider>
  );
}

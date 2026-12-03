'use client';

// Wallet + Attesta sign-in. The wallet signs Attesta's sign-in text (no transaction, no gas); the API
// answers with an API key that is kept for this browser tab only (sessionStorage).
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { WagmiProvider, useConnection, useConnect, useConnectors, useDisconnect, useSignMessage, useSwitchChain } from 'wagmi';
import { WC_PROJECT_ID, wagmiConfig } from './wagmi';

export type WalletKind = 'browser' | 'walletconnect';
import { CHAIN } from './chain';
import { ApiError, getChallenge, getHealth, login, type ApiHealth } from './api';
import { MOCK } from './config';

const STORE = 'attesta.session.v1';

function readKeys(): Record<string, string> {
  try {
    return JSON.parse(sessionStorage.getItem(STORE) ?? '{}');
  } catch {
    return {};
  }
}
function writeKeys(v: Record<string, string>) {
  try {
    sessionStorage.setItem(STORE, JSON.stringify(v));
  } catch {
    /* private mode: the key lives in memory only */
  }
}

interface Session {
  address?: `0x${string}`;
  connected: boolean;
  wrongChain: boolean;
  apiKey?: string;
  health?: ApiHealth;
  /** true when the API simulates Bull: nothing is sent on chain. */
  simulated: boolean;
  busy: string | null;
  error: string | null;
  hasWallet: boolean;
  /** WalletConnect is configured (NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID). */
  canWalletConnect: boolean;
  connect: (kind?: WalletKind) => Promise<void>;
  disconnect: () => void;
  switchChain: () => Promise<void>;
  signIn: () => Promise<string>;
  /** Connect, switch chain and sign in as needed; returns the API key. */
  ensureSignedIn: () => Promise<string>;
  /** The provider-role API key of the connected wallet, if signed in as a provider. */
  providerKey?: string;
  /** Connect, switch chain and sign in as a provider as needed; returns the provider API key. */
  ensureProviderSignedIn: () => Promise<string>;
  clearError: () => void;
  /** Drop this wallet's API key after the API refused it (401); the next action signs in again. */
  forgetSignIn: () => void;
}

const Ctx = createContext<Session | null>(null);
const queryClient = new QueryClient();

export function Providers({ children }: { children: ReactNode }) {
  return (
    <WagmiProvider config={wagmiConfig}>
      <QueryClientProvider client={queryClient}>
        <SessionProvider>{children}</SessionProvider>
      </QueryClientProvider>
    </WagmiProvider>
  );
}

const friendly = (e: unknown) => {
  if (e instanceof ApiError) return e.message;
  const m = (e as { shortMessage?: string; message?: string })?.shortMessage ?? (e as Error)?.message ?? 'Something went wrong';
  if (/rejected|denied|cancel/i.test(m)) return 'You cancelled the request in your wallet.';
  return m;
};

function SessionProvider({ children }: { children: ReactNode }) {
  const conn = useConnection();
  const connectors = useConnectors();
  const { mutateAsync: connectAsync } = useConnect();
  const { mutate: disconnectWallet } = useDisconnect();
  const { mutateAsync: signMessageAsync } = useSignMessage();
  const { mutateAsync: switchChainAsync } = useSwitchChain();
  const [keys, setKeys] = useState<Record<string, string>>({});
  const [health, setHealth] = useState<ApiHealth>();
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [hasWallet, setHasWallet] = useState(false);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- localStorage and window.ethereum only exist in the browser, after hydration
    setKeys(readKeys());
    setHasWallet(typeof window !== 'undefined' && !!(window as { ethereum?: unknown }).ethereum);
    if (!MOCK) getHealth().then(setHealth, () => {});
  }, []);

  const address = conn.address;
  const apiKey = address ? keys[address.toLowerCase()] : undefined;
  // a provider sign-in is a separate API key (role "provider"), stored next to the buyer key
  const providerKey = address ? keys[`provider:${address.toLowerCase()}`] : undefined;
  const wrongChain = conn.isConnected && conn.chainId !== CHAIN.id;

  const connect = useCallback(async (kind?: WalletKind) => {
    setError(null);
    const browser = !!(window as { ethereum?: unknown }).ethereum;
    const want: WalletKind = kind ?? (browser || !WC_PROJECT_ID ? 'browser' : 'walletconnect');
    const c = connectors.find((x) => (want === 'walletconnect' ? x.id === 'walletConnect' : x.type === 'injected'));
    if (!c || (want === 'browser' && !browser)) {
      setError(WC_PROJECT_ID ? 'No browser wallet found. Use WalletConnect to scan a QR code with your phone wallet, or install MetaMask or Rabby.' : 'No browser wallet found. Install MetaMask or Rabby, or open this page in your wallet app.');
      throw new Error('no wallet');
    }
    setBusy(want === 'walletconnect' ? 'Scan the QR code with your phone wallet' : 'Approve the connection in your wallet');
    try {
      await connectAsync({ connector: c });
    } catch (e) {
      setError(friendly(e));
      throw e;
    } finally {
      setBusy(null);
    }
  }, [connectors, connectAsync]);

  const switchChain = useCallback(async () => {
    setError(null);
    setBusy(`Switch to ${CHAIN.name} in your wallet`);
    try {
      await switchChainAsync({ chainId: CHAIN.id });
    } catch (e) {
      setError(friendly(e));
      throw e;
    } finally {
      setBusy(null);
    }
  }, [switchChainAsync]);

  const signInFor = useCallback(
    async (wallet: `0x${string}`, role: 'buyer' | 'provider' = 'buyer') => {
      setError(null);
      setBusy(role === 'provider' ? 'Sign the Attesta provider sign-in message in your wallet' : 'Sign the Attesta sign-in message in your wallet');
      try {
        const ch = await getChallenge(wallet, role);
        const signature = await signMessageAsync({ account: wallet, message: ch.message });
        const r = await login(ch.nonce, signature);
        const slot = role === 'provider' ? `provider:${wallet.toLowerCase()}` : wallet.toLowerCase();
        const next = { ...readKeys(), [slot]: r.api_key };
        writeKeys(next);
        setKeys(next);
        return r.api_key;
      } catch (e) {
        setError(friendly(e));
        throw e;
      } finally {
        setBusy(null);
      }
    },
    [signMessageAsync],
  );

  const signIn = useCallback(async () => {
    if (!address) throw new Error('not connected');
    return signInFor(address);
  }, [address, signInFor]);

  const ensureSignedIn = useCallback(async () => {
    let wallet = address;
    if (!wallet) {
      await connect();
      wallet = wagmiConfig.state.connections.get(wagmiConfig.state.current ?? '')?.accounts[0];
      if (!wallet) throw new Error('not connected');
    }
    const existing = readKeys()[wallet.toLowerCase()];
    if (existing) return existing;
    return signInFor(wallet);
  }, [address, connect, signInFor]);

  const ensureProviderSignedIn = useCallback(async () => {
    let wallet = address;
    if (!wallet) {
      await connect();
      wallet = wagmiConfig.state.connections.get(wagmiConfig.state.current ?? '')?.accounts[0];
      if (!wallet) throw new Error('not connected');
    }
    const existing = readKeys()[`provider:${wallet.toLowerCase()}`];
    if (existing) return existing;
    return signInFor(wallet, 'provider');
  }, [address, connect, signInFor]);

  const forgetSignIn = useCallback(() => {
    if (!address) return;
    const next = { ...readKeys() };
    delete next[address.toLowerCase()];
    writeKeys(next);
    setKeys(next);
  }, [address]);

  const disconnect = useCallback(() => {
    if (address) {
      const next = { ...readKeys() };
      delete next[address.toLowerCase()];
      delete next[`provider:${address.toLowerCase()}`];
      writeKeys(next);
      setKeys(next);
    }
    disconnectWallet();
  }, [address, disconnectWallet]);

  const value = useMemo<Session>(
    () => ({
      address,
      connected: conn.isConnected,
      wrongChain,
      apiKey,
      health,
      simulated: health?.bullMode === 'fake',
      busy,
      error,
      hasWallet,
      canWalletConnect: !!WC_PROJECT_ID,
      connect,
      disconnect,
      switchChain,
      signIn,
      ensureSignedIn,
      providerKey,
      ensureProviderSignedIn,
      clearError: () => setError(null),
      forgetSignIn,
    }),
    [address, conn.isConnected, wrongChain, apiKey, providerKey, health, busy, error, hasWallet, connect, disconnect, switchChain, signIn, ensureSignedIn, ensureProviderSignedIn, forgetSignIn],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useSession() {
  const s = useContext(Ctx);
  if (!s) throw new Error('useSession outside Providers');
  return s;
}

export const shortAddr = (a?: string) => (a ? `${a.slice(0, 5)}…${a.slice(-3)}` : '');

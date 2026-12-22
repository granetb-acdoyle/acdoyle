/**
 * Single source of truth for which chain acdoyle takes payment on.
 *
 * Base mainnet (real USDC) is the default. Set PAYMENT_NETWORK=base-sepolia
 * for local development against the testnet. Any other value is an error, so
 * a typo can never silently pick a network.
 */
const NETWORKS = {
  base: {
    caip2: "eip155:8453",
    label: "Base mainnet",
    testnet: false,
    usdc: "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913",
  },
  "base-sepolia": {
    caip2: "eip155:84532",
    label: "Base Sepolia testnet",
    testnet: true,
    usdc: "0x036CbD53842c5426634e7929541eC2318f3dCF7e",
  },
} as const;

function resolveNetwork() {
  const name = process.env.PAYMENT_NETWORK || "base";
  if (name !== "base" && name !== "base-sepolia") {
    throw new Error(
      `PAYMENT_NETWORK must be "base" or "base-sepolia", got "${name}".`
    );
  }
  return NETWORKS[name];
}

// USDC addresses: https://developers.circle.com/stablecoins/usdc-contract-addresses
export const PAYMENT_NETWORK = resolveNetwork();

/**
 * Everything settled before this moment was Base Sepolia test money. Used by
 * the dashboard to label old rows and link them to the right explorer.
 */
export const MAINNET_CUTOVER_AT = "2026-12-22T11:40:00Z";

/**
 * Alchemy signs each webhook with its own key, and a webhook watches a single
 * network. Mainnet therefore has its own variable: until it is set, top-ups
 * are refused, because a transfer nobody is watching would never be credited.
 */
export function getWebhookSigningKey(): string | undefined {
  return PAYMENT_NETWORK.testnet
    ? process.env.ALCHEMY_WEBHOOK_SIGNING_KEY
    : process.env.ALCHEMY_WEBHOOK_SIGNING_KEY_MAINNET;
}

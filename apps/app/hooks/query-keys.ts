export * from "@ledger-x/ledger-cache/keys";

export const settingsKeys = {
  all: ["settings"] as const,
  detail: () => [...settingsKeys.all, "detail"] as const,
};

export const featureFlagKeys = {
  all: ["feature-flags"] as const,
};

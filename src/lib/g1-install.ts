import config from './g1-install.json';

export type G1InstallPlacement = keyof typeof config.campaigns;

export const G1_APP_NAME = config.appName;
export const G1_PLATFORM_LABEL = config.platformLabel;
export const G1_REPORT_EMAIL = config.reportEmail;

// Play install referrer tracking only; no analytics SDK. Add a new placement in g1-install.json.
export function g1InstallUrl(placement: G1InstallPlacement): string {
  const c = config.campaigns[placement];
  const referrer = `utm_source=${c.source}&utm_medium=${c.medium}&utm_campaign=${c.campaign}`;
  return `${config.playBase}&referrer=${encodeURIComponent(referrer)}`;
}

globalThis.ZKO_ACCOUNT_CONFIG = Object.freeze({
  websiteUrl: 'https://zkolab.com/',
  hostedAccountUrl: 'https://account.zkolab.com/account.html',
  hostedAccountVersion: '20261224-homelab-account-v1',
  hostedBridgeUrl: 'https://account.zkolab.com/account-bridge.html',
  cloudbase: Object.freeze({
    envId: 'zkolab-dev-d8gzrr41k9b933d9e',
    region: 'ap-shanghai',
  }),
  functions: Object.freeze({
    accountApi: 'zko-account-api',
  }),
  desktopAuthUrl: 'https://account.zkolab.com/desktop-auth',
  rechargeAmounts: Object.freeze([1000, 5000, 10000, 20000]),
  desktopCallback: Object.freeze({
    protocol: 'autoclipboard:',
    hostname: 'auth',
    pathname: '/callback',
  }),
});

// Build-time configuration for the main process. Never send these values to a window.
export interface GoogleConfig {
  readonly clientId: string;
  readonly clientSecret: string;
  readonly allowedDomain: string;
}

export const googleConfig: GoogleConfig = Object.freeze({
  clientId: __RSA_GOOGLE_CLIENT_ID__,
  clientSecret: __RSA_GOOGLE_CLIENT_SECRET__,
  allowedDomain: __RSA_ALLOWED_DOMAIN__,
});

/** Dev and test builds may run without Google configuration; sign-in then reports it (F2). */
export function isGoogleConfigured(config: GoogleConfig = googleConfig): boolean {
  return config.clientId !== '' && config.clientSecret !== '' && config.allowedDomain !== '';
}

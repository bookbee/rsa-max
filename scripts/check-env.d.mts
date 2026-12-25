export declare const REQUIRED_VARS: readonly string[];
export declare function missingVars(env: Record<string, string | undefined>): string[];
export declare function checkEnv(env: Record<string, string | undefined>): string | null;

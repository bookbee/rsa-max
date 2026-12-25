// Types of what the preloads expose on window.rsa. Grows with the IPC contract (F0-T07).
export {};

declare global {
  interface Window {
    readonly rsa: { readonly scaffold: true };
  }
}

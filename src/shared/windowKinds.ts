/** The types of window the app creates. The IPC contract allows each channel for some of them. */
export const WINDOW_KINDS = ['main', 'widget', 'splash'] as const;
export type WindowKind = (typeof WINDOW_KINDS)[number];

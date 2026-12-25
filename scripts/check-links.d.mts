export declare function slug(heading: string): string;
export declare function headingIds(markdown: string): Set<string>;
export declare function relativeLinks(markdown: string): { line: number; target: string }[];
export declare function checkRepository(root?: string): { files: number; problems: string[] };

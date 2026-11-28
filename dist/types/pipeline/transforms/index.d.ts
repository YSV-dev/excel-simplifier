type TransformFactory = (value: unknown, ...args: never[]) => unknown;
export declare const transformFactories: Record<string, TransformFactory>;
export declare function parseTransformName(transformName: string): {
    name: string;
    args: string[];
};
export declare function applyTransform(transformName: string, value: unknown): unknown;
export {};
//# sourceMappingURL=index.d.ts.map
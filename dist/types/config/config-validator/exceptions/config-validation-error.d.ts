export interface ConfigIssue {
    path: string;
    message: string;
}
export declare class ConfigValidationError extends Error {
    readonly issues: ConfigIssue[];
    constructor(issues: ConfigIssue[]);
}
//# sourceMappingURL=config-validation-error.d.ts.map
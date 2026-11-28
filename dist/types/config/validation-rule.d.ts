export interface ParsedValidationRule {
    name: string;
    args: string[];
    negated: boolean;
}
export declare function parseValidationRule(rule: unknown): ParsedValidationRule | null;
/** Returns null when a rule is supported, otherwise a readable reason. */
export declare function validateValidationRule(rule: unknown): string | null;
//# sourceMappingURL=validation-rule.d.ts.map
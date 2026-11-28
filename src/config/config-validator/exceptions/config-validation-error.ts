export interface ConfigIssue { path: string; message: string }
export class ConfigValidationError extends Error {
  constructor(public readonly issues: ConfigIssue[]) {
    super(`Invalid processing configuration (${issues.length} issue${issues.length === 1 ? '' : 's'})`);
    this.name = 'ConfigValidationError';
  }
}

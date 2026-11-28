declare module 'sql.js' {
  interface SqlValue { [key: string]: unknown }
  interface Statement { bind(values?: unknown[]): boolean; step(): boolean; getAsObject(): { [key: string]: unknown }; free(): void }
  interface Database { run(sql: string, values?: unknown[]): Database; prepare(sql: string): Statement; close(): void }
  interface SqlJsStatic { Database: new () => Database }
  interface SqlJsConfig { locateFile?: (file: string) => string }
  export default function initSqlJs(config?: SqlJsConfig): Promise<SqlJsStatic>;
}
declare module 'sql.js/dist/sql-asm.js' {
  interface SqlJsStatic { 
    Database: new () => { 
      run(sql: string, values?: unknown[]): unknown; 
      prepare(sql: string): { 
        bind(values?: unknown[]): boolean; 
        step(): boolean; 
        getAsObject(): { [key: string]: unknown }; 
        free(): void 
      }; 
      close(): void } 
    }
  export default function initSqlJs(): Promise<SqlJsStatic>;
}

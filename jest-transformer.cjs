const ts = require('typescript');
module.exports = {
  process(source, filename) {
    return { code: ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020, esModuleInterop: true } }).outputText };
  },
};

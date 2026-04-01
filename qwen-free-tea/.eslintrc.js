module.exports = {
    extends: [
      'eslint:recommended',
      'plugin:react/recommended',
      'prettier' // 必须放在最后，禁用 ESLint 的格式规则
    ],
    plugins: ['react'],
    parserOptions: {
      ecmaVersion: 2020,
      sourceType: 'module',
      ecmaFeatures: {
        jsx: true
      }
    },
    settings: {
      react: {
        version: 'detect'
      }
    }
  };
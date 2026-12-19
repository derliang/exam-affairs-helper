// 寬鬆規則：只抓明顯問題；既有警告列於 docs/todo.md，不一次全修
import js from '@eslint/js';
import tseslint from 'typescript-eslint';

export default tseslint.config(
  { ignores: ['dist/**', 'node_modules/**', 'docs/**', 'scripts/**', 'public/**'] },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    rules: {
      '@typescript-eslint/no-explicit-any': 'warn',
      '@typescript-eslint/no-unused-vars': ['warn', { argsIgnorePattern: '^_', varsIgnorePattern: '^_' }],
      '@typescript-eslint/no-non-null-assertion': 'off',
      'no-irregular-whitespace': 'off', // 中文文件／測試資料刻意使用全形空白
      'no-useless-escape': 'warn',
      'no-control-regex': 'warn',
      'no-sparse-arrays': 'warn',
      'no-useless-assignment': 'warn',
      'prefer-const': 'warn',
      'preserve-caught-error': 'warn',
      'no-empty': ['warn', { allowEmptyCatch: true }],
    },
  },
);

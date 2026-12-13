import { mergeConfig } from 'vite'
import istanbul from 'vite-plugin-istanbul'
import config from '../vite.config.ts'

export default mergeConfig(config, {
  plugins: [istanbul({ include: ['src/**/*.ts', 'src/**/*.tsx'], forceBuildInstrument: true })],
  build: { sourcemap: true },
})

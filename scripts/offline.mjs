import { readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { createHash } from 'node:crypto'

const packages = [
  'react',
  'react-dom',
  'scheduler',
  'lucide-react',
  'idb',
  'zod',
  'wanakana',
  '@fontsource-variable/dm-sans',
  '@fontsource-variable/lora',
]
writeFileSync(
  'dist/third-party-licenses.txt',
  packages
    .map((pkg) => pkg + '\n' + readFileSync('node_modules/' + pkg + '/LICENSE', 'utf8'))
    .join('\n\n'),
)

const files = readdirSync('dist', { recursive: true, withFileTypes: true })
  .filter((entry) => entry.isFile() && entry.name !== 'sw.js')
  .map((entry) => (entry.parentPath + '/' + entry.name).replaceAll('\\', '/').slice(5))
  .sort()
const digest = createHash('sha256')
const worker = readFileSync('scripts/worker.js', 'utf8')
for (const name of files) digest.update(name).update(readFileSync('dist/' + name))
const version = digest.update(worker).digest('hex').slice(0, 16)
writeFileSync(
  'dist/sw.js',
  'const version = "' + version + '", files = ' + JSON.stringify(files) + ';\n' + worker,
)

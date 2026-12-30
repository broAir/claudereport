import { readClouds } from './clouds.ts'

const { clouds, errors } = readClouds(process.cwd())
for (const error of errors) {
  const file = error.slice(0, error.indexOf(':'))
  console.log(process.env.GITHUB_ACTIONS ? `::error file=${file}::${error}` : error)
}
if (errors.length) process.exit(1)
console.log(`${clouds.length} clouds OK`)

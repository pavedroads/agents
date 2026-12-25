// The tasks of one agent, as they stand in its folder.
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { parse } from 'yaml'
import type { Row } from './world.ts'

export const root = join(import.meta.dirname, '..')
export const tasksOf = (agent: string, from = root): Row[] => parse(readFileSync(join(from, agent, 'tests/tasks.yaml'), 'utf8')) as Row[]

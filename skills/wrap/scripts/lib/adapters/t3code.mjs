// T3 Code (https://t3.codes, pingdotgg/t3code): ~/.t3/userdata/{statev2,state}.sqlite
// ($T3CODE_BASE_DIR/userdata, or $T3CODE_STATE_DIR). See t3-family.mjs for sources and schema.
import { homedir } from 'node:os'
import { join } from 'node:path'
import { existsSync } from 'node:fs'
import { collectT3 } from './t3-family.mjs'

export const name = 'T3 Code'
export const dirs = () => [process.env.T3CODE_STATE_DIR, join(process.env.T3CODE_BASE_DIR || join(homedir(), '.t3'), 'userdata')].filter(Boolean)
export const roots = dirs
export const detect = () => dirs().some((d) => existsSync(join(d, 'statev2.sqlite')) || existsSync(join(d, 'state.sqlite')))
export const collect = ({ since }) => collectT3(dirs(), since)

// Synara (https://www.trysynara.com, Emanuele-web04/synara), a T3 Code fork: ~/.synara/userdata/state.sqlite
// (~/.synara-beta/ for the beta channel). Path: https://www.trysynara.com/docs/troubleshooting/desktop-and-updates
// The schema matches T3 Code's v1 projection tables (see t3-family.mjs).
import { homedir } from 'node:os'
import { join } from 'node:path'
import { existsSync } from 'node:fs'
import { collectT3 } from './t3-family.mjs'

export const name = 'Synara'
export const dirs = () => ['.synara', '.synara-beta'].map((d) => join(homedir(), d, 'userdata'))
export const roots = dirs
export const detect = () => dirs().some((d) => existsSync(join(d, 'state.sqlite')) || existsSync(join(d, 'statev2.sqlite')))
export const collect = ({ since }) => collectT3(dirs(), since)

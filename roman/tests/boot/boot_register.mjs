// node --import で読む：boot_hooks.mjs を登録する  [2026-12-17]
import { register } from 'node:module';
register(new URL('./boot_hooks.mjs', import.meta.url).href);

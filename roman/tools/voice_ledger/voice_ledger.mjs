import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';

const USAGE =
  '使い方: node voice_ledger.mjs <設定.json> [--out <台帳.md>] [--json <台帳.json>] [--record <記録.json>] [--request <依頼書.md>] [--write-record <記録.json>]';

function isPlainObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function cmpAscii(a, b) {
  return a < b ? -1 : a > b ? 1 : 0;
}

function normalizeRelPath(relPath) {
  return relPath.replace(/\\/g, '/').replace(/^(\.\/)+/, '').replace(/\/+$/, '');
}

function escapeCell(value) {
  return String(value).replace(/\r?\n/g, ' ').replace(/\|/g, '｜');
}

function fileExists(fullPath) {
  try {
    return fs.statSync(fullPath).isFile();
  } catch {
    return false;
  }
}

function computeMark(s, ja, en) {
  const raw = `${s ?? ''}\n${ja ?? ''}\n${en ?? ''}`.normalize('NFC');
  return crypto.createHash('sha1').update(raw, 'utf8').digest('hex').slice(0, 8);
}

function parseArgs(argv) {
  const opts = {
    configPath: null,
    outPath: null,
    jsonPath: null,
    recordPath: null,
    requestPath: null,
    writeRecordPath: null,
  };

  const flagMap = {
    '--out': 'outPath',
    '--json': 'jsonPath',
    '--record': 'recordPath',
    '--request': 'requestPath',
    '--write-record': 'writeRecordPath',
  };

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (Object.hasOwn(flagMap, arg)) {
      const key = flagMap[arg];
      if (opts[key] !== null || i + 1 >= argv.length || argv[i + 1] === '') {
        return null;
      }
      opts[key] = argv[++i];
    } else if (arg.startsWith('-')) {
      return null;
    } else {
      if (opts.configPath !== null) {
        return null;
      }
      opts.configPath = arg;
    }
  }

  if (opts.configPath === null) {
    return null;
  }

  return opts;
}

function validateConfig(config) {
  if (!isPlainObject(config)) return 'root';
  if (typeof config.root !== 'string' || config.root.length === 0) return 'root';
  if (!Array.isArray(config.sources)) return 'sources';
  for (let i = 0; i < config.sources.length; i++) {
    const src = config.sources[i];
    if (!isPlainObject(src)) return `sources[${i}]`;
    const hasPath = typeof src.path === 'string' && src.path.length > 0;
    const hasGlob = typeof src.glob === 'string' && src.glob.length > 0;
    if (!hasPath && !hasGlob) return `sources[${i}].path`;
    if (!['groups', 'list', 'episodes', 'code'].includes(src.kind)) {
      return `sources[${i}].kind`;
    }
  }
  return null;
}

function expandTemplate(template, vars) {
  if (typeof template !== 'string' || template.length === 0) return null;
  let ok = true;
  const result = template.replace(/\{([^{}]+)\}/g, (_m, key) => {
    if (Object.hasOwn(vars, key) && vars[key] !== null && vars[key] !== undefined && vars[key] !== '') {
      return String(vars[key]);
    }
    ok = false;
    return '';
  });
  return ok ? result : null;
}

function strOrNull(value) {
  if (typeof value === 'string' && value.length > 0) return value;
  if (typeof value === 'number' && !Number.isNaN(value)) return String(value);
  return null;
}

function numOrNull(value) {
  if (typeof value === 'number' && !Number.isNaN(value)) return value;
  return null;
}

function isVoicedFlag(value) {
  return value === true || value === 1;
}

function expandSourcePaths(src, rootDir) {
  if (src.path) {
    return [normalizeRelPath(src.path)];
  }
  const globRel = normalizeRelPath(src.glob);
  const slashIdx = globRel.lastIndexOf('/');
  const dirRel = slashIdx >= 0 ? globRel.slice(0, slashIdx) : '.';
  const pattern = slashIdx >= 0 ? globRel.slice(slashIdx + 1) : globRel;
  const starIdx = pattern.indexOf('*');
  if (starIdx < 0) {
    return [globRel];
  }
  const prefix = pattern.slice(0, starIdx);
  const suffix = pattern.slice(starIdx + 1);
  const fullDir = path.resolve(rootDir, dirRel);
  let entries;
  try {
    entries = fs.readdirSync(fullDir, { withFileTypes: true });
  } catch {
    return [];
  }
  const matched = [];
  for (const entry of entries) {
    if (!entry.isFile()) continue;
    const name = entry.name;
    if (
      name.length >= prefix.length + suffix.length &&
      name.startsWith(prefix) &&
      name.endsWith(suffix)
    ) {
      const rel = dirRel === '.' ? name : `${dirRel}/${name}`;
      matched.push(normalizeRelPath(rel));
    }
  }
  matched.sort(cmpAscii);
  return matched;
}

function readJsStringLiteral(text, startIdx) {
  const quote = text[startIdx];
  if (quote !== "'" && quote !== '"') return null;
  let value = '';
  let i = startIdx + 1;
  while (i < text.length) {
    const ch = text[i];
    if (ch === '\\') {
      if (i + 1 >= text.length) return null;
      const next = text[i + 1];
      if (next === 'n') value += '\n';
      else if (next === 'r') value += '\r';
      else if (next === 't') value += '\t';
      else value += next;
      i += 2;
      continue;
    }
    if (ch === quote) {
      return { value, end: i + 1 };
    }
    value += ch;
    i++;
  }
  return null;
}

function skipWs(text, idx) {
  let i = idx;
  while (i < text.length && (text[i] === ' ' || text[i] === '\t')) i++;
  return i;
}

function stripLineComment(line) {
  let quote = null;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (quote) {
      if (ch === '\\') {
        i++;
        continue;
      }
      if (ch === quote) quote = null;
    } else {
      if (ch === "'" || ch === '"') {
        quote = ch;
      } else if (ch === '/' && line[i + 1] === '/') {
        return line.slice(0, i);
      }
    }
  }
  return line;
}

function extractLCalls(line) {
  const results = [];
  let i = 0;
  let quote = null;
  while (i < line.length) {
    const ch = line[i];
    if (quote) {
      if (ch === '\\') {
        i += 2;
        continue;
      }
      if (ch === quote) quote = null;
      i++;
      continue;
    }
    if (ch === "'" || ch === '"') {
      quote = ch;
      i++;
      continue;
    }
    if (ch === 'L') {
      const prev = i > 0 ? line[i - 1] : '';
      const nextIdx = skipWs(line, i + 1);
      if (!/[A-Za-z0-9_$]/.test(prev) && line[nextIdx] === '(') {
        let pos = skipWs(line, nextIdx + 1);
        const sLit = readJsStringLiteral(line, pos);
        if (sLit) {
          pos = skipWs(line, sLit.end);
          if (line[pos] === ',') {
            pos = skipWs(line, pos + 1);
            const enLit = readJsStringLiteral(line, pos);
            if (enLit) {
              pos = skipWs(line, enLit.end);
              if (line[pos] === ',') {
                pos = skipWs(line, pos + 1);
                const jaLit = readJsStringLiteral(line, pos);
                if (jaLit) {
                  pos = skipWs(line, jaLit.end);
                  if (line[pos] === ',') pos = skipWs(line, pos + 1);
                  if (line[pos] === ')') {
                    results.push({
                      s: sLit.value,
                      en: enLit.value,
                      ja: jaLit.value,
                    });
                    i = pos + 1;
                    continue;
                  }
                }
              }
            }
          }
        }
      }
    }
    i++;
  }
  return results;
}

function parseObjectDialogue(objText) {
  // Parse top-level key: 'string' pairs inside { ... }
  const props = {};
  let i = 1; // skip '{'
  const end = objText.length - 1; // before '}'
  while (i < end) {
    i = skipWs(objText, i);
    if (i >= end) break;
    if (objText[i] === ',') {
      i++;
      continue;
    }

    let key = null;
    if (objText[i] === "'" || objText[i] === '"') {
      const kLit = readJsStringLiteral(objText, i);
      if (!kLit) break;
      key = kLit.value;
      i = kLit.end;
    } else if (/[A-Za-z_$]/.test(objText[i])) {
      const start = i;
      while (i < end && /[A-Za-z0-9_$]/.test(objText[i])) i++;
      key = objText.slice(start, i);
    } else {
      // Skip to next comma at depth 0
      i++;
      continue;
    }

    i = skipWs(objText, i);
    if (objText[i] !== ':') {
      // Shorthand property or syntax we don't need; advance to next comma
      while (i < end && objText[i] !== ',') i++;
      continue;
    }
    i = skipWs(objText, i + 1);
    if (i >= end) break;

    if (objText[i] === "'" || objText[i] === '"') {
      const vLit = readJsStringLiteral(objText, i);
      if (!vLit) break;
      props[key] = vLit.value;
      i = vLit.end;
    } else {
      // Non-string value (variable, number, nested object, etc.) — skip to next comma at depth 0
      let depth = 0;
      let q = null;
      while (i < end) {
        const c = objText[i];
        if (q) {
          if (c === '\\') {
            i += 2;
            continue;
          }
          if (c === q) q = null;
        } else {
          if (c === "'" || c === '"') q = c;
          else if (c === '{' || c === '[' || c === '(') depth++;
          else if (c === '}' || c === ']' || c === ')') depth--;
          else if (c === ',' && depth === 0) break;
        }
        i++;
      }
    }
  }

  if (typeof props.s === 'string' && typeof props.ja === 'string') {
    return {
      s: props.s,
      ja: props.ja,
      en: typeof props.en === 'string' ? props.en : null,
    };
  }
  return null;
}

function extractObjectDialogues(line) {
  const results = [];
  let i = 0;
  let quote = null;
  while (i < line.length) {
    const ch = line[i];
    if (quote) {
      if (ch === '\\') {
        i += 2;
        continue;
      }
      if (ch === quote) quote = null;
      i++;
      continue;
    }
    if (ch === "'" || ch === '"') {
      quote = ch;
      i++;
      continue;
    }
    if (ch === '{') {
      let depth = 1;
      let j = i + 1;
      let q = null;
      while (j < line.length && depth > 0) {
        const c = line[j];
        if (q) {
          if (c === '\\') {
            j += 2;
            continue;
          }
          if (c === q) q = null;
        } else {
          if (c === "'" || c === '"') q = c;
          else if (c === '{') depth++;
          else if (c === '}') depth--;
        }
        j++;
      }
      if (depth === 0) {
        const objText = line.slice(i, j);
        const parsed = parseObjectDialogue(objText);
        if (parsed) {
          results.push(parsed);
        }
        i = j;
        continue;
      }
    }
    i++;
  }
  return results;
}

function parseCodeSource(sourceRel, rootDir) {
  const fullPath = path.resolve(rootDir, sourceRel);
  const raw = fs.readFileSync(fullPath, 'utf8');
  const lines = raw.split(/\r?\n/);
  const baseName = path.posix.basename(sourceRel);
  const entries = [];

  let currentEvent = null;
  let inBlockComment = false;
  const eventCounts = new Map();

  for (let idx = 0; idx < lines.length; idx++) {
    let line = lines[idx];
    const lineNo = idx + 1;

    // Strip block comments cleanly
    if (inBlockComment) {
      const closeIdx = line.indexOf('*/');
      if (closeIdx < 0) continue;
      line = line.slice(closeIdx + 2);
      inBlockComment = false;
    }
    while (true) {
      const openIdx = line.indexOf('/*');
      if (openIdx < 0) break;
      const closeIdx = line.indexOf('*/', openIdx + 2);
      if (closeIdx < 0) {
        line = line.slice(0, openIdx);
        inBlockComment = true;
        break;
      }
      line = line.slice(0, openIdx) + line.slice(closeIdx + 2);
    }

    const codePart = stripLineComment(line);

    // Check for `name: [` event header at start of line
    const evMatch = codePart.match(/^\s*(?:['"]([A-Za-z0-9_$-]+)['"]|([A-Za-z_$][A-Za-z0-9_$]*))\s*:\s*\[/);
    if (evMatch) {
      currentEvent = evMatch[1] ?? evMatch[2];
    }

    const found = [...extractLCalls(codePart), ...extractObjectDialogues(codePart)];
    for (const item of found) {
      const evKey = currentEvent ?? '—';
      const count = (eventCounts.get(evKey) ?? 0) + 1;
      eventCounts.set(evKey, count);
      const id = `code:${baseName}:${evKey}:${count}`;
      const s = strOrNull(item.s);
      const ja = strOrNull(item.ja);
      const en = strOrNull(item.en);
      entries.push({
        id,
        s,
        ja,
        en,
        source: sourceRel,
        where: `${sourceRel}:${lineNo}`,
        file: null,
        plannedFile: null,
        status: 'code',
        event: currentEvent,
        eventSearch: currentEvent,
        eventAt: [],
        delay: null,
        dur: null,
        byPosition: true,
        mark: computeMark(s, ja, en),
      });
    }
  }

  return entries;
}

function buildEntry({
  id,
  s,
  ja,
  en,
  source,
  where,
  voiced,
  explicitFile,
  voiceTemplate,
  templateVars,
  event,
  eventSearch,
  delay,
  dur,
  byPosition,
  rootDir,
}) {
  const planned =
    explicitFile !== null
      ? normalizeRelPath(explicitFile)
      : voiceTemplate
        ? expandTemplate(voiceTemplate, templateVars)
        : null;
  const normalizedPlanned = planned ? normalizeRelPath(planned) : null;

  let status;
  let file;
  if (voiced) {
    if (normalizedPlanned && fileExists(path.resolve(rootDir, normalizedPlanned))) {
      status = 'voiced';
      file = normalizedPlanned;
    } else {
      status = 'missing';
      file = normalizedPlanned;
    }
  } else {
    status = 'text';
    file = null;
  }

  return {
    id,
    s,
    ja,
    en,
    source,
    where,
    file,
    plannedFile: normalizedPlanned,
    status,
    event,
    eventSearch,
    eventAt: [],
    delay,
    dur,
    byPosition,
    mark: computeMark(s, ja, en),
  };
}

function parseGroupsSource(src, sourceRel, rootDir) {
  const fullPath = path.resolve(rootDir, sourceRel);
  const data = JSON.parse(fs.readFileSync(fullPath, 'utf8'));
  const fields = src.fields ?? {};
  const byPosition = Boolean(src.byPosition);

  let voicedByMap = null;
  if (src.voicedBy) {
    const vbFull = path.resolve(rootDir, normalizeRelPath(src.voicedBy));
    voicedByMap = JSON.parse(fs.readFileSync(vbFull, 'utf8'));
  }

  const entries = [];
  if (!isPlainObject(data)) return entries;

  for (const key of Object.keys(data)) {
    const groupVal = data[key];
    if (!Array.isArray(groupVal)) continue;

    for (let vi = 0; vi < groupVal.length; vi++) {
      const variant = groupVal[vi];
      const lineItems = Array.isArray(variant)
        ? variant.map((line, li) => ({ line, li, where: `${key}[${vi}][${li}]` }))
        : isPlainObject(variant)
          ? [{ line: variant, li: 0, where: `${key}[${vi}]` }]
          : [];

      for (const { line, li, where } of lineItems) {
        if (!isPlainObject(line)) continue;
        const v = vi + 1;
        const l = li + 1;

        const idField = fields.id ?? 'id';
        const sField = fields.s ?? 's';
        const jaField = fields.ja ?? 'ja';
        const enField = fields.en ?? 'en';
        const fileField = fields.file ?? 'file';
        const durField = fields.dur ?? 'dur';
        const delayField = fields.delay ?? 'delay';

        let id = strOrNull(line[idField]);
        const ownId = id !== null;   // [2026-12-16] 行に名前（id）があれば、並び順では決まらない
        if (id === null && src.idTemplate) {
          id = expandTemplate(src.idTemplate, { ...line, key, v, l });
        }
        const s = strOrNull(line[sField]);
        const ja = strOrNull(line[jaField]);
        const en = strOrNull(line[enField]);
        const explicitFile = strOrNull(line[fileField]);
        const delay = numOrNull(line[delayField]);
        let dur = numOrNull(line[durField]);

        let voiced;
        if (voicedByMap !== null) {
          voiced = id !== null && Object.hasOwn(voicedByMap, id);
          if (voiced && typeof voicedByMap[id] === 'number' && !Number.isNaN(voicedByMap[id])) {
            dur = voicedByMap[id];
          }
        } else if (src.voicedField) {
          voiced = isVoicedFlag(line[src.voicedField]);
        } else {
          voiced = line.voiced === true;
        }

        const event = key;
        const eventSearch = src.eventSearch ? strOrNull(line[src.eventSearch]) : event;

        entries.push(
          buildEntry({
            id,
            s,
            ja,
            en,
            source: sourceRel,
            where,
            voiced,
            explicitFile,
            voiceTemplate: src.voice,
            templateVars: { ...line, s, id, key, v, l },
            event,
            eventSearch,
            delay,
            dur,
            byPosition: byPosition && !ownId,
            rootDir,
          })
        );
      }
    }
  }

  return entries;
}

function parseListSource(src, sourceRel, rootDir) {
  const fullPath = path.resolve(rootDir, sourceRel);
  const data = JSON.parse(fs.readFileSync(fullPath, 'utf8'));
  const fields = src.fields ?? {};
  const byPosition = Boolean(src.byPosition);

  const arr = src.listKey ? (isPlainObject(data) ? data[src.listKey] : null) : data;
  if (!Array.isArray(arr)) return [];

  const entries = [];
  for (let idx = 0; idx < arr.length; idx++) {
    const line = arr[idx];
    if (!isPlainObject(line)) continue;

    const where = src.listKey ? `${src.listKey}[${idx}]` : `[${idx}]`;
    const idField = fields.id ?? 'id';
    const sField = fields.s ?? 's';
    const jaField = fields.ja ?? 'ja';
    const enField = fields.en ?? 'en';
    const fileField = fields.file ?? 'file';
    const durField = fields.dur ?? 'dur';
    const delayField = fields.delay ?? 'delay';

    const explicitFile = strOrNull(line[fileField]);
    let id = strOrNull(line[idField]);
    const ownId = id !== null;   // [2026-12-16] 行に名前（id）があれば、並び順では決まらない
    if (id === null && src.idFromFile && explicitFile !== null) {
      const norm = normalizeRelPath(explicitFile);
      id = path.posix.basename(norm, path.posix.extname(norm));
    }
    if (id === null && src.idTemplate) {
      id = expandTemplate(src.idTemplate, { ...line, i: idx + 1 });
    }

    const s = strOrNull(line[sField]);
    const ja = strOrNull(line[jaField]);
    const en = strOrNull(line[enField]);
    const delay = numOrNull(line[delayField]);
    const dur = numOrNull(line[durField]);

    let event = null;
    if (typeof src.event === 'string' && src.event.length > 0) {
      if (src.event.includes('{')) {
        event = expandTemplate(src.event, line);
      } else {
        event = strOrNull(line[src.event]);
      }
    }
    const eventSearch = src.eventSearch ? strOrNull(line[src.eventSearch]) : event;

    let voiced;
    if (src.voicedField) {
      voiced = isVoicedFlag(line[src.voicedField]);
    } else {
      voiced = explicitFile !== null;
    }

    entries.push(
      buildEntry({
        id,
        s,
        ja,
        en,
        source: sourceRel,
        where,
        voiced,
        explicitFile,
        voiceTemplate: src.voice,
        templateVars: { ...line, s, id, i: idx + 1 },
        event,
        eventSearch,
        delay,
        dur,
        byPosition: byPosition && !ownId,
        rootDir,
      })
    );
  }

  return entries;
}

function parseEpisodesSource(src, sourceRel, rootDir) {
  const fullPath = path.resolve(rootDir, sourceRel);
  const data = JSON.parse(fs.readFileSync(fullPath, 'utf8'));
  const fields = src.fields ?? {};

  const episodes = src.listKey ? (isPlainObject(data) ? data[src.listKey] : null) : data;
  if (!Array.isArray(episodes)) return [];

  const entries = [];
  for (let ei = 0; ei < episodes.length; ei++) {
    const epObj = episodes[ei];
    if (!isPlainObject(epObj)) continue;

    const ep = strOrNull(epObj.id);
    const epEvent = src.event ? strOrNull(epObj[src.event]) : strOrNull(epObj.scene);
    const epLines = Array.isArray(epObj.lines) ? epObj.lines : [];

    for (let li = 0; li < epLines.length; li++) {
      const line = epLines[li];
      if (!isPlainObject(line)) continue;

      const i = li + 1;
      const where = src.listKey
        ? `${src.listKey}[${ei}].lines[${li}]`
        : `[${ei}].lines[${li}]`;

      const sField = fields.s ?? 's';
      const jaField = fields.ja ?? 'ja';
      const enField = fields.en ?? 'en';
      const fileField = fields.file ?? 'file';
      const durField = fields.dur ?? 'dur';
      const delayField = fields.delay ?? 'delay';

      const ownId = strOrNull(line[fields.id ?? 'id']);   // [2026-12-16] 行に名前（id）があればそれ。無い行だけ「話の名前_何行目」
      const id = ownId ?? (ep !== null ? `${ep}_${i}` : null);
      const s = strOrNull(line[sField]);
      const ja = strOrNull(line[jaField]);
      const en = strOrNull(line[enField]);
      const explicitFile = strOrNull(line[fileField]);
      const delay = numOrNull(line[delayField]);
      const dur = numOrNull(line[durField]);

      const voiced = src.voicedField
        ? isVoicedFlag(line[src.voicedField])
        : explicitFile !== null;

      const eventSearch = src.eventSearch ? strOrNull(epObj[src.eventSearch]) : epEvent;

      entries.push(
        buildEntry({
          id,
          s,
          ja,
          en,
          source: sourceRel,
          where,
          voiced,
          explicitFile,
          voiceTemplate: src.voice,
          templateVars: { ...line, s, id, ep, i },
          event: epEvent,
          eventSearch,
          delay,
          dur,
          byPosition: ownId === null,
          rootDir,
        })
      );
    }
  }

  return entries;
}

function collectJsFiles(codeDirs, rootDir) {
  const files = [];
  const seen = new Set();

  function walk(dirFull) {
    let entries;
    try {
      entries = fs.readdirSync(dirFull, { withFileTypes: true });
    } catch {
      return;
    }
    for (const entry of entries) {
      if (entry.name.startsWith('.') || entry.name === 'node_modules') continue;
      const full = path.join(dirFull, entry.name);
      if (entry.isDirectory()) {
        walk(full);
      } else if (entry.isFile()) {
        const ext = path.extname(entry.name).toLowerCase();
        if (ext === '.js' || ext === '.mjs') {
          const rel = normalizeRelPath(path.relative(rootDir, full).split(path.sep).join('/'));
          if (!seen.has(rel)) {
            seen.add(rel);
            files.push({ rel, full });
          }
        }
      }
    }
  }

  for (const dirRel of codeDirs ?? []) {
    walk(path.resolve(rootDir, normalizeRelPath(dirRel)));
  }

  files.sort((a, b) => cmpAscii(a.rel, b.rel));
  return files.map((f) => ({
    rel: f.rel,
    lines: fs.readFileSync(f.full, 'utf8').split(/\r?\n/),
  }));
}

function findEventLocations(term, jsFiles, cache, opts = {}) {
  if (!term) return [];
  // [2026-12-16 Claude] 置き場所ごとに、探すファイル（eventFiles）・除くファイル（eventIgnore）・探す形（eventPattern）を選べるようにした
  const files = Array.isArray(opts.eventFiles) ? opts.eventFiles.map((p) => normalizeRelPath(p)) : null;
  const ignore = Array.isArray(opts.eventIgnore) ? opts.eventIgnore.map((p) => normalizeRelPath(p)) : [];
  const pattern = typeof opts.eventPattern === 'string' && opts.eventPattern.length > 0 ? opts.eventPattern : null;
  const key = JSON.stringify([term, files, ignore, pattern]);
  if (cache.has(key)) return cache.get(key);

  const under = (rel, f) => rel === f || rel.startsWith(`${f}/`);
  const inFiles = (rel) => (files === null || files.some((f) => under(rel, f))) && !ignore.some((f) => under(rel, f));
  let re = null;
  if (pattern !== null) {
    const esc = term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    re = new RegExp(pattern.split('{event}').join(esc));
  }
  const singleQuoted = `'${term}'`;
  const doubleQuoted = `"${term}"`;
  const hits = [];

  for (const file of jsFiles) {
    if (!inFiles(file.rel)) continue;
    for (let i = 0; i < file.lines.length; i++) {
      const line = file.lines[i];
      const hit = re !== null ? re.test(line) : line.includes(singleQuoted) || line.includes(doubleQuoted);
      if (hit) {
        hits.push(`${file.rel}:${i + 1}`);
      }
    }
  }

  cache.set(key, hits);
  return hits;
}

function collectAudioFiles(audioDirs, audioIgnore, rootDir) {
  const ignoreSet = new Set((audioIgnore ?? []).map((p) => normalizeRelPath(p)));
  const found = new Set();

  function isIgnored(relDir) {
    for (const ig of ignoreSet) {
      if (relDir === ig || relDir.startsWith(`${ig}/`)) return true;
    }
    return false;
  }

  function walk(dirFull) {
    const dirRel = normalizeRelPath(path.relative(rootDir, dirFull).split(path.sep).join('/'));
    if (isIgnored(dirRel)) return;

    let entries;
    try {
      entries = fs.readdirSync(dirFull, { withFileTypes: true });
    } catch {
      return;
    }
    for (const entry of entries) {
      if (entry.name.startsWith('.')) continue;
      const full = path.join(dirFull, entry.name);
      if (entry.isDirectory()) {
        walk(full);
      } else if (entry.isFile()) {
        if (path.extname(entry.name).toLowerCase() === '.mp3') {
          const rel = normalizeRelPath(path.relative(rootDir, full).split(path.sep).join('/'));
          found.add(rel);
        }
      }
    }
  }

  for (const dirRel of audioDirs ?? []) {
    const full = path.resolve(rootDir, normalizeRelPath(dirRel));
    try {
      if (fs.statSync(full).isDirectory()) {
        walk(full);
      }
    } catch {
      // Skip non-existent directory
    }
  }

  return found;
}

function formatVoiceCell(entry) {
  if (entry.status === 'voiced') return `あり（${entry.file}）`;
  if (entry.status === 'text') return '字幕のみ';
  if (entry.status === 'missing') return `見つからない（${entry.file ?? 'ファイル名不明'}）`;
  return 'コード内';
}

function formatEventAtCell(entry) {
  if (!entry.event || !entry.eventSearch) return '—';
  if (entry.eventAt.length === 0) return '見つからない';
  if (entry.eventAt.length <= 3) return entry.eventAt.join(', ');
  return `${entry.eventAt.slice(0, 3).join(', ')} ほか${entry.eventAt.length - 3}`;
}

function renderLedgerMarkdown({
  sourceResults,
  allEntries,
  record,
  staleEntries,
  unusedAudio,
  missingFields,
  duplicates,
}) {
  const totalCount = allEntries.length;
  const voicedCount = allEntries.filter((e) => e.status === 'voiced').length;
  const textCount = allEntries.filter((e) => e.status === 'text' || e.status === 'code').length;
  const missingCount = allEntries.filter((e) => e.status === 'missing').length;

  const out = [];
  out.push(
    `# 台詞台帳（${totalCount} 行：声あり ${voicedCount}、字幕のみ ${textCount}、声が見つからない ${missingCount}）`
  );
  out.push('');
  out.push('## 置き場所ごとの数');
  out.push('');
  if (sourceResults.length === 0) {
    out.push('なし');
  } else {
    out.push('| 置き場所 | 行数 | 声あり | 字幕のみ | 声が見つからない | 並び順で番号が決まる |');
    out.push('|---|---|---|---|---|---|');
    for (const sr of sourceResults) {
      const sVoiced = sr.entries.filter((e) => e.status === 'voiced').length;
      const sText = sr.entries.filter((e) => e.status === 'text' || e.status === 'code').length;
      const sMissing = sr.entries.filter((e) => e.status === 'missing').length;
      const posLabel = sr.byPosition ? 'はい' : 'いいえ';
      out.push(
        `| ${escapeCell(sr.path)} | ${sr.entries.length} | ${sVoiced} | ${sText} | ${sMissing} | ${posLabel} |`
      );
    }
  }

  out.push('');
  out.push('## 全台詞');
  if (sourceResults.length === 0) {
    out.push('');
    out.push('なし');
  } else {
    for (const sr of sourceResults) {
      out.push('');
      out.push(`### ${sr.path}`);
      out.push('');
      if (sr.entries.length === 0) {
        out.push('なし');
      } else {
        out.push('| 番号 | 話者 | 日本語 | 英語 | 音声 | 出来事 | 出来事の場所 | 遅延 | 長さ |');
        out.push('|---|---|---|---|---|---|---|---|---|');
        for (const e of sr.entries) {
          out.push(
            `| ${escapeCell(e.id ?? '—')} | ${escapeCell(e.s ?? '—')} | ${escapeCell(e.ja ?? '—')} | ${escapeCell(e.en ?? '—')} | ${escapeCell(formatVoiceCell(e))} | ${escapeCell(e.event ?? '—')} | ${escapeCell(formatEventAtCell(e))} | ${e.delay !== null ? e.delay : '—'} | ${e.dur !== null ? e.dur : '—'} |`
          );
        }
      }
    }
  }

  out.push('');
  out.push('## 点検');

  // 1. 声が見つからない
  out.push('');
  out.push('### 声が見つからない');
  out.push('');
  const missingVoiceEntries = allEntries.filter((e) => e.status === 'missing');
  if (missingVoiceEntries.length === 0) {
    out.push('なし');
  } else {
    for (const e of missingVoiceEntries) {
      out.push(
        `- ${e.id ?? '（番号なし）'}（${e.source} / ${e.where}）：\`${e.file ?? 'ファイル名不明'}\``
      );
    }
  }

  // 2. 台詞が変わったのに声が古い
  out.push('');
  out.push('### 台詞が変わったのに声が古い');
  out.push('');
  if (record === null) {
    out.push('記録ファイルの指定がないので、点検していません');
  } else if (staleEntries.length === 0) {
    out.push('なし');
  } else {
    for (const item of staleEntries) {
      out.push(
        `- ${item.entry.id}（${item.entry.source}）：\`${item.entry.file}\`（記録 ${item.oldMark} → 現在 ${item.entry.mark}）`
      );
    }
  }

  // 3. 並び順で番号が決まる置き場所
  out.push('');
  out.push('### 並び順で番号が決まる置き場所');
  out.push('');
  const byPosSources = sourceResults.filter((sr) => sr.byPosition);
  if (byPosSources.length === 0) {
    out.push('なし');
  } else {
    const staleBySource = new Map();
    for (const item of staleEntries) {
      if (!item.entry.byPosition) continue;
      if (!staleBySource.has(item.entry.source)) {
        staleBySource.set(item.entry.source, []);
      }
      staleBySource.get(item.entry.source).push(item.entry);
    }
    for (const sr of byPosSources) {
      out.push(`- ${sr.path}（${sr.entries.length} 行）`);
      const suspects = staleBySource.get(sr.path) ?? [];
      for (const e of suspects) {
        out.push(
          `  - 並べ替え・挿入で声がずれた疑い：${e.id}（${e.where}、\`${e.file}\`）`
        );
      }
    }
  }

  // 4. 使われていない音声
  out.push('');
  out.push('### 使われていない音声');
  out.push('');
  if (unusedAudio.length === 0) {
    out.push('なし');
  } else {
    for (const p of unusedAudio) {
      out.push(`- \`${p}\``);
    }
  }

  // 5. 項目が足りない行
  out.push('');
  out.push('### 項目が足りない行');
  out.push('');
  if (missingFields.length === 0) {
    out.push('なし');
  } else {
    for (const item of missingFields) {
      out.push(`- ${item.source} の ${item.where}：${item.missing.join('、')} がありません`);
    }
  }

  // 6. 番号の重複
  out.push('');
  out.push('### 番号の重複');
  out.push('');
  if (duplicates.length === 0) {
    out.push('なし');
  } else {
    for (const dup of duplicates) {
      out.push(`- ${dup.id}：${dup.locations.join('、')}`);
    }
  }

  return `${out.join('\n')}\n`;
}

function renderRequestMarkdown({ sourceResults, allEntries, staleIdSet }) {
  const reqItems = [];
  const bySource = new Map();
  const bySpeaker = new Map();

  for (const sr of sourceResults) {
    for (const e of sr.entries) {
      if (e.status === 'code') continue;
      let reason = null;
      let targetFile = null;
      if (e.status === 'text') {
        reason = '未収録';
        targetFile = e.plannedFile ?? '（置き場所を決める）';
      } else if (e.status === 'voiced' && e.id !== null && staleIdSet.has(e.id)) {
        reason = '台詞が変わった';
        targetFile = e.file ?? e.plannedFile ?? '（置き場所を決める）';
      }
      if (!reason) continue;

      const item = { entry: e, reason, targetFile };
      reqItems.push(item);

      if (!bySource.has(e.source)) bySource.set(e.source, []);
      bySource.get(e.source).push(item);

      const spk = e.s ?? '（話者なし）';
      bySpeaker.set(spk, (bySpeaker.get(spk) ?? 0) + 1);
    }
  }

  const codeCount = allEntries.filter((e) => e.status === 'code').length;

  const out = [];
  out.push(`# 声の依頼書（${reqItems.length} 行）`);
  out.push('');
  out.push('## 置き場所ごとの行数');
  out.push('');
  if (reqItems.length === 0) {
    out.push('なし');
  } else {
    out.push('| 置き場所 | 行数 |');
    out.push('|---|---|');
    for (const [srcPath, items] of bySource.entries()) {
      out.push(`| ${escapeCell(srcPath)} | ${items.length} |`);
    }
  }

  out.push('');
  out.push('## 話者ごとの行数');
  out.push('');
  if (reqItems.length === 0) {
    out.push('なし');
  } else {
    out.push('| 話者 | 行数 |');
    out.push('|---|---|');
    for (const [spk, count] of bySpeaker.entries()) {
      out.push(`| ${escapeCell(spk)} | ${count} |`);
    }
  }

  for (const [srcPath, items] of bySource.entries()) {
    out.push('');
    out.push(`### ${srcPath}`);
    out.push('');
    out.push('| 番号 | 話者 | 日本語 | 英語 | ファイル名 | 理由 |');
    out.push('|---|---|---|---|---|---|');
    for (const { entry: e, reason, targetFile } of items) {
      out.push(
        `| ${escapeCell(e.id ?? '—')} | ${escapeCell(e.s ?? '—')} | ${escapeCell(e.ja ?? '—')} | ${escapeCell(e.en ?? '（英訳が必要）')} | ${escapeCell(targetFile)} | ${reason} |`
      );
    }
  }

  out.push('');
  out.push(`## コード内の台詞（${codeCount} 行、依頼書には入れていない）`);

  return `${out.join('\n')}\n`;
}

function buildRecordObject(allEntries) {
  const pairs = [];
  const seen = new Map();
  for (const e of allEntries) {
    if (e.status === 'voiced' && e.id !== null && e.file !== null) {
      seen.set(e.id, { mark: e.mark, file: e.file });
    }
  }
  const sortedKeys = [...seen.keys()].sort(cmpAscii);
  const recordObj = {};
  for (const k of sortedKeys) {
    recordObj[k] = seen.get(k);
  }
  return recordObj;
}

function writeTextFile(targetPath, content) {
  fs.mkdirSync(path.dirname(path.resolve(targetPath)), { recursive: true });
  fs.writeFileSync(targetPath, content, 'utf8');
}

function main() {
  const opts = parseArgs(process.argv.slice(2));
  if (opts === null) {
    process.stderr.write(`${USAGE}\n`);
    process.exit(1);
  }

  let config;
  try {
    config = JSON.parse(fs.readFileSync(opts.configPath, 'utf8'));
  } catch {
    process.stderr.write(`設定が読めません: ${opts.configPath}\n`);
    process.exit(1);
  }

  const invalidAt = validateConfig(config);
  if (invalidAt !== null) {
    process.stderr.write(`設定の形が違います: ${invalidAt}\n`);
    process.exit(1);
  }

  let record = null;
  if (opts.recordPath !== null) {
    try {
      const parsedRec = JSON.parse(fs.readFileSync(opts.recordPath, 'utf8'));
      if (!isPlainObject(parsedRec)) {
        throw new Error('not object');
      }
      record = parsedRec;
    } catch {
      process.stderr.write(`記録ファイルが読めません: ${opts.recordPath}\n`);
      process.exit(1);
    }
  }

  const configDir = path.dirname(path.resolve(opts.configPath));
  const rootDir = path.resolve(configDir, config.root);

  const sourceResults = [];
  const allEntries = [];
  const eventOpts = new Map();

  for (const src of config.sources) {
    const paths = expandSourcePaths(src, rootDir);
    for (const sourceRel of paths) {
      let entries;
      try {
        if (src.kind === 'groups') {
          entries = parseGroupsSource(src, sourceRel, rootDir);
        } else if (src.kind === 'list') {
          entries = parseListSource(src, sourceRel, rootDir);
        } else if (src.kind === 'episodes') {
          entries = parseEpisodesSource(src, sourceRel, rootDir);
        } else {
          entries = parseCodeSource(sourceRel, rootDir);
        }
      } catch (err) {
        process.stderr.write(`読み込みに失敗しました: ${sourceRel} (${err.message})\n`);
        process.exit(1);
      }

      const byPosition =
        entries.some((e) => e.byPosition);   // [2026-12-16] 並び順で番号が決まる行が1つでもある置き場所だけ
      sourceResults.push({ path: sourceRel, byPosition, entries });
      for (const e of entries) eventOpts.set(e, { eventFiles: src.eventFiles, eventIgnore: src.eventIgnore, eventPattern: src.eventPattern });
      for (const e of entries) {
        allEntries.push(e);
      }
    }
  }

  // Event location lookup in codeDirs
  const jsFiles = collectJsFiles(config.codeDirs, rootDir);
  const eventCache = new Map();
  for (const e of allEntries) {
    if (e.event && e.eventSearch) {
      e.eventAt = findEventLocations(e.eventSearch, jsFiles, eventCache, eventOpts.get(e));
    }
  }

  // Stale voice check against --record
  const staleEntries = [];
  const staleIdSet = new Set();
  if (record !== null) {
    for (const e of allEntries) {
      // [2026-12-16 Claude] 並べ替えで話者が変わると声のファイル名も変わり「見つからない」になるので、その行も記録と比べる
      if ((e.status === 'voiced' || e.status === 'missing') && e.id !== null && Object.hasOwn(record, e.id)) {
        const rec = record[e.id];
        if (isPlainObject(rec) && typeof rec.mark === 'string' && rec.mark !== e.mark) {
          staleEntries.push({ entry: e, oldMark: rec.mark });
          staleIdSet.add(e.id);
        }
      }
    }
  }

  // Unused audio check
  const usedAudio = new Set();
  for (const e of allEntries) {
    if (e.file !== null) usedAudio.add(e.file);
  }
  const existingAudio = collectAudioFiles(config.audioDirs, config.audioIgnore, rootDir);
  const unusedAudio = [...existingAudio]
    .filter((p) => !usedAudio.has(p))
    .sort(cmpAscii);

  // Missing speaker / ja check
  const missingFields = [];
  for (const e of allEntries) {
    const missing = [];
    if (e.s === null) missing.push('話者');
    if (e.ja === null) missing.push('日本語');
    if (missing.length > 0) {
      missingFields.push({ source: e.source, where: e.where, missing });
    }
  }

  // Duplicate ID check
  const idLocations = new Map();
  for (const e of allEntries) {
    if (e.id === null) continue;
    if (!idLocations.has(e.id)) idLocations.set(e.id, []);
    idLocations.get(e.id).push(`${e.source}（${e.where}）`);
  }
  const duplicates = [];
  for (const [id, locations] of idLocations.entries()) {
    if (locations.length >= 2) {
      duplicates.push({ id, locations });
    }
  }

  // Render ledger Markdown
  const ledgerMd = renderLedgerMarkdown({
    sourceResults,
    allEntries,
    record,
    staleEntries,
    unusedAudio,
    missingFields,
    duplicates,
  });

  if (opts.outPath !== null) {
    writeTextFile(opts.outPath, ledgerMd);
  } else {
    process.stdout.write(ledgerMd);
  }

  if (opts.jsonPath !== null) {
    const jsonRows = allEntries.map((e) => ({
      id: e.id,
      s: e.s,
      ja: e.ja,
      en: e.en,
      source: e.source,
      where: e.where,
      file: e.file,
      status: e.status,
      event: e.event,
      eventAt: e.eventAt,
      delay: e.delay,
      dur: e.dur,
      byPosition: e.byPosition,
      mark: e.mark,
    }));
    writeTextFile(opts.jsonPath, `${JSON.stringify(jsonRows, null, 2)}\n`);
  }

  if (opts.requestPath !== null) {
    const reqMd = renderRequestMarkdown({ sourceResults, allEntries, staleIdSet });
    writeTextFile(opts.requestPath, reqMd);
  }

  if (opts.writeRecordPath !== null) {
    const recObj = buildRecordObject(allEntries);
    writeTextFile(opts.writeRecordPath, `${JSON.stringify(recObj, null, 2)}\n`);
  }
}

main();

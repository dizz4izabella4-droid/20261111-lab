import fs from 'node:fs';
import path from 'node:path';

const USAGE =
  '使い方: node code_map.mjs <roman フォルダー> [--notes <メモ.json>] [--out <出力.md>]';

const EXCLUDED_DIRS = new Set(['node_modules', 'tests', 'tools', 'docs']);
const DEFAULT_SWITCH_HELPERS = ['readUrlParam'];

const RE_TUNING_CONST =
  /^(?:export\s+)?const\s+([A-Z_][A-Z0-9_]+)\s*=\s*(?:Object\.freeze\s*\(\s*)?\{/;
const RE_DEV_MODE = /\b(?:devMode|isDevMode)\b/;
const RE_MARKER = /\[[A-Z]+ G\d+\]|\bTASK G\d+\b/g;
const RE_URL_GET_HAS = /\.(?:get|has)\(\s*['"]([^'"]+)['"]\s*\)/g;
const RE_URL_REGEX_PARAM = /\[\?&]([A-Za-z0-9_-]+)\\{1,2}b/g;

const RE_EXPORT_FUNC =
  /^export\s+(?:default\s+)?(?:async\s+)?function\s*\*?\s*([A-Za-z_$][\w$]*)\b/;
const RE_EXPORT_CLASS = /^export\s+(?:default\s+)?class\s+([A-Za-z_$][\w$]*)\b/;
const RE_EXPORT_VAR = /^export\s+(?:const|let|var)\s+([A-Za-z_$][\w$]*)\b/;
const RE_EXPORT_LIST = /^export\s*\{([^}]*)\}/;

function compareCodeOrder(a, b) {
  return a < b ? -1 : a > b ? 1 : 0;
}

function escapeRegExp(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function escapeCell(str) {
  return String(str).replace(/\r?\n/g, ' ').replace(/\|/g, '｜');
}

function truncateText(str, maxLen) {
  const chars = Array.from(str);
  if (chars.length <= maxLen) {
    return str;
  }
  return `${chars.slice(0, maxLen).join('')}…`;
}

function parseArgs(argv) {
  let romanDir = null;
  let notesPath = null;
  let outPath = null;

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--notes') {
      if (i + 1 >= argv.length || notesPath !== null || argv[i + 1] === '') {
        return null;
      }
      notesPath = argv[++i];
    } else if (arg === '--out') {
      if (i + 1 >= argv.length || outPath !== null || argv[i + 1] === '') {
        return null;
      }
      outPath = argv[++i];
    } else if (arg.startsWith('-')) {
      return null;
    } else if (romanDir === null) {
      romanDir = arg;
    } else {
      return null;
    }
  }

  if (!romanDir) {
    return null;
  }

  return { romanDir, notesPath, outPath };
}

function loadNotes(notesPath) {
  const result = {
    roles: Object.create(null),
    switchHelpers: [...DEFAULT_SWITCH_HELPERS],
  };

  if (notesPath === null) {
    return result;
  }

  let raw;
  try {
    raw = fs.readFileSync(notesPath, 'utf8');
  } catch {
    process.stderr.write(`メモを読めません: ${notesPath}\n`);
    process.exit(1);
  }

  let parsed;
  try {
    parsed = JSON.parse(raw);
  } catch {
    process.stderr.write(`メモの JSON が壊れています: ${notesPath}\n`);
    process.exit(1);
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    process.stderr.write(`メモの形式が正しくありません: ${notesPath}\n`);
    process.exit(1);
  }

  if (parsed.roles && typeof parsed.roles === 'object' && !Array.isArray(parsed.roles)) {
    for (const [k, v] of Object.entries(parsed.roles)) {
      if (typeof v === 'string') {
        result.roles[k] = v;
      }
    }
  }

  if (Array.isArray(parsed.switchHelpers)) {
    result.switchHelpers = parsed.switchHelpers.filter(
      (name) => typeof name === 'string' && name.length > 0,
    );
  }

  return result;
}

function toRelPosix(baseAbs, targetAbs) {
  return path.relative(baseAbs, targetAbs).split(path.sep).join('/');
}

function collectFiles(romanDirArg) {
  const romanAbs = path.resolve(romanDirArg);
  let romanStat;
  try {
    romanStat = fs.statSync(romanAbs);
  } catch {
    process.stderr.write(`読めません: ${romanDirArg}\n`);
    process.exit(1);
  }
  if (!romanStat.isDirectory()) {
    process.stderr.write(`フォルダーではありません: ${romanDirArg}\n`);
    process.exit(1);
  }

  const jsAbs = path.join(romanAbs, 'js');
  let jsStat;
  try {
    jsStat = fs.statSync(jsAbs);
  } catch {
    process.stderr.write(`js フォルダーが見つかりません: ${romanDirArg}\n`);
    process.exit(1);
  }
  if (!jsStat.isDirectory()) {
    process.stderr.write(`js がフォルダーではありません: ${romanDirArg}\n`);
    process.exit(1);
  }

  const files = [];
  const unreadable = [];
  const seenDirs = new Set();

  function walk(dirAbs) {
    let realDir = dirAbs;
    try {
      realDir = fs.realpathSync(dirAbs);
    } catch {
      // realpath に失敗した場合はそのままのパスを使う
    }
    if (seenDirs.has(realDir)) {
      return;
    }
    seenDirs.add(realDir);

    let entries;
    try {
      entries = fs.readdirSync(dirAbs, { withFileTypes: true });
    } catch (err) {
      unreadable.push({
        relPath: toRelPosix(romanAbs, dirAbs),
        reason: err && err.code ? `フォルダーを開けません（${err.code}）` : 'フォルダーを開けません',
      });
      return;
    }

    for (const entry of entries) {
      const fullAbs = path.join(dirAbs, entry.name);
      if (entry.isDirectory()) {
        if (EXCLUDED_DIRS.has(entry.name) || entry.name.startsWith('.')) {
          continue;
        }
        walk(fullAbs);
      } else if (entry.isFile()) {
        if (entry.name.endsWith('.js') || entry.name.endsWith('.mjs')) {
          files.push({
            absPath: fullAbs,
            relPath: toRelPosix(romanAbs, fullAbs),
          });
        }
      }
    }
  }

  walk(jsAbs);
  files.sort((a, b) => compareCodeOrder(a.relPath, b.relPath));
  unreadable.sort((a, b) => compareCodeOrder(a.relPath, b.relPath));

  return { files, unreadable };
}

function splitLines(content) {
  const normalized = content.replace(/\r\n?/g, '\n');
  const lines = normalized === '' ? [] : normalized.split('\n');
  if (normalized.endsWith('\n')) {
    lines.pop();
  }
  return lines;
}

function cleanCommentLine(raw) {
  let s = raw.trim();
  s = s.replace(/^\/\*+/, '');
  s = s.replace(/\*+\/$/, '');
  s = s.replace(/^\/+/, '');
  s = s.replace(/^\*+/, '');
  s = s.replace(/\[[^\]\n]*\]/g, '');
  s = s.replace(/\s+/g, ' ').trim();
  return s;
}

function extractRoleFromComments(lines) {
  let idx = 0;
  while (idx < lines.length && lines[idx].trim() === '') {
    idx++;
  }
  if (idx >= lines.length) {
    return '—';
  }

  const firstTrimmed = lines[idx].trim();

  if (firstTrimmed.startsWith('//')) {
    while (idx < lines.length && lines[idx].trim().startsWith('//')) {
      const cleaned = cleanCommentLine(lines[idx]);
      if (cleaned !== '') {
        return truncateText(cleaned, 60);
      }
      idx++;
    }
    return '—';
  }

  if (firstTrimmed.startsWith('/*')) {
    while (idx < lines.length) {
      const line = lines[idx];
      const cleaned = cleanCommentLine(line);
      if (cleaned !== '') {
        return truncateText(cleaned, 60);
      }
      if (line.includes('*/')) {
        break;
      }
      idx++;
    }
    return '—';
  }

  return '—';
}

function stripCommentsPreserveStrings(source) {
  let out = '';
  let i = 0;
  const len = source.length;
  let quote = null;

  while (i < len) {
    const ch = source[i];
    const next = i + 1 < len ? source[i + 1] : '';

    if (quote !== null) {
      out += ch;
      if (ch === '\\' && i + 1 < len) {
        out += next;
        i += 2;
        continue;
      }
      if (ch === quote) {
        quote = null;
      }
      i++;
      continue;
    }

    if (ch === "'" || ch === '"' || ch === '`') {
      quote = ch;
      out += ch;
      i++;
      continue;
    }

    if (ch === '/' && next === '/') {
      i += 2;
      while (i < len && source[i] !== '\n') {
        i++;
      }
      continue;
    }

    if (ch === '/' && next === '*') {
      i += 2;
      while (i < len) {
        if (source[i] === '*' && i + 1 < len && source[i + 1] === '/') {
          i += 2;
          break;
        }
        if (source[i] === '\n') {
          out += '\n';
        }
        i++;
      }
      continue;
    }

    out += ch;
    i++;
  }

  return out;
}

function extractRelativeImportSpecs(source) {
  const stripped = stripCommentsPreserveStrings(source);
  const specs = new Set();

  const reStatic =
    /\bimport\s+(?:type\s+)?(?:[^'";()\n]*(?:\{[^}]*\})?[^'";()\n]*\s+from\s+)?['"]([^'"]+)['"]/g;
  for (const m of stripped.matchAll(reStatic)) {
    const spec = m[1];
    if (spec.startsWith('./') || spec.startsWith('../')) {
      specs.add(spec);
    }
  }

  const reDynamic = /\bimport\s*\(\s*['"]([^'"]+)['"]\s*\)/g;
  for (const m of stripped.matchAll(reDynamic)) {
    const spec = m[1];
    if (spec.startsWith('./') || spec.startsWith('../')) {
      specs.add(spec);
    }
  }

  return Array.from(specs);
}

function extractJsonStringsFromLine(line) {
  const found = [];
  let i = 0;
  const len = line.length;

  while (i < len) {
    const ch = line[i];
    const next = i + 1 < len ? line[i + 1] : '';

    if (ch === '/' && next === '/') {
      break;
    }

    if (ch === "'" || ch === '"' || ch === '`') {
      const quote = ch;
      let buf = '';
      i++;
      let closed = false;
      while (i < len) {
        const c = line[i];
        if (c === '\\' && i + 1 < len) {
          buf += c + line[i + 1];
          i += 2;
          continue;
        }
        if (c === quote) {
          closed = true;
          i++;
          break;
        }
        buf += c;
        i++;
      }
      if (closed && buf.endsWith('.json') && buf.length > 5) {
        found.push(buf);
      }
      continue;
    }

    i++;
  }

  return found;
}

function analyzeFile(relPath, content, notes, helperRegexes) {
  const lines = splitLines(content);
  const role =
    Object.prototype.hasOwnProperty.call(notes.roles, relPath) &&
    notes.roles[relPath].trim() !== ''
      ? notes.roles[relPath].trim()
      : extractRoleFromComments(lines);

  const exportsList = [];
  const exportSet = new Set();
  const tuning = [];
  const switches = [];
  const devModeLines = [];
  const jsonRefs = [];
  const markers = new Map();

  let inBlockComment = false;

  function addExport(name) {
    if (name && !exportSet.has(name)) {
      exportSet.add(name);
      exportsList.push(name);
    }
  }

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const lineNum = i + 1;
    const trimmed = line.trim();

    if (inBlockComment) {
      if (line.includes('*/')) {
        inBlockComment = false;
      }
      continue;
    }
    if (trimmed.startsWith('/*')) {
      if (!trimmed.includes('*/', 2)) {
        inBlockComment = true;
      }
      continue;
    }

    // 差し込み印（code_outline と同様、// コメント内も対象）
    const seenLineMarkers = new Set();
    for (const m of line.matchAll(RE_MARKER)) {
      const tag = m[0];
      if (!seenLineMarkers.has(tag)) {
        seenLineMarkers.add(tag);
        if (!markers.has(tag)) {
          markers.set(tag, []);
        }
        markers.get(tag).push(lineNum);
      }
    }

    // コメントだけの行は以降のコード解析対象から外す
    if (trimmed === '' || trimmed.startsWith('//')) {
      continue;
    }

    // 公開する名前（トップレベルの export）
    if (line[0] !== ' ' && line[0] !== '\t') {
      const mFunc = line.match(RE_EXPORT_FUNC);
      if (mFunc) {
        addExport(mFunc[1]);
      } else {
        const mClass = line.match(RE_EXPORT_CLASS);
        if (mClass) {
          addExport(mClass[1]);
        } else {
          const mVar = line.match(RE_EXPORT_VAR);
          if (mVar) {
            addExport(mVar[1]);
          } else {
            const mList = line.match(RE_EXPORT_LIST);
            if (mList) {
              for (const part of mList[1].split(',')) {
                const cleaned = part.trim();
                if (!cleaned) {
                  continue;
                }
                const asMatch = cleaned.match(
                  /^[A-Za-z_$][\w$]*\s+as\s+([A-Za-z_$][\w$]*)$/,
                );
                if (asMatch) {
                  addExport(asMatch[1]);
                } else if (/^[A-Za-z_$][\w$]*$/.test(cleaned)) {
                  addExport(cleaned);
                }
              }
            }
          }
        }
      }

      // 調整値の表（字下げなし・大文字/数字/_ で2文字以上）
      const mTune = line.match(RE_TUNING_CONST);
      if (mTune && /[A-Z]/.test(mTune[1])) {
        tuning.push({
          name: mTune[1],
          loc: `${relPath}:${lineNum}`,
        });
      }
    }

    // 隠しスイッチ（URL）
    const lineSwitches = new Set();
    if (line.includes('URLSearchParams') || line.includes('location.search')) {
      for (const m of line.matchAll(RE_URL_GET_HAS)) {
        lineSwitches.add(m[1]);
      }
    }
    for (const m of line.matchAll(RE_URL_REGEX_PARAM)) {
      lineSwitches.add(m[1]);
    }
    for (const reHelper of helperRegexes) {
      for (const m of line.matchAll(reHelper)) {
        lineSwitches.add(m[1]);
      }
    }
    for (const sw of lineSwitches) {
      switches.push({
        name: sw,
        loc: `${relPath}:${lineNum}`,
      });
    }

    // 開発者モード
    if (RE_DEV_MODE.test(line)) {
      devModeLines.push({
        loc: `${relPath}:${lineNum}`,
        text: truncateText(trimmed, 80),
      });
    }

    // 読み込むデータ（.json）
    const seenLineJson = new Set();
    for (const jsonStr of extractJsonStringsFromLine(line)) {
      if (!seenLineJson.has(jsonStr)) {
        seenLineJson.add(jsonStr);
        jsonRefs.push({
          data: jsonStr,
          loc: `${relPath}:${lineNum}`,
        });
      }
    }
  }

  return {
    relPath,
    lineCount: lines.length,
    role,
    exportsList,
    relativeImports: extractRelativeImportSpecs(content),
    tuning,
    switches,
    devModeLines,
    jsonRefs,
    markers,
  };
}

function formatExports(exportsList) {
  if (exportsList.length === 0) {
    return '—';
  }
  if (exportsList.length <= 5) {
    return exportsList.join('、');
  }
  return `${exportsList.slice(0, 5).join('、')}、ほか${exportsList.length - 5}`;
}

function resolveImportTarget(fromRelPath, spec, knownFileSet) {
  const baseDir = path.posix.dirname(fromRelPath);
  const normalized = path.posix.normalize(path.posix.join(baseDir, spec));
  if (knownFileSet.has(normalized)) {
    return normalized;
  }
  if (knownFileSet.has(`${normalized}.js`)) {
    return `${normalized}.js`;
  }
  if (knownFileSet.has(`${normalized}.mjs`)) {
    return `${normalized}.mjs`;
  }
  if (knownFileSet.has(`${normalized}/index.js`)) {
    return `${normalized}/index.js`;
  }
  return null;
}

function getMarkerNumber(tag) {
  const m = tag.match(/G(\d+)/);
  return m ? Number(m[1]) : Number.MAX_SAFE_INTEGER;
}

function buildMarkdown(results, unreadable) {
  const totalFiles = results.length;
  const totalLines = results.reduce((sum, r) => sum + r.lineCount, 0);

  const knownFileSet = new Set(results.map((r) => r.relPath));
  const importedBy = new Map();
  for (const r of results) {
    importedBy.set(r.relPath, new Set());
  }

  for (const r of results) {
    for (const spec of r.relativeImports) {
      const target = resolveImportTarget(r.relPath, spec, knownFileSet);
      if (target && target !== r.relPath) {
        importedBy.get(target).add(r.relPath);
      }
    }
  }

  const sections = [];

  // 3.1 先頭
  sections.push(`# コードの地図（${totalFiles} ファイル、${totalLines} 行）`);

  // 3.2 ファイル一覧
  const fileListParts = ['## ファイル一覧'];
  if (results.length === 0) {
    fileListParts.push('なし');
  } else {
    const byDir = new Map();
    for (const r of results) {
      const dir = `${path.posix.dirname(r.relPath)}/`;
      if (!byDir.has(dir)) {
        byDir.set(dir, []);
      }
      byDir.get(dir).push(r);
    }
    const sortedDirs = Array.from(byDir.keys()).sort(compareCodeOrder);
    for (const dir of sortedDirs) {
      const dirFiles = byDir.get(dir);
      const rows = [
        '| ファイル | 行数 | 役割 | 公開する名前 | 読み込まれる数 |',
        '|---|---|---|---|---|',
        ...dirFiles.map((r) => {
          const fileName = path.posix.basename(r.relPath);
          const count = importedBy.get(r.relPath).size;
          return `| ${escapeCell(fileName)} | ${r.lineCount} | ${escapeCell(r.role)} | ${escapeCell(formatExports(r.exportsList))} | ${count} |`;
        }),
      ];
      fileListParts.push(`### ${dir}\n\n${rows.join('\n')}`);
    }
  }
  sections.push(fileListParts.join('\n\n'));

  // 3.3 つながり
  const connRows = results
    .map((r) => ({
      relPath: r.relPath,
      importers: Array.from(importedBy.get(r.relPath)).sort(compareCodeOrder),
    }))
    .filter((entry) => entry.importers.length > 0)
    .sort((a, b) => {
      if (b.importers.length !== a.importers.length) {
        return b.importers.length - a.importers.length;
      }
      return compareCodeOrder(a.relPath, b.relPath);
    })
    .slice(0, 20);

  if (connRows.length === 0) {
    sections.push('## つながり\n\nなし');
  } else {
    const lines = connRows.map(
      (entry) =>
        `- ${entry.relPath} ← ${entry.importers.length}：${entry.importers.join('、')}`,
    );
    sections.push(`## つながり\n\n${lines.join('\n')}`);
  }

  // 3.4 調整値の表
  const allTuning = [];
  for (const r of results) {
    for (const item of r.tuning) {
      allTuning.push(item);
    }
  }
  if (allTuning.length === 0) {
    sections.push('## 調整値の表\n\nなし');
  } else {
    const rows = [
      '| 名前 | 場所 |',
      '|---|---|',
      ...allTuning.map((t) => `| ${escapeCell(t.name)} | ${escapeCell(t.loc)} |`),
    ];
    sections.push(`## 調整値の表\n\n${rows.join('\n')}`);
  }

  // 3.5 隠しスイッチ（URL）
  const switchMap = new Map();
  for (const r of results) {
    for (const sw of r.switches) {
      if (!switchMap.has(sw.name)) {
        switchMap.set(sw.name, []);
      }
      const list = switchMap.get(sw.name);
      if (!list.includes(sw.loc)) {
        list.push(sw.loc);
      }
    }
  }
  const sortedSwitches = Array.from(switchMap.keys()).sort(compareCodeOrder);
  if (sortedSwitches.length === 0) {
    sections.push('## 隠しスイッチ（URL）\n\nなし');
  } else {
    const rows = [
      '| スイッチ | 場所 |',
      '|---|---|',
      ...sortedSwitches.map(
        (name) =>
          `| ${escapeCell(name)} | ${escapeCell(switchMap.get(name).join('、'))} |`,
      ),
    ];
    sections.push(`## 隠しスイッチ（URL）\n\n${rows.join('\n')}`);
  }

  // 3.6 開発者モード
  const allDevMode = [];
  for (const r of results) {
    for (const item of r.devModeLines) {
      allDevMode.push(item);
    }
  }
  if (allDevMode.length === 0) {
    sections.push('## 開発者モード\n\nなし');
  } else {
    const rows = [
      '| 場所 | その行 |',
      '|---|---|',
      ...allDevMode.map(
        (item) => `| ${escapeCell(item.loc)} | ${escapeCell(item.text)} |`,
      ),
    ];
    sections.push(`## 開発者モード\n\n${rows.join('\n')}`);
  }

  // 3.7 読み込むデータ
  const jsonMap = new Map();
  for (const r of results) {
    for (const item of r.jsonRefs) {
      if (!jsonMap.has(item.data)) {
        jsonMap.set(item.data, []);
      }
      const list = jsonMap.get(item.data);
      if (!list.includes(item.loc)) {
        list.push(item.loc);
      }
    }
  }
  const sortedJson = Array.from(jsonMap.keys()).sort(compareCodeOrder);
  if (sortedJson.length === 0) {
    sections.push('## 読み込むデータ\n\nなし');
  } else {
    const rows = [
      '| データ | 場所 |',
      '|---|---|',
      ...sortedJson.map(
        (data) =>
          `| ${escapeCell(data)} | ${escapeCell(jsonMap.get(data).join('、'))} |`,
      ),
    ];
    sections.push(`## 読み込むデータ\n\n${rows.join('\n')}`);
  }

  // 3.8 差し込み印
  const markerMap = new Map();
  for (const r of results) {
    for (const [tag, lineNums] of r.markers.entries()) {
      if (!markerMap.has(tag)) {
        markerMap.set(tag, []);
      }
      markerMap.get(tag).push(`${r.relPath}:${lineNums.join('、')}`);
    }
  }
  const sortedMarkers = Array.from(markerMap.keys()).sort((a, b) => {
    const diff = getMarkerNumber(a) - getMarkerNumber(b);
    if (diff !== 0) {
      return diff;
    }
    return compareCodeOrder(a, b);
  });
  if (sortedMarkers.length === 0) {
    sections.push('## 差し込み印\n\nなし');
  } else {
    const rows = [
      '| 印 | 場所 |',
      '|---|---|',
      ...sortedMarkers.map(
        (tag) =>
          `| ${escapeCell(tag)} | ${escapeCell(markerMap.get(tag).join('、'))} |`,
      ),
    ];
    sections.push(`## 差し込み印\n\n${rows.join('\n')}`);
  }

  // 3.9 読めなかったファイル
  if (unreadable.length === 0) {
    sections.push('## 読めなかったファイル\n\nなし');
  } else {
    const lines = unreadable.map((item) => `- ${item.relPath}：${item.reason}`);
    sections.push(`## 読めなかったファイル\n\n${lines.join('\n')}`);
  }

  return `${sections.join('\n\n')}\n`;
}

function main() {
  const parsed = parseArgs(process.argv.slice(2));
  if (!parsed) {
    process.stderr.write(`${USAGE}\n`);
    process.exit(1);
  }

  const notes = loadNotes(parsed.notesPath);
  const helperRegexes = notes.switchHelpers.map(
    (name) => new RegExp(`\\b${escapeRegExp(name)}\\s*\\(\\s*['"]([^'"]+)['"]`, 'g'),
  );

  const { files, unreadable } = collectFiles(parsed.romanDir);
  const results = [];

  for (const file of files) {
    let content;
    try {
      content = fs.readFileSync(file.absPath, 'utf8');
    } catch (err) {
      unreadable.push({
        relPath: file.relPath,
        reason: err && err.code ? `読み込み失敗（${err.code}）` : '読み込み失敗',
      });
      continue;
    }
    results.push(analyzeFile(file.relPath, content, notes, helperRegexes));
  }

  unreadable.sort((a, b) => compareCodeOrder(a.relPath, b.relPath));

  const output = buildMarkdown(results, unreadable);

  if (parsed.outPath !== null) {
    try {
      fs.writeFileSync(parsed.outPath, output, 'utf8');
    } catch {
      process.stderr.write(`書けません: ${parsed.outPath}\n`);
      process.exit(1);
    }
  } else {
    process.stdout.write(output);
  }
}

main();

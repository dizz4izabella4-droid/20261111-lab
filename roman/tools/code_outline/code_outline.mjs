import fs from 'node:fs';
import path from 'node:path';

const USAGE = '使い方: node code_outline.mjs <ファイルかフォルダー>... [--out <出力.md>]';

const RE_IMPORT = /^import\b.*?['"]([^'"]+)['"]/;
const RE_METHOD = /^\s*(static\s+)?(async\s+)?(get\s+|set\s+)?\*?\s*([A-Za-z_$][\w$]*)\s*\([^)]*\)\s*\{/;
const RE_CLASS = /^\s*(export\s+)?class\s+([A-Za-z_$][\w$]*)/;
const RE_FUNC = /^\s*(export\s+)?(async\s+)?function\s*\*?\s*([A-Za-z_$][\w$]*)\s*\(/;
const RE_ARROW = /^(export\s+)?(const|let|var)\s+([A-Za-z_$][\w$]*)\s*=\s*(async\s*)?(\([^)]*\)|[A-Za-z_$][\w$]*)\s*=>/;
const RE_VAR = /^(export\s+)?(const|let|var)\s+([A-Za-z_$][\w$]*)\s*=/;
const RE_MARKER = /\[[A-Z]+ G\d+\]/g;

const METHOD_EXCLUDE = new Set([
  'if',
  'for',
  'while',
  'switch',
  'catch',
  'function',
  'return',
]);

function compareCodeOrder(a, b) {
  return a < b ? -1 : a > b ? 1 : 0;
}

function parseArgs(argv) {
  const targets = [];
  let outPath = null;

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--out') {
      if (i + 1 >= argv.length || outPath !== null || argv[i + 1] === '') {
        return null;
      }
      outPath = argv[++i];
    } else if (arg.startsWith('-')) {
      return null;
    } else {
      targets.push(arg);
    }
  }

  if (targets.length === 0) {
    return null;
  }

  return { targets, outPath };
}

function toDisplayPath(absPath) {
  return path.relative(process.cwd(), absPath).split(path.sep).join('/');
}

function collectFiles(targets) {
  const fileMap = new Map();
  const seenDirs = new Set();

  function addFile(absPath, fromDir, origTarget) {
    let key = absPath;
    try {
      key = fs.realpathSync(absPath);
    } catch {
      // realpath に失敗した場合は解決済みパスをキーに使う
    }

    const existing = fileMap.get(key);
    if (!existing) {
      fileMap.set(key, {
        absPath,
        displayPath: toDisplayPath(absPath),
        fromDir,
        origTarget,
      });
    } else if (!fromDir && existing.fromDir) {
      existing.fromDir = false;
      existing.origTarget = origTarget;
    }
  }

  function walkDir(dirPath, isRoot, origTarget) {
    let realDir = dirPath;
    try {
      realDir = fs.realpathSync(dirPath);
    } catch {
      // realpath に失敗した場合は解決済みパスを使う
    }
    if (seenDirs.has(realDir)) {
      return;
    }
    seenDirs.add(realDir);

    let entries;
    try {
      entries = fs.readdirSync(dirPath, { withFileTypes: true });
    } catch {
      if (isRoot) {
        process.stderr.write(`読めません: ${origTarget}\n`);
        process.exit(1);
      }
      process.stderr.write(`飛ばしました: ${toDisplayPath(dirPath)}\n`);
      return;
    }

    for (const entry of entries) {
      const fullPath = path.join(dirPath, entry.name);
      if (entry.isDirectory()) {
        if (entry.name === 'node_modules' || entry.name.startsWith('.')) {
          continue;
        }
        walkDir(fullPath, false, origTarget);
      } else if (entry.isFile()) {
        if (entry.name.endsWith('.js') || entry.name.endsWith('.mjs')) {
          addFile(path.resolve(fullPath), true, origTarget);
        }
      }
    }
  }

  for (const target of targets) {
    let stat;
    try {
      stat = fs.statSync(target);
    } catch {
      process.stderr.write(`読めません: ${target}\n`);
      process.exit(1);
    }

    if (stat.isDirectory()) {
      walkDir(path.resolve(target), true, target);
    } else if (stat.isFile()) {
      addFile(path.resolve(target), false, target);
    } else {
      process.stderr.write(`読めません: ${target}\n`);
      process.exit(1);
    }
  }

  return Array.from(fileMap.values()).sort((a, b) =>
    compareCodeOrder(a.displayPath, b.displayPath),
  );
}

function getIndent(line) {
  let indent = 0;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === ' ') {
      indent += 1;
    } else if (ch === '\t') {
      indent += 4;
    } else {
      break;
    }
  }
  return indent;
}

function analyzeSource(content) {
  const normalized = content.replace(/\r\n/g, '\n');
  const lines = normalized === '' ? [] : normalized.split('\n');
  if (normalized.endsWith('\n')) {
    lines.pop();
  }

  const imports = [];
  const importSet = new Set();
  const items = [];
  const markers = new Map();
  const classStack = [];
  let inBlockComment = false;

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

    const seenMarkers = new Set();
    for (const match of line.matchAll(RE_MARKER)) {
      const tag = match[0];
      if (!seenMarkers.has(tag)) {
        seenMarkers.add(tag);
        if (!markers.has(tag)) {
          markers.set(tag, []);
        }
        markers.get(tag).push(lineNum);
      }
    }

    const indent = getIndent(line);
    const depth = Math.floor(indent / 2);

    if (
      classStack.length > 0 &&
      indent === classStack[classStack.length - 1] &&
      (trimmed === '}' || trimmed === '};')
    ) {
      classStack.pop();
      continue;
    }

    // 1. 読み込み
    if (indent === 0) {
      const mImport = line.match(RE_IMPORT);
      if (mImport) {
        const spec = mImport[1];
        if (!importSet.has(spec)) {
          importSet.add(spec);
          imports.push(spec);
        }
        continue;
      }
    }

    // 2. メソッド
    if (
      classStack.length > 0 &&
      indent === classStack[classStack.length - 1] + 2
    ) {
      const mMethod = line.match(RE_METHOD);
      if (mMethod && !METHOD_EXCLUDE.has(mMethod[4])) {
        const prefix =
          (mMethod[1] ? 'static ' : '') +
          (mMethod[3] ? `${mMethod[3].trim()} ` : '');
        items.push({
          line: lineNum,
          kind: 'メソッド',
          name: `${prefix}${mMethod[4]}`,
          exported: '—',
          depth,
        });
        continue;
      }
    }

    // 3. クラス
    const mClass = line.match(RE_CLASS);
    if (mClass) {
      items.push({
        line: lineNum,
        kind: 'クラス',
        name: mClass[2],
        exported: mClass[1] ? '○' : '—',
        depth,
      });
      classStack.push(indent);
      continue;
    }

    // 4. 関数（function 宣言）
    const mFunc = line.match(RE_FUNC);
    if (mFunc) {
      items.push({
        line: lineNum,
        kind: '関数',
        name: mFunc[3],
        exported: mFunc[1] ? '○' : '—',
        depth,
      });
      continue;
    }

    // 5. 関数（アロー関数）
    if (indent === 0) {
      const mArrow = line.match(RE_ARROW);
      if (mArrow) {
        items.push({
          line: lineNum,
          kind: '関数',
          name: mArrow[3],
          exported: mArrow[1] ? '○' : '—',
          depth,
        });
        continue;
      }
    }

    // 6. 定数／変数
    if (indent === 0) {
      const mVar = line.match(RE_VAR);
      if (mVar) {
        items.push({
          line: lineNum,
          kind: mVar[2] === 'const' ? '定数' : '変数',
          name: mVar[3],
          exported: mVar[1] ? '○' : '—',
          depth,
        });
        continue;
      }
    }
  }

  return {
    lineCount: lines.length,
    imports,
    items,
    markers,
  };
}

function formatFileSection(fileResult) {
  const parts = [`## ${fileResult.displayPath}（${fileResult.lineCount} 行）`];

  parts.push('### 読み込み');
  if (fileResult.imports.length === 0) {
    parts.push('（なし）');
  } else {
    parts.push(fileResult.imports.map((imp) => `- ${imp}`).join('\n'));
  }

  parts.push('### 一覧');
  if (fileResult.items.length === 0) {
    parts.push('（なし）');
  } else {
    const rows = [
      '| 行 | 種類 | 名前 | 公開 | 深さ |',
      '|---|---|---|---|---|',
      ...fileResult.items.map(
        (item) =>
          `| ${item.line} | ${item.kind} | ${item.name} | ${item.exported} | ${item.depth} |`,
      ),
    ];
    parts.push(rows.join('\n'));
  }

  parts.push('### 差し込み印');
  const sortedTags = Array.from(fileResult.markers.keys()).sort(compareCodeOrder);
  if (sortedTags.length === 0) {
    parts.push('（なし）');
  } else {
    parts.push(
      sortedTags
        .map((tag) => `- ${tag}：${fileResult.markers.get(tag).join(', ')}`)
        .join('\n'),
    );
  }

  return parts.join('\n\n');
}

function main() {
  const parsed = parseArgs(process.argv.slice(2));
  if (!parsed) {
    process.stderr.write(`${USAGE}\n`);
    process.exit(2);
  }

  const files = collectFiles(parsed.targets);
  const results = [];
  let totalLines = 0;

  for (const file of files) {
    let content;
    try {
      content = fs.readFileSync(file.absPath, 'utf8');
    } catch {
      if (!file.fromDir) {
        process.stderr.write(`読めません: ${file.origTarget}\n`);
        process.exit(1);
      }
      process.stderr.write(`飛ばしました: ${file.displayPath}\n`);
      continue;
    }

    const analysis = analyzeSource(content);
    totalLines += analysis.lineCount;
    results.push({
      displayPath: file.displayPath,
      ...analysis,
    });
  }

  const header = `# コードの目次（${results.length} ファイル、${totalLines} 行）`;
  const output =
    results.length === 0
      ? `${header}\n`
      : `${header}\n\n${results.map(formatFileSection).join('\n\n')}\n`;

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

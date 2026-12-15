#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';

const USAGE =
  '使い方: node storage_keys.mjs <ファイルかフォルダー>... [--prefix <頭文字>] [--out <出力.md>]';

const KIND_MAP = {
  getItem: '読む',
  setItem: '書く',
  removeItem: '消す',
};

const CALL_RE =
  /(?<![A-Za-z0-9_$])(?:window\.)?localStorage\.(getItem|setItem|removeItem)\(/g;
const STR_ARG_RE = /^\s*(?:'([^']*)'|"([^"]*)")\s*[,)]/;
const IDENT_ARG_RE = /^\s*([A-Za-z_$][\w$]*)\s*[,)]/;
const CONST_DECL_RE =
  /(?<![A-Za-z0-9_$])(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*=\s*(?:'([^']*)'|"([^"]*)")(?!\s*\+)/g;

function cmpCode(a, b) {
  return a < b ? -1 : a > b ? 1 : 0;
}

function fail(code, message) {
  process.stderr.write(`${message}\n`);
  process.exit(code);
}

function parseArgs(argv) {
  const inputs = [];
  let prefix = null;
  let outPath = null;

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--prefix') {
      if (i + 1 >= argv.length || argv[i + 1].startsWith('-')) {
        fail(2, USAGE);
      }
      prefix = argv[++i];
    } else if (arg === '--out') {
      if (i + 1 >= argv.length || argv[i + 1].startsWith('-')) {
        fail(2, USAGE);
      }
      outPath = argv[++i];
    } else if (arg.startsWith('-')) {
      fail(2, USAGE);
    } else {
      inputs.push(arg);
    }
  }

  if (inputs.length === 0) {
    fail(2, USAGE);
  }

  return { inputs, prefix, outPath };
}

function toDisplayPath(fullPath) {
  return path.relative(process.cwd(), fullPath).split(path.sep).join('/');
}

function resolveReal(targetPath) {
  try {
    return fs.realpathSync(targetPath);
  } catch {
    return path.resolve(targetPath);
  }
}

function collectFiles(inputs) {
  const fileMap = new Map();
  const seenDirs = new Set();

  function walkDir(dirPath) {
    const realDir = resolveReal(dirPath);
    if (seenDirs.has(realDir)) {
      return;
    }
    seenDirs.add(realDir);

    let entries;
    try {
      entries = fs.readdirSync(dirPath, { withFileTypes: true });
    } catch {
      process.stderr.write(`飛ばしました: ${toDisplayPath(dirPath)}\n`);
      return;
    }

    entries.sort((a, b) => cmpCode(a.name, b.name));

    for (const entry of entries) {
      const childPath = path.join(dirPath, entry.name);
      let stat;
      try {
        stat = fs.statSync(childPath);
      } catch {
        process.stderr.write(`飛ばしました: ${toDisplayPath(childPath)}\n`);
        continue;
      }

      if (stat.isDirectory()) {
        if (entry.name === 'node_modules' || entry.name.startsWith('.')) {
          continue;
        }
        walkDir(childPath);
      } else if (stat.isFile()) {
        if (!entry.name.endsWith('.js') && !entry.name.endsWith('.mjs')) {
          continue;
        }
        const realFile = resolveReal(childPath);
        if (!fileMap.has(realFile)) {
          fileMap.set(realFile, {
            fullPath: childPath,
            displayPath: toDisplayPath(childPath),
            explicit: false,
            rawArg: null,
          });
        }
      }
    }
  }

  for (const rawArg of inputs) {
    let stat;
    try {
      stat = fs.statSync(rawArg);
    } catch {
      fail(1, `読めません: ${rawArg}`);
    }

    if (stat.isDirectory()) {
      try {
        fs.readdirSync(rawArg);
      } catch {
        fail(1, `読めません: ${rawArg}`);
      }
      walkDir(rawArg);
    } else if (stat.isFile()) {
      const realFile = resolveReal(rawArg);
      const existing = fileMap.get(realFile);
      if (existing) {
        existing.explicit = true;
        existing.rawArg = rawArg;
      } else {
        fileMap.set(realFile, {
          fullPath: rawArg,
          displayPath: toDisplayPath(rawArg),
          explicit: true,
          rawArg,
        });
      }
    } else {
      fail(1, `読めません: ${rawArg}`);
    }
  }

  return Array.from(fileMap.values());
}

function extractConstants(lines) {
  const constMap = new Map();
  for (const line of lines) {
    CONST_DECL_RE.lastIndex = 0;
    let match;
    while ((match = CONST_DECL_RE.exec(line)) !== null) {
      const name = match[1];
      const value = match[2] !== undefined ? match[2] : match[3];
      if (!constMap.has(name)) {
        constMap.set(name, value);
      }
    }
  }
  return constMap;
}

function scanFile(content, displayPath, keyUsages, unreadable) {
  const lines = content.split(/\r?\n/);
  const constMap = extractConstants(lines);

  for (let idx = 0; idx < lines.length; idx += 1) {
    const line = lines[idx];
    const lineNo = idx + 1;
    const seenResolvedOnLine = new Set();
    const seenUnreadableOnLine = new Set();

    CALL_RE.lastIndex = 0;
    let match;
    while ((match = CALL_RE.exec(line)) !== null) {
      const kind = KIND_MAP[match[1]];
      const rest = line.slice(match.index + match[0].length);

      let resolvedKey = null;
      const strMatch = STR_ARG_RE.exec(rest);
      if (strMatch) {
        resolvedKey = strMatch[1] !== undefined ? strMatch[1] : strMatch[2];
      } else {
        const identMatch = IDENT_ARG_RE.exec(rest);
        if (identMatch && constMap.has(identMatch[1])) {
          resolvedKey = constMap.get(identMatch[1]);
        }
      }

      if (resolvedKey !== null) {
        const dedupeKey = `${resolvedKey}\0${kind}`;
        if (!seenResolvedOnLine.has(dedupeKey)) {
          seenResolvedOnLine.add(dedupeKey);
          if (!keyUsages.has(resolvedKey)) {
            keyUsages.set(resolvedKey, []);
          }
          keyUsages.get(resolvedKey).push({
            file: displayPath,
            line: lineNo,
            kind,
          });
        }
      } else if (!seenUnreadableOnLine.has(kind)) {
        seenUnreadableOnLine.add(kind);
        unreadable.push({
          file: displayPath,
          line: lineNo,
          kind,
        });
      }
    }
  }
}

function formatReport(fileCount, keyUsages, unreadable, prefix) {
  const sortedKeys = Array.from(keyUsages.keys()).sort(cmpCode);
  const out = [];

  out.push(
    `# 保存名の一覧（ファイル ${fileCount} 件、保存名 ${sortedKeys.length} 件）`
  );
  out.push('');
  out.push('## 名前ごとの一覧');
  out.push('');

  if (sortedKeys.length === 0) {
    out.push('（なし）');
  } else {
    sortedKeys.forEach((key, idx) => {
      if (idx > 0) {
        out.push('');
      }
      out.push(`### ${key}`);
      const items = keyUsages
        .get(key)
        .slice()
        .sort((a, b) => cmpCode(a.file, b.file) || a.line - b.line);
      for (const item of items) {
        out.push(`- ${item.file}:${item.line}（${item.kind}）`);
      }
    });
  }

  const multiWriters = [];
  for (const key of sortedKeys) {
    const writerFiles = new Set();
    for (const item of keyUsages.get(key)) {
      if (item.kind === '書く' || item.kind === '消す') {
        writerFiles.add(item.file);
      }
    }
    if (writerFiles.size >= 2) {
      multiWriters.push({
        key,
        files: Array.from(writerFiles).sort(cmpCode),
      });
    }
  }

  out.push('');
  out.push(`## 複数のファイルから書いている名前（${multiWriters.length} 件）`);
  out.push('');
  if (multiWriters.length === 0) {
    out.push('（なし）');
  } else {
    for (const entry of multiWriters) {
      out.push(`- ${entry.key}：${entry.files.join('、')}`);
    }
  }

  if (prefix !== null) {
    const wrongPrefix = sortedKeys.filter((key) => !key.startsWith(prefix));
    out.push('');
    out.push(`## 頭文字が違う名前（${wrongPrefix.length} 件）`);
    out.push('');
    if (wrongPrefix.length === 0) {
      out.push('（なし）');
    } else {
      for (const key of wrongPrefix) {
        out.push(`- ${key}`);
      }
    }
  }

  const sortedUnreadable = unreadable
    .slice()
    .sort((a, b) => cmpCode(a.file, b.file) || a.line - b.line);

  out.push('');
  out.push(`## 読み取れない呼び出し（${sortedUnreadable.length} 件）`);
  out.push('');
  if (sortedUnreadable.length === 0) {
    out.push('（なし）');
  } else {
    for (const item of sortedUnreadable) {
      out.push(`- ${item.file}:${item.line}（${item.kind}）`);
    }
  }

  return `${out.join('\n')}\n`;
}

function main() {
  const { inputs, prefix, outPath } = parseArgs(process.argv.slice(2));
  const files = collectFiles(inputs);

  const keyUsages = new Map();
  const unreadable = [];
  let scannedCount = 0;

  for (const file of files) {
    let content;
    try {
      content = fs.readFileSync(file.fullPath, 'utf8');
    } catch {
      if (file.explicit) {
        fail(1, `読めません: ${file.rawArg}`);
      }
      process.stderr.write(`飛ばしました: ${file.displayPath}\n`);
      continue;
    }
    scannedCount += 1;
    scanFile(content, file.displayPath, keyUsages, unreadable);
  }

  const report = formatReport(scannedCount, keyUsages, unreadable, prefix);

  if (outPath !== null) {
    try {
      fs.writeFileSync(outPath, report, 'utf8');
    } catch {
      fail(1, `書けません: ${outPath}`);
    }
  } else {
    process.stdout.write(report);
  }
}

main();

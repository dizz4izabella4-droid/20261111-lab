import fs from 'node:fs';
import path from 'node:path';

const USAGE =
  '使い方: node asset_weight.mjs <フォルダー> [--top N] [--ignore <道筋>]... [--out <出力.md>]';

const ASSET_EXTS = new Set([
  'png',
  'jpg',
  'jpeg',
  'webp',
  'gif',
  'ktx2',
  'hdr',
  'exr',
  'mp3',
  'wav',
  'ogg',
  'm4a',
  'glb',
  'gltf',
  'bin',
  'fbx',
  'obj',
  'mp4',
  'webm',
]);

const SEARCH_EXTS = new Set(['js', 'mjs', 'json', 'html', 'css']);

function fail(message, code) {
  process.stderr.write(`${message}\n`);
  process.exit(code);
}

function parseArgs(argv) {
  let target = null;
  let top = 10;
  const ignoreRaw = [];
  let outPath = null;

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--top') {
      if (i + 1 >= argv.length) {
        fail(USAGE, 2);
      }
      const val = argv[++i];
      if (!/^\d+$/.test(val)) {
        fail('--top は1以上の整数で指定してください', 2);
      }
      const parsed = Number(val);
      if (!Number.isSafeInteger(parsed) || parsed < 1) {
        fail('--top は1以上の整数で指定してください', 2);
      }
      top = parsed;
    } else if (arg === '--ignore') {
      if (i + 1 >= argv.length) {
        fail(USAGE, 2);
      }
      ignoreRaw.push(argv[++i]);
    } else if (arg === '--out') {
      if (i + 1 >= argv.length) {
        fail(USAGE, 2);
      }
      outPath = argv[++i];
    } else if (arg.startsWith('-')) {
      fail(USAGE, 2);
    } else {
      if (target !== null) {
        fail(USAGE, 2);
      }
      target = arg;
    }
  }

  if (target === null) {
    fail(USAGE, 2);
  }

  return { target, top, ignoreRaw, outPath };
}

function normalizeIgnore(raw) {
  let s = raw.replace(/\\/g, '/');
  while (s.startsWith('./')) {
    s = s.slice(2);
  }
  s = s.replace(/^\/+|\/+$/g, '');
  return s;
}

function createIgnoreMatcher(ignoreRaw) {
  const norms = ignoreRaw.map(normalizeIgnore).filter((s) => s.length > 0);
  return (rel) =>
    norms.some((norm) => norm === '.' || rel === norm || rel.startsWith(`${norm}/`));
}

function compareCodeOrder(a, b) {
  if (a < b) return -1;
  if (a > b) return 1;
  return 0;
}

function formatKb(bytes) {
  return (bytes / 1024).toFixed(1);
}

function getExt(name) {
  const ext = path.extname(name);
  return ext.startsWith('.') ? ext.slice(1).toLowerCase() : '';
}

function walk(currentDir, relPrefix, isIgnored, assets, searchTexts) {
  let entries;
  try {
    entries = fs.readdirSync(currentDir, { withFileTypes: true });
  } catch {
    if (relPrefix) {
      process.stderr.write(`飛ばしました: ${relPrefix}\n`);
    }
    return;
  }

  for (const entry of entries) {
    if (entry.isSymbolicLink()) {
      continue;
    }

    const rel = relPrefix ? `${relPrefix}/${entry.name}` : entry.name;
    if (isIgnored(rel)) {
      continue;
    }

    const fullPath = path.join(currentDir, entry.name);

    if (entry.isDirectory()) {
      if (entry.name.startsWith('.') || entry.name === 'node_modules') {
        continue;
      }
      walk(fullPath, rel, isIgnored, assets, searchTexts);
      continue;
    }

    if (!entry.isFile()) {
      continue;
    }

    const ext = getExt(entry.name);
    if (ASSET_EXTS.has(ext)) {
      let fd;
      try {
        fd = fs.openSync(fullPath, 'r');
        const stat = fs.fstatSync(fd);
        assets.push({
          rel,
          name: entry.name,
          stem: path.basename(entry.name, path.extname(entry.name)),
          size: stat.size,
          status: '見つからない',
        });
      } catch {
        process.stderr.write(`飛ばしました: ${rel}\n`);
      } finally {
        if (fd !== undefined) {
          try {
            fs.closeSync(fd);
          } catch {
            // ignore close error
          }
        }
      }
    } else if (SEARCH_EXTS.has(ext)) {
      try {
        const text = fs.readFileSync(fullPath, 'utf8');
        searchTexts.push(text);
      } catch {
        process.stderr.write(`飛ばしました: ${rel}\n`);
      }
    }
  }
}

function classifyAssets(assets, searchTexts) {
  for (const asset of assets) {
    if (searchTexts.some((text) => text.includes(asset.name))) {
      asset.status = '参照あり';
    } else if (
      asset.stem.length > 0 &&
      searchTexts.some((text) => text.includes(asset.stem))
    ) {
      asset.status = '名前の一部';
    } else {
      asset.status = '見つからない';
    }
  }
}

function buildReport(targetLabel, ignoreRaw, top, assets) {
  const totalBytes = assets.reduce((sum, a) => sum + a.size, 0);
  const lines = [];

  lines.push(
    `# 素材の重さ帳：${targetLabel}（素材 ${assets.length} 件、${formatKb(totalBytes)} KB）`
  );

  if (ignoreRaw.length > 0) {
    lines.push('');
    lines.push(`除外：${ignoreRaw.join('、')}`);
  }

  const bySize = [...assets].sort((a, b) => {
    if (b.size !== a.size) return b.size - a.size;
    return compareCodeOrder(a.rel, b.rel);
  });
  const topItems = bySize.slice(0, top);

  lines.push('');
  lines.push(`## 大きい順（上位 ${top} 件）`);
  lines.push('');
  if (topItems.length === 0) {
    lines.push('（なし）');
  } else {
    lines.push('| KB | 状態 | 道筋 |');
    lines.push('|---|---|---|');
    for (const item of topItems) {
      lines.push(`| ${formatKb(item.size)} | ${item.status} | ${item.rel} |`);
    }
  }

  const missing = assets
    .filter((a) => a.status === '見つからない')
    .sort((a, b) => compareCodeOrder(a.rel, b.rel));
  const missingBytes = missing.reduce((sum, a) => sum + a.size, 0);

  lines.push('');
  lines.push(`## 見つからない（${missing.length} 件、${formatKb(missingBytes)} KB）`);
  lines.push('');
  if (missing.length === 0) {
    lines.push('（なし）');
  } else {
    for (const item of missing) {
      lines.push(`- ${item.rel}（${formatKb(item.size)} KB）`);
    }
  }

  const partial = assets
    .filter((a) => a.status === '名前の一部')
    .sort((a, b) => compareCodeOrder(a.rel, b.rel));
  const partialBytes = partial.reduce((sum, a) => sum + a.size, 0);

  lines.push('');
  lines.push(`## 名前の一部（${partial.length} 件、${formatKb(partialBytes)} KB）`);
  lines.push('');
  if (partial.length === 0) {
    lines.push('（なし）');
  } else {
    for (const item of partial) {
      lines.push(`- ${item.rel}（${formatKb(item.size)} KB）`);
    }
  }

  lines.push('');
  lines.push(
    '見つからない素材も、プログラムで名前を組み立てて使っている場合があります。消す前に確かめてください。'
  );

  return `${lines.join('\n')}\n`;
}

function main() {
  const { target, top, ignoreRaw, outPath } = parseArgs(process.argv.slice(2));

  try {
    const stat = fs.statSync(target);
    if (!stat.isDirectory()) {
      fail(`読めません: ${target}`, 1);
    }
    fs.readdirSync(target);
  } catch {
    fail(`読めません: ${target}`, 1);
  }

  const isIgnored = createIgnoreMatcher(ignoreRaw);
  const assets = [];
  const searchTexts = [];
  walk(target, '', isIgnored, assets, searchTexts);

  classifyAssets(assets, searchTexts);

  const report = buildReport(target, ignoreRaw, top, assets);

  if (outPath !== null) {
    try {
      fs.writeFileSync(outPath, report, 'utf8');
    } catch {
      fail(`書けません: ${outPath}`, 1);
    }
  } else {
    process.stdout.write(report);
  }
}

main();

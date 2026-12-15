import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';

const USAGE =
  '使い方: node file_owners.mjs <発注書かフォルダー>... [--repo <フォルダー>] [--out <出力.md>]';
const TARGET_HEADINGS = ['納品ファイル', '納品物', '書き換えてよいファイル'];

function cmpCode(a, b) {
  return a < b ? -1 : a > b ? 1 : 0;
}

function fail(code, message) {
  process.stderr.write(`${message}\n`);
  process.exit(code);
}

function parseArgs(argv) {
  const inputs = [];
  let repo = null;
  let out = null;

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--repo') {
      if (i + 1 >= argv.length || argv[i + 1] === '') {
        fail(2, USAGE);
      }
      repo = argv[i + 1];
      i += 1;
    } else if (arg === '--out') {
      if (i + 1 >= argv.length || argv[i + 1] === '') {
        fail(2, USAGE);
      }
      out = argv[i + 1];
      i += 1;
    } else if (arg.startsWith('-')) {
      fail(2, USAGE);
    } else {
      inputs.push(arg);
    }
  }

  if (inputs.length === 0) {
    fail(2, USAGE);
  }

  return { inputs, repo, out };
}

function normalizeSlash(p) {
  return p.replace(/\\/g, '/');
}

function joinArgPath(dirArg, fileName) {
  const norm = normalizeSlash(dirArg);
  if (norm === '/') {
    return `/${fileName}`;
  }
  return `${norm.replace(/\/+$/, '')}/${fileName}`;
}

function canonicalKey(filePath) {
  try {
    return fs.realpathSync(filePath);
  } catch {
    return path.resolve(filePath);
  }
}

function extractPaths(content) {
  const lines = content.split(/\r?\n/);
  const found = new Set();
  let inCodeFence = false;
  let inTargetSection = false;

  for (const line of lines) {
    if (line.startsWith('```')) {
      inCodeFence = !inCodeFence;
      continue;
    }
    if (inCodeFence) {
      continue;
    }

    if (line.startsWith('## ')) {
      inTargetSection = TARGET_HEADINGS.some((kw) => line.includes(kw));
      continue;
    }

    if (!inTargetSection) {
      continue;
    }

    const re = /`([^`]+)`/g;
    let match;
    while ((match = re.exec(line)) !== null) {
      const raw = match[1];
      if (/\s/.test(raw)) continue;
      if (!raw.includes('/')) continue;
      const isDir = raw.endsWith('/');
      const lastSlash = raw.lastIndexOf('/');
      const hasDotAfterLastSlash = raw.indexOf('.', lastSlash + 1) !== -1;
      if (!isDir && !hasDotAfterLastSlash) continue;

      const normalized = raw.startsWith('./') ? raw.slice(2) : raw;
      if (normalized.length > 0) {
        found.add(normalized);
      }
    }
  }

  return Array.from(found).sort(cmpCode);
}

function collectOrders(inputs) {
  const seen = new Set();
  const orders = [];

  for (const inputArg of inputs) {
    let stat;
    try {
      stat = fs.statSync(inputArg);
    } catch {
      fail(1, `読めません: ${inputArg}`);
    }

    if (stat.isDirectory()) {
      let entries;
      try {
        entries = fs.readdirSync(inputArg, { withFileTypes: true });
      } catch {
        fail(1, `読めません: ${inputArg}`);
      }

      for (const entry of entries) {
        if (!entry.name.endsWith('.md')) continue;
        const fullPath = path.join(inputArg, entry.name);
        let entryStat;
        try {
          entryStat = fs.statSync(fullPath);
        } catch {
          process.stderr.write(`飛ばしました: ${fullPath}\n`);
          continue;
        }
        if (!entryStat.isFile()) continue;

        const key = canonicalKey(fullPath);
        if (seen.has(key)) continue;

        let content;
        try {
          content = fs.readFileSync(fullPath, 'utf8');
        } catch {
          process.stderr.write(`飛ばしました: ${fullPath}\n`);
          continue;
        }

        seen.add(key);
        orders.push({
          baseName: entry.name,
          argPath: joinArgPath(inputArg, entry.name),
          paths: extractPaths(content),
        });
      }
    } else if (stat.isFile()) {
      const key = canonicalKey(inputArg);
      if (seen.has(key)) continue;

      let content;
      try {
        content = fs.readFileSync(inputArg, 'utf8');
      } catch {
        fail(1, `読めません: ${inputArg}`);
      }

      seen.add(key);
      orders.push({
        baseName: path.basename(inputArg),
        argPath: normalizeSlash(inputArg),
        paths: extractPaths(content),
      });
    } else {
      fail(1, `読めません: ${inputArg}`);
    }
  }

  const nameCounts = new Map();
  for (const order of orders) {
    nameCounts.set(order.baseName, (nameCounts.get(order.baseName) ?? 0) + 1);
  }

  for (const order of orders) {
    order.displayName =
      nameCounts.get(order.baseName) > 1 ? order.argPath : order.baseName;
  }

  orders.sort((a, b) => cmpCode(a.displayName, b.displayName));
  return orders;
}

function isOverlap(x, y) {
  if (x === y) return true;
  if (x.endsWith('/') && y.startsWith(x)) return true;
  if (y.endsWith('/') && x.startsWith(y)) return true;
  return false;
}

function findOverlaps(orders) {
  const overlaps = [];
  for (let i = 0; i < orders.length; i += 1) {
    for (let j = i + 1; j < orders.length; j += 1) {
      const a = orders[i];
      const b = orders[j];
      for (const x of a.paths) {
        for (const y of b.paths) {
          if (isOverlap(x, y)) {
            overlaps.push({ a: a.displayName, b: b.displayName, x, y });
          }
        }
      }
    }
  }

  overlaps.sort(
    (p, q) =>
      cmpCode(p.a, q.a) ||
      cmpCode(p.b, q.b) ||
      cmpCode(p.x, q.x) ||
      cmpCode(p.y, q.y)
  );
  return overlaps;
}

function findExistingFiles(orders, repoDir) {
  const existing = [];
  for (const order of orders) {
    for (const relPath of order.paths) {
      if (relPath.endsWith('/')) continue;
      const fullPath = path.join(repoDir, ...relPath.split('/'));
      try {
        if (fs.statSync(fullPath).isFile()) {
          existing.push({ path: relPath, order: order.displayName });
        }
      } catch {
        // not present
      }
    }
  }

  existing.sort(
    (p, q) => cmpCode(p.path, q.path) || cmpCode(p.order, q.order)
  );
  return existing;
}

function formatReport(orders, overlaps, existing, hasRepo) {
  const lines = [];
  lines.push(`# 担当ファイルの照合（発注書 ${orders.length} 件）`);
  lines.push('');
  lines.push('## 納品先の数');
  lines.push('');
  lines.push('| 発注書 | 件数 |');
  lines.push('|---|---|');
  for (const order of orders) {
    lines.push(`| ${order.displayName} | ${order.paths.length} |`);
  }

  lines.push('');
  lines.push(`## 重なり（${overlaps.length} 件）`);
  lines.push('');
  if (overlaps.length === 0) {
    lines.push('（なし）');
  } else {
    for (const ov of overlaps) {
      lines.push(`- \`${ov.x}\`（${ov.a}）と \`${ov.y}\`（${ov.b}）`);
    }
  }

  if (hasRepo) {
    lines.push('');
    lines.push(`## すでにあるファイル（${existing.length} 件）`);
    lines.push('');
    if (existing.length === 0) {
      lines.push('（なし）');
    } else {
      for (const item of existing) {
        lines.push(`- \`${item.path}\`（${item.order}）`);
      }
    }
  }

  const emptyOrders = orders.filter((o) => o.paths.length === 0);
  if (emptyOrders.length > 0) {
    lines.push('');
    lines.push(`## 納品先が見つからない発注書（${emptyOrders.length} 件）`);
    lines.push('');
    for (const order of emptyOrders) {
      lines.push(`- ${order.displayName}`);
    }
  }

  return `${lines.join('\n')}\n`;
}

function main() {
  const { inputs, repo, out } = parseArgs(process.argv.slice(2));

  if (repo !== null) {
    let repoStat;
    try {
      repoStat = fs.statSync(repo);
      fs.accessSync(repo, fs.constants.R_OK);
    } catch {
      fail(1, `読めません: ${repo}`);
    }
    if (!repoStat.isDirectory()) {
      fail(1, `読めません: ${repo}`);
    }
  }

  const orders = collectOrders(inputs);
  const overlaps = findOverlaps(orders);
  const existing = repo !== null ? findExistingFiles(orders, repo) : [];
  const report = formatReport(orders, overlaps, existing, repo !== null);

  if (out !== null) {
    try {
      fs.writeFileSync(out, report, 'utf8');
    } catch {
      fail(1, `書けません: ${out}`);
    }
  } else {
    process.stdout.write(report);
  }
}

main();

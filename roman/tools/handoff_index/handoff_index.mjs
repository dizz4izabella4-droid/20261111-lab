import fs from 'node:fs';
import path from 'node:path';

const USAGE =
  '使い方: node handoff_index.mjs <入力.md> [--since YYYY-MM-DD] [--out <出力.md>]';
const SINCE_ERR = '--since は YYYY-MM-DD で指定してください';

const REVIEW_KEYWORDS = [
  '未確認',
  '確認していない',
  '未着手',
  '未着',
  '保留',
  '未決',
  '判断待ち',
];

const FILE_EXT_RE = /\.(?:js|mjs|json|md|css|html|py|webp|png|jpg|mp3|glb)$/;
const BACKTICK_TOKEN_RE = /`([^`\s]+)`/g;
const DATE_RE = /\d{4}-\d{2}-\d{2}/;
const BRANCH_RE = /ブランチ ([A-Za-z0-9._/-]+)/;

function fail(message, code) {
  process.stderr.write(`${message}\n`);
  process.exit(code);
}

function isValidDate(str) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(str);
  if (!m) return false;
  const year = Number(m[1]);
  const month = Number(m[2]);
  const day = Number(m[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) return false;
  const dt = new Date(0);
  dt.setUTCFullYear(year, month - 1, day);
  return (
    dt.getUTCFullYear() === year &&
    dt.getUTCMonth() === month - 1 &&
    dt.getUTCDate() === day
  );
}

function truncateCodePoints(str, maxLen) {
  const chars = Array.from(str);
  if (chars.length <= maxLen) return str;
  return `${chars.slice(0, maxLen).join('')}…`;
}

function extractStatus(title) {
  if (title.includes('未公開')) return '未公開';
  if (
    title.includes('公開済') ||
    title.includes('で公開') ||
    title.includes('main へ') ||
    title.includes('main に公開')
  ) {
    return '公開';
  }
  return '—';
}

function hasReviewKeyword(line) {
  return REVIEW_KEYWORDS.some((kw) => line.includes(kw));
}

function formatReviewLine(line) {
  let s = line.trimStart();
  s = s.replace(/^(?:- |\* |\d+\. )/, '');
  s = s.replace(/\*\*/g, '');
  return truncateCodePoints(s, 120);
}

function extractFiles(line) {
  const found = [];
  BACKTICK_TOKEN_RE.lastIndex = 0;
  let match;
  while ((match = BACKTICK_TOKEN_RE.exec(line)) !== null) {
    const token = match[1];
    if (token.includes('/') && FILE_EXT_RE.test(token)) {
      found.push(token);
    }
  }
  return found;
}

function parseArgs(argv) {
  let inputPath = null;
  let sinceDate = null;
  let outPath = null;

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--since') {
      if (i + 1 >= argv.length) fail(USAGE, 2);
      sinceDate = argv[++i];
    } else if (arg === '--out') {
      if (i + 1 >= argv.length) fail(USAGE, 2);
      outPath = argv[++i];
    } else if (arg.startsWith('-')) {
      fail(USAGE, 2);
    } else {
      if (inputPath !== null) fail(USAGE, 2);
      inputPath = arg;
    }
  }

  if (inputPath === null) fail(USAGE, 2);
  if (sinceDate !== null && !isValidDate(sinceDate)) fail(SINCE_ERR, 2);

  return { inputPath, sinceDate, outPath };
}

function main() {
  const { inputPath, sinceDate, outPath } = parseArgs(process.argv.slice(2));

  let raw;
  try {
    raw = fs.readFileSync(inputPath, 'utf8');
  } catch {
    fail(`読めません: ${inputPath}`, 1);
  }

  const normalized = raw.replace(/\r\n/g, '\n');
  const trimmed = normalized.endsWith('\n')
    ? normalized.slice(0, -1)
    : normalized;
  const lines = normalized.length === 0 ? [] : trimmed.split('\n');

  const sections = [];
  let currentSection = null;
  let nextSectionId = 1;
  let inCodeBlock = false;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const lineNo = i + 1;

    if (line.startsWith('```')) {
      inCodeBlock = !inCodeBlock;
      continue;
    }
    if (inCodeBlock) continue;

    if (line.startsWith('## ')) {
      const rawTitle = line.slice(3).trim();
      const title = truncateCodePoints(rawTitle, 60);
      const dateMatch = DATE_RE.exec(rawTitle);
      const date = dateMatch ? dateMatch[0] : '—';
      const status = extractStatus(rawTitle);
      const branchMatch = BRANCH_RE.exec(rawTitle);
      const branch = branchMatch ? branchMatch[1] : '—';

      currentSection = {
        id: nextSectionId++,
        line: lineNo,
        date,
        status,
        branch,
        title,
        reviews: [],
        files: new Set(),
      };
      sections.push(currentSection);

      for (const f of extractFiles(line)) {
        currentSection.files.add(f);
      }
      continue;
    }

    if (currentSection === null) {
      if (line.trim().length === 0) continue;
      currentSection = {
        id: 0,
        line: lineNo,
        date: '—',
        status: '—',
        branch: '—',
        title: '（前書き）',
        reviews: [],
        files: new Set(),
      };
      sections.push(currentSection);
    }

    if (hasReviewKeyword(line)) {
      currentSection.reviews.push({
        line: lineNo,
        text: formatReviewLine(line),
      });
    }

    for (const f of extractFiles(line)) {
      currentSection.files.add(f);
    }
  }

  const visibleSections =
    sinceDate === null
      ? sections
      : sections.filter(
          (s) => s.id !== 0 && s.date !== '—' && s.date >= sinceDate,
        );

  const out = [];
  const fileName = path.basename(inputPath);
  const sinceSuffix = sinceDate === null ? '' : `（${sinceDate} 以降）`;
  out.push(
    `# 索引：${fileName}（区画 ${visibleSections.length}、${lines.length} 行）${sinceSuffix}`,
  );
  out.push('');
  out.push('## 区画');
  out.push('');
  out.push('| # | 行 | 日付 | 状態 | ブランチ | 見出し |');
  out.push('|---|---|---|---|---|---|');
  for (const s of visibleSections) {
    const escapedTitle = s.title.replace(/\|/g, '\\|');
    out.push(
      `| ${s.id} | ${s.line} | ${s.date} | ${s.status} | ${s.branch} | ${escapedTitle} |`,
    );
  }

  const reviewSections = visibleSections.filter((s) => s.reviews.length > 0);
  const totalReviews = reviewSections.reduce(
    (sum, s) => sum + s.reviews.length,
    0,
  );
  out.push('');
  out.push(`## 要確認（${totalReviews} 件）`);
  out.push('');
  if (totalReviews === 0) {
    out.push('（なし）');
  } else {
    reviewSections.forEach((s, idx) => {
      if (idx > 0) out.push('');
      out.push(`### #${s.id} ${s.title}`);
      for (const r of s.reviews) {
        out.push(`- ${r.line}行：${r.text}`);
      }
    });
  }

  const fileMap = new Map();
  for (const s of visibleSections) {
    for (const f of s.files) {
      if (!fileMap.has(f)) fileMap.set(f, []);
      fileMap.get(f).push(s.id);
    }
  }
  const sortedFiles = Array.from(fileMap.keys()).sort((a, b) =>
    a < b ? -1 : a > b ? 1 : 0,
  );

  out.push('');
  out.push(`## ファイル（${sortedFiles.length} 件）`);
  out.push('');
  if (sortedFiles.length === 0) {
    out.push('（なし）');
  } else {
    for (const f of sortedFiles) {
      const ids = fileMap
        .get(f)
        .map((id) => `#${id}`)
        .join(', ');
      out.push(`- \`${f}\`：${ids}`);
    }
  }

  const output = `${out.join('\n')}\n`;

  if (outPath !== null) {
    try {
      fs.writeFileSync(outPath, output, 'utf8');
    } catch {
      fail(`書けません: ${outPath}`, 1);
    }
  } else {
    process.stdout.write(output);
  }
}

main();

#!/usr/bin/env node
import { readFileSync, writeFileSync } from 'node:fs';

const USAGE =
  '使い方: node order_board.mjs <記録.txt> [--stale 時間] [--out <出力.md>]';

const STATUS_ORDER = [
  '発注',
  '実装中',
  '回収',
  '検品',
  '合格',
  '組み込み',
  '公開',
  '差し戻し',
  '中止',
];

const STATUS_RANK = new Map([
  ['発注', 1],
  ['実装中', 2],
  ['回収', 3],
  ['検品', 4],
  ['合格', 5],
  ['組み込み', 6],
  ['公開', 7],
  ['差し戻し', 2],
  ['中止', 99],
]);

const HOUR_MS = 60 * 60 * 1000;

function fail(code, message) {
  process.stderr.write(`${message}\n`);
  process.exit(code);
}

function parseArgs(argv) {
  let inputPath = null;
  let staleRaw = null;
  let outPath = null;

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--stale') {
      if (i + 1 >= argv.length) {
        fail(2, USAGE);
      }
      staleRaw = argv[++i];
    } else if (arg === '--out') {
      if (i + 1 >= argv.length) {
        fail(2, USAGE);
      }
      outPath = argv[++i];
    } else if (arg.startsWith('-')) {
      fail(2, USAGE);
    } else {
      if (inputPath !== null) {
        fail(2, USAGE);
      }
      inputPath = arg;
    }
  }

  if (inputPath === null) {
    fail(2, USAGE);
  }

  let staleHours = 24;
  if (staleRaw !== null) {
    if (!/^\d+$/.test(staleRaw)) {
      fail(2, '--stale は1以上の整数で指定してください');
    }
    const parsed = Number(staleRaw);
    if (!Number.isSafeInteger(parsed) || parsed < 1) {
      fail(2, '--stale は1以上の整数で指定してください');
    }
    staleHours = parsed;
  }

  return { inputPath, staleHours, outPath };
}

function parseDateTime(dateStr, timeStr) {
  const dateMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr);
  const timeMatch = /^(\d{2}):(\d{2})$/.exec(timeStr);
  if (!dateMatch || !timeMatch) {
    return null;
  }

  const year = Number(dateMatch[1]);
  const month = Number(dateMatch[2]);
  const day = Number(dateMatch[3]);
  const hour = Number(timeMatch[1]);
  const minute = Number(timeMatch[2]);

  if (month < 1 || month > 12 || day < 1 || day > 31) {
    return null;
  }
  if (hour < 0 || hour > 23 || minute < 0 || minute > 59) {
    return null;
  }

  const d = new Date(0);
  d.setUTCFullYear(year, month - 1, day);
  d.setUTCHours(hour, minute, 0, 0);

  if (
    d.getUTCFullYear() !== year ||
    d.getUTCMonth() !== month - 1 ||
    d.getUTCDate() !== day
  ) {
    return null;
  }

  return d.getTime();
}

function buildBoard(text, staleHours) {
  const lines = text.split(/\r?\n/);
  const items = new Map();
  const warnings = [];

  let prevTimeMs = null;
  let latestTimeMs = null;
  let latestTimeStr = null;

  for (let i = 0; i < lines.length; i += 1) {
    const lineNo = i + 1;
    const trimmed = lines[i].trim();
    if (trimmed === '' || trimmed.startsWith('#')) {
      continue;
    }

    const match = /^(\S+)\s+(\S+)\s+(\S+)\s+(\S+)(?:\s+([\s\S]*))?$/.exec(trimmed);
    if (!match) {
      warnings.push(`${lineNo}行：形が違います（この行は使いません）`);
      continue;
    }

    const [, dateStr, timeStr, itemId, status, rawMemo] = match;
    const timeMs = parseDateTime(dateStr, timeStr);
    if (timeMs === null) {
      warnings.push(`${lineNo}行：形が違います（この行は使いません）`);
      continue;
    }

    const dateTimeStr = `${dateStr} ${timeStr}`;
    const memo = rawMemo ? rawMemo.trim() : '';
    const isKnownStatus = STATUS_RANK.has(status);

    if (!isKnownStatus) {
      warnings.push(`${lineNo}行：知らない状態「${status}」です（この行は使いません）`);
    }

    if (prevTimeMs !== null && timeMs < prevTimeMs) {
      warnings.push(`${lineNo}行：時刻が前の行より早くなっています`);
    }
    prevTimeMs = timeMs;

    if (latestTimeMs === null || timeMs > latestTimeMs) {
      latestTimeMs = timeMs;
      latestTimeStr = dateTimeStr;
    }

    if (!isKnownStatus) {
      continue;
    }

    const existing = items.get(itemId);
    if (!existing) {
      if (status !== '発注') {
        warnings.push(`${lineNo}行：${itemId} の最初の記録が 発注 ではありません`);
      }
      items.set(itemId, {
        id: itemId,
        name: status === '発注' && memo !== '' ? memo : null,
        hasOrderLine: status === '発注',
        status,
        lastTimeStr: dateTimeStr,
        lastTimeMs: timeMs,
      });
    } else {
      const currentRank = STATUS_RANK.get(existing.status);
      const nextRank = STATUS_RANK.get(status);
      if (status !== '差し戻し' && status !== '中止' && nextRank < currentRank) {
        warnings.push(
          `${lineNo}行：${itemId} が ${existing.status} から ${status} に戻っています`
        );
      }
      if (status === '発注' && !existing.hasOrderLine) {
        existing.hasOrderLine = true;
        if (memo !== '') {
          existing.name = memo;
        }
      }
      existing.status = status;
      existing.lastTimeStr = dateTimeStr;
      existing.lastTimeMs = timeMs;
    }
  }

  const out = [];
  const lastRecord = items.size === 0 ? '—' : latestTimeStr;
  out.push(`# 発注の台帳（${items.size} 件、最後の記録 ${lastRecord}）`);
  out.push('');
  out.push('## いまの状態');
  out.push('');
  out.push('| 件 | 名前 | 状態 | 最後の変化 |');
  out.push('|---|---|---|---|');

  const statusCounts = new Map();
  const staleItems = [];
  const staleThresholdMs = staleHours * HOUR_MS;

  for (const item of items.values()) {
    const displayName = item.name ?? '—';
    out.push(`| ${item.id} | ${displayName} | ${item.status} | ${item.lastTimeStr} |`);
    statusCounts.set(item.status, (statusCounts.get(item.status) ?? 0) + 1);

    if (
      (item.status === '回収' || item.status === '検品') &&
      latestTimeMs - item.lastTimeMs >= staleThresholdMs
    ) {
      const elapsedHours = Math.floor((latestTimeMs - item.lastTimeMs) / HOUR_MS);
      staleItems.push(`- ${item.id} ${displayName}：${item.status}のまま ${elapsedHours} 時間`);
    }
  }

  out.push('');
  out.push('## 状態ごとの数');
  out.push('');

  const countParts = [];
  for (const st of STATUS_ORDER) {
    const count = statusCounts.get(st) ?? 0;
    if (count >= 1) {
      countParts.push(`${st} ${count}`);
    }
  }
  out.push(countParts.length > 0 ? `- ${countParts.join('、')}` : '（なし）');

  out.push('');
  out.push(`## 止まっている件（${staleHours} 時間以上、回収か検品のまま）（${staleItems.length} 件）`);
  out.push('');
  if (staleItems.length > 0) {
    out.push(...staleItems);
  } else {
    out.push('（なし）');
  }

  out.push('');
  out.push(`## 注意（${warnings.length} 件）`);
  out.push('');
  if (warnings.length > 0) {
    for (const warning of warnings) {
      out.push(`- ${warning}`);
    }
  } else {
    out.push('（なし）');
  }

  return `${out.join('\n')}\n`;
}

function main() {
  const { inputPath, staleHours, outPath } = parseArgs(process.argv.slice(2));

  let inputText;
  try {
    inputText = readFileSync(inputPath, 'utf8');
  } catch {
    fail(1, `読めません: ${inputPath}`);
  }

  const outputText = buildBoard(inputText, staleHours);

  if (outPath !== null) {
    try {
      writeFileSync(outPath, outputText, 'utf8');
    } catch {
      fail(1, `書けません: ${outPath}`);
    }
  } else {
    process.stdout.write(outputText);
  }
}

main();

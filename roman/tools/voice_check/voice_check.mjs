import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';

const USAGE = '使い方: node voice_check.mjs <設定.json> [--out <出力.md>]';
const AUDIO_EXTS = new Set(['.mp3', '.wav', '.ogg', '.m4a']);

function isPlainObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function parseArgs(argv) {
  let configPath = null;
  let outPath = null;

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--out') {
      if (outPath !== null || i + 1 >= argv.length || argv[i + 1] === '') {
        return null;
      }
      outPath = argv[++i];
    } else if (arg.startsWith('-')) {
      return null;
    } else {
      if (configPath !== null) {
        return null;
      }
      configPath = arg;
    }
  }

  if (configPath === null) {
    return null;
  }

  return { configPath, outPath };
}

function validateConfig(config) {
  if (!isPlainObject(config)) {
    return 'sources';
  }
  if (!Array.isArray(config.sources) || config.sources.length === 0) {
    return 'sources';
  }

  for (let i = 0; i < config.sources.length; i++) {
    const src = config.sources[i];
    if (!isPlainObject(src)) {
      return `sources[${i}]`;
    }
    if (typeof src.json !== 'string' || src.json.length === 0) {
      return `sources[${i}].json`;
    }
    if (typeof src.audio !== 'string' || src.audio.length === 0) {
      return `sources[${i}].audio`;
    }
    if (typeof src.when !== 'string' || src.when.length === 0) {
      return `sources[${i}].when`;
    }
    if (
      src.fileField !== undefined &&
      (typeof src.fileField !== 'string' || src.fileField.length === 0)
    ) {
      return `sources[${i}].fileField`;
    }
  }

  if (config.audioDirs !== undefined) {
    if (!Array.isArray(config.audioDirs)) {
      return 'audioDirs';
    }
    for (let i = 0; i < config.audioDirs.length; i++) {
      if (typeof config.audioDirs[i] !== 'string' || config.audioDirs[i].length === 0) {
        return `audioDirs[${i}]`;
      }
    }
  }

  return null;
}

function normalizeRelPath(relPath) {
  return relPath.replace(/\\/g, '/').replace(/^(\.\/)+/, '');
}

function isVoiced(value) {
  if (value === true) return true;
  if (typeof value === 'number' && value !== 0 && !Number.isNaN(value)) return true;
  if (typeof value === 'string' && value.length > 0) return true;
  return false;
}

function fileExists(fullPath) {
  try {
    return fs.statSync(fullPath).isFile();
  } catch {
    return false;
  }
}

function collectLines(node, whenKey, location, results) {
  if (Array.isArray(node)) {
    for (let i = 0; i < node.length; i++) {
      collectLines(node[i], whenKey, `${location}[${i}]`, results);
    }
    return;
  }

  if (isPlainObject(node)) {
    if (Object.hasOwn(node, whenKey)) {
      results.push({ line: node, location });
      return;
    }
    for (const key of Object.keys(node)) {
      const nextLoc = location === '' ? key : `${location}.${key}`;
      collectLines(node[key], whenKey, nextLoc, results);
    }
  }
}

function resolveAudioPath(line, audioTemplate, fileField) {
  if (
    fileField !== undefined &&
    Object.hasOwn(line, fileField) &&
    typeof line[fileField] === 'string' &&
    line[fileField].length > 0
  ) {
    return { path: normalizeRelPath(line[fileField]), missing: [] };
  }

  const missing = [];
  const replaced = audioTemplate.replace(/\{([^{}]+)\}/g, (_match, name) => {
    if (Object.hasOwn(line, name)) {
      const val = line[name];
      if (typeof val === 'string') {
        return val;
      }
      if (typeof val === 'number' && !Number.isNaN(val)) {
        return String(val);
      }
    }
    if (!missing.includes(name)) {
      missing.push(name);
    }
    return '';
  });

  if (missing.length > 0) {
    return { path: null, missing };
  }

  return { path: normalizeRelPath(replaced), missing: [] };
}

function walkAudioDir(currentFullDir, baseConfigDir, foundSet) {
  const entries = fs.readdirSync(currentFullDir, { withFileTypes: true });
  for (const entry of entries) {
    if (entry.isDirectory()) {
      if (entry.name.startsWith('.')) {
        continue;
      }
      walkAudioDir(path.join(currentFullDir, entry.name), baseConfigDir, foundSet);
    } else if (entry.isFile()) {
      const ext = path.extname(entry.name).toLowerCase();
      if (AUDIO_EXTS.has(ext)) {
        const fullFile = path.join(currentFullDir, entry.name);
        const rel = normalizeRelPath(
          path.relative(baseConfigDir, fullFile).split(path.sep).join('/')
        );
        foundSet.add(rel);
      }
    }
  }
}

function main() {
  const parsed = parseArgs(process.argv.slice(2));
  if (parsed === null) {
    process.stderr.write(`${USAGE}\n`);
    process.exit(2);
  }

  const { configPath, outPath } = parsed;

  let config;
  try {
    const raw = fs.readFileSync(configPath, 'utf8');
    config = JSON.parse(raw);
  } catch {
    process.stderr.write(`設定が読めません: ${configPath}\n`);
    process.exit(1);
  }

  const invalidAt = validateConfig(config);
  if (invalidAt !== null) {
    process.stderr.write(`設定の形が違います: ${invalidAt}\n`);
    process.exit(1);
  }

  const configDir = path.dirname(path.resolve(configPath));
  const tableRows = [];
  const missingFiles = [];
  const missingFields = [];
  const unreadableSources = [];
  const usedAudioPaths = new Set();

  for (const src of config.sources) {
    const jsonRel = normalizeRelPath(src.json);
    const jsonFull = path.resolve(configDir, jsonRel);

    let data;
    try {
      const raw = fs.readFileSync(jsonFull, 'utf8');
      data = JSON.parse(raw);
    } catch {
      unreadableSources.push(src.json);
      continue;
    }

    const lines = [];
    collectLines(data, src.when, '', lines);

    let voicedCount = 0;
    let foundCount = 0;
    let missingFileCount = 0;
    let missingFieldCount = 0;

    for (const { line, location } of lines) {
      if (!isVoiced(line[src.when])) {
        continue;
      }
      voicedCount++;

      const resolved = resolveAudioPath(line, src.audio, src.fileField);
      if (resolved.missing.length > 0) {
        missingFieldCount++;
        missingFields.push({
          sourceJson: src.json,
          location,
          missing: resolved.missing,
        });
        continue;
      }

      usedAudioPaths.add(resolved.path);
      const audioFull = path.resolve(configDir, resolved.path);
      if (fileExists(audioFull)) {
        foundCount++;
      } else {
        missingFileCount++;
        missingFiles.push({
          path: resolved.path,
          sourceJson: src.json,
          location,
        });
      }
    }

    tableRows.push({
      json: src.json,
      voiced: voicedCount,
      found: foundCount,
      missingFile: missingFileCount,
      missingField: missingFieldCount,
    });
  }

  const audioDirs = config.audioDirs ?? [];
  const existingAudioFiles = new Set();

  for (const dirRel of audioDirs) {
    const normalizedDir = normalizeRelPath(dirRel);
    const fullDir = path.resolve(configDir, normalizedDir);
    let stat;
    try {
      stat = fs.statSync(fullDir);
    } catch {
      process.stderr.write(`飛ばしました: ${dirRel}\n`);
      continue;
    }
    if (!stat.isDirectory()) {
      process.stderr.write(`飛ばしました: ${dirRel}\n`);
      continue;
    }
    walkAudioDir(fullDir, configDir, existingAudioFiles);
  }

  const unusedAudio = [...existingAudioFiles]
    .filter((p) => !usedAudioPaths.has(p))
    .sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));

  const out = [];
  out.push(`# 台詞と音声の照合（台本 ${tableRows.length} 件）`);
  out.push('');
  out.push('## 台本ごとの数');
  out.push('');
  if (tableRows.length === 0) {
    out.push('（なし）');
  } else {
    out.push('| 台本 | 声あり | 見つかる | 見つからない | 項目不足 |');
    out.push('|---|---|---|---|---|');
    for (const row of tableRows) {
      out.push(
        `| ${row.json} | ${row.voiced} | ${row.found} | ${row.missingFile} | ${row.missingField} |`
      );
    }
  }

  out.push('');
  out.push(`## 音声が見つからない（${missingFiles.length} 件）`);
  out.push('');
  if (missingFiles.length === 0) {
    out.push('（なし）');
  } else {
    for (const item of missingFiles) {
      out.push(`- \`${item.path}\`（${item.sourceJson} の ${item.location}）`);
    }
  }

  out.push('');
  out.push(`## 項目不足（${missingFields.length} 件）`);
  out.push('');
  if (missingFields.length === 0) {
    out.push('（なし）');
  } else {
    for (const item of missingFields) {
      out.push(
        `- ${item.sourceJson} の ${item.location}：${item.missing.join('、')} がありません`
      );
    }
  }

  out.push('');
  out.push(`## どの台詞からも使われていない音声（${unusedAudio.length} 件）`);
  out.push('');
  if (unusedAudio.length === 0) {
    out.push('（なし）');
  } else {
    for (const p of unusedAudio) {
      out.push(`- \`${p}\``);
    }
  }

  if (unreadableSources.length > 0) {
    out.push('');
    out.push(`## 読めなかった台本（${unreadableSources.length} 件）`);
    out.push('');
    for (const p of unreadableSources) {
      out.push(`- ${p}`);
    }
  }

  const report = `${out.join('\n')}\n`;

  if (outPath !== null) {
    try {
      fs.writeFileSync(outPath, report, 'utf8');
    } catch {
      process.stderr.write(`書けません: ${outPath}\n`);
      process.exit(1);
    }
  } else {
    process.stdout.write(report);
  }
}

main();

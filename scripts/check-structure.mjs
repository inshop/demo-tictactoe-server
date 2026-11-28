import { readdirSync } from 'node:fs';
import { basename, join } from 'node:path';

const SOURCE_ROOT = 'src';
const MAX_FILES_PER_FOLDER = 12;
const MIN_FILES_PER_SUBFOLDER = 3;
const GRAB_BAG_NAMES = ['utils', 'helpers', 'misc', 'common'];

const isProductFile = (name) =>
  name.endsWith('.ts') &&
  !name.endsWith('.spec.ts') &&
  !name.endsWith('.e2e-spec.ts');

function countProductFiles(folder) {
  let total = 0;
  for (const entry of readdirSync(folder, { withFileTypes: true })) {
    if (entry.isDirectory()) {
      total += countProductFiles(join(folder, entry.name));
    } else if (isProductFile(entry.name)) {
      total += 1;
    }
  }
  return total;
}

function checkFolder(folder, isRoot) {
  const entries = readdirSync(folder, { withFileTypes: true });
  const files = entries.filter((e) => e.isFile() && isProductFile(e.name));
  const name = basename(folder);
  const violations = [];

  if (files.length > MAX_FILES_PER_FOLDER) {
    violations.push(
      `${folder}: ${files.length} product files, at most ${MAX_FILES_PER_FOLDER}`,
    );
  }
  if (!isRoot && countProductFiles(folder) < MIN_FILES_PER_SUBFOLDER) {
    violations.push(
      `${folder}: fewer than ${MIN_FILES_PER_SUBFOLDER} product files`,
    );
  }
  if (!isRoot && GRAB_BAG_NAMES.includes(name)) {
    violations.push(`${folder}: grab-bag folder name "${name}"`);
  }
  for (const file of files) {
    if (file.name.split('.')[0] === name) {
      violations.push(`${join(folder, file.name)}: file repeats folder name`);
    }
  }
  for (const entry of entries.filter((e) => e.isDirectory())) {
    violations.push(...checkFolder(join(folder, entry.name), false));
  }
  return violations;
}

const violations = checkFolder(SOURCE_ROOT, true);
for (const violation of violations) {
  console.log(violation);
}
process.exit(violations.length > 0 ? 1 : 0);

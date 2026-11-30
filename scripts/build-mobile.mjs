import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const apiDir = path.join(root, 'src', 'app', 'api');
const backupDir = path.join(root, '.api-export-backup');

function moveDir(src, dest) {
  if (fs.existsSync(dest)) {
    fs.rmSync(dest, { recursive: true, force: true });
  }
  fs.cpSync(src, dest, { recursive: true });
  fs.rmSync(src, { recursive: true, force: true });
}

let movedApi = false;

try {
  if (fs.existsSync(apiDir)) {
    moveDir(apiDir, backupDir);
    movedApi = true;
  }

  execSync('npx next build', {
    cwd: root,
    stdio: 'inherit',
    env: { ...process.env, STATIC_EXPORT: '1' },
  });

  execSync('npx cap sync android', {
    cwd: root,
    stdio: 'inherit',
  });
} finally {
  if (movedApi && fs.existsSync(backupDir)) {
    moveDir(backupDir, apiDir);
  }
}

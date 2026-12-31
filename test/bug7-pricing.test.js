// Phiếu báo lỗi #7: đơn đúng 5kg hiển thị tạm tính giảm giá nhưng lưu vào phiếu lại không giảm.
// Bảng giá: "Từ 5 kg được giảm 10%" (docs/bug-ticket.md) nghĩa là 5kg trở lên, tức weight >= 5.
import {test, before, after} from 'node:test';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {mkdtempSync, rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const PORT = 4399;
const dbDir = mkdtempSync(join(tmpdir(), 'laundry-test-'));
const dbPath = join(dbDir, 'test-shop.db');

let child;

async function waitForServer() {
  for (let i = 0; i < 50; i++) {
    try {
      await fetch(`http://localhost:${PORT}/api/orders`);
      return;
    } catch {
      await new Promise((r) => setTimeout(r, 100));
    }
  }
  throw new Error('server khong khoi dong duoc trong 5s');
}

before(async () => {
  child = spawn(process.execPath, ['server.js'], {
    cwd: root,
    env: {...process.env, PORT: String(PORT), DB_PATH: dbPath},
    stdio: 'ignore',
  });
  await waitForServer();
});

after(async () => {
  await new Promise((resolve) => {
    child.once('exit', resolve);
    child.kill();
  });
  rmSync(dbDir, {recursive: true, force: true, maxRetries: 5, retryDelay: 100});
});

test('don dung 5kg giat say duoc giam 10% ca tren man hinh lan khi luu (bug #7)', async () => {
  const res = await fetch(`http://localhost:${PORT}/api/orders`, {
    method: 'POST',
    body: JSON.stringify({customer: 'Chị Hạnh', phone: '0901000444', service: 'wash_dry', weight: 5}),
  });
  const order = await res.json();
  assert.equal(res.status, 201);
  // 20.000/kg * 5kg = 100.000, giam 10% (tu 5kg) = 90.000
  assert.equal(order.total, 90000, `5kg giat say phai la 90.000 (giam 10% tu 5kg), server tra ve ${order.total}`);
});

test('don 4kg giat say chua du 5kg thi khong duoc giam', async () => {
  const res = await fetch(`http://localhost:${PORT}/api/orders`, {
    method: 'POST',
    body: JSON.stringify({customer: 'Khach 4kg', phone: '0901000555', service: 'wash_dry', weight: 4}),
  });
  const order = await res.json();
  assert.equal(order.total, 80000);
});

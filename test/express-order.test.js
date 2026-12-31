// change-request.md: "Giặt gấp" - tính thêm 30% sau khi đã giảm giá, hẹn trả trong ngày,
// giữ nguyên giá các phiếu cũ (không coi là gấp).
import {test, before, after} from 'node:test';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {mkdtempSync, rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const PORT = 4398;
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

test('3kg giat say gap = 78.000 (vi du trong change-request.md)', async () => {
  const res = await fetch(`http://localhost:${PORT}/api/orders`, {
    method: 'POST',
    body: JSON.stringify({customer: 'Khach gap 3kg', phone: '0901000001', service: 'wash_dry', weight: 3, express: true}),
  });
  const order = await res.json();
  assert.equal(order.total, 78000);
  assert.equal(order.express, true);
  assert.equal(order.pickupDate, order.receivedDate, 'phieu gap phai hen tra trong ngay');
});

test('5kg giat say gap = 117.000 (giam gia truoc, cong 30% sau)', async () => {
  const res = await fetch(`http://localhost:${PORT}/api/orders`, {
    method: 'POST',
    body: JSON.stringify({customer: 'Khach gap 5kg', phone: '0901000002', service: 'wash_dry', weight: 5, express: true}),
  });
  const order = await res.json();
  assert.equal(order.total, 117000);
});

test('bo trong express thi coi la phieu thuong, hen tra sau 2 ngay', async () => {
  const res = await fetch(`http://localhost:${PORT}/api/orders`, {
    method: 'POST',
    body: JSON.stringify({customer: 'Khach thuong', phone: '0901000003', service: 'wash_dry', weight: 3}),
  });
  const order = await res.json();
  assert.equal(order.total, 60000);
  assert.equal(order.express, false);
  assert.notEqual(order.pickupDate, order.receivedDate);
});

test('phieu cu (du lieu mau co san) giu nguyen gia, khong tu nhien thanh gap', async () => {
  const res = await fetch(`http://localhost:${PORT}/api/orders`);
  const orders = await res.json();
  const hanh = orders.find((o) => o.customer === 'Chị Hạnh');
  assert.ok(hanh, 'phieu mau Chi Hanh phai con');
  assert.equal(hanh.express, false);
  assert.equal(hanh.total, 100000, 'phieu mau co san giu nguyen gia cu, khong tinh lai');
});

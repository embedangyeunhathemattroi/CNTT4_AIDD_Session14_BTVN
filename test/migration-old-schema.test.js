// Review doc lap (sau khi lam xong bug fix + feature) chi ra: cac test khac deu tao
// DB rong tu dau nen CREATE TABLE va ALTER TABLE chay cung luc, chua tung kiem tra
// that su mot DB co san theo schema CU (chua co cot express) khi nang cap len co bi
// mat/doi du lieu khong. Test nay dung lai dung tinh huong do.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {mkdtempSync, rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {DatabaseSync} from 'node:sqlite';

const root = fileURLToPath(new URL('..', import.meta.url));
const PORT = 4397;

test('khoi dong server moi (co tinh nang giat gap) tren DB theo schema cu khong lam mat hay doi phieu da co', async () => {
  const dbDir = mkdtempSync(join(tmpdir(), 'laundry-migration-'));
  const dbPath = join(dbDir, 'old-shop.db');

  const seed = new DatabaseSync(dbPath);
  seed.exec(`CREATE TABLE orders (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    customer TEXT, phone TEXT, service TEXT, weight REAL, total INTEGER,
    status TEXT, received_date TEXT, pickup_date TEXT, delivered_date TEXT
  )`);
  seed.prepare('INSERT INTO orders (customer,phone,service,weight,total,status,received_date,pickup_date,delivered_date) VALUES (?,?,?,?,?,?,?,?,?)')
    .run('Khach DB cu', '0901000666', 'wash_iron', 4, 123456, 'ready', '2026-01-01', '2026-01-03', null);
  seed.close();

  const child = spawn(process.execPath, ['server.js'], {
    cwd: root,
    env: {...process.env, PORT: String(PORT), DB_PATH: dbPath},
    stdio: 'ignore',
  });

  try {
    for (let i = 0; i < 50; i++) {
      try {
        await fetch(`http://localhost:${PORT}/api/orders`);
        break;
      } catch {
        await new Promise((r) => setTimeout(r, 100));
      }
    }
    const res = await fetch(`http://localhost:${PORT}/api/orders`);
    const orders = await res.json();
    assert.equal(orders.length, 1, 'khong duoc tu sinh them hay lam mat phieu nao');
    assert.equal(orders[0].customer, 'Khach DB cu');
    assert.equal(orders[0].total, 123456, 'gia phieu cu phai giu nguyen y het, server khong duoc tinh lai');
    assert.equal(orders[0].status, 'ready');
    assert.equal(orders[0].express, false, 'phieu tao truoc khi co cot express phai mac dinh la khong gap');
  } finally {
    await new Promise((resolve) => {
      child.once('exit', resolve);
      child.kill();
    });
    rmSync(dbDir, {recursive: true, force: true, maxRetries: 5, retryDelay: 100});
  }
});

# Tài liệu bàn giao: Giặt Là Cô Ba

Người bàn giao: Phạm Ngọc Linh                     Ngày: 2026-12-31

## App làm gì

Web ghi phiếu giặt cho tiệm Giặt Là Cô Ba. Gồm 2 phần:

- **Giao diện (React, `src/App.jsx`)**: form nhập phiếu (tên khách, số điện thoại, dịch vụ, số kg), hiện tạm tính ngay khi gõ, danh sách phiếu có lọc theo tên/số điện thoại và trạng thái, nút chuyển trạng thái từng phiếu, dòng báo cáo doanh thu trong ngày.
- **Máy chủ (Node, `server.js`)**: một file HTTP server thuần (không dùng Express), tự phục vụ file tĩnh trong `dist/` (sau khi `npm run build`) và lộ 4 API dưới `/api/*`. Dữ liệu lưu trong SQLite qua `node:sqlite` (built-in từ Node 22), file mặc định `shop.db` cạnh `server.js`.

API hiện có (giữ nguyên, không đổi đường dẫn/tên trường):

| Route | Việc gì |
|---|---|
| `GET /api/orders?q=&status=` | Danh sách phiếu, lọc theo tên/sđt (`q`) và trạng thái (`status`) |
| `POST /api/orders` | Tạo phiếu mới: `customer`, `phone`, `service`, `weight` |
| `POST /api/orders/:id/status` | Chuyển trạng thái phiếu (`status`) |
| `GET /api/report?date=` | Tổng số phiếu + doanh thu đã trả trong ngày (`date`, mặc định hôm nay) |

## Cách chạy và kiểm

```
npm install
npm run build     # build React bằng Vite ra thư mục dist/
npm start          # chạy server.js, phục vụ cả API lẫn dist/
```

Mặc định mở `http://localhost:4310` (đổi bằng biến môi trường `PORT`). Dữ liệu mặc định ở `./shop.db` cạnh `server.js` (đổi bằng biến môi trường `DB_PATH`). Cần Node ≥ 22.13 vì dùng `node:sqlite` built-in (xác nhận máy đang dùng Node v22.18.0, `package.json` có khai `"engines": {"node": ">=22.13.0"}`).

Muốn phát triển giao diện có hot-reload: `npm run dev` (Vite, cổng 4311, có proxy `/api` sang `localhost:4310` — xem `vite.config.js`), cần chạy song song `npm start` để có API.

Kiểm test: `npm test` (dùng `node --test` built-in, không cần cài thêm gói).

## Sơ đồ

### Kiến trúc

```mermaid
flowchart LR
  UI["Giao diện React\nsrc/App.jsx"]
  API["server.js\nhttp server thuần, route /api/*"]
  Static["server.js\nphục vụ file tĩnh trong dist/"]
  DB[("SQLite shop.db\nnode:sqlite DatabaseSync")]

  UI -- "fetch /api/orders (GET, POST)\nfetch /api/orders/:id/status (POST)\nfetch /api/report (GET)" --> API
  API -- "SELECT / INSERT / UPDATE" --> DB
  UI -- "tải index.html, *.js, *.css" --> Static
```

### Vòng đời một phiếu giặt

```mermaid
stateDiagram-v2
  [*] --> received: POST /api/orders (nhân viên nhập phiếu)
  received --> washing: POST /api/orders/:id/status {status: washing}
  received --> cancelled: POST /api/orders/:id/status {status: cancelled}
  washing --> ready: POST /api/orders/:id/status {status: ready}
  ready --> delivered: POST /api/orders/:id/status {status: delivered}
  delivered --> [*]
  cancelled --> [*]
```

Luật chuyển trạng thái nằm trong `server.js` dòng 92-105: chỉ cho đi đúng 1 bước tới (vd `received` không được nhảy thẳng sang `delivered`), các bước khác bị chặn và trả mã `409`.

Ba điều agent giải thích mà tôi đã tự đối chiếu:

| Điều agent nói | Tôi kiểm bằng cách | Đúng hay sai |
|---|---|---|
| Dữ liệu lưu trong SQLite file `shop.db`, không phải `data.json` | Đọc `server.js:10`; chạy `npm start`, thấy file `shop.db` được tạo; `GET /api/orders` trả đúng 4 phiếu mẫu khớp các dòng seed ở `server.js:26-29` | Đúng |
| Cổng mặc định là `4310`, đổi được bằng biến môi trường `PORT` | Đọc `server.js:9`; chạy `npm start` thấy log "Dang chay o http://localhost:4310"; mở `localhost:3000` bị từ chối kết nối (`curl` trả `000`), mở `localhost:4310` ra đúng giao diện | Đúng |
| Phiếu có 5 trạng thái (`received, washing, ready, delivered, cancelled`), đi đúng 1 bước mỗi lần, không nhảy cóc | Tạo 1 phiếu thật qua API, thử chuyển thẳng `received → delivered` bị `409`; chuyển lần lượt `received → washing → ready → delivered` đều `200`, khớp `server.js:92-105` và `NEXT` trong `App.jsx:5` | Đúng |
| Giảm giá 10% áp dụng từ 5kg trở lên (`weight >= 5`), không phải từ 10kg | Đọc `server.js:59` (lúc chưa sửa là `weight > 5`, lệch với preview `App.jsx:28` dùng `weight >= 5`) → đây chính là nguyên nhân phiếu lỗi #7, xem chi tiết bên dưới | Đúng (và phát hiện ra đây là nguồn gốc bug #7) |
| Chức năng xuất CSV cuối tháng còn hoạt động | Gọi `GET /api/export` → trả `404 Không tìm thấy`; đọc `server.js:115-117` thấy đoạn code xuất CSV đã bị **comment lại** với ghi chú "xuat csv - bo roi" | Sai — README cũ nói còn, thực tế đã bị gỡ |

## README cũ sai ở đâu

README gốc (trước khi sửa) mô tả sai so với app đang chạy ở các điểm:

1. **Lệnh chạy sai**: README ghi `npm run server`, nhưng `package.json` không có script tên `server` — script đúng là `npm start` (chạy `node server.js`, xem `package.json:6`).
2. **Cổng sai**: README ghi mở `http://localhost:3000`, nhưng server mặc định chạy ở cổng `4310` (`server.js:9`, đổi được bằng biến môi trường `PORT`).
3. **Ngưỡng giảm giá sai**: README ghi "Giảm 10% cho đơn từ 10 kg", nhưng bảng giá thực tế (và code) là **từ 5 kg** (`server.js:59`, `App.jsx:28`, khớp bảng giá dán ở quầy trong `docs/bug-ticket.md`).
4. **Thiếu trạng thái**: README ghi 3 trạng thái "đang nhận -> đang giặt -> đã trả", thực tế có 5 trạng thái: `received (Mới nhận) → washing (Đang giặt) → ready (Chờ trả) → delivered (Đã trả)`, cộng thêm `cancelled (Đã huỷ)` từ trạng thái `received` (`server.js:92-105`, `App.jsx:4`).
5. **Xuất CSV không còn hoạt động**: README ghi "Xuất file CSV doanh thu cuối tháng" là một chức năng, nhưng code đã gỡ bỏ (`server.js:115-117`, bị comment với ghi chú "bo roi" — bỏ rồi). Gọi `/api/export` trả `404`.
6. **Nơi lưu dữ liệu sai**: README ghi "Lưu trong file `data.json`", thực tế lưu trong SQLite `shop.db` (`server.js:10`), không có `data.json` nào trong repo.
7. **Thiếu thông tin biến môi trường**: README không nhắc tới `PORT` và `DB_PATH`, là 2 biến môi trường thực tế server có hỗ trợ (`server.js:9-10`).
8. **Thiếu bước build**: README không nhắc `npm run build` (Vite) — thiếu bước này thì `npm start` chỉ trả về trang báo "Chưa có giao diện. Chạy npm run build trước." (`server.js:127`).

README đã được cập nhật lại cho đúng (xem `README.md` ở thư mục gốc).

## Phiếu lỗi #7

- **Cách tái hiện**: Nhập phiếu 5kg Giặt sấy. Màn hình báo tạm tính 90.000, nhưng bấm "Lưu phiếu" thì phiếu lưu lại ghi 100.000. Ảnh chụp: `docs/evidence/bug7-1-preview-before-save.png` (tạm tính 90.000) và `docs/evidence/bug7-2-saved-order.png` (đã lưu 100.000).
- **Nguyên nhân (lời của tôi)**: Có 2 nơi tính tiền độc lập và không khớp nhau. `src/App.jsx:28` (tạm tính trên màn hình) dùng điều kiện `w >= 5` để áp giảm giá, còn `server.js:59` (tính tiền thật khi lưu) dùng điều kiện `weight > 5`. Với đơn đúng 5kg: điều kiện client đúng (5 >= 5 → giảm giá), điều kiện server sai (5 > 5 là false → không giảm). Vì vậy đơn 5kg hiển thị đúng nhưng lưu sai. Đây là lỗi lệch logic giữa 2 bản copy của cùng một công thức (file `server.js` có ghi chú "sua gia thi nho sua ca ben App.jsx" — đúng là quên sửa đồng bộ).
- **Đã sửa gì**: Đổi `server.js:59` từ `if (weight > 5)` thành `if (weight >= 5)`. Chỉ 1 dòng, không đụng `App.jsx` (nó đã đúng từ đầu), không sửa file test.
- **Test đỏ trước, xanh sau (dán kết quả)**: Xem `docs/evidence/bug7-test-red.txt` (trước khi sửa: `100000 !== 90000`, 1 fail/2 test) và `docs/evidence/bug7-test-green.txt` (sau khi sửa: 2/2 pass). Chạy lại bằng `npm test`.
- **Phiếu đã lưu sai trước đó: xử lý thế nào, ai quyết**: Phiếu #4 (chị Hạnh, 5kg Giặt sấy, đúng phiếu nêu trong `docs/bug-ticket.md`) vẫn còn trong `shop.db` với giá sai 100.000. Trước khi sửa, tôi sao lưu nguyên `shop.db` ra `docs/evidence/shop.backup-before-bug7-fix.db` (file `.db` không đẩy lên Git, chỉ lưu local làm bằng chứng). Sau đó tôi **quyết định sửa riêng đúng phiếu #4** thành 90.000 bằng một câu lệnh SQL một lần (`UPDATE orders SET total = 90000 WHERE id = 4`), vì đây là phiếu được chỉ đích danh trong phiếu báo lỗi và giá sai là do lỗi phần mềm đã xác nhận được, không phải do thương lượng giá. Tôi **không** tự động tính lại toàn bộ các phiếu cũ khác trong DB vì việc đó nằm ngoài phạm vi phiếu báo lỗi và có thể ảnh hưởng tới các phiếu đã chốt sổ — nếu tiệm phát hiện thêm phiếu sai tương tự, cần người có thẩm quyền (chủ tiệm) duyệt từng trường hợp trước khi sửa số tiền đã lưu.

## Yêu cầu đổi: giặt gấp

- **Đã đổi gì**:
  - Form nhập phiếu có thêm ô tick "Giặt gấp" (`src/App.jsx`).
  - Công thức tính tiền (`server.js` hàm `calc()`): giảm giá 10% (nếu đủ 5kg) tính trước, cộng thêm 30% cho phiếu gấp tính sau, làm tròn 1 lần cuối cùng — khớp đúng 2 ví dụ trong `docs/change-request.md` (3kg giặt sấy gấp = 78.000, 5kg giặt sấy gấp = 117.000, đã có trong `test/express-order.test.js`).
  - Phiếu gấp hẹn trả trong ngày (`pickup_date = hôm nay`); phiếu thường vẫn hẹn trả sau 2 ngày như cũ.
  - Danh sách phiếu hiện nhãn màu cam "GẤP" bên cạnh tên khách khi `express = true`.
  - API `POST /api/orders` nhận thêm trường `express` (`true`/`false`, bỏ trống coi là `false`, giữ nguyên các trường và đường dẫn cũ). Mọi phiếu trả về (từ `GET` lẫn `POST`) đều có thêm trường `express`.
  - Tạm tính trên màn hình (`App.jsx`) dùng đúng công thức và đúng thứ tự phép tính như server nên luôn bằng số lưu vào phiếu (đã kiểm bằng ảnh chụp `docs/evidence/express-1-form-checked.png` và `express-2-list-tag.png`: tạm tính 78.000 và tiền lưu cũng 78.000).
- **Dữ liệu cũ được giữ bằng cách nào, tôi đã thử ra sao**: Bảng `orders` được thêm cột mới `express INTEGER NOT NULL DEFAULT 0` bằng `ALTER TABLE` (chỉ chạy nếu cột chưa có, kiểm bằng `PRAGMA table_info`), không tạo lại bảng và không đụng tới các dòng đã có — SQLite tự điền `0` (không gấp) cho mọi phiếu cũ, giá (`total`) của các phiếu cũ không bị tính lại. Trước khi chạy bản mới, tôi đã dừng server và sao lưu `shop.db` ra `docs/evidence/shop.backup-before-express-feature.db`. Sau khi chạy bản mới trên đúng `shop.db` thật của tiệm, tôi gọi `GET /api/orders` và xác nhận cả 4 phiếu cũ (#1–#4) giữ nguyên `total` như trước và đều có `express: false`.
- **Cách quay lại bản trước**: Có bản sao lưu `shop.db` chụp trước khi chạy bản có tính năng giặt gấp tại `docs/evidence/shop.backup-before-express-feature.db`. Muốn quay lại: dừng server, `git revert` (hoặc `git checkout`) lại commit "feat: add express (giặt gấp) laundry orders" cho `server.js`, `src/App.jsx`, `src/style.css`, chép bản sao lưu đè lại thành `shop.db`, chạy lại `npm run build && npm start`.

## Rủi ro và nợ kỹ thuật (chưa làm)

Review độc lập (mở hội thoại mới, agent không có ngữ cảnh trước đó, chỉ báo cáo — xem `docs/delegation-log.md` mục review) tìm ra 4 điểm. 2 điểm đã sửa (xem commit "fix: address independent review findings..."), 2 điểm dưới đây tôi quyết định **không sửa**, ghi lại rủi ro:

- **`express` chỉ nhận đúng giá trị boolean `true`, các giá trị "truthy" khác (`1`, `"true"`) sẽ bị coi âm thầm là `false`** (`server.js`, dòng `var express = b.express === true ? 1 : 0;`). Tôi giữ nguyên vì `docs/change-request.md` nêu rõ trường này chỉ nhận `true`/`false` (bỏ trống = `false`), nên coi mọi giá trị khác `true` là `false` là đúng đặc tả. Rủi ro: nếu sau này có một client khác (không phải React hiện tại) gửi `express: 1` hoặc chuỗi `"true"`, phiếu sẽ âm thầm thành không gấp mà không có cảnh báo lỗi nào. Nếu xảy ra, nên trả lỗi `400` rõ ràng khi `express` có giá trị không phải boolean, thay vì nuốt lỗi.
- **`CREATE TABLE` gốc chưa có sẵn cột `express`, phải luôn chạy thêm bước `ALTER TABLE` sau đó** (`server.js`, ngay sau khối `CREATE TABLE IF NOT EXISTS`). Không gây lỗi (có kiểm tra `pragma_table_info` trước khi `ALTER`, không chạy 2 lần), chỉ là hơi rườm rà. Không sửa vì không ảnh hưởng chức năng và sửa lại `CREATE TABLE` gốc không mang lại lợi ích gì cho DB đã tồn tại.
- `server.js` là một file duy nhất, không export gì để unit-test trực tiếp hàm `calc()` — test phải spawn cả server thật qua cổng TCP. Nếu sau này thêm nhiều ca tính giá, nên tách `calc()` ra module riêng để test nhanh hơn, không cần mở cổng.
- Không có validation tập trung, mỗi route tự viết điều kiện kiểm tra riêng (vd số điện thoại regex lặp lại logic ở nhiều chỗ nếu mở rộng). Chưa sửa vì ngoài phạm vi được giao.
- Kết nối SQLite dùng chung cho toàn bộ app, không có cơ chế đóng kết nối khi tắt server (không nghiêm trọng với SQLite nhưng là thói quen chưa chuẩn).
- `node:sqlite` vẫn là tính năng thử nghiệm (experimental) của Node, chạy sẽ thấy cảnh báo `ExperimentalWarning` — chấp nhận được ở quy mô 1 tiệm giặt nhưng cần lưu ý nếu nâng cấp Node sau này, API có thể đổi.
- Giao diện không có xác nhận khi sửa phiếu ngoài nút "Huỷ" (dùng `window.confirm` thô, không có toast đẹp).

# Quan ly tiem giat

Phan mem ghi don cho tiem Giat La Co Ba.

## Chay

    npm install
    npm run build
    npm start

Mo http://localhost:4310 (doi cong bang bien moi truong `PORT`).

## Chuc nang

- Nhap don: ten khach, so dien thoai, so kg, loai dich vu (Giat / Giat say / Giat ui), co the tick **Giat gap**
- Giam 10% cho don tu 5 kg tro len
- Don giat gap: tinh them 30% sau khi da giam gia (neu co), hen tra trong ngay thay vi 2 ngay nhu don thuong, hien nhan "GAP" trong danh sach
- Trang thai: Moi nhan (received) -> Dang giat (washing) -> Cho tra (ready) -> Da tra (delivered), co the huy (cancelled) tu trang thai Moi nhan. Chuyen tung buoc mot, khong nhay coc.
- Bao cao doanh thu trong ngay hien ngay tren man hinh

## Du lieu

Luu trong SQLite file `shop.db` (dung `node:sqlite` built-in cua Node, can Node >= 22.13), nam canh `server.js`. Doi duong dan bang bien moi truong `DB_PATH`. Muon xoa du lieu thi xoa file nay (server se tu tao lai 4 don mau khi khong tim thay du lieu).

## Phat trien

    npm run dev

Chay Vite dev server o cong 4311 (co proxy `/api` sang `localhost:4310`), can chay song song `npm start` de co API that.

    npm test

Chay bo test (`node --test`, khong can cai them goi gi).

## Viec con lai

- [ ] in phieu

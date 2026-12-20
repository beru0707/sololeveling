# pixelfx (bản sao đưa vào game)

Nguồn: https://github.com/patch-gg/pixelfx (commit 5294518), giấy phép MIT (xem LICENSE và NOTICE.md cùng thư mục).
Chỉ giữ `core/` (nguyên vẹn) và các hiệu ứng game đang dùng trong `fx/`. **Không sửa tay các file ở đây**:
muốn thêm hiệu ứng thì copy đúng file `src/fx/<nhóm>/<tên>.js` (cùng `_lib.js` của nhóm) từ repo gốc vào `fx/`,
rồi khai báo trong `src/data/pixelFxData.js`. Không dùng `fx/*` có `meta.actor` vẽ lên thân người (status, aura)
vì game có nhân vật riêng, còn `gallery/fonts` của repo gốc không thuộc giấy phép MIT nên không được đưa vào.

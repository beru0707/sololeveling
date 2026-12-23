// Cửa hàng vàng (ở màn Nhân vật). Thêm món bán = thêm một mục; chỉnh giá và giới hạn ngày ở đây.
//   give: đúng một trong { book: id sách EXP } | { stones: số đá } | { chest: true } (một trang bị ngẫu nhiên)
//   daily: số lần mua tối đa mỗi ngày theo giờ máy (bỏ trống = không giới hạn)

export const SHOP_ITEMS = {
  book_small: { name: 'Sách EXP nhỏ', price: 120, give: { book: 'small' } },
  book_medium: { name: 'Sách EXP vừa', price: 350, give: { book: 'medium' } },
  book_large: { name: 'Sách EXP lớn', price: 1000, give: { book: 'large' } },
  stone: { name: 'Đá Bóng Tối', price: 250, daily: 10, give: { stones: 1 } },
  // Độ hiếm theo tầng cao nhất đã vượt (cùng bảng LOOT). Giá cao hơn giá bán lại trung bình nên không mua đi bán lại để lời được.
  chest: { name: 'Rương trang bị', price: 500, daily: 5, give: { chest: true } },
};

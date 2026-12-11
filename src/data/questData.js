// Nhiệm vụ ngày: bảng nhiệm vụ, số nhiệm vụ mỗi ngày và phần thưởng. QuestSystem chỉ đọc bảng này.
//
// event: loại sự kiện đếm tiến độ (xem QuestSystem.record):
//   kill (quái hạ), clear (tầng thắng), boss (boss hạ), arise (quân bóng thu phục),
//   enhance (lượt cường hóa), reforge (lượt tái rèn)
// reward: { gold, exp, stones, books: { idSách: số lượng } }

export const DAILY_COUNT = 4; // Số nhiệm vụ mỗi ngày (rút ngẫu nhiên theo ngày từ bảng dưới)

export const QUESTS = {
  hunter: { id: 'hunter', name: 'Thợ săn quái', event: 'kill', target: 30, reward: { gold: 120, exp: 80, stones: 1 } },
  climber: { id: 'climber', name: 'Leo tháp', event: 'clear', target: 3, reward: { gold: 200, exp: 120, stones: 2 } },
  boss_slayer: { id: 'boss_slayer', name: 'Kẻ diệt boss', event: 'boss', target: 1, reward: { gold: 300, exp: 200, stones: 3 } },
  summoner: { id: 'summoner', name: 'Triệu hồi bóng', event: 'arise', target: 2, reward: { gold: 150, exp: 100, stones: 2 } },
  smith: { id: 'smith', name: 'Thợ rèn', event: 'enhance', target: 2, reward: { gold: 100, exp: 60, stones: 1 } },
  reforger: { id: 'reforger', name: 'Tái tạo', event: 'reforge', target: 1, reward: { gold: 150, exp: 60, stones: 1, books: { small: 1 } } },
  slaughter: { id: 'slaughter', name: 'Đại thảm sát', event: 'kill', target: 80, reward: { gold: 280, exp: 200, stones: 2, books: { small: 2 } } },
  veteran: { id: 'veteran', name: 'Chinh phạt', event: 'clear', target: 6, reward: { gold: 450, exp: 300, stones: 3, books: { medium: 1 } } },
};

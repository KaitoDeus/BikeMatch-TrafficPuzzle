# System Overview & Design System — Bike Match

## 1. System Overview (Kiến trúc hệ thống)

Hệ thống được thiết kế theo nguyên tắc **tách biệt hoàn toàn Logic thuần – Dữ liệu – Giao diện**, cho phép chạy cùng một bộ luật chơi trên cả trình duyệt (Web) và công cụ kiểm chứng màn (Node.js CLI).

```
public/levels/*.json (Data)
        │
        ├──► src/core/engine.ts (Pure TS Rules: exit check, 7-slot dock, match-3, win/loss)
        │          │
        │          ├──► src/solver/solve.ts (BFS Solvability Checker -> npm run solve)
        │          │
        │          └──► src/main.ts + src/ui/ (Renderer, Tween/Game-Feel, Tactile HUD)
        │
public/assets/ (Vector SVG Assets: Bikes, Barrier, Background Tile)
```

### Luồng tương tác cốt lõi (Core Loop)
1. **Load Level:** Đọc `public/levels/manifest.json` -> fetch `level-N.json` -> khởi tạo `GameState`.
2. **Tap Validation (`canBikeExit`):** Kiểm tra tia chiếu từ đầu xe theo hướng `direction` (`up`, `down`, `left`, `right`). Nếu không vướng xe khác hoặc `obstacles`, xe được phép thoát.
3. **Dock & Match (`tapBike`):** Xe thoát khỏi lưới, màu của xe được chèn cạnh nhóm cùng màu trong khay 7 ô (`dockCapacity: 7`). Đủ 3 xe cùng màu liên tiếp sẽ tự động xóa (match-3).
4. **Win / Loss:** Thắng khi `bikes.length === 0 && dock.length === 0`. Thua khi `dock.length >= dockCapacity`.

---

## 2. Art Direction (Cheerful Cartoon Town — Kids & Adults, Không AI Slop)

Thay vì dùng gradient tím-xanh neon hay ảnh raster nhiễu kiểu AI slop, dự án dùng phong cách **Cel-Shaded Bold-Outline Cartoon** (viền mực tím than đậm `#231F3E`, mảng màu pastel tươi sáng cho bối cảnh thị trấn/công viên và mặt đường nhựa tối `#2D333B` ở trung tâm):
- **Thân thiện với cả trẻ em lẫn người lớn:** Khung cảnh bầu trời nắng ấm, cửa tiệm mái sọc, hàng cây tròn, bụi hoa và nhân vật chibi đội mũ bảo hiểm lái xe tay ga (`scooter-mascot.svg`, `cartoon-city-scene.svg`) tạo cảm giác vui nhộn ngay khi mở trang, nhưng phần lưới câu đố ở giữa vẫn giữ độ sạch và tương phản tối đa để người lớn suy nghĩ lâu không mỏi mắt.
- **Nhận diện đa kênh (Color + Cue):** Mỗi xe đều có đèn pha vàng phía trước + mũi tên chỉ hướng thoát rõ ràng; chướng ngại vật dùng sọc cảnh báo vàng-xám (`#FACC15` / `#64748B`).
- **Asset Vector SVG thuần (`public/assets/`):** Sắc nét ở mọi độ phân giải (Retina / Mobile), dung lượng < 2KB/file, không phụ thuộc asset bản quyền bên ngoài.

---

## 3. Color Tokens

| Nhóm | Token | Hex | Mục đích |
| :--- | :--- | :--- | :--- |
| **Background** | `--bg-canvas` | `#F3F1EC` | Nền giấy đô thị ấm toàn trang |
| **Board** | `--board-asphalt` | `#2D333B` | Mặt đường bàn chơi (tương phản cao) |
| **Tray** | `--surface-tray` | `#E2DFD7` | Khay chứa 7 ô |
| **Bike Red** | `BIKE_PALETTE.red` | `#E63946` | Xe đỏ (viền `#991B1B`) |
| **Bike Blue** | `BIKE_PALETTE.blue` | `#2563EB` | Xe xanh dương (viền `#1E40AF`) |
| **Bike Green** | `BIKE_PALETTE.green` | `#10B981` | Xe xanh lá (viền `#065F46`) |
| **Bike Yellow** | `BIKE_PALETTE.yellow` | `#F59E0B` | Xe vàng (viền `#92400E`) |
| **Bike Purple** | `BIKE_PALETTE.purple` | `#8B5CF6` | Xe tím (viền `#5B21B6`) |
| **Bike Orange** | `BIKE_PALETTE.orange` | `#F97316` | Xe cam (viền `#9A3412`) |

---

## 4. Tactile Button Design System (`src/ui/tokens.css`)

Các nút bấm sử dụng cấu trúc **phím vật lý 2 lớp** (mặt nút + đáy cứng `box-shadow: 0 4px 0`), lún `2px` khi `:active`:
- `.btn-primary`: Hành động chính (Tiếp tục, Chơi màn tiếp).
- `.btn-secondary`: Hành động phụ (Chơi lại, Chọn màn).
- `.btn-success`: Xác nhận hoàn thành / Solver pass.
- `.btn-danger`: Reset toàn bộ / Cảnh báo.
- `.btn-icon`: Nút vuông `38x38px` cho âm thanh, hướng dẫn.

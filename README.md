<div align="center">
  <img src="assets/bk-calendar.svg" alt="BK Calendar Logo" width="84" />
  <h1>BK Calendar</h1>
  <p>
    <strong>Ứng dụng siêu nhẹ (Non-AI, 100% Offline) tự sắp xếp Thời khóa biểu ĐH Bách Khoa TP.HCM (HCMUT) từ bảng MyBK</strong>
  </p>
  <p>
    <a href="https://victorthedev20032008.github.io/BK-Calendar/"><strong>🌐 Dùng ngay trên Web (GitHub Pages)</strong></a>
    &nbsp;·&nbsp;
    <a href="#2-chạy-dạng-app-desktop-siêu-nhẹ-trên-máy"><strong>💻 Cài App Desktop</strong></a>
    &nbsp;·&nbsp;
    <a href="#3-hướng-dẫn-lấy-dữ-liệu-từ-mybk-4-bước"><strong>📖 Hướng dẫn lấy bảng MyBK</strong></a>
  </p>
</div>

> **🙌 Shoutout:** Dự án được thực hiện và chia sẻ cho cộng đồng sinh viên Bách Khoa bởi **Đặng Phú — Ngành Kỹ thuật Robot (HCMUT) & Frank Khang - Ngành Quản Lí Công Nghiệp (HCMUT)** 🤖💙

---

## 1. Giới thiệu nhanh

Thay vì phải tự dò tay hàng trăm nhóm lớp hay lo bị xếp cứng nhắc theo thuật toán tự động, **BK Calendar** cho phép bạn **quét thẳng bảng môn học từ MyBK** đưa vào app:
- Có **cột Môn học** bấm vào để mở rộng toàn bộ các lớp (`CC`, `L`, `A`), thấy ngay lớp nào học thứ mấy, tiết mấy, phòng nào, cơ sở nào (`CS 1`/`CS 2`), còn bao nhiêu slot hay đã `FULL`.
- Tự bạn chọn lớp mình thích để **thấy trực tiếp trên Lưới Thời khóa biểu**, đồng thời chạy thuật toán **Non-AI** kiểm tra trùng tiết **theo đúng chuỗi tuần học** (ví dụ 2 lớp cùng thứ/tiết nhưng 1 lớp học tuần `1–7`, lớp kia học tuần `17–21` sẽ không bị báo trùng nhầm) và cảnh báo **học liền trưa Tiết 6–7**.

---

## 2. Chạy dạng App Desktop siêu nhẹ trên máy

### Cách 1 — Dùng ngay trên trình duyệt (Không cần tải gì)
Mở trực tiếp tại: **https://victorthedev20032008.github.io/BK-Calendar/**

### Cách 2 — Chạy thành App Windows riêng (Có icon tờ lịch chữ `BK`)
1. Bấm nút **`Code` → `Download ZIP`** trên GitHub rồi giải nén (hoặc chạy `git clone https://github.com/VictorTheDev20032008/BK-Calendar.git`).
2. Nhấp đúp file **`Tao_App_BK_Calendar.bat`**.
   - Script sẽ tự tạo shortcut **`BK Calendar`** (gắn icon tờ lịch ghi chữ **BK**) và mở thẳng app thành một cửa sổ ứng dụng độc lập (dùng Microsoft Edge / Chrome, không cần cài server hay Python/Node).
   - Bạn có thể kéo shortcut **`BK Calendar`** ra **Desktop** hoặc chuột phải → **Pin to taskbar** để dùng cho các học kỳ sau.
3. Trên **macOS / Linux**, hoặc nếu muốn mở nhanh trên trình duyệt bất kỳ: chỉ cần mở trực tiếp file **`index.html`**.

---

## 3. Hướng dẫn lấy dữ liệu từ MyBK (4 bước)

### Bước 1: Mở trang Đăng ký môn học trên MyBK
Đăng nhập cổng **MyBK** → kéo xuống mục **2. Sinh Viên** → bấm chọn **`9. ĐĂNG KÝ MÔN HỌC`**.

![Bước 1: Chọn Đăng ký môn học trên MyBK](docs/images/step1-mybk-dkmh.png)

### Bước 2: Vào đợt Hiệu chỉnh và nhập Mã môn cần xem
Chọn đợt **`ĐĂNG KÝ / HIỆU CHỈNH`** → ở khung **Chọn môn học đăng ký**, gõ **Mã môn học** (ví dụ `PH1007`, `MT1005`, `SK1003`, `ME1021`...) vào ô tìm kiếm rồi bấm nút kính lúp tìm kiếm.

![Bước 2: Chọn Hiệu chỉnh và nhập mã môn học](docs/images/step2-tim-ma-mon.png)

### Bước 3: Bấm Mở rộng (`>`) để lấy full thông tin môn & quét copy
Ở bên phải dòng môn học vừa tìm ra, bấm vào **mũi tên mở rộng (`>` → `v`)** để bung toàn bộ danh sách nhóm lớp của môn đó (`Nhóm lớp`, `DK/Sĩ số`, `Ngôn ngữ`, `Thứ`, `Tiết`, `Phòng`, `CS`, `Tuần học`).

Sau đó **kéo chuột quét từ dòng tiêu đề môn (ví dụ `PH1007 - Thí nghiệm vật lý`) xuống hết toàn bộ các lớp** bên dưới rồi nhấn **`Ctrl + C`**.

> **Mẹo quét nhanh nếu môn có 70–80 lớp:** Bôi đen từ dòng `Mã MH - Tên môn`, kéo thanh cuộn của khung môn xuống dòng cuối cùng, rồi giữ phím **`Shift`** + **click chuột** vào cuối bảng → nhấn **`Ctrl + C`**.

![Bước 3: Bấm mở rộng môn học và quét chọn copy toàn bộ các lớp](docs/images/step3-mo-rong-va-copy.png)

### Bước 4: Dán vào BK Calendar & tự sắp xếp TKB
1. Mở **BK Calendar**, bấm **`+ Nhập bảng MyBK`** (hoặc bấm thẳng **`Ctrl + V`** ngay tại màn hình chính).
2. Dán dữ liệu vừa copy vào ô nhập:
   - **Môn đầu tiên:** giữ tùy chọn **Thay thế danh sách hiện tại** → bấm **`Nạp vào TKB`**.
   - **Các môn tiếp theo:** quay lại MyBK lặp lại Bước 2–3 cho môn mới, rồi dán vào **BK Calendar** và chọn **Nối / cập nhật thêm môn** → bấm **`Nạp vào TKB`**. *(Bạn cũng có thể gom nhiều môn vào clipboard rồi dán một lần.)*

---

## 4. Các tính năng nổi bật

- **Cột Môn học bấm mở rộng:** Gom theo từng môn, lọc nhanh theo hệ (`CC`, `L`, `A`), cơ sở (`CS 1`, `CS 2`), tìm theo tên phòng/lớp, ẩn lớp `FULL`, ẩn lớp trùng giờ.
- **Rê chuột xem trước (Hover Preview):** Rê chuột lên một lớp bên trái để xem trước vị trí khung giờ trên Lưới TKB bên phải trước khi bấm chọn.
- **Kiểm tra trùng Non-AI theo Tiết & Tuần:** Chỉ cảnh báo trùng khi 2 lớp trùng đồng thời **Thứ + Tiết + ít nhất 1 Tuần học**; đồng thời cảnh báo nếu bị **học liền trưa Tiết 6 (11:50) sang Tiết 7 (12:00)**.
- **3 chế độ xem tiện lợi:**
  - **`📅 Lưới TKB`:** Lưới tuần trực quan kèm thanh chọn **`Cả kỳ` | `T1` .. `T21`** để soi chính xác tuần đó học gì, tuần nào trống lịch.
  - **`🗓️ Theo từng Tuần`:** Liệt kê chi tiết từng tuần → từng thứ trong tuần học môn nào, lớp nào, tiết mấy, phòng nào.
  - **`📋 Bảng mã ĐK`:** Tổng hợp danh sách lớp đã chọn, hỗ trợ **Copy nhanh `Mã MH - Mã lớp`**, **xuất CSV (mở Excel)**, và **In / Lưu PDF**.
- **Lưu nhiều phương án TKB (`TKB 1`, `TKB 2`, `+ TKB mới`):** Tự động lưu trên máy (`localStorage`) để bạn thoải mái thử và so sánh nhiều cách xếp lịch (nhấp đúp tên tab để đổi tên).

---

## 5. Tác giả & Đóng góp

- **Tác giả / Ý tưởng & Chia sẻ:** **Đặng Đình Phú — Kỹ thuật Robot (HCMUT)**
- Nếu thấy **BK Calendar** giúp ích cho mùa đăng ký môn học của bạn, hãy tặng repo một **⭐ Star** và chia sẻ cho bạn bè Bách Khoa nhé!
- Góp ý hoặc báo lỗi parse định dạng MyBK mới: vui lòng mở **Issues** trên GitHub.

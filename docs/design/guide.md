# Atlas design guide

Hiểu vì sao đau, bằng hình và lời thường. Người đọc là runner, không phải người học y, nên mọi màn hình ưu tiên **dễ hiểu và đơn giản trước, thú vị sau**.

## Nguyên tắc

- Một màn hình trả lời một câu hỏi. Không thêm khối, nhãn hay hiệu ứng nếu bỏ đi mà người đọc không mất gì.
- Hình đi trước chữ. Khung 3D (`stage-bg`) là điểm nhấn duy nhất của trang chấn thương; phần còn lại yên tĩnh.
- Mỗi khu vực chỉ có **một** nút màu `action`.
- Màu luôn đi kèm chữ. Không để người đọc phải đoán nghĩa của một màu.

## Cách viết

- Xưng hô “bạn”. Trợ lý tự gọi là “mình”.
- Tiêu đề trang là chỗ đau bằng lời thường: “Đau mặt ngoài gối”. Tên y khoa đứng phía trên, cỡ nhỏ.
- Câu ngắn, mỗi câu một ý. Ví dụ: “Ép nhiều quá thì đau.”
- Nêu khả năng, không kết luận: “Có thể do…”, “Giống nhất với…”. Không viết “bạn bị…”.
- Mỗi ý y khoa kết thúc bằng số nguồn. Không dùng biểu tượng cảm xúc, không viết hoa cả cụm.
- Không ghi “Bản nháp” hay “đã duyệt”. Chân trang ghi: “Thông tin được tổng hợp từ các nghiên cứu, mang tính chất tham khảo. Người viết là runner tự học.”

## Màu và hai giao diện

- Giao diện **Sáng** là mặc định. Giao diện **Đêm** do người đọc tự bật. Mọi token màu có đủ hai giá trị.
- Trang dùng nền `bg`, thẻ dùng `panel` với viền `line`, phần chìm trong thẻ dùng `panel2`.
- Chữ chính `text`, chữ phụ `muted`, link `accent`. Tất cả đạt 4,5:1 trên cả ba nền.
- `danger` chỉ dùng cho chữ và biểu tượng. Không tô nền đỏ hay hồng cho nội dung.
- `press` nghĩa là “vùng bị ép”, dùng giống nhau trên thanh trượt, mô hình và biểu đồ.
- Nhóm `scene-*` chỉ dành cho cảnh núi rừng ở trang chủ.

## Chữ

- Be Vietnam Pro cho toàn bộ trang. Baloo 2 chỉ cho tiêu đề ở giao diện Đêm. Cả hai tự lưu trên trang, không gọi tới Google.
- Đoạn chữ rộng tối đa `text-max`. Không dùng cỡ nhỏ hơn 14px cho một câu; `tick` 13px chỉ dành cho vạch đo và số nguồn.

## Bố cục

- Rộng tối đa `page-max`, lề hai bên `space-6`. Từ `phone-max` trở xuống thì xếp một cột, không cuộn ngang ở 375px.
- Trang chấn thương theo đúng thứ tự: mở đầu, khung 3D cạnh bảng điều khiển, biểu đồ, Triệu chứng cạnh Khi nào cần đi khám, Dễ nhầm với, Vì sao runner bị, Phục hồi, Hiểu lầm phổ biến, Nguồn.
- Vùng bấm tối thiểu 44px.
- Khung tiêu điểm: viền `warn` 3px, cách 2px.

## Bóng và chuyển động

- Thẻ không có bóng. `shadow-float` và `shadow-dialog` chỉ cho thứ thật sự nổi trên trang.
- Chuyển động chỉ để giải thích, như gối gập khi chạy. Tắt khi máy của người đọc yêu cầu giảm chuyển động.

## Hình và biểu tượng

- Hình chân và con dê nằm trong Illustrations. Dùng đúng file, không vẽ lại.
- Con dê là người dẫn đường: xuất hiện ở trang chủ, nút trợ lý và game. Không đưa vào phần nội dung y khoa.
- Biểu tượng là nét đơn 2 đến 2,6px, dùng màu của chữ bên cạnh. Trang chưa có logo; tên trang viết bằng chữ thường.
- Mô hình 3D lấy từ BodyParts3D © DBCLS, CC BY-SA 2.1 JP, đã chỉnh sửa. Trang nào có hình mô hình phải ghi dòng này.

## Đưa vào code

- Tên token giữ theo `apps/web/src/styles.css`. Token màu là biến CSS cùng tên: `var(--panel)`, và trong Tailwind là `bg-panel`.
- `data-theme="light"` hoặc `data-theme="dark"` trên thẻ `html` chọn giao diện.
- Đổi màu, cỡ chữ, khoảng cách thì đổi ở `tokens.json` trước, rồi mới đổi trong code.

## Thành phần

### Button

Nút bấm, bốn kiểu. **Chính** (`at-btn--action`) cho việc quan trọng nhất của một khu vực, mỗi khu vực một nút. **Thường** cho mọi việc khác. **Nhỏ** (`at-btn--small`) để chọn một trong vài lựa chọn, trạng thái chọn nằm ở `aria-pressed`. **Trên khung 3D** (`at-btn--stage`) giữ nguyên màu ở cả hai giao diện.

- Chữ trên nút là một động từ hoặc tên lựa chọn, không viết hoa cả cụm.
- Vùng bấm tối thiểu 44px; nút nhỏ 36px chỉ dùng trên máy tính, điện thoại tự lên 44px.
- Không đặt hai nút chính cạnh nhau.

### SiteHeader

Đầu trang: tên trang, menu hai mục và nút đổi giao diện. Yêu cầu HOME-4, HOME-6.

- Menu chỉ có **Chấn thương** và **Game**.
- Nút ghi giao diện _sẽ chuyển tới_, không ghi giao diện đang dùng. Trên điện thoại chỉ còn biểu tượng, nhưng vẫn có tên cho trình đọc màn hình.
- Lựa chọn được nhớ trên máy của người đọc. Mặc định là giao diện sáng.

### InjuryList

Danh sách chấn thương chia theo bốn vùng. Yêu cầu HOME-2.

- Mỗi dòng là một link chữ. Không có nhãn trạng thái, không có mô tả.
- Hình tròn cắt từ chính hình chân trên trang chủ (`region-*` trong Illustrations), mỗi giao diện một bản.
- Dữ liệu cần: tên vùng, danh sách `{slug, tên tiếng Việt}`.

### SpotNote

Chú thích hiện ra khi chọn một điểm trên hình chân. Yêu cầu HOME-1, HOME-3.

- Là chữ đặt thẳng lên cảnh với một nét nối tới điểm đã chọn, **không phải thẻ có nền**.
- Nêu _mọi_ chấn thương có thể gặp ở vị trí đó, bằng link chữ. Viết “Có thể do…”, không kết luận.
- Chỉ một nút: “Hỏi trợ lý”, mở khung chat với câu “Tôi đau ở…” điền sẵn.
- Trên điện thoại, chú thích nằm dưới hình và bỏ nét nối.

### PageIntro

Phần mở đầu của trang chấn thương, kèm nút Mục lục. Yêu cầu INJ-1, INJ-3.

- Thứ tự: tên y khoa (`warn`), tiêu đề là chỗ đau bằng lời thường, rồi đoạn dẫn tối đa ba câu.
- Nút Mục lục bám theo khi cuộn, lúc đó có `shadow-float`.

### Stage

Khung mô hình 3D. Yêu cầu INJ-5, INJ-6.

- Nền luôn tối (`stage-bg`) ở cả hai giao diện.
- Nút góc nhìn ở trên bên trái, nhãn đọc trạng thái ở trên bên phải. Các tùy chọn khác gộp trong nút “Tùy chọn”.
- Nhãn chuyển sang `stage-hot` khi gối nằm trong vùng ép, và luôn có chữ đi kèm màu.
- 3D lỗi: giữ nguyên khung, thay bằng ảnh tĩnh (`Stage/stage-*.webp`), ẩn các nút chỉ dùng cho 3D.
- Hình ở đây là ảnh tĩnh; mô hình thật chạy bằng three.js.

### ControlPanel

Bảng điều khiển bên cạnh khung 3D: thuyết minh, góc gối, kiểu chạy và đoạn giải thích. Yêu cầu INJ-4, INJ-5.

- Rộng 380px, cao bằng khung 3D; trên điện thoại nằm dưới khung.
- Vùng ép vẽ thẳng lên thanh trượt bằng `press`, và có nhãn chữ bên dưới.
- Đoạn giải thích (`at-inset`) đổi theo góc và kiểu chạy, lấy từ dữ liệu mô phỏng, luôn kèm số nguồn.

### GaitChart

Biểu đồ góc gối trong một bước chạy. Yêu cầu INJ-1.

- Một đường duy nhất cho kiểu chạy đang chọn (`chart-line`), dải vùng ép (`press-soft`), và nền cho lúc chân chạm đất (`panel2`).
- Phụ đề phải nói dải màu nghĩa là gì, vì không có chú giải riêng.
- Vẽ lại theo bề rộng thật của khung, không phóng to thu nhỏ cả hình; chữ trong biểu đồ luôn 13px.
- Có `aria-label` mô tả điều chính của biểu đồ.

### SectionCard

Thẻ nội dung, và biến thể “Khi nào cần đi khám”. Yêu cầu INJ-2.

- Hai thẻ này luôn mở, đặt ngay sau mô phỏng.
- Thẻ đi khám dùng **nền trắng như thẻ thường**; chỉ tiêu đề và biểu tượng có màu `danger`. Không tô nền hồng.
- Mỗi gạch đầu dòng là một ý, in đậm đúng dấu hiệu, kết thúc bằng số nguồn.

### CompareTable

Bảng “Dễ nhầm với”.

- Hai cột: tình trạng, và điểm khác. Trên điện thoại mỗi hàng xếp thành một khối.
- Chỉ nêu điểm giúp phân biệt, không mô tả lại cả bệnh.

### PhaseList

Danh sách mục gập, dùng cho giai đoạn phục hồi, hiểu lầm phổ biến và nguồn.

- Giai đoạn có số thứ tự trên nền `solid`; hiểu lầm và nguồn thì không.
- Giai đoạn 1 mở sẵn. Mỗi giai đoạn có “Nên làm”, “Tránh”, và tiêu chí để đi tiếp trên nền `panel2`.
- Tiêu chí là một việc người đọc tự thử được, không phải số tuần.
- Dùng `<details>` để gập mở được cả khi thiếu JavaScript.

### IndexDialog

Hộp Mục lục, mở từ nút ở đầu trang. Yêu cầu INJ-3.

- Chọn một mục thì đóng hộp, cuộn tới mục đó và mở nó nếu đang gập.
- Đóng được bằng phím Esc và bằng cách bấm ra ngoài; tiêu điểm trở về nút Mục lục.

### AssistantLauncher

Nút mở trợ lý, luôn ở góc dưới bên phải của màn hình. Yêu cầu AST-1.

- Cách mép 20px, trên điện thoại 14px. Ẩn khi khung chat đang mở.
- Là phần tử duy nhất dùng `radius-pill`.

### AssistantPanel

Khung chat của trợ lý. Yêu cầu AST-2 đến AST-5.

- Rộng 400px ở góc dưới bên phải; trên điện thoại là tấm trượt lên từ đáy, chiếm khoảng nửa màn hình.
- Hỏi dấu hiệu nguy hiểm trước. Có ít nhất một thì dừng và khuyên gặp bác sĩ, nhãn dùng `danger`, nền vẫn là `panel2`.
- Kết quả viết “Giống nhất với” hoặc “Có thể giống với”, kèm lý do. Không bao giờ viết “bạn bị…”.
- Dòng cuối nói rõ câu trả lời chỉ nằm trên máy người đọc.

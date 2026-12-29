# Atlas design guide

Trang viết cho runner, không phải cho bác sĩ. Dễ hiểu là ưu tiên số một.

## Năm điều cần nhớ

1. **Mỗi khu vực một nút vàng.** Các nút khác để nền trắng.
2. **Đỏ là cảnh báo.** Chỉ dùng cho chữ, viền và biểu tượng, không tô nền.
3. **Nói bằng lời thường.** Tiêu đề là chỗ đau: “Đau mặt ngoài gối”. Tên y khoa viết nhỏ phía trên.
4. **Nêu khả năng, không kết luận.** Viết “Có thể do…”, không viết “bạn bị…”.
5. **Giao diện sáng là mặc định.** Giao diện đêm do người đọc tự bật.

## Màu

Tất cả lấy từ bảng màu Tailwind:

- `olive` và `mist`: nền, viền, chữ phụ
- `teal`: màu chính
- `amber`: nút và điểm nhấn
- `red`: cảnh báo và vùng bị ép

Riêng cảnh núi rừng ở trang chủ có màu vẽ riêng, tên bắt đầu bằng `scene-`.

## Chi tiết khi dựng trang

- Trang rộng tối đa `page-max`, đoạn chữ rộng tối đa `text-max`. Từ `phone-max` trở xuống xếp một cột, không cuộn ngang ở 375px.
- Thứ tự trang chấn thương: mở đầu, khung 3D cạnh bảng điều khiển, biểu đồ, Triệu chứng cạnh Khi nào cần đi khám, Dễ nhầm với, Vì sao runner bị, Cơ chế (để gập), Phục hồi, Hiểu lầm phổ biến, Nguồn.
- Be Vietnam Pro cho toàn trang, ở cả hai giao diện. Không thêm font tiêu đề khác nếu chưa thử với “ấ”, “ố”, “ẫ”, “ỗ”. Câu đầy đủ không nhỏ hơn 14px.
- Thẻ không có bóng. Bóng chỉ dành cho thứ nổi trên trang.
- Chuyển động chỉ để giải thích, hoặc để đáp lại một lần bấm. Không nảy, không tự hiện ra khi cuộn trang.
- Thời lượng lấy từ `motion-press` (rê chuột, nhấn) và `motion-open` (mở, đóng), nhịp là `motion-ease`.
- Khi máy yêu cầu giảm chuyển động: màu, hộp và mục gập đổi ngay, trang không cuộn mượt, camera tới thẳng góc nhìn mới. Chỉ còn chuyển động người đọc tự bật: kiểu chạy, thuyết minh, và xoay mô hình bằng tay.
- Đổi giao diện sáng, đêm thì cả trang đổi màu cùng lúc.
- Trang nào có hình mô hình 3D phải ghi: BodyParts3D © DBCLS, CC BY-SA 2.1 JP, đã chỉnh sửa.

## Tên và biểu tượng trang

Tên trang là **Runner Atlas**, viết đúng như vậy ở đầu trang, tiêu đề và màn hình chính điện thoại. Tiêu đề trang chủ có thêm "Chấn thương chạy bộ, giải thích dễ hiểu", vì riêng tên chưa nói trang này về gì. Trang chủ không lặp lại dòng đó.

Chân đang chạy với chấm vàng ở gối, lấy từ chính hình chân trên trang chủ. Con dê là của trợ lý và game, không dùng làm biểu tượng trang.

- `assets/icon.svg`: bản đầy đủ, có đồi. Dùng cho màn hình chính điện thoại (`apple-touch-icon.png`, `icon-192.png`, `icon-512.png`) và ảnh chia sẻ.
- `assets/icon-small.svg`: bản đơn giản, nền tối. Dùng cho tab trình duyệt (`favicon.svg`, `favicon.ico`).
- Hai file `icon-192` và `icon-512` để hình nhỏ hơn và vào giữa, vì Android có thể cắt thành hình tròn.
- Đổi hình thì đổi ở `assets/` trước, rồi xuất lại các file trong `apps/web/public/`.

## Component nền tảng

### Button

Nút bấm.

- `variant`: `primary` cho việc quan trọng nhất, mỗi khu vực một nút. `secondary` (mặc định) cho mọi việc khác. `icon` chỉ có biểu tượng, không viền, không nền, rê chuột mới hiện nền; chỉ dùng cho nút phụ có biểu tượng ai cũng quen, như đổi giao diện.
- `size`: `md` cao 44px (mặc định). `lg` cao 48px, khi đứng cạnh ô nhập hoặc chiếm cả chiều ngang.
- `fullWidth`: nút dài hết chiều ngang của khung chứa.
- `disabled`: không bấm được. Nên có chữ gần đó nói lý do.
- `loading`: hiện vòng xoay, đổi chữ thành “Đang gửi”, và bỏ qua lần bấm tiếp theo.

Rê chuột hoặc nhấn thì màu đổi dần theo `motion-press`; đang nhấn thì nút thu nhỏ còn 97%.

Chữ trên nút là một động từ, không viết hoa cả cụm.

### ToggleGroup

Vài nút nhỏ để chọn một trong số đó, như kiểu chạy hoặc góc nhìn. Nút đang chọn có `aria-pressed="true"`.

- `variant`: `default` trên thẻ. `stage` trên khung 3D, giữ nguyên màu ở cả hai giao diện.
- Cao 36px trên máy tính, tự lên 44px trên điện thoại.
- Nhấn thì phản hồi như Button.
- Dùng khi có từ 2 đến 5 lựa chọn ngắn.

### Input

Ô nhập một dòng, cao 48px. Ô nhiều dòng (Textarea) dùng chung kiểu này.

- `label`: luôn có. Khung chat có thể giấu nhãn, nhưng vẫn phải có tên cho trình đọc màn hình.
- `error`: một câu nói rõ cần sửa gì, nằm ngay dưới ô. Viền chuyển sang `danger`.
- `disabled`: không nhập được.
- Chữ 16px để điện thoại không tự phóng to khi bấm vào.

### Slider

Thanh trượt, dùng thẻ `<input type="range">` có sẵn của trình duyệt.

- Bên trên luôn có tên và số đang chọn, màu `warn`.
- Vùng bấm cao 44px dù thanh nhìn mảnh.

### Card

Thẻ nội dung: nền `panel`, viền `line`, bo `radius-lg`, không có bóng.

- Phần chìm bên trong (`at-inset`) dùng `panel2`.
- Không đặt thẻ trong thẻ.

### Accordion

Mục gập mở, dùng thẻ `<details>` có sẵn của trình duyệt nên chạy được cả khi thiếu JavaScript.

- Bấm được cả dòng, không chỉ mũi tên.
- Mở mục này không tự đóng mục khác.
- Mở, đóng thì chiều cao đổi dần và mũi tên xoay theo `motion-open`. Link dẫn vào mục đang gập thì mục mở ngay.

### Dialog

Hộp nổi trên trang, dùng thẻ `<dialog>` có sẵn của trình duyệt. Có `shadow-dialog`.

- Mở ngay dưới nút của nó, cách 8px, thẳng mép phải. Nền trang không tối đi.
- Hiện dần và trượt nhẹ từ phía nút theo `motion-open`.
- Dài hơn chỗ còn lại thì cuộn bên trong hộp.
- Đóng bằng nút, phím Esc, hoặc bấm ra ngoài.
- Đóng xong thì tiêu điểm trở về nút đã mở nó.

### Table

Bảng hai cột trở lên, nằm trong thẻ. Trên điện thoại mỗi hàng xếp thành một khối.

- Cột đầu là tên hàng, chữ đậm vừa.
- Chỉ kẻ đường ngang.

## Component của Atlas

### SiteHeader

Đầu trang: tên trang, menu hai mục và nút đổi giao diện. Yêu cầu HOME-4, HOME-6.

- Menu chỉ có **Chấn thương** và **Game**.
- Nút đổi giao diện chỉ có biểu tượng (`icon`), vẽ giao diện _sẽ chuyển tới_: mặt trăng ở giao diện sáng, mặt trời ở giao diện đêm. Tên “Giao diện đêm” hoặc “Giao diện sáng” hiện khi rê chuột và dành cho trình đọc màn hình.
- Lựa chọn được nhớ trên máy của người đọc. Mặc định là giao diện sáng.
- Ghép từ: Button.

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
- Chọn điểm khác: chấm mới lớn lên, chấm cũ nhỏ lại, nét nối và chú thích mới hiện dần theo `motion-open`. Chú thích cũ biến mất ngay, link bấm được ngay. Lúc mở trang thì không có hiệu ứng.
- Ghép từ: Button.

### PageIntro

Phần mở đầu của trang chấn thương, kèm nút Mục lục. Yêu cầu INJ-1, INJ-3.

- Thứ tự: tên y khoa (`warn`), tiêu đề là chỗ đau bằng lời thường, rồi đoạn dẫn tối đa ba câu.
- Nút Mục lục bám theo khi cuộn, lúc đó có `shadow-float`.
- Ghép từ: Button.

### Stage

Khung mô hình 3D. Yêu cầu INJ-5, INJ-6.

- Nền luôn tối (`stage-bg`) ở cả hai giao diện.
- Nút góc nhìn ở trên bên trái, nhãn đọc trạng thái ở trên bên phải. Các tùy chọn khác gộp trong nút “Tùy chọn”.
- Nhãn chuyển sang `stage-hot` khi gối nằm trong vùng ép, và luôn có chữ đi kèm màu.
- 3D lỗi: giữ nguyên khung, hiện thông báo và ẩn các nút chỉ dùng cho 3D. Ảnh tĩnh (`Stage/stage-*.webp`) là gối ITBS nên chỉ dùng ở trang ITBS.
- Hình ở đây là ảnh tĩnh; mô hình thật chạy bằng three.js.
- Ghép từ: ToggleGroup.

### ControlPanel

Bảng điều khiển bên cạnh khung 3D: thuyết minh, góc gối, kiểu chạy và đoạn giải thích. Yêu cầu INJ-4, INJ-5.

- Rộng 380px, cao bằng khung 3D; trên điện thoại nằm dưới khung.
- Vùng ép vẽ thẳng lên thanh trượt bằng `press`, và có nhãn chữ bên dưới.
- Đoạn giải thích (`at-inset`) đổi theo góc và kiểu chạy, lấy từ dữ liệu mô phỏng, luôn kèm số nguồn.
- Ghép từ: Card, Button, Slider, ToggleGroup.

### ControlPanel theo lần chạm đất

Bảng điều khiển của mô phỏng chạy theo một lần chân chạm đất (gân Achilles), không theo góc gối.

- Ba nút chọn cách đi, một thanh trượt từ “Chạm đất” tới “Rời đất” với nút xem chuyển động, và một thanh đo.
- Thanh đo có vạch ở mức mạnh nhất của đi bộ và của cách đang chọn. Không in con số nào: đây là so sánh, không phải số đo.
- Nhãn trên khung 3D là tên của lúc đang xem; lúc gân căng nhất thì chuyển sang `stage-hot`.
- Nhãn trên mô hình bật sẵn, vì bấm vào các bộ phận này không mở thẻ từ điển nào.
- Nhãn “Chỗ hay đau” đứng cạnh chấm vàng, không đè lên: lời kể chỉ vào chấm đó.
- “Vậy vì sao đau?” là một Card ở chỗ của GaitChart.
- Ghép từ: Button, Slider, ToggleGroup, Card.

### TermPanel

Thẻ của bộ phận vừa chọn trên mô hình, thay chỗ các nút điều khiển trong ControlPanel cho tới khi đóng.

- Mở đầu bằng dải “Từ điển” (biểu tượng sách, nền `panel2`, kẻ hết bề ngang) để tách khỏi nút thuyết minh. Nút đóng nằm trên dải này. Chỉ phần dưới dải cuộn.
- Thứ tự: tên thường gọi, tên tiếng Anh, một câu mô tả, “Liên quan gì tới chấn thương này?” (`at-inset`), giải thích thêm, rồi “Xem tiếp”.
- “Xem tiếp” dùng nút nhỏ như ToggleGroup, không dùng Button, vì chỉ là liên kết phụ.
- Nhắc tới một thanh trượt thì gọi đúng nhãn của nó. Thẻ đang che thanh trượt, nên bảo người đọc đóng thẻ trước.
- Ghép từ: Button (nút đóng, chỉ có biểu tượng).

### GaitChart

Biểu đồ góc gối trong một bước chạy. Yêu cầu INJ-1.

- Một đường duy nhất cho kiểu chạy đang chọn (`chart-line`), dải vùng ép (`press-soft`), và nền cho lúc chân chạm đất (`panel2`).
- Phụ đề phải nói dải màu nghĩa là gì, vì không có chú giải riêng.
- Vẽ lại theo bề rộng thật của khung, không phóng to thu nhỏ cả hình; chữ trong biểu đồ luôn 13px.
- Có `aria-label` mô tả điều chính của biểu đồ.
- Ghép từ: Card.

### SectionCard

Thẻ nội dung, và biến thể “Khi nào cần đi khám”. Yêu cầu INJ-2.

- Hai thẻ này luôn mở, đặt ngay sau mô phỏng.
- Thẻ đi khám dùng **nền trắng như thẻ thường**; chỉ tiêu đề và biểu tượng có màu `danger`. Không tô nền hồng.
- Mỗi gạch đầu dòng là một ý, in đậm đúng dấu hiệu, kết thúc bằng số nguồn.
- Ghép từ: Card.

### CompareTable

Bảng “Dễ nhầm với”.

- Hai cột: tình trạng, và điểm khác. Trên điện thoại mỗi hàng xếp thành một khối.
- Chỉ nêu điểm giúp phân biệt, không mô tả lại cả bệnh.
- Ghép từ: Table.

### PhaseList

Danh sách mục gập, dùng cho giai đoạn phục hồi, hiểu lầm phổ biến và nguồn.

- Giai đoạn có số thứ tự trên nền `solid`; hiểu lầm và nguồn thì không.
- Giai đoạn 1 mở sẵn. Mỗi giai đoạn có “Nên làm”, “Tránh”, và tiêu chí để đi tiếp trên nền `panel2`.
- Tiêu chí là một việc người đọc tự thử được, không phải số tuần.
- Dùng `<details>` để gập mở được cả khi thiếu JavaScript.
- Ghép từ: Accordion.

### IndexDialog

Hộp Mục lục, mở từ nút ở đầu trang. Yêu cầu INJ-3.

- Mục đang đọc có nền `panel2` và dấu ✓. “Khi nào cần đi khám” dùng màu `danger`.
- Chọn một mục thì đóng hộp, cuộn tới mục đó và mở nó nếu đang gập. Cuộn mượt khi mục cách tối đa hai màn hình; xa hơn thì tới thẳng.
- Đóng được bằng phím Esc và bằng cách bấm ra ngoài; tiêu điểm trở về nút Mục lục.
- Ghép từ: Dialog.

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
- Ghép từ: Button, Input.

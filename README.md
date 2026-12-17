# Đà Nẵng • Giai đoạn 8B

Bản đồ địa hình 3D, cải tạo đất và xây dựng mạng đường. Không có đường hoặc nhà dựng sẵn khi bắt đầu thành phố mới. Tệp Song-Han.json cung cấp một ví dụ độc lập.

[Kế hoạch 12 hạng mục của giai đoạn 8](ROADMAP.md)

## Bản 17 • Giai đoạn 8B • Cao tốc và điều hành giao thông

### 8.5 • Cao tốc và nút giao liên thông

Chọn **Xây đường → Liên thông**, chọn mặt cắt và mẫu, chạm hai đầu trục chính rồi xem trước chi phí. Chọn vùng đất liền tương đối bằng phẳng, kéo dài trục nếu không đủ chỗ cho dốc lên cầu. Các mẫu là mạng đường có thể chỉnh sửa từng đoạn. Chọn **Cao tốc → Nhánh 1 / Nhánh 2** cùng công cụ vẽ cong và cao độ từng điểm để tự dựng nhánh một chiều. Mở nhóm đường khác hoặc chọn lại Liên thông để thoát công cụ mẫu.

| Mẫu | Số hướng | Chiều dài trục tối thiểu |
| --- | --- | --- |
| Kim cương (Diamond) | 4 | 680 m |
| Kèn trumpet (Trumpet) | 3 | 990 m |
| Hoa thị (Cloverleaf) | 4 | 990 m |
| Bán hoa thị (Partial Cloverleaf) | 4 | 1.080 m |
| Bốn tầng (Stack) | 4 | 2.230 m |
| Tuabin (Turbine) | 4 | 2.230 m |
| Chữ T nhiều tầng (Directional T) | 3 | 2.230 m |

Mặt đường có hộ lan và biển chỉ dẫn tại lối ra. Trên đoạn đủ dài, xe có thể dùng làn phụ dài tới 110 m để tăng hoặc giảm tốc. Trong **Làn & đèn → Đoạn đường**, chọn trạm phí trên đoạn dài ít nhất 75 m, trạm nghỉ trên cao tốc mặt đất dài ít nhất 170 m hoặc cả hai từ 260 m. Trạm tự đặt theo chiều dài đoạn. Mô phỏng thu phí điện tử, cộng phí vào quỹ khi chơi có ngân sách. Một phần xe ghé trạm nghỉ nếu còn chỗ. Tránh đặt trạm sát nút hoặc công trình, trò chơi chưa kiểm tra toàn bộ diện tích bên đường. Dựng lại mô hình bằng `blender -b --python tools/motorway.py`.

### 8.6 • AI phương tiện

Xe tìm tuyến trên mạng đường có hướng, sau đó lập kế hoạch làn từ đích về đầu hành trình. Xe chọn làn theo hướng rẽ, chiều dài đoạn kế tiếp, loại xe và hàng chờ. Khi đổi làn, xe báo trước, kiểm tra khoảng trống hai phía, đặt chỗ và di chuyển theo quãng đường đã chạy. Xe nhánh nhường dòng chính. Xe chưa vào giao lộ chờ đủ khoảng trống phía sau nút. Xe có thể đổi lộ trình trước đoạn tai nạn hoặc đoạn bị ùn, giữ nguyên vị trí. Xe không còn đường ra sẽ chờ mở tuyến hợp lệ. Đây là mô phỏng động học, chưa có mô hình va chạm thân xe đầy đủ.

### 8.7 • Điều hành giao thông

Trong **Nhịp sống → Điều tiết → Làn & đèn**, chạm gần đầu đoạn xe chạy tới. Đảo hướng để chuyển sang đầu kia. Chọn Nhánh khác để chuyển hướng tiếp cận cùng nút. Nhấn Áp dụng trước khi chuyển thẻ.

- **Phân làn** điều khiển trái, thẳng và phải trên mỗi làn theo chiều xe. Làn 1 nằm bên trái. Quay đầu mặc định bị cấm. Có thể cho phép ở Điều tiết rồi cấm riêng từng nhánh.
- **Pha đèn** dùng hai nhóm A và B theo trục đường. Điều chỉnh xanh và vàng riêng từng pha, thời gian cùng đỏ và độ lệch chu kỳ. Đỏ từng pha bằng thời gian pha đối diện cộng khoảng cùng đỏ. Dùng Mặc định để khôi phục tự thích nghi. Xe ứng cứu vẫn có cửa sổ ưu tiên.
- **Đoạn đường** đặt ưu tiên, tốc độ, tạm đóng đường, giờ cấm xe tải kể cả khung qua đêm, cấm đỗ ven đường và trạm trên cao tốc. Chọn cùng giờ bắt đầu và kết thúc để cấm cả ngày. Xe đã vào đoạn có thể đi ra.
- **Theo dõi** hiển thị hàng chờ và lượt qua vạch trong 60 giây gần nhất, đưa camera đến nút đông hoặc nơi có tai nạn. Dùng Đoạn đường để đóng và mở tuyến. Bộ đếm tức thời bắt đầu lại khi nạp bản lưu.

Chạy `node tools/check-8b.mjs` để kiểm tra nút giao, lộ trình, góc quay, dịch chuyển ngang, trạm và quy định. Chạy `node tools/check-8b-ui.mjs` để mô phỏng thao tác cảm ứng ở 390 × 844. Cả hai thuộc `npm test`.

## Bản 16 • Giai đoạn 8A • Thiết kế mạng đường

Mở **Giao thông** bằng phím B hoặc nút xây đường. Thành phố đã lưu ở các bản trước vẫn dùng được. Thử các thay đổi lớn trong thành phố mẫu hoặc xuất bản lưu trước khi chỉnh khu đã có dân cư.

1. **Vẽ và sửa tuyến**. Cong kép cần điểm đầu, hai điểm điều khiển và điểm cuối. Vẽ tay bằng cách giữ và kéo. Song song tạo hai tuyến theo khoảng cách giữa hai tim đường, có thể đảo bên. Bật nam châm để bắt dính vào nút, tim đường hoặc góc bội của 45°. Bật Căn mép trong Tùy chỉnh để đặt đường cạnh tuyến cũ. Bảng đo hiển thị chiều dài, hướng, độ dốc lớn nhất và bán kính nhỏ nhất ước tính trên đoạn cong. Chia đoạn tại vị trí chạm, gộp hai đoạn tương thích gần thẳng hàng hoặc kéo một nút để dời cả các nhánh. Bấm xác nhận sau khi xem trước.
2. **Mặt cắt**. Chọn trong 24 mẫu thuộc nhóm Đô thị, Một chiều, Vành đai, Cao tốc và Chuyên dụng. Vuốt ngang danh sách mẫu trên màn hình hẹp. Đường một chiều chạy theo hướng vẽ. Chỉnh vỉa hè, dải phân cách, đèn, cây và chỗ đỗ theo loại đường. Dùng Nâng cấp để áp dụng cho tuyến đã có. Ô tô không đi vào đường bộ hành, đường xe đạp hay đường dành riêng cho buýt. Bản này chưa có mô phỏng người đi xe đạp riêng.
3. **Cao độ**. Cầu vượt, Hầm và Đắp nền tự tính hai đoạn dốc dẫn. Ví dụ, vẽ đường Dân cư dài 400 m với Cầu vượt +10 m cắt một tuyến ở giữa trên đất bằng. Hai tầng cách nhau tối thiểu 6 m sẽ không tạo nút. Với Từng điểm, chỉnh thanh trượt trước mỗi lần chạm, từ −30 đến +30 m so với địa hình tại đó. Để làm nhánh lên cầu, chọn 0 m ở đầu rồi chỉnh +10 m trước khi chọn điểm trên cầu cùng cao độ. Bật Hiện hầm để xem tuyến ngầm. Mô hình hầm dùng cửa hầm và lớp hiển thị xuyên địa hình. Đường qua sông cần cao từ 6 m trên mặt nước hoặc thấp hơn đáy từ 4 m.
4. **Nút giao**. Chọn Nút giao, chọn chế độ rồi chạm nút có ít nhất ba nhánh để áp dụng ngay. Có thể chuyển giữa đèn, nhường đường, quay đầu, rẽ phải liên tục khi an toàn, vòng xuyến và tự động. Vòng xuyến có hai làn nếu các nhánh đều đủ rộng và đủ khoảng lùi. Dùng Hoàn tác để khôi phục thiết lập cũ.

Chạy `node tools/check-8a.mjs` để kiểm tra cao độ, mặt cắt, nút giao và tuyến buýt. `node tools/check-controls.mjs` kiểm tra các thao tác cảm ứng mô phỏng. `npm test` chạy cả hai cùng các bộ kiểm thử của những giai đoạn trước.

## Bản 15 • Giai đoạn 7 • Kinh tế và chuỗi cung ứng

Mở **Khu mẫu → Kinh tế**. Chọn **Công ty → Nhà máy → Định vị** để xem nguyên liệu, thành phẩm, số lao động và thu chi. **Vận tải → Theo đơn hàng** mở hành trình thật của một xe tải. Có thể chạm vào công trình để xem thông tin. Thành phố mới vẫn bắt đầu trên bản đồ trống.

1. **Doanh nghiệp**. Vốn, tiền thuê, điện nước, tiền lương, tiền hàng, vận chuyển và thuế được tính riêng cho từng công trình. Doanh nghiệp lỗ nhiều ngày giảm tuyển dụng, giảm lương và có thể xuống cấp. Cạn vốn hoặc lỗ sáu ngày liên tiếp mà ngày cuối không có doanh thu sẽ khiến mặt bằng bỏ trống. Sau ít nhất ba ngày, doanh nghiệp mới có thể vào nếu nhu cầu đủ cao.
2. **Sản xuất**. Sáu chuỗi gồm gỗ thành nội thất, nông sản thành thực phẩm, hải sản thành thủy sản, khoáng sản thành vật liệu, vải thành quần áo và linh kiện thành điện tử. Nhà máy cần người làm việc, nguyên liệu và điện nước. Hàng chỉ rời kho khi bốc lên xe và được ghi nhận ở đích khi dỡ. Đường bị đứt có thể làm đơn bị treo. Đơn đi qua kho cần hai chuyến độc lập.
3. **Việc làm**. Trình độ, lương, khoảng cách và chỗ trống ảnh hưởng đến lựa chọn công việc. Người thất nghiệp lâu ngày và còn ít tiền có thể rời thành phố. Một suất nhà ở trống do di cư có thể được lấp lại sau tám ngày.
4. **Đất đai**. Giá trị dựa trên khoảng cách tới mặt nước, trường học, cơ sở y tế đang hoạt động, công viên, độ ồn, tắc đường, rác và ô nhiễm. Điểm này tác động đến tiền thuê, chuyển nhà và nâng cấp. Chọn thẻ này để đặt công viên.
5. **Nhu cầu**. Năm thanh ở Tổng quan hiển thị nhu cầu nhà ở, thương mại, công nghiệp, văn phòng và du lịch. Du lịch tác động đến ô khách sạn. Các thanh chi phối ưu tiên khởi công và nâng cấp.
6. **Vận tải**. Chọn công trình rồi chạm phía đất trống cạnh đường dài ít nhất 50 m. Cảng Tiên Sa và Liên Chiểu cần mép nước trong phạm vi 180 m. Không đặt sẵn cảng trên bản đồ. Kho, ga, nhà ga hàng không và công viên được đặt thử trong Khu mẫu. Cửa ngõ đường bộ tiếp tục hoạt động khi chưa xây cảng. Cảng, ga và sân bay dùng lịch tiếp nhận hàng cùng mô hình thu nhỏ tại chỗ. Phần ngoài thành phố chưa có mạng đường sắt, hàng hải hay hàng không điều khiển riêng.
7. **Chính sách**. Điều chỉnh thuế cá nhân, thuế theo nhóm và mức riêng của sáu ngành sản xuất. Thuế doanh nghiệp tính trên doanh thu mô phỏng. Trợ cấp tính theo từng doanh nghiệp mỗi ngày. Ưu đãi đầu tư giảm ba điểm phần trăm thuế và tăng nhu cầu. Các khoản vay dùng chung sổ nợ với mục Hạ tầng trong chế độ Quản lý.
8. **Báo cáo và bản đồ**. Biểu đồ gộp theo ngày, tháng 30 ngày hoặc năm 365 ngày, lưu tối đa 730 ngày đã đóng sổ. GDP là ước tính giá trị tăng thêm trong trò chơi. Lương bình quân và tỷ lệ thất nghiệp được lấy trung bình khi gộp kỳ. Bản đồ có tám lớp, từ giá đất đến mật độ xe hàng đang chạy. Các giá trị tiền dùng k cho nghìn và tr cho triệu đồng.

Tạo lại mô hình từ gốc kho mã bằng `blender -b -t 2 --python-exit-code 1 --python tools/trade.py`. Tệp `DaNang-Logistics.blend` và bộ hình học `trade.json` dùng chung kích thước. Chạy `node tools/check-market.mjs` để kiểm tra chuỗi hàng, các lớp bản đồ, sổ sách, phá sản, lưu và tải. Chạy `npm test` để kiểm tra toàn dự án.

## Bản 14 • Sinh hoạt đô thị

Mở **Khu mẫu → Nhịp sống** để thử nhanh. Thay đổi trong khu mẫu chỉ dùng cho phiên chơi hiện tại. Khi chơi thành phố riêng, hệ thống lưu cả tuyến buýt, chỗ đỗ và các hộ dân.

1. **Lái xe**. Xe máy, ô tô, xe tải và xe buýt có gia tốc, khoảng bám đuôi và bán kính cua riêng. Xe báo rẽ trước khi đổi làn và kiểm tra khoảng trống phía sau.
2. **Đỗ xe**. Chọn bãi ngoài trời 16 chỗ, nhà xe 48 chỗ hoặc hầm 32 chỗ rồi chạm cạnh đường. Xe có thể đặt chỗ ở ven đường hoặc trong bãi, đi bộ tới đích rồi trở lại lấy xe. Việc xếp xe bên trong nhà và hầm được tính theo sức chứa.
3. **Mật độ**. Chạm một đoạn để xem nguyên nhân chậm. Thời lượng đèn xanh điều chỉnh theo hàng chờ sau mỗi chu kỳ. Xe có thể đổi lộ trình nếu bị kẹt lâu và còn hướng hợp lệ.
4. **Ứng cứu**. Chạm nhãn sự cố để theo dõi. Đội cứu hỏa kéo vòi, nhân viên y tế dùng cáng và công an đặt cọc cảnh báo. Xe gặp nạn chắn làn tới khi xử lý hoặc tối đa 60 giây mô phỏng. Cháy quá 100 giây gây hư hại và quá 180 giây có thể làm công trình sập. Sau khi dập, thời gian sửa chữa tương ứng là 90 hoặc 180 giây.
5. **Hộ gia đình**. Chạm gần nhà hoặc chọn hộ tiếp theo để xem thành viên, số dư, chi phí và phương tiện. Hộ có thể kết hôn, sinh con, chuyển nhà và mua xe. Tuổi tăng sau mỗi 12 ngày trong trò chơi.
6. **Xe buýt**. Dùng trạm có sẵn hoặc đặt trạm và bến. Chọn **Vẽ tuyến**, chạm lần lượt 2–8 trạm rồi **Lưu tuyến**. Chạm các mức vé, giãn cách và sức chứa để thay đổi cho toàn mạng. Khách đổi tối đa một tuyến mỗi chiều. Tuyến tự tạo ngừng xuất bến từ 19 giờ đến 5 giờ 30.
7. **Đường phố**. Phóng gần để thấy nhà chờ, biển đỗ xe, vạch phân ô, mái hiên cửa hàng và hàng hóa trước xưởng.
8. **Hiệu năng**. Tái sử dụng điểm tiếp cận, giới hạn tìm xe phía trước và giữ cơ chế định tuyến bằng Web Worker cùng mô hình đơn giản khi nhìn xa. Chạy `npm test` và `npm run test:scale`. Bài thử quy mô tăng số người trong các nhà hiện có ở Sông Hàn lên 20.000, 50.000 và 100.000. Tối đa 40.000 hồ sơ cá nhân được mô phỏng chi tiết. Phần còn lại tính theo tỷ lệ. Bài thử Node không đo FPS đồ họa.

## Bản 13 • Ứng cứu và chuyển làn

Trong **Khu mẫu**, chạm nhãn sự cố trên bản đồ hoặc mở **Hạ tầng → An toàn** cho tin cháy và an ninh, **Hạ tầng → Y tế** cho ca cấp cứu. Dùng **Hiện trường** để xem địa chỉ, **Theo xe** để bám theo đúng xe nhận tin. Khi có nhiều vụ, nút **Tin** chuyển sang vụ tiếp theo.

- Xe được điều từ một trạm có nhân lực, điện, nước, xe trống và đường đi về. Bảng tin cho biết nếu trạm bị tắt, thiếu điện nước, hết xe hoặc đường không phù hợp. Xe chữa cháy tìm đường vòng tránh hẻm hẹp. Tín hiệu có thể mở một khoảng đèn xanh ngắn để xe phía trước giải phóng lối đi. Xe ưu tiên vẫn phải chờ người đang qua đường và giao lộ còn xe. Sau 25 giây chờ ở vạch dừng mà làn nhận xe vẫn bị chặn, xe ưu tiên có thể chọn một lối ra khác nếu có đường vòng phù hợp.
- Khi xe chữa cháy đỗ tại hiện trường, vòi nước phun vào công trình, lửa và khói nhỏ dần trong 21 giây mô phỏng. Công trình ngừng cháy lan trong lúc được dập và có thể hoạt động lại khi đủ điện nước. Xe tuần tra xử lý tại chỗ. Xe cứu thương sơ cứu, chở bệnh nhân đi điều trị rồi đưa về. Tin báo y tế đóng sau khi điều trị thành công.
- Khu mẫu có 21 cơ sở thuộc 19 loại, với cứu hỏa, công an và y tế ở cả hai bờ. Thành phố đã lưu giữ nguyên vị trí trạm. Mất điện nước, ô nhiễm và rác làm sức khỏe giảm dần theo thời gian. Cháy gây tác động cấp tính.
- Xe chuyển từng làn theo quãng đường tiến về trước, giữ khoảng trống ở cả hai làn cho đến khi chuyển xong. Xe bắt đầu tấp vào lề trước cửa công trình và nhập làn ở phía trước điểm đỗ. Hướng thân xe bám tiếp tuyến của đường cong, kể cả khi tải lại giữa chừng.

Chạy `node tools/check-steering.mjs` để kiểm tra hướng thân xe, lúc đứng yên, rẽ trái, đỗ xe, lưu giữa thao tác và đường vòng dành cho xe lớn. Hai bài `tools/check-services.mjs` và `tools/check-civic-ui.mjs` kiểm tra tình huống trạm ngừng hoạt động, điều động, xử lý tại chỗ và kết thúc hiệu ứng chữa cháy.

## Giai đoạn 6 • Hạ tầng và dịch vụ công cộng

Chọn **Khu mẫu → Hạ tầng** để quan sát khu phố sông Hàn. Nút hình khung ngắm chọn lần lượt các công trình trong thẻ hiện tại. Chạm mô hình trên bản đồ để xem công suất, nhân viên, chi phí và bật hoặc tắt. Dùng **Theo xe** để mở hành trình chi tiết trong Nhịp sống. Bản mẫu tách riêng, không tự ghi đè thành phố cá nhân.

Để tự xây, vẽ một đường dân cư dài khoảng 200 m, chừa đất trước khi tô khu. Trong Hạ tầng hãy chọn mẫu rồi chạm vùng xanh ở cạnh đường. Mỗi công trình cần 3 × 3 ô đất trống, mặt tiền thẳng, chênh cao tối đa 2,8 m. Xem trước mô hình rồi bấm Xây. Các công trình tự nối vào đường hiện có. Mỗi thành phố chứa tối đa 512 công trình dịch vụ.

1. **Điện** — Nhiệt điện chạy liên tục, gió biến thiên theo thời gian, điện mặt trời phát theo giờ. Mỗi mạng có giới hạn truyền tải cơ bản 3,5 MW, có thể tăng bằng trạm biến áp. Phụ tải dựa trên công năng và quy mô công trình, dân số và giờ. Thiếu điện ảnh hưởng đến sản xuất, bán hàng, tiền công, nâng cấp và ánh sáng cửa sổ. Giờ mô phỏng điều khiển cửa sổ ở gần. Ánh sáng toàn cảnh vẫn chọn thủ công.
2. **Nước** — Xây trạm bơm cách mặt nước dưới 450 m rồi xây nhà máy lọc và xử lý nước thải trên cùng mạng. Tháp tích nước dư để cấp bù. Nước thải vượt công suất tạo vùng ô nhiễm trôi về phía bắc, giảm dần theo thời gian và ảnh hưởng đầu hút gần đó. Hướng này xấp xỉ dòng chính sông Hàn. Mô hình chưa phân biệt nước mặn và ngọt, chưa tính thủy triều.
3. **Rác** — Rác tăng theo số người và loại công trình. Xe thu gom gọi theo lượng rác, đến tối đa 5 điểm, chở tối đa 800 kg mỗi chuyến. Bãi chôn lấp chứa hữu hạn. Các cơ sở tái chế và lò đốt xử lý dần lượng giao về. Rác đầy và ở gần bãi chôn lấp làm giảm sức khỏe.
4. **Y tế** — Tuổi tác, điện, nước, ô nhiễm, rác và cháy ảnh hưởng đến sức khỏe. Xe cấp cứu đến nhà, đưa người bệnh đi điều trị và đưa về. Số xe, giường và bác sĩ giới hạn số ca. Xe chờ bệnh nhân trong thời gian điều trị.
5. **An toàn** — Trạm cứu hỏa và công an điều xe tới địa chỉ có tin báo. Đám cháy có thể lan sang công trình lân cận sau 54 giây mô phỏng. Phương tiện ưu tiên được xếp trước tại giao lộ và xe thường có thể đổi làn nhường đường khi có khoảng trống. Đường hẹp, tắc đường, đèn đỏ và đường bị ngắt vẫn có thể làm chậm chuyến.
6. **Giáo dục** — Mầm non, tiểu học, trung học và đại học có giới hạn chỗ học. Học sinh đi bộ hoặc đi xe đưa đón rồi về nhà. Một xe đại diện cho một hành trình học sinh. Một tuổi tương ứng 12 ngày chơi. Hoàn thành 3 buổi cho một bậc học để nhận bằng. Học vấn ảnh hưởng thu nhập và điều kiện tuyển dụng.
7. **Tài chính** — Chỉnh thuế dân cư, thương mại, công nghiệp và mức chi 6 ngành. Tiền công, giao dịch và sản lượng tạo nguồn thu. Nhân viên dịch vụ và chi phí vận hành tính theo định mức và ngân sách. Chế độ Tự do hiển thị dự toán. Chế độ Quản lý trừ tiền, vay từng 5 tỷ, hạn mức 30 tỷ đồng, lãi 0,08% mỗi ngày. Báo cáo tổng hợp hôm nay, 30 ngày và 365 ngày gần nhất.
8. **Bản đồ** — Bật nút lớp để xem lưới điện, đường ống cấp và thoát nước, hoặc vùng phục vụ. Chạm một đoạn để ngắt và kết nối lại điện hoặc nước riêng biệt. Lớp ống hiển thị xuyên mặt đất. Màu dịch vụ dựa trên khoảng cách và kết nối đường, xe thực tế đi theo làn đường và giao lộ.

Bản lưu v3 cũ tiếp tục mở được. Thành phố cũ chưa có nhà máy cần bổ sung điện nước. Các phương tiện công cộng dùng chung cơ chế đường và lưu chuyến của giai đoạn 5.

### Tạo tài nguyên và kiểm thử

- `ATLAS=public/civic-atlas.webp blender -b -t 2 --python-exit-code 1 --python tools/services.py` dựng 19 công trình và ảnh danh mục.
- `blender -b --python-exit-code 1 --python tools/civic-fleet.py` dựng 5 xe chuyên dụng.
- `npm test` chạy kiểm thử tự động, có cả mô phỏng thao tác chạm bằng JSDOM. `node tools/check-finishes.mjs` kiểm tra liên kết shader bằng EGL.
- `SECONDS_TO_RUN=390 node tools/check-town6.mjs` chạy thử khu mẫu từ sáng tới tối, kiểm tra dịch vụ và tải lại giữa chuyến.

## Bản cập nhật 5.5 • Giao thông hai bờ sông Hàn

Mở **Khu mẫu → Nhịp sống → Xe cộ**. Chọn **Trên cầu**, **Cao tốc** hoặc **Liên tỉnh** để theo dõi một xe. Số trên nút cầu chỉ tính xe nằm trên phần mặt nước. Một xe liên tỉnh có thể đồng thời ở trên cầu hoặc trên cao tốc. **Trên đường** gồm cả xe đang chờ và xe rời điểm đỗ. **Đang chạy** chỉ đếm xe có tốc độ lớn hơn 0,2 m/s.

- Khu mẫu có hai tuyến cao tốc nối với đại lộ qua sông. Trong thành phố tự xây, đầu tự do của đoạn cao tốc dài từ 36 m được coi là cửa ngõ. Xe quá cảnh cần hai cửa ngõ có đường đi hợp lệ. Khách mua sắm cần cửa hàng đang mở và lối ra. Hành khách và kiện hàng quá cảnh được thống kê riêng với dân số và hàng giao tại chỗ.
- Tìm đường xét hướng đến nút, đường một chiều, vị trí quay đầu, thời gian và mức ùn tắc. Xe có thể vòng qua một dãy phố để tới đúng phía đường. Người đi bộ chờ tại vạch, các hướng xe cắt qua vạch nhường đường đến khi người cuối cùng qua hết.
- Hành trình phụ thuộc giờ làm, giờ học, nhu cầu mua sắm và tình trạng hàng trong kho. Khu mẫu chạy trước một số chuyến từ cửa ngõ để khi vào game đã có xe trên đường. Game không tự thêm cao tốc vào bản lưu cũ.
- Khi thu nhỏ, xe chuyển sang mô hình đơn giản, dùng chung bộ đệm đồ họa. Mỗi dấu xe vẫn gắn với một chuyến. Giới hạn tối đa là 1.560 xe và 1.150 người đi bộ cùng lúc, tùy sức chứa của mạng đường.
- Chạy `node tools/check-density.mjs` để đo 240 giây mô phỏng, lấy mẫu mỗi 0,1 giây. Bài thử kiểm tra đường đi và về của người làm việc bên kia sông, số xe khác nhau trên phần cầu vượt mặt nước, hai tuyến cao tốc, chuyến ra khỏi thành phố và độ phủ các đoạn đường.

## Giai đoạn 5 • Nhịp sống

Chọn **Khu mẫu** để xem hai bờ sông Hàn, rồi mở **Nhịp sống** trên thanh công cụ trái. Với một bản đồ mới, xây đường, tạo khu ở cùng nơi làm việc và chờ công trình hoàn tất. Chọn hình tâm ngắm trong bảng để bay đến đoạn đang có xe. Đồng hồ thành phố tiến một ngày sau 12 phút ở tốc độ 1×. Buổi sáng cao điểm từ 6 giờ 30 đến 9 giờ, buổi chiều từ 16 đến 19 giờ.

Để theo một chuyến, mở **Dân cư → Xem cư dân → Theo người** hoặc **Hàng hóa → Xe hàng → Theo xe**. Bấm từng chặng trong bảng để xem điểm đến. Nét xanh lam chỉ đường xe, nét vàng chỉ đường đi bộ. Dấu ✓ đánh dấu các chặng đã xong. Nút Chuyến khác chọn đối tượng mới. Nút Chờ đường đưa tới một chuyến mất kết nối khi có.

1. **Dân cư**. Nhà đã hoàn tất tiếp nhận cư dân theo sức chứa và tuổi công trình. Mỗi người trong mẫu có tên, tuổi, nơi ở và thông tin việc làm. Việc làm được ghép trong cùng mạng đường, ưu tiên nơi gần hơn. Kiểm tra hồ sơ qua Xem cư dân hoặc chạm nhà. Tiền công mỗi ca tính bằng thu nhập tháng chia cho 26 và cộng vào ví khi tan ca. Mỗi lượt mua thành công trừ 35.000 ₫. Cư dân mang đồ về nhà và dùng dần. Ở chế độ Quản lý, tiền công được trừ thuế trước khi cộng vào ví.
2. **Phương tiện**. Thư viện Blender và Three.js gồm 15 xe máy, 15 ô tô, 8 SUV và bán tải, 4 taxi, 8 xe tải, 5 xe container, 5 xe buýt. Bánh xe, xi nhan và đèn phanh dùng chuyển động theo xe. Đèn pha bật theo giờ mô phỏng. Ánh sáng toàn cảnh vẫn do người chơi chọn.
3. **Di chuyển**. Xe chạy bên phải, bám cao độ và đoạn cong. Lựa chọn lộ trình tính đến tốc độ, đèn và mức đông. Gần giao lộ xe chọn làn theo hướng rẽ, giảm tốc và nhường đường. Khi đường thay đổi, các chuyến còn tìm được điểm vào và đích sẽ tính lại lộ trình. Chuyến mất kết nối sẽ chờ và thử lại, giữ nguyên hàng trên xe. Khôi phục đường hoặc hoàn tác để nối lại tuyến. Điểm đến bị phá dỡ có thể khiến chuyến phải chờ vô thời hạn.
4. **Điều tiết**. Chọn Đèn, Nhường, Vòng xuyến hoặc Quay đầu rồi chạm nút giao. Chạm lại cùng công cụ để đưa nút về tự động. Quay đầu cho phép quay lại tại đèn khi cần đổi hướng, đặc biệt với địa chỉ nằm trên đường nhiều làn. Một chiều chuyển qua hướng vẽ, hướng ngược và hai chiều. Nút hoàn tác dùng chung lịch sử xây dựng. Đèn đường, mũi tên, biển báo, trạm dừng, mảng xanh và vị trí đỗ xe xuất hiện theo loại đường và khoảng trống.
5. **Đi bộ**. Người đi bộ có thể theo vỉa hè qua nhiều đoạn đường và chờ đèn để sang đường tại vạch. Khi nhà và đích ở gần hai trạm cùng tuyến, cư dân có thể ra trạm, chờ xe, lên xe rồi đi bộ từ trạm cuối đến đích. Xe buýt đi lại giữa các cặp trạm tự sinh. Từ bản 14, người chơi cũng có thể tự nối các trạm.
6. **Hàng hóa**. Xưởng sản xuất khi có người làm việc. Cửa hàng còn tối đa năm kiện sẽ yêu cầu tiếp hàng. Xe đến lấy 4 hoặc 8 kiện, giao tối đa hai điểm rồi về bãi. Kho xưởng chỉ trừ sau khi bốc xong. Kho cửa hàng chỉ tăng sau khi dỡ xong. Ùn tắc làm chậm tiếp hàng. Mô hình dùng hai cửa ngõ giả lập ở rìa tây và đông mạng đường. Bảng Hàng hóa theo dõi hàng giao, nhập, xuất, bán và số cửa hàng hết hàng.
7. **Phân tích**. Mật độ tô năm màu theo tốc độ và chiều dài xe chiếm dụng. Bấm Đông nhất hoặc chạm một đoạn để xem số xe và tốc độ trung bình. Trong Xe cộ, chạm xe hoặc bấm Chọn xe để xem lộ trình và Theo xe. Kéo bản đồ để ngừng bám camera.
8. **Hiệu năng**. Đổi Cài đặt → Chất lượng đồ họa. Game điều chỉnh độ phân giải, cây, tần suất và chi tiết xe, người theo mức chọn. Trình duyệt hỗ trợ Web Worker có thể tính bảng đường đi ở luồng nền. Trình duyệt còn lại tính trực tiếp. Game dùng một mẫu tối đa 40.000 hồ sơ cá nhân, 540 xe đang di chuyển và 370 người đi bộ, kèm mô phỏng đơn giản hơn khi nhìn xa. Các con số này không phải khảo sát thực tế của Đà Nẵng.

Bản lưu v3 cũ vẫn mở được. Các trường mở rộng lưu quy tắc nút giao, đường một chiều, tồn kho, giờ và tổng số chuyến. Bản lưu mới giữ hồ sơ, ví, hàng mua, công việc và vị trí của các chuyến đang thực hiện. Bản cũ chưa có các thông tin này sẽ khởi tạo lịch từ thời điểm mở. Khu mẫu tiếp tục tách biệt với thành phố cá nhân.

### Dựng và kiểm tra

- Chạy `npm ci`, `npm test` và `npm run build`. Chép thư mục licenses vào dist. Chạy `python tools/offline.py` để tạo tệp HTML độc lập.
- Chạy `blender -b --python-exit-code 1 --python tools/fleet.py` để dựng lại thư viện phương tiện. Biến PREVIEW nhận đường dẫn PNG nếu cần ảnh kiểm tra.
- Chạy `node tools/check-finishes.mjs` với Python, ModernGL và EGL để kiểm tra các shader. Dùng `FLOW=1 node tools/view-town.mjs && FLOW=1 CITY=1 python tools/shader_check.py` để xuất ảnh kiểm tra với ánh sáng xấp xỉ và không có giao diện. Chạy `SECONDS_TO_RUN=720 node tools/sim-town.mjs` để in thống kê trong một ngày mô phỏng. Chạy `node tools/check-journeys.mjs` để kiểm tra tiền lương, mua sắm, tồn kho, lưu giữa chuyến và đóng mở đường.

## Phân lô và quy hoạch

Chọn **Khu mẫu** để tham quan hai khu phố hai bên sông Hàn. Chọn **Trở về** để tiếp tục thành phố trước đó. Bản mẫu chạy trong bộ nhớ và có thể xuất thành tệp JSON. Các công trình trong bản mẫu là kết quả mô phỏng.

1. Trong thành phố mới, chọn **Xây đường** và vẽ đường Dân cư hoặc dùng Bàn cờ. Chọn Xây rồi đóng bảng Giao thông.
2. Mở **Quy hoạch** bằng nút ở thanh dưới hoặc phím Q. Nút định vị đưa góc nhìn đến ô đất gần nhất. Nút hình mắt ẩn công trình trong lúc tô.
3. Chọn loại đất rồi chọn Từng ô, Cọ, Khung hoặc Khu phố. Kéo cọ để phủ vùng liên tục, dùng thanh trượt để đổi bán kính. Khung tô hình chữ nhật theo hướng nhìn. Khu phố tô trọn khu khép kín. Trên phố mở, thao tác này tô một bên đường giữa hai nút.
4. Để di chuyển bản đồ bằng một ngón, chọn Từng ô, Khu phố hoặc Chi tiết rồi kéo. Bật Xóa và chọn một trong các cách tô để bỏ quy hoạch. Tô màu khác sẽ thay đổi loại đất. Thao tác có thể làm mất công trình bị ảnh hưởng. Nút hoàn tác và làm lại dùng chung lịch sử với xây đường.
5. Cho thời gian chạy. Chọn **Chi tiết** rồi chạm vào chân nhà để xem mẫu, số tầng, kích thước lô, tiến độ và cấp. Nút Lưu trên thanh thời gian mở thống kê, lưu và xuất tệp.

Ô đất 8 × 8 m tự sinh tối đa 6 hàng mỗi bên đường, tránh mặt đường, giao lộ, cao tốc, cầu, sườn dốc trên 15° và mặt nước. Các ô mặt tiền được xếp trước. Mỗi lô xây dựng phải đủ diện tích liền kề cùng màu, có mặt tiền, các ô thẳng hàng và chênh cao phù hợp. Khúc cua gắt thường chỉ phù hợp lô hẹp.

| Loại đất | Lô tối thiểu | Mẫu |
|---|---|---|
| Dân cư thấp tầng | 1 × 1 | Nhà cấp 4, biệt thự |
| Dân cư trung tầng | 1 × 1 | Nhà ống |
| Dân cư cao tầng | 2 × 2 | Chung cư |
| Thương mại thấp tầng | 1 × 1 | Cửa hàng, siêu thị |
| Thương mại cao tầng | 2 × 2 | Khách sạn |
| Công nghiệp | 2 × 2 | Nhà xưởng |
| Văn phòng | 2 × 2 | Cao ốc văn phòng |
| Hỗn hợp | 1 × 1 | Shophouse |

Công trình được chọn theo loại đất, diện tích và cấp, tự quay mặt tiền ra đường. Khi đồng hồ chạy, game lần lượt san nền, làm móng, dựng khung, hoàn thiện và đưa công trình vào sử dụng. Nâng cấp tối đa đến cấp 3 tùy tuổi công trình và nhu cầu. Chỉ số nhu cầu là mô hình đơn giản dựa trên tương quan diện tích giữa nhóm nhà ở, thương mại, công nghiệp và văn phòng. Thuế chưa được áp dụng. Việc xây nhà tự động không trừ ngân sách.

Khi đổi đường, game ghép các ô cũ theo vị trí và giữ công trình nếu lô vẫn phù hợp. Mất mặt tiền hoặc đổi kích thước lô có thể khiến nhà phải xây lại. Bản lưu v3 cũ mở được và dùng các ô trống nếu chưa có quy hoạch. Bản lưu mới thêm trường district để lưu ô đất, thời điểm khởi công, cấp và mẫu công trình.

## Mẫu nhà và công trình

Chọn **Mẫu nhà** trên thanh trái để xem 73 mẫu và biến thể. Chọn nhóm ở góc trên bên trái, rồi dùng mũi tên để duyệt thư viện. Kéo để xoay, chụm hai ngón để thu phóng, kéo hai ngón để di chuyển. Trên máy tính dùng con lăn, giữ Shift và kéo, hoặc dùng các phím mũi tên, +, - và R. Đóng bằng nút X hoặc Esc. Thời gian mô phỏng dừng trong lúc xem.

Để xem công trình cụ thể, chọn **Quy hoạch → Chi tiết**, chạm vào lô nhà rồi bấm **Xem 3D**. Thư viện hiển thị mẫu hoàn chỉnh theo kích thước gốc. Trên bản đồ, kích thước thay đổi theo lô và một lô rộng có thể gồm nhiều căn cùng nhóm. Các mẫu lấy cảm hứng từ kiến trúc đô thị Việt Nam. Chúng không tương ứng với từng địa chỉ thực tế ở Đà Nẵng.

## Tài nguyên công trình

Tệp Blender dùng đơn vị mét. Phiên bản 4.3.2 với DejaVu Sans Bold trên Linux đã được dùng khi xuất. Chạy `blender -b DaNang-Buildings.blend --python tools/render-architecture.py` để dựng ảnh kiểm tra bằng Cycles. Biến môi trường OUT chỉ định thư mục nhận ảnh, mặc định là `/tmp`. Three.js dùng cùng hình học với vật liệu riêng cho kính, kim loại, gạch, gỗ và ngói. Các chi tiết nhỏ cùng bóng đổ chỉ bật khi nhìn gần.

`npm test` kiểm tra hình học, đổi mức chi tiết và thao tác với thư viện. `node tools/check-finishes.mjs` kiểm tra biên dịch các shader Three.js bằng Python, ModernGL và EGL.

Chạy `blender -b --python tools/buildings.py` để tạo DaNang-Buildings.blend và buildings.json. Thư viện gồm 73 mẫu và biến thể. Three.js dùng chung lưới của các mẫu lặp lại, giản lược hình học khi nhìn xa. Dùng `node tools/view-town.mjs && CITY=1 python tools/shader_check.py` để kiểm tra các lưới với ModernGL trên Linux. Hình dựng kiểm tra dùng ánh sáng xấp xỉ và không có bảng điều khiển.

## Xây đường

Nhấn B hoặc chọn Xây đường. Chọn mặt cắt, chọn công cụ và bấm các điểm trên bản đồ. Bấm Xây hoặc Enter để xác nhận. Esc hủy. Chuột trái kéo để di chuyển, chuột phải kéo để xoay. Cuộn để thay đổi tầm nhìn.

- Ngay khi chạm, điểm đã chọn được đánh số và giữ nguyên vị trí trên bản đồ khi kéo hoặc phóng to. Bấm Hủy để chọn lại.
- Tại nơi hai đoạn đường nối nhau trên đất liền, game tự bo cua nếu đủ chỗ. Góc của khu phố cũ cũng được dựng lại khi mở bản lưu. Mặt đường ở góc nhọn được dựng theo đường viền bó vỉa. Khi đã chọn đủ điểm, bản xem trước thay thế hình đường cũ cho tới khi chọn Xây hoặc Hủy. Nếu hai đầu đường cụt quá sát nhau, hãy kéo dài nhánh hoặc chọn góc nối lớn hơn.
- Thẳng dùng hai đầu mút. Cong dùng ba điểm gồm điểm đầu, điểm điều khiển và điểm cuối.
- Bàn cờ dùng hai điểm tạo cạnh, điểm thứ ba xác định chiều sâu. Mỗi cạnh ít nhất 64 m, mỗi lần vẽ tối đa 64 ô phố.
- Nút nam châm bật bắt dính vào nút, cạnh và góc 45°. Chạm vào đường có sẵn để nối, điểm đánh số màu vàng báo đã bắt dính. Nếu ở sát đầu đường, game dùng lại đầu mút. Nếu ở giữa tuyến, game tách tuyến và tạo nút chung. Các tuyến cắt nhau tạo nút giao cùng cao độ trên đất. Cầu đơn giản tự sinh khi hai đầu nằm trên đất khô và đủ khoảng lùi. Với tuyến khác mức, chọn cao độ khi đặt điểm để nối đúng tầng.
- Nâng cấp thay mặt cắt của một đoạn giữa hai nút. Phá dỡ xóa đoạn đó. Ctrl Z và Ctrl Y trong chế độ đường dùng lịch sử riêng với công cụ cải tạo đất, tối đa 40 thao tác trong phiên.
- Nút thửa đất hiện hoặc ẩn lưới dọc đường. Màu từng ô thể hiện loại đất đã chọn.

## Thời gian, tài chính và bản lưu

Chọn Tự do hoặc số tiền ở thanh thời gian. Thử khu phố sông Hàn mở cảnh mẫu trong bộ nhớ. Chọn Bản thử rồi Trở lại thành phố của tôi để thoát. Có thể xuất thay đổi của bản thử ra JSON. Hai chế độ chính tự lưu riêng vào IndexedDB trong trình duyệt, dự phòng bằng localStorage. Bản địa hình cũ được đọc khi khởi tạo Tự do. Ctrl S lưu thủ công. Xuất tệp trước khi đổi thiết bị. Bản ghi chứa địa hình, đường, quy hoạch, công trình, thời gian, góc nhìn và ngân sách. Hệ thống dựng lại nút, làn và ô đất khi mở.

Tự do không trừ tiền. Quản lý khởi đầu với 50 tỷ đồng. Mỗi ngày kéo dài 12 phút ở tốc độ 1×. Hệ số chi phí và độ dốc là lựa chọn cân bằng cho game. Chi phí theo mét đường lần lượt là 2, 5, 10, 18 và 26 triệu đồng. Đoạn qua nước nhân 5. Bảo trì mỗi ngày là 0,015% giá xây mới. Tạm dừng khi cạn tiền.

## Công nghệ

Mạng đường gồm các nút, đoạn và làn có hướng, hẻm một làn dùng chung hai hướng. Dựng mặt đường từ mặt cắt Blender và các điểm lấy mẫu cách nhau tối đa 5 m. Ở gần camera, lớp nền cục bộ 2 m điều chỉnh hiển thị trên DEM 32 m, không làm thay đổi vĩnh viễn lưới gốc. Không chỉnh đất trực tiếp dưới đường. Mỗi đoạn tối đa 8 km, toàn thành phố tối đa 2.000 đoạn và 350 km trong bản này.

Lệnh blender -b --python tools/roadkit.py dựng 24 mẫu trong DaNang-Roads.blend và tạo streets.json. Lệnh node tools/demo.mjs dựng lại Song-Han.json. Dùng Node.js 24, npm ci, npm test và npm run build. Tạo bản HTML ngoại tuyến sau khi build bằng python tools/offline.py. Kiểm tra ngã ba, ngã tư và độ ổn định khi zoom bằng `DUMP=1 node tools/check-bends.mjs && python tools/check-zoom.py && BENDS=1 python tools/shader_check.py` với ModernGL và EGL. Chạy DUMP=1 node tools/check-roads.mjs rồi DUMP=1 python tools/shader_check.py để kiểm tra hình học và shader bằng OpenGL trên Linux.

## Thao tác địa hình

- Giữ chuột trái để di chuyển, chuột phải để xoay và nghiêng, cuộn để phóng về con trỏ. WASD di chuyển, R về toàn cảnh. Hai ngón tay trên màn hình cảm ứng để thay đổi góc nhìn và tỷ lệ.
- Mở Đà Nẵng → Rừng Sơn Trà để xem cây 3D. Chọn thời điểm bên dưới tên thành phố. Cài đặt cho phép tắt cây, sương hoặc chuyển động của sóng.
- Cải tạo mở sáu công cụ. Bán kính 64–800 m. San bằng lấy độ cao tại lần nhấn đầu. Giữ phím cách khi kéo để di chuyển. Đào hồ cũng dùng để vẽ kênh. Ctrl Z và Ctrl Y cho tối đa 40 lần hoàn tác và làm lại.
- Bản đồ tự lưu trong trình duyệt trên thiết bị hiện tại. Dùng nút tải JSON để lưu bản dự phòng và nút mở tệp để nhập trên thiết bị khác. Khi bộ nhớ đầy, dùng tệp JSON.
- Lưới có ô từ 16 m tới 512 m tùy mức zoom. Độ dốc tính từ sai phân cao độ của lưới 32 m, vùng trên 15° được đánh dấu là đất dốc. Đây là chỉ báo trực quan. Đáy nước bật chế độ khảo sát độ sâu mô phỏng.
- Mực nước quy ước 0 m. Đất đào thấp hơn mốc này sẽ thành nước. Độ sâu ước tính từ khoảng cách đến bờ, không có dòng chảy hoặc triều. Đây không phải dữ liệu thủy đạc.
- Lưới địa hình chia 36 phần co giãn theo khoảng cách. Vùng cây 192 m có ba mức chi tiết, được tạo và loại bỏ theo camera. Cây, cỏ, đá và bóng được dựng bằng Three.js. Sóng và phản chiếu trời được mô phỏng bằng shader.

## Kiểm tra

Dùng npm test cho dữ liệu, thao tác và các cụm cây. Dùng python tools/shader_check.py để kiểm tra shader với ModernGL và EGL khi có sẵn.

## Chạy bản đồ

Mở DaNang.html bằng trình duyệt hiện đại hỗ trợ WebGL 2. Nếu trình duyệt chặn tệp cục bộ, chạy bản web từ mã nguồn bằng Node.js 24 với `npm ci` rồi `npm run dev`. Truy cập http://localhost:3000. Chạy `npm run build` để tạo thư mục dist, sau đó `python tools/offline.py` để tạo bản HTML độc lập.

Kéo chuột trái hoặc dùng WASD để di chuyển. Cuộn để thay đổi tỷ lệ. Kéo chuột phải để xoay và nghiêng. Nhấn R để về toàn cảnh. Dùng nút Đà Nẵng để chọn địa danh. Chọn Cài đặt và kéo Phóng đại độ cao về 1× để xem đúng tỷ lệ. Mặc định 2,2× để dễ phân biệt sườn đồi. Chế độ 2D trải phẳng mô hình. Tỷ lệ hiển thị ước tính tại tâm khung hình.

## Mô hình

DaNang-2.blend mở trong Blender 4.3 trở lên. 1 đơn vị Blender bằng 1 km. Trục X hướng Đông, Y hướng Bắc và Z là độ cao. Ảnh bề mặt được đóng gói trong tệp. Lưới 2.049 × 2.049 đỉnh có bước 32 m. Tâm ở 16,065° Bắc và 108,155° Đông. Phạm vi hình vuông cạnh 65,536 km tập trung vào khu vực đô thị và vùng phụ cận, không bám theo ranh giới hành chính. Quy đổi gần đúng 107 km mỗi độ kinh và 110,67 km mỗi độ vĩ.

Three.js đọc public/danang.bin xuất từ Blender. Dữ liệu int16 little endian từ Bắc xuống Nam, Tây sang Đông, đơn vị 0,1 m. Độ chính xác thực địa thấp hơn độ phân giải lưu trữ. Lưới hiển thị lấy mẫu theo khoảng cách camera. Độ dốc được tính bằng sai phân trên lưới gốc. Đường đồng mức có khoảng cao đều 10, 20 hoặc 50 m tùy mức thu phóng.

## Dựng lại dữ liệu

Các tài nguyên đã có sẵn trong public. Nếu cần tái tạo, chạy ở thư mục gốc trên Linux với Python, NumPy, SciPy, Pillow, rasterio và Blender 4.3.

1. `python tools/terrain.py` tải DEM và lớp phủ đất, xử lý và tạo ảnh.
2. `python tools/depth.py` để tạo đáy nước mô phỏng.
3. `blender -b -t 6 --python tools/model.py` tạo DaNang-2.blend và xuất lưới cho web.
4. `python tools/slope.py` xuất độ dốc để kiểm tra riêng. Three.js tính lại khi chỉnh đất.

DEM là mô hình bề mặt, có thể chứa dấu vết công trình hoặc tán cây. Đã làm mượt đồng bằng, lọc các mảng nước nhỏ, bỏ một số cầu cảng và phần lấn biển. Không thể suy ra chính xác mặt đất nguyên thủy trước đô thị hóa. Các lạch hẹp có thể bị đứt đoạn. Mặt nước quy về cao độ 0 m, đáy biển mô phỏng, chưa tính mực nước theo dòng hoặc thủy triều. Màu đất, cây xanh, cát, bóng và sóng được mô phỏng. Không dùng cho thiết kế kỹ thuật hay dự báo ngập.

## Kiểm tra ghép đường

`npm test` kiểm tra 340 bố cục, gồm 318 trường hợp so sánh diện tích phần đường nối giữa hình dựng và phần tô màu xem trước, và 22 trường hợp hai đầu nhánh quá sát cần báo lỗi. Phép đo bỏ qua nắp tròn tại các đầu tự do. Để kiểm tra thêm các mặt chồng lên nhau, chạy `SCAN=1 node tools/check-joins.mjs && python tools/check-joins.py` với NumPy và Shapely 2. Dùng `DUMP=1 node tools/check-bends.mjs && JOINS=1 python tools/shader_check.py` để dựng lại đoạn nối 39 m và các nút giao thử nghiệm.

## Dữ liệu và bản quyền

- [Copernicus DEM GLO-30](https://registry.opendata.aws/copernicus-dem/). Contains modified Copernicus DEM data. © DLR e.V. 2010–2014 and © Airbus Defence and Space GmbH 2014–2018 provided under COPERNICUS by the European Union and ESA. All rights reserved.
- [ESA WorldCover 2021 v200](https://doi.org/10.5281/zenodo.7254221) © ESA WorldCover project 2021 / Contains modified Copernicus Sentinel data (2021), processed by ESA WorldCover consortium. Dùng lớp nước 10 m, lấy mẫu lại ở 16 m và chỉnh sửa như trên. [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).
- Three.js, Lucide và Be Vietnam Pro xem thư mục licenses.

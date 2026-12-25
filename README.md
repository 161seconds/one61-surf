# Lướt Sóng

Game lướt sóng 3D chạy trong trình duyệt. Con sóng được tính từ công thức vật lý, và người chơi có thể nặn lại đáy biển để sóng đổi dáng ngay khi đang lướt. Viết bằng JavaScript và WebGL2 shader, không dùng thư viện nào.

![Người lướt trong ống sóng](assets/trong-ong-song.jpg)

## Chạy

Cần Node 20 trở lên. Không phải cài thêm gì.

```
npm start
```

Mở http://localhost:5161. Trình duyệt phải có WebGL2; nếu thiếu, game sẽ báo ngay trên màn hình.

## Điều khiển

| Phím | Điện thoại | Tác dụng |
| --- | --- | --- |
| ← hoặc A | kéo sang trái | leo lên triền sóng |
| → hoặc D | kéo sang phải | lao xuống |
| ↑ hoặc W | kéo lên | lấy đà, chạy thoát khỏi ống |
| ↓ hoặc S | kéo xuống | hãm lại, chờ sóng cuộn qua đầu |
| Space | chạm nhẹ, hoặc chạm bằng ngón thứ hai | bật nhảy |
| ← → khi đang bay | kéo ngang | xoay ván; thả ra trước khi chạm nước |
| B | nút Nặn đáy biển | mở mặt cắt đáy biển |
| M | nút Tắt tiếng | tắt, bật tiếng |
| R, Esc | nút trên màn hình | lướt lại, về màn đầu |

Đổi chiêu liên tục thì hệ số nhân tăng, tối đa ×5. Lặp lại một chiêu thì hệ số đứng yên và điểm giảm dần. Ở trong ống được 250 điểm mỗi giây, nhưng chỉ tính khi thoát ra hoặc ngã.

## Con sóng được tính thế nào

Toàn bộ nằm trong `src/wave.js`, chưa tới 200 dòng.

1. **Đáy biển.** Độ sâu `h` giảm từ 9 m ngoài khơi xuống 1,7 m trên rạn. Độ dốc của đoạn này là thứ người chơi nặn.
2. **Tốc độ.** Ở vùng nước nông, sóng chạy với `c = √(g·h)`. Phía gần bờ chậm hơn nên đỉnh sóng bẻ cong dần theo bờ, đúng định luật Snell.
3. **Chiều cao.** Nước nông dồn sóng cao lên theo định luật Green: `H` tỉ lệ với `h^(-1/4)`.
4. **Điểm vỡ.** Sóng vỡ khi `H / h` đạt 0,78.
5. **Kiểu vỡ.** Số Iribarren `ξ = độ dốc / √(H / L)` quyết định sóng đổ bọt thoai thoải (nhỏ hơn 0,4) hay cuộn thành ống (từ 0,4 đến 2).
6. **Ống sóng.** Mặt cắt sóng là đường `sech²`. Mỗi giọt nước ở mép rời đỉnh sóng với một vận tốc ném rồi rơi tự do, nên mép sóng tự vẽ ra cái ống.
7. **Bọt trắng.** Ống sập xuống thành một khối nước trắng thấp dần khi vào bờ.

Gợn gió trên mặt nước là phổ JONSWAP, biến đổi Fourier ngược ngay trên card màn hình (`src/ocean.js`).

Người lướt chịu trọng lực, ma sát và lực bám của cạnh ván trên chính mặt nước này (`src/ride.js`). Vì vậy đáy biển đổi thì cách lướt cũng đổi.

Công thức sóng có hai bản: JavaScript cho người lướt, GLSL (`src/shaders/wave.glsl.js`) cho hình ảnh. Sửa một bản thì phải sửa bản kia, nếu không ván sẽ lơ lửng trên mặt nước. Trang `test/gpu.html` so hai bản với nhau trên khoảng một triệu điểm.

## Kiểm thử

```
npm test
```

Các file trong `test/` chạy trên Node, không cần trình duyệt: sóng, cách lướt, tính điểm, camera, dáng người, phím bấm, âm thanh.

Hai trang mở bằng trình duyệt khi `npm start` đang chạy:

- http://localhost:5161/test/gpu.html so công thức sóng trên card màn hình với bản JavaScript.
- http://localhost:5161/test/look.html dựng lại một khoảnh khắc bất kỳ để soi hình và đo thời gian vẽ. Cách dùng ghi ở đầu file.

## Mã nguồn

| File trong `src/` | Việc |
| --- | --- |
| `wave.js`, `ride.js`, `game.js` | sóng, người lướt, luật chơi; không đụng tới đồ họa |
| `main.js` | vòng lặp chính, nối mọi thứ lại |
| `render.js`, `water.js`, `sky.js`, `beach.js`, `post.js` | thứ tự vẽ và từng lớp hình |
| `surfer.js`, `body.js`, `pose.js`, `board.js` | dáng người và ván |
| `spray.js`, `wake.js` | nước bắn, vệt bọt sau ván |
| `props.js`, `models.js` | dừa, thuyền thúng, dù, người trên bãi |
| `camera.js`, `shots.js`, `pilot.js` | camera theo người chơi, các góc máy và tay lái tự động ở màn đầu |
| `governor.js` | giữ khung hình đều bằng cách tăng giảm độ phân giải |
| `lab.js`, `hud.js`, `input.js`, `audio.js` | bảng nặn đáy biển, chữ trên màn hình, phím và cảm ứng, âm thanh |

## Nếu máy có hai card màn hình

Chrome trên laptop thường dùng card tích hợp. Game vẫn chạy đều trên Intel UHD, nhưng card rời cho hình nét hơn: Windows Settings > System > Display > Graphics, chọn Google Chrome, đặt High performance rồi mở lại Chrome.

Phông chữ Phudu và Signika dùng theo giấy phép OFL, bản đầy đủ nằm trong `assets/`.
